/* =========================================================
   Director: builds a lesson's scene, runs steps, resets state,
   frames the camera and exposes a small API to lesson authors.

   Lesson authors use:
     scene(b)   b.add(id, model, {at, name, desc}) -> Actor
                b.arrow / b.wire / b.tag / b.group / b.onReset
     play(ctx)  ctx.wait, ctx.loop, ctx.send, ctx.caption, ctx.tag,
                ctx.beat, ctx.focus, ctx.spawn, ctx.every
     actors     a.moveTo, a.lift, a.glow, a.fade, a.pulse, a.spin ...
   ========================================================= */
import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { Animator, Run, ease, isAbort, type Ease } from './anim';
import { Stage } from './stage';
import { PAL, refreshPalette } from './materials';
import * as M from './models';
import type { V3 } from './models';

type Model = { obj: THREE.Object3D; parts?: any };

/* ======================= Actor ======================= */
export class Actor<P = any> {
  base: { p: THREE.Vector3; r: THREE.Euler; s: THREE.Vector3 };
  mats: THREE.Material[] = [];
  private glowK = 0;
  private fadeK = 1;
  private spinners: (() => void)[] = [];
  constructor(public id: string, public obj: THREE.Object3D, public parts: P, public name: string, public desc: string, private dir: Director) {
    this.base = { p: obj.position.clone(), r: obj.rotation.clone(), s: obj.scale.clone() };
    obj.userData.actor = this;
    this.collectMaterials();
  }
  collectMaterials() {
    const set = new Set<THREE.Material>();
    this.obj.traverse(o => {
      const m = (o as THREE.Mesh).material;
      if (m) (Array.isArray(m) ? m : [m]).forEach(x => set.add(x));
    });
    this.mats = [...set];
  }
  private get anim() { return this.dir.anim; }
  private get run() { return this.dir.run; }

  /** move to an absolute position (world units) */
  moveTo(p: V3 | THREE.Vector3, ms = 700, e: Ease = ease.inOut) {
    const from = this.obj.position.clone(), to = Array.isArray(p) ? new THREE.Vector3(...p) : p.clone();
    return this.anim.tween(ms, k => this.obj.position.lerpVectors(from, to, k), e, this.run);
  }
  /** move along a list of points */
  async path(points: V3[], msPerUnit = 140, e: Ease = ease.linear) {
    const pts = [this.obj.position.clone(), ...points.map(p => new THREE.Vector3(...p))];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.2);
    const ms = curve.getLength() * msPerUnit;
    await this.anim.tween(ms, k => this.obj.position.copy(curve.getPointAt(k)), e, this.run);
  }
  /** hop: arc movement to a position */
  hop(p: V3, ms = 700, height = 1.2) {
    const from = this.obj.position.clone(), to = new THREE.Vector3(...p);
    return this.anim.tween(ms, k => { this.obj.position.lerpVectors(from, to, k); this.obj.position.y += Math.sin(k * Math.PI) * height; }, ease.inOut, this.run);
  }
  moveBy(d: V3, ms = 500) { const p = this.obj.position; return this.moveTo([p.x + d[0], p.y + d[1], p.z + d[2]], ms); }
  lift(h = 0.5, ms = 400) { return this.moveTo([this.base.p.x, this.base.p.y + h, this.base.p.z], ms, ease.out); }
  home(ms = 500) { return this.moveTo(this.base.p, ms); }
  scaleTo(s: number | V3, ms = 400, e: Ease = ease.out) {
    const from = this.obj.scale.clone();
    const to = typeof s === 'number' ? this.base.s.clone().multiplyScalar(s) : new THREE.Vector3(...s);
    return this.anim.tween(ms, k => this.obj.scale.lerpVectors(from, to, k), e, this.run);
  }
  rotateTo(r: V3, ms = 600) {
    const from = this.obj.rotation.clone();
    return this.anim.tween(ms, k => this.obj.rotation.set(from.x + (r[0] - from.x) * k, from.y + (r[1] - from.y) * k, from.z + (r[2] - from.z) * k), ease.inOut, this.run);
  }
  /** continuous rotation around y (deg/s) until the step ends */
  spin(degPerSec = 90, axis: 'x' | 'y' | 'z' = 'y', target?: THREE.Object3D) {
    const o = target ?? this.obj;
    const stop = this.anim.every(dt => { o.rotation[axis] += (degPerSec * Math.PI / 180) * dt / 1000; }, this.run);
    this.spinners.push(stop);
    return stop;
  }
  /** accent glow (0..1) */
  glow(k = 1, ms = 300) {
    const from = this.glowK;
    return this.anim.tween(ms, t => this.setGlow(from + (k - from) * t), ease.out, this.run);
  }
  setGlow(k: number) {
    this.glowK = k;
    const accent = new THREE.Color(PAL.accent2);
    this.mats.forEach(m => {
      if ((m as any).isMeshStandardMaterial) {
        const s = m as THREE.MeshStandardMaterial;
        s.emissive.copy(s.userData.baseEmissive ?? new THREE.Color(0)).lerp(accent, k * 0.55);
        s.emissiveIntensity = Math.max(s.userData.baseEI ?? 1, k > 0 ? 1 : 0);
      }
      if (m.userData.isRing) (m as THREE.LineBasicMaterial).opacity = k;
    });
  }
  fade(op = 0.25, ms = 400) {
    const from = this.fadeK;
    return this.anim.tween(ms, t => this.setFade(from + (op - from) * t), ease.out, this.run);
  }
  setFade(k: number) {
    this.fadeK = k;
    this.mats.forEach(m => {
      if (m.userData.isRing) return;
      const b = m.userData.baseOpacity ?? 1;
      m.opacity = b * k;
      m.transparent = m.opacity < 0.999 || b < 1 || (m as any).map != null;
      m.depthWrite = k > 0.6 && !(m as any).polygonOffset;
    });
    this.obj.traverse(o => { if ((o as any).isCSS2DObject) ((o as any).element as HTMLElement).style.opacity = String(k); });
  }
  show(v = true) { this.obj.visible = v; }
  /** quick attention bounce */
  async pulse(times = 1, amp = 0.12) {
    for (let i = 0; i < times; i++) {
      await this.anim.tween(260, k => this.obj.scale.copy(this.base.s).multiplyScalar(1 + Math.sin(k * Math.PI) * amp), ease.linear, this.run);
    }
  }
  /** set the colour of every standard material whose name matches (or the first mesh) */
  tint(color: string, mesh?: THREE.Mesh) {
    const target = mesh ?? (this.obj.getObjectByProperty('isMesh', true) as THREE.Mesh);
    (target.material as THREE.MeshStandardMaterial).color.set(color);
  }
  /** world position (optionally offset) */
  at(dy = 0): V3 { const p = new THREE.Vector3(); this.obj.getWorldPosition(p); return [p.x, p.y + dy, p.z]; }
  top(): V3 { const b = new THREE.Box3().setFromObject(this.obj); const c = b.getCenter(new THREE.Vector3()); return [c.x, b.max.y, c.z]; }

  reset() {
    this.spinners.splice(0).forEach(s => s());
    this.obj.position.copy(this.base.p); this.obj.rotation.copy(this.base.r); this.obj.scale.copy(this.base.s);
    this.setGlow(0); this.setFade(1); this.obj.visible = !this.obj.userData.hiddenByDefault;
  }
}

/* ======================= Builder (scene time) ======================= */
export class SceneBuilder {
  readonly models = M;
  constructor(private dir: Director) {}
  get pal() { return PAL; }

  /** add a model as a named actor */
  add<P = any>(id: string, model: Model & { parts?: P }, o: { at?: V3; rot?: number | V3; scale?: number; name?: string; desc?: string; hidden?: boolean; parent?: Actor } = {}): Actor<P> {
    const obj = model.obj;
    if (o.at) obj.position.set(...o.at);
    if (o.rot !== undefined) { if (typeof o.rot === 'number') obj.rotation.y = o.rot; else obj.rotation.set(...o.rot); }
    if (o.scale) obj.scale.setScalar(o.scale);
    (o.parent ? o.parent.obj : this.dir.stage.world).add(obj);
    const a = new Actor<P>(id, obj, (model.parts ?? {}) as P, o.name ?? '', o.desc ?? '', this.dir);
    if (o.hidden) { obj.userData.hiddenByDefault = true; obj.visible = false; }
    this.dir.actors.set(id, a);
    return a;
  }
  /** add a decorative object (not an actor) */
  deco(obj: THREE.Object3D, at?: V3) { if (at) obj.position.set(...at); this.dir.stage.world.add(obj); return obj; }
  arrow(points: V3[], o: Parameters<typeof M.arrow>[1] = {}) { return this.deco(M.arrow(points, o).obj); }
  wire(points: V3[], o: Parameters<typeof M.tube>[1] = {}) { return this.deco(M.tube(points, o).obj); }
  /** persistent floating HTML tag */
  tag(text: string, at: V3, o: { cls?: string; parent?: Actor } = {}) {
    const t = makeTag(text, o.cls);
    t.position.set(...at);
    (o.parent ? o.parent.obj : this.dir.stage.world).add(t);
    return tagHandle(t);
  }
  /** register a function that restores custom state when a step starts */
  onReset(fn: () => void) { this.dir.resetFns.push(fn); }
  get(id: string) { return this.dir.actors.get(id)!; }
}

function makeTag(text: string, cls = '') {
  const el = document.createElement('div');
  el.className = 'tag3d ' + cls;
  el.innerHTML = text;
  return new CSS2DObject(el);
}
export interface TagHandle { set: (html: string) => void; cls: (c: string, on?: boolean) => void; remove: () => void; obj: CSS2DObject; moveTo: (p: V3) => void }
function tagHandle(t: CSS2DObject): TagHandle {
  return {
    obj: t,
    set: html => { (t.element as HTMLElement).innerHTML = html; },
    cls: (c, on = true) => (t.element as HTMLElement).classList.toggle(c, on),
    remove: () => { t.element.remove(); t.removeFromParent(); },
    moveTo: p => t.position.set(...p)
  };
}

/* ======================= Step context (play time) ======================= */
export class StepCtx {
  constructor(private dir: Director, readonly run: Run) {}
  get alive() { return this.run.alive; }
  get pal() { return PAL; }
  get models() { return M; }
  actor(id: string) { return this.dir.actors.get(id)!; }

  wait(ms: number) { return this.dir.anim.wait(ms, this.run); }
  tween(ms: number, fn: (k: number) => void, e: Ease = ease.inOut) { return this.dir.anim.tween(ms, fn, e, this.run); }
  every(fn: (dt: number, t: number) => void) { return this.dir.anim.every(fn, this.run); }

  /** repeat an async body until the step ends */
  async loop(body: (i: number) => Promise<void>, gap = 0) {
    for (let i = 0; this.run.alive; i++) {
      await body(i);
      if (gap) await this.wait(gap);
      else await this.wait(16);
    }
  }
  all(...ps: Promise<unknown>[]) { return Promise.all(ps); }

  /** caption shown over the scene (beginner narration) */
  caption(html: string | null) { this.dir.setCaption(html); }
  /** drive cycling widgets in the right panel */
  beat(i: number) { this.dir.emit('beat', i); }
  /** re-frame the camera mid-step */
  focus(ids: string[] | 'all', ms = 900) { this.dir.frame(ids, ms); }

  /** temporary model (removed when the step ends) */
  spawn<P = any>(model: Model & { parts?: P }, at: V3, o: { rot?: number; scale?: number; parent?: THREE.Object3D } = {}) {
    const obj = model.obj;
    obj.position.set(...at);
    if (o.rot !== undefined) obj.rotation.y = o.rot;
    if (o.scale) obj.scale.setScalar(o.scale);
    (o.parent ?? this.dir.stage.world).add(obj);
    const a = new Actor<P>('_tmp', obj, (model.parts ?? {}) as P, '', '', this.dir);
    this.run.onKill(() => { obj.removeFromParent(); obj.traverse(x => { if ((x as any).isCSS2DObject) (x as any).element.remove(); }); });
    return a;
  }
  /** temporary floating tag */
  tag(text: string, at: V3 | Actor, o: { cls?: string; dy?: number } = {}) {
    const t = makeTag(text, o.cls);
    if (at instanceof Actor) { t.position.set(0, o.dy ?? 2.2, 0); at.obj.add(t); }
    else t.position.set(at[0], at[1] + (o.dy ?? 0), at[2]);
    if (!(at instanceof Actor)) this.dir.stage.world.add(t);
    const h = tagHandle(t);
    this.run.onKill(() => h.remove());
    return h;
  }

  /**
   * Send a glowing packet along points / between actors.
   * Resolves when it arrives. `label` prints on the packet.
   */
  async send(route: (V3 | Actor)[], o: { color?: string; label?: string; ms?: number; speed?: number; size?: number; lift?: number; keep?: boolean } = {}) {
    const lift = o.lift ?? 0.6;
    const pts = route.map(r => (r instanceof Actor ? (() => { const p = r.top(); return [p[0], Math.max(lift, Math.min(p[1] + 0.25, 3)), p[2]] as V3; })() : r));
    const color = o.color ?? PAL.accent2;
    const pk = this.spawn(o.label ? M.token(o.label, color, { size: o.size ?? 0.55 }) : M.token('', color, { size: o.size ?? 0.34 }), pts[0]);
    pk.obj.position.y -= (o.size ?? 0.34) / 2;
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1] - (o.size ?? 0.34) / 2, p[2])), false, 'centripetal', 0.1);
    const ms = o.ms ?? curve.getLength() * (o.speed ?? 110);
    pk.setFade(0);
    await this.tween(ms, k => {
      pk.obj.position.copy(curve.getPointAt(k));
      pk.setFade(Math.min(1, k * 8, (1 - k) * 8 + (o.keep ? 1 : 0)));
    }, ease.sine);
    if (!o.keep) pk.obj.removeFromParent();
    return pk;
  }
}

/* ======================= Director ======================= */
export interface Framing { focus?: string[] | 'all'; dim?: boolean }
export class Director {
  actors = new Map<string, Actor>();
  resetFns: (() => void)[] = [];
  run: Run | null = null;
  handles: any = null;
  private listeners: ((type: string, data?: any) => void)[] = [];
  private captionEl: HTMLElement;
  lessonId = '';

  constructor(public stage: Stage) {
    this.captionEl = document.createElement('div');
    this.captionEl.className = 'scene-caption';
    stage.host.appendChild(this.captionEl);
  }
  get anim(): Animator { return this.stage.anim; }

  on(fn: (type: string, data?: any) => void) { this.listeners.push(fn); }
  emit(type: string, data?: any) { this.listeners.forEach(f => f(type, data)); }

  /** build a lesson scene */
  load<A>(id: string, build: (b: SceneBuilder) => A) {
    this.stop();
    this.stage.clearWorld();
    this.actors.clear();
    this.resetFns = [];
    refreshPalette();
    this.stage.applyTheme();
    this.lessonId = id;
    const b = new SceneBuilder(this);
    this.handles = build(b);
    this.stage.world.updateMatrixWorld(true);
    this.actors.forEach(a => { a.base.p.copy(a.obj.position); a.collectMaterials(); });
    this.frame('all', 0);
    return this.handles as A;
  }

  stop() {
    if (this.run) this.anim.kill(this.run);
    this.run = null;
    this.setCaption(null);
  }

  /** start a step: reset, focus, then play */
  async step<A>(framing: Framing, play?: (ctx: StepCtx, a: A) => void | Promise<void>, camMs = 1100) {
    this.stop();
    this.actors.forEach(a => a.reset());
    this.resetFns.forEach(f => f());
    const focus = framing.focus ?? 'all';
    const dim = framing.dim ?? (focus !== 'all');
    const fset = new Set(focus === 'all' ? [] : focus);
    this.actors.forEach(a => {
      if (fset.has(a.id)) a.setGlow(0.0);
      if (dim && fset.size && !fset.has(a.id)) a.setFade(0.28);
    });
    this.frame(focus, camMs);
    const run = this.anim.newRun();
    this.run = run;
    if (!play) return;
    const ctx = new StepCtx(this, run);
    try { await play(ctx, this.handles as A); }
    catch (e) { if (!isAbort(e)) console.error(e); }
  }

  frame(focus: string[] | 'all', ms = 1100) {
    const box = new THREE.Box3();
    const list = focus === 'all' ? [...this.actors.values()] : focus.map(id => this.actors.get(id)).filter(Boolean) as Actor[];
    list.forEach(a => { if (a.obj.visible || !a.obj.userData.hiddenByDefault) box.expandByObject(a.obj); });
    if (box.isEmpty()) box.setFromObject(this.stage.world);
    if (box.isEmpty()) return;
    this.stage.flyTo(box, { ms, pad: focus === 'all' ? 1.06 : 1.25 });
  }

  setCaption(html: string | null) {
    if (!html) { this.captionEl.classList.remove('on'); return; }
    this.captionEl.innerHTML = html;
    this.captionEl.classList.add('on');
  }
}
