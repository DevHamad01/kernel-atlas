/* =========================================================
   I/O + file-system kit (modules 06 and 07): fitted labels,
   labelled boxes, numbered disk-block grids, terraced layers,
   directory trees, temporary arrows, background loops and a
   disk-arm scheduler that can be replayed again and again.
   ========================================================= */
import * as THREE from 'three';
import type { SceneBuilder, Actor, StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL, textOn, mat, type TextOpts } from '@/engine/materials';
import { disk as diskSim, type DiskAlgo } from '@/sims/disk';

const { PI } = Math;
const INK = () => (PAL.dark ? '#DDE5E1' : '#2C302E');
const MUTED = () => (PAL.dark ? '#AEB8B4' : '#6B706A');

/* ---------------- text that never outgrows its box ----------------
   The canvas keeps ONE fixed size for its whole life (a WebGL texture
   cannot change size after its first upload), and the font shrinks
   to fit when the text is long. Safe to change text at any time. */
const FONT = "'Inter', ui-sans-serif, system-ui, 'Segoe UI', Roboto, Arial, sans-serif";
export class FixedText extends THREE.Mesh {
  text: string;
  private canvas = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  constructor(text: string, w: number, h: number, public opts: TextOpts = {}) {
    super(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const H = 96;
    this.canvas.height = H;
    this.canvas.width = Math.max(16, Math.min(2048, Math.round(H * w / h)));
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    (this.material as THREE.MeshBasicMaterial).map = this.tex;
    (this.material as THREE.Material).userData.baseOpacity = 1;
    this.renderOrder = 2;
    this.text = text;
    this.set(text);
  }
  set(text: string, patch: Partial<TextOpts> = {}) {
    this.text = text;
    Object.assign(this.opts, patch);
    const c = this.canvas, ctx = c.getContext('2d')!;
    const font = (px: number) => `${this.opts.weight ?? 700} ${px}px ${this.opts.mono ? "'JetBrains Mono', ui-monospace, Consolas, monospace" : FONT}`;
    let px = c.height * 0.8;
    ctx.font = font(px);
    const tw = ctx.measureText(text).width;
    if (tw > c.width * 0.97) { px *= (c.width * 0.97) / tw; ctx.font = font(px); }
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = this.opts.color ?? '#1D2321';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(text, c.width / 2, c.height / 2 + px * 0.06);
    this.tex.needsUpdate = true;
    return this;
  }
}
export interface FitText { plane: FixedText; put: (text: string, color?: string) => void }
export function fitText(text: string, maxW: number, maxH: number, o: TextOpts = {}): FitText {
  const plane = new FixedText(text, maxW, maxH, { weight: 700, ...o });
  return { plane, put: (t, color) => { plane.set(t, color ? { color } : {}); } };
}

/* ---------------- labelled box ----------------
   value on the top (changeable with set), optional fixed name on the front face */
export function box(value: string, color: string, o: { w?: number; d?: number; h?: number; name?: string; textH?: number; nameColor?: string } = {}) {
  const g = new THREE.Group();
  const w = o.w ?? 1.4, d = o.d ?? 1.0, h = o.h ?? 0.5;
  const mesh = M.block(w, h, d, color, [0, 0, 0], { r: Math.min(0.08, h * 0.3) });
  g.add(mesh);
  let col = color;
  const top = fitText(value, w * 0.84, Math.min(o.textH ?? 0.34, d * 0.5), { color: textOn(color) });
  top.plane.rotation.x = -PI / 2; top.plane.position.y = h + 0.004;
  g.add(top.plane);
  let front: FitText | null = null;
  if (o.name) {
    front = fitText(o.name, w * 0.9, Math.min(h * 0.55, 0.3), { size: 40, weight: 700, color: o.nameColor ?? textOn(color) });
    front.plane.position.set(0, h / 2, d / 2 + 0.004);
    g.add(front.plane);
  }
  const set = (text: string | null, c?: string) => {
    if (c) { (mesh.material as THREE.MeshStandardMaterial).color.set(c); col = c; if (front && !o.nameColor) front.put(front.plane.text, textOn(c)); }
    top.put(text ?? top.plane.text, textOn(col));
  };
  return { obj: g, parts: { mesh, set, top, front, w, h, d, value: () => top.plane.text, color: () => col } };
}
export type BoxParts = ReturnType<typeof box>['parts'];

/* ---------------- numbered block grid (a disk seen from above) ---------------- */
export interface GridCell { actor: Actor<BoxParts>; set: (label: string, color?: string) => void; free: () => void; pos: (dy?: number) => V3 }
export function blockGrid(b: SceneBuilder, prefix: string, n: number, cols: number, at: V3, o: { w?: number; d?: number; gap?: number; label?: string; name?: string; desc?: string; cellDesc?: string; num?: (i: number) => string } = {}) {
  const w = o.w ?? 1.0, d = o.d ?? 1.0, gap = o.gap ?? 0.14, h = 0.34;
  const rows = Math.ceil(n / cols);
  const W = cols * w + (cols - 1) * gap, D = rows * d + (rows - 1) * gap;
  const plat = b.add(prefix, M.platform(W + 0.9, D + 1.1, { label: o.label }), { at, name: o.name ?? 'Disk blocks', desc: o.desc ?? 'The disk is a long row of numbered, fixed-size blocks.' });
  const cells: GridCell[] = [];
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + w / 2 + (i % cols) * (w + gap), z = -D / 2 + d / 2 + Math.floor(i / cols) * (d + gap) - 0.1;
    const bx = box('', PAL.slabTop, { w, d, h, textH: Math.min(0.42, d * 0.4) });
    bx.parts.top.plane.position.z = d * 0.12;
    const num = fitText(o.num ? o.num(i) : String(i), w * 0.42, Math.min(0.3, d * 0.27), { weight: 700, color: MUTED() });
    num.plane.rotation.x = -PI / 2; num.plane.position.set(-w / 2 + w * 0.25, h + 0.006, -d / 2 + d * 0.17);
    bx.obj.add(num.plane);
    const actor = b.add(`${prefix}${i}`, bx, { at: [x, 0.32, z], parent: plat, name: `Block ${o.num ? o.num(i) : i}`, desc: o.cellDesc ?? 'One fixed-size block on the disk (often 4 KB).' });
    const cell: GridCell = {
      actor,
      set: (label, color) => bx.parts.set(label, color),
      free: () => bx.parts.set('', PAL.slabTop),
      pos: (dy = 0) => [at[0] + x, at[1] + 0.32 + h + dy, at[2] + z]
    };
    cells.push(cell);
  }
  const reset = () => cells.forEach(c => c.free());
  b.onReset(reset);
  const ids = [prefix, ...cells.map((_, i) => `${prefix}${i}`)];
  return { plat, cells, reset, ids };
}

/* ---------------- terraced layers (higher layers step back) ---------------- */
export interface TerraceDef { id: string; label: string; color?: string; desc?: string }
export function terraces(b: SceneBuilder, defs: TerraceDef[], o: { w?: number; d?: number; rise?: number; run?: number; at?: V3; tags?: boolean } = {}) {
  const w = o.w ?? 13, d = o.d ?? 3.0, rise = o.rise ?? 1.3, run = o.run ?? 3.4, base = o.at ?? [0, 0, 0];
  const n = defs.length, h = 0.5;
  const out = new Map<string, Actor>();
  const pos = new Map<string, { y: number; z: number }>();
  defs.forEach((L, i) => {
    const k = n - 1 - i;
    const y = base[1] + k * rise, z = base[2] - k * run;
    const color = L.color ?? PAL.slabTop;
    const g = new THREE.Group();
    g.add(M.block(w, h, d, color, [0, 0, 0], { r: 0.1 }));
    if (k > 0) {
      // two posts so the terrace visibly stands on the one below
      [-w / 2 + 0.4, w / 2 - 0.4].forEach(px => g.add(M.block(0.22, y - base[1], 0.22, PAL.slabSide, [px, -(y - base[1]), -d / 2 + 0.3], { r: 0.03, edgeOpacity: 0.2 })));
    }
    const t = M.faceText(L.label, 1, 'z', { size: 34, weight: 700, color: textOn(color), height: 0.34 });
    t.position.set(-w / 2 + 0.3 + t.scale.x / 2, h / 2, d / 2 + 0.004);
    g.add(t);
    const act = b.add(L.id, { obj: g }, { at: [base[0], y, z], name: L.label, desc: L.desc ?? '' });
    // a readable HTML label hanging off the left end of every terrace
    if (o.tags !== false) b.tag(L.label, [-w / 2 - 1.1, h + 0.1, d / 2 - 0.3], { parent: act });
    out.set(L.id, act);
    pos.set(L.id, { y: y + h, z });
  });
  /** a point on top of a layer at x (dz from its centre line) */
  const on = (id: string, x: number, dz = 0): V3 => { const p = pos.get(id)!; return [base[0] + x, p.y, p.z + dz]; };
  return { layers: out, on, w, d };
}

/* ---------------- directory tree on the ground ----------------
   at = [x, z] in world units, or with iso: true, [right, down] in
   SCREEN directions (the tree then reads top-to-bottom on screen,
   and every node is turned to face the camera). */
export interface TreeNode { id: string; label: string; dir?: boolean; at: [number, number]; parent?: string; color?: string; desc?: string; hidden?: boolean }
export function fsTree(b: SceneBuilder, nodes: TreeNode[], o: { y?: number; wireColor?: string; iso?: boolean; origin?: [number, number]; scale?: number } = {}) {
  const y = o.y ?? 0;
  const S = Math.SQRT1_2, [ox, oz] = o.origin ?? [0, 0];
  const W = (u: number, v: number): [number, number] => (o.iso ? [ox + (u + v) * S, oz + (v - u) * S] : [ox + u, oz + v]);
  const map = new Map<string, Actor>();
  const wires = new Map<string, THREE.Object3D>();
  nodes.forEach(n => {
    const model = n.dir ? folderModel(n.label, n.color) : fileModel(n.label, n.color);
    const [x, z] = W(n.at[0], n.at[1]);
    const a = b.add(n.id, model, { at: [x, y, z], rot: o.iso ? PI / 4 : undefined, scale: o.scale, name: n.dir ? `${n.label} (directory)` : `${n.label} (file)`, desc: n.desc ?? (n.dir ? 'A directory: a list of names, each pointing to a file or another directory.' : 'A file: named bytes plus metadata.'), hidden: n.hidden });
    map.set(n.id, a);
  });
  nodes.forEach(n => {
    if (!n.parent) return;
    const p = nodes.find(x => x.id === n.parent)!;
    const midV = (p.at[1] + n.at[1]) / 2;
    const k = o.scale ?? 1;
    const pts: V3[] = ([[p.at[0], p.at[1] + 0.6 * k], [p.at[0], midV], [n.at[0], midV], [n.at[0], n.at[1] - 0.66 * k]] as [number, number][]).map(([u, v]) => { const [x, z] = W(u, v); return [x, y + 0.07, z] as V3; });
    const w = M.tube(pts, { r: 0.045, color: o.wireColor ?? PAL.accentSoft }).obj;
    b.deco(w);
    if (n.hidden) { w.visible = false; w.userData.hiddenByDefault = true; }
    wires.set(n.id, w);
  });
  b.onReset(() => wires.forEach(w => { w.visible = !w.userData.hiddenByDefault; }));
  /** point just above a node */
  const top = (id: string, dy = 0.7): V3 => { const n = nodes.find(x => x.id === id)!; const [x, z] = W(n.at[0], n.at[1]); return [x, y + dy, z]; };
  const showWire = (id: string, v = true) => { const w = wires.get(id); if (w) w.visible = v; };
  return { nodes: map, top, showWire, W };
}
/** a folder with a big, readable name on its lid */
export function folderModel(label: string, color?: string) {
  const g = new THREE.Group();
  const c = color ?? PAL.p2, dk = shadeHex(c, -0.1);
  g.add(M.block(1.5, 0.18, 1.1, dk, [0, 0, 0], { r: 0.05 }));
  g.add(M.block(0.6, 0.08, 0.5, dk, [-0.42, 0.16, -0.28], { r: 0.03, edges: false }));
  g.add(M.block(1.5, 0.12, 1.0, c, [0, 0.18, 0.05], { r: 0.05 }));
  const t = fitText(label, 1.36, 0.44, { weight: 800, color: '#1D2321' });
  t.plane.rotation.x = -PI / 2; t.plane.position.set(0, 0.304, 0.07);
  g.add(t.plane);
  return { obj: g, parts: { label: t } };
}
function shadeHex(hex: string, amt: number) {
  const c = new THREE.Color(hex); const hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amt)));
  return '#' + c.getHexString();
}
/** a page with a readable name on top */
export function fileModel(label: string, color?: string) {
  const g = new THREE.Group();
  const page = M.block(1.0, 0.1, 1.25, color ?? PAL.paper, [0, 0, 0], { r: 0.03 });
  g.add(page);
  const fold = M.block(0.28, 0.04, 0.28, PAL.dark ? '#C9D2CF' : '#E4E0D8', [0.36, 0.1, -0.48], { r: 0.02, edges: false });
  g.add(fold);
  const t = fitText(label, 0.96, 0.3, { weight: 800, color: '#1D2321' });
  t.plane.rotation.x = -PI / 2; t.plane.position.set(0, 0.104, 0.1);
  g.add(t.plane);
  const lines = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.05), mat(PAL.dark ? '#9AA5A0' : '#C9C5BC'));
  lines.rotation.x = -PI / 2; lines.position.set(-0.1, 0.103, 0.42); g.add(lines);
  return { obj: g, parts: { page, label: t } };
}

/* ---------------- temporary / resettable arrows ---------------- */
export function arcArrow(a: V3, c: V3, o: { color?: string; h?: number; r?: number } = {}) {
  const mid: V3 = [(a[0] + c[0]) / 2, Math.max(a[1], c[1]) + (o.h ?? 0.9), (a[2] + c[2]) / 2];
  return M.arrow([a, mid, c], { color: o.color ?? PAL.accent2, curved: true, r: o.r ?? 0.045, head: 0.2 });
}
/** a group of arrows that is emptied every time a step (re)starts */
export function arrowLayer(b: SceneBuilder) {
  const g = new THREE.Group(); b.deco(g);
  const clear = () => { [...g.children].forEach(c => c.removeFromParent()); };
  b.onReset(clear);
  return {
    arc: (a: V3, c: V3, o: { color?: string; h?: number; r?: number } = {}) => { const m = arcArrow(a, c, o).obj; g.add(m); return m; },
    line: (pts: V3[], color = PAL.accent2) => { const m = M.arrow(pts, { color, r: 0.045, head: 0.2 }).obj; g.add(m); return m; },
    clear
  };
}

/* ---------------- animation helpers ---------------- */
/** run `body` over and over in the background until stop() or the step ends */
export function bg(ctx: StepCtx, body: () => Promise<unknown>) {
  let on = true;
  const done = (async () => { while (on && ctx.alive) { await body(); await ctx.wait(16); } })().catch(() => {});
  return { stop: () => { on = false; }, done };
}
/** keep the right-panel widget on beat k (re-emitted so the auto-advance never kicks in) */
export function beats(ctx: StepCtx) {
  let k = 0, acc = 0;
  ctx.every(dt => { acc += dt; if (acc > 900) { acc = 0; ctx.beat(k); } });
  return (i: number) => { k = i; acc = 0; ctx.beat(i); };
}
/** resolve once pred() is true (checked every frame) */
export function until(ctx: StepCtx, pred: () => boolean) {
  return new Promise<void>(res => { const stop = ctx.every(() => { if (pred()) { stop(); res(); } }); });
}
/** spin a hard disk's platter while the step runs; returns a stopper */
export function spinPlatter(ctx: StepCtx, hdd: Actor, radPerMs = 0.006) {
  return ctx.every(dt => { hdd.parts.platter.rotation.y += dt * radPerMs; });
}
/** swing a hard disk's arm to a radius 0 (inner) … 1 (outer) */
export async function swingArm(ctx: StepCtx, hdd: Actor, r01: number, ms = 600) {
  const piv = hdd.parts.pivot as THREE.Object3D, from = piv.rotation.y, to = hdd.parts.toAngle(r01) as number;
  await ctx.tween(ms, k => { piv.rotation.y = from + (to - from) * k; });
}

/* =====================================================
   Disk-arm scheduling scene that can replay any algorithm
   from src/sims/disk.ts as many times as you like.
   ===================================================== */
export function diskSched(b: SceneBuilder, reqs: number[], o: { head?: number; max?: number } = {}) {
  const max = o.max ?? 199, head0 = o.head ?? 53;
  const hdd = b.add('hdd', M.hardDisk({ size: 1.15 }), { at: [-1.5, 0, -4.4], name: 'Hard disk', desc: 'The arm must swing to the right track (cylinder) before it can read. That swing is the seek.' });
  const RL = 16;
  const rx = (c: number) => -RL / 2 + (c / max) * RL;
  const rg = new THREE.Group(); rg.add(M.block(RL + 0.8, 0.2, 1.6, PAL.slabTop, [0, 0, 0], { r: 0.06 }));
  const ruler = b.add('ruler', { obj: rg }, { at: [0, 0, 2.2], name: 'Cylinders 0 … ' + max, desc: `Every track position the arm can reach, from 0 (outer edge) to ${max} (inner edge).` });
  [0, 50, 100, 150, max].forEach(c => {
    const t = M.faceText(String(c), 1, 'z', { size: 28, weight: 600, color: MUTED(), height: 0.18 });
    t.position.set(rx(c), 0.1, 0.804); ruler.obj.add(t);
    ruler.obj.add(M.block(0.04, 0.03, 0.5, PAL.line, [rx(c), 0.2, 0.45], { edges: false }));
  });
  const toks = reqs.map((r, i) => b.add(`r${i}`, M.token(String(r), PAL.p2, { size: 0.62, h: 0.32 }), { at: [rx(r), 0.2, 2.0 - (i % 2) * 0.55], name: `Request for cylinder ${r}`, desc: `Arrived ${['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'][i] ?? ''} in the queue.` }));
  const marker = b.add('head', { obj: (() => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 24), mat(PAL.accent)); c.rotation.x = PI; c.position.y = 0.6; c.castShadow = true; g.add(c); return g; })() }, { at: [rx(head0), 0.2, 2.9], name: 'Disk head position', desc: 'The cylinder the arm is over right now.' });
  const trail = new THREE.Group(); b.deco(trail);
  const setArm = (c: number) => { hdd.parts.pivot.rotation.y = hdd.parts.toAngle(1 - c / max); };
  let pos = head0;
  const reset = () => {
    [...trail.children].forEach(c => c.removeFromParent());
    pos = head0; setArm(head0); marker.obj.position.x = rx(head0);
    toks.forEach(t => { t.setFade(1); t.setGlow(0); });
  };
  b.onReset(reset); reset();
  const kit = {
    hdd, ruler, marker, toks, rx, reset,
    ids: ['hdd', 'ruler', 'head', ...reqs.map((_, i) => `r${i}`)],
    async seek(ctx: StepCtx, c: number, row: number, msPerCyl = 9) {
      const from = pos, ms = Math.max(260, Math.abs(c - from) * msPerCyl);
      const y = 1.4 + row * 0.32;
      const seg = M.tube([[rx(from), y, 3.6], [rx(c), y, 3.6]], { r: 0.05, color: PAL.accent2 });
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), mat(PAL.accent)); dot.position.set(rx(c), y, 3.6);
      await ctx.tween(ms, k => { const v = from + (c - from) * k; setArm(v); marker.obj.position.x = rx(v); });
      trail.add(seg.obj, dot);
      pos = c;
    },
    /** replay one algorithm; beat(i) per request served */
    async serve(ctx: StepCtx, algo: DiskAlgo, dir: 'up' | 'down', beat: (i: number) => void, o2: { msPerCyl?: number; tag?: ReturnType<StepCtx['tag']> } = {}) {
      const { order, total } = diskSim(reqs, head0, max, algo, dir);
      const tag = o2.tag ?? ctx.tag('', [RL / 2 + 1.6, 1.4, 2.2], { cls: 'big' });
      tag.set(`${algo}: moved 0`);
      let moved = 0, p = head0;
      for (let i = 0; i < order.length; i++) {
        const c = order[i], isReq = reqs.includes(c);
        beat(i);
        ctx.caption(isReq
          ? `${algo}: head ${p} → <b>${c}</b> (${Math.abs(c - p)} cylinders)`
          : `${algo}: no request here, sweep on to the edge at <b>${c}</b> (${Math.abs(c - p)} cylinders)`);
        await kit.seek(ctx, c, i, o2.msPerCyl ?? 9);
        moved += Math.abs(c - p); p = c;
        tag.set(`${algo}: moved ${moved}`);
        if (isReq) { const t = toks[reqs.indexOf(c)]; await t.glow(1, 150); await t.fade(0.15, 250); }
        await ctx.wait(150);
      }
      ctx.caption(`${algo} done: the head moved <b>${total}</b> cylinders in total`);
      return { order, total };
    }
  };
  return kit;
}

export const range = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i));
export { INK, MUTED };

/* ---------------- flat table whose cells never overflow ----------------
   set(r, c, text) changes a cell, mark(r, colour) tints a row,
   restore() puts every cell back to its original text and colour. */
export function ftable(rows: string[][], o: { cw?: number[]; ch?: number; header?: boolean; title?: string; color?: string; mono?: boolean } = {}) {
  const g = new THREE.Group();
  const nC = rows[0].length, ch = o.ch ?? 0.6;
  const cw = o.cw ?? Array(nC).fill(1.4);
  const W = cw.reduce((a, b) => a + b, 0) + 0.3, D = rows.length * ch + 0.3;
  g.add(M.block(W, 0.18, D, o.color ?? PAL.slabTop, [0, 0, 0], { r: 0.06 }));
  const isHead = (r: number) => !!o.header && r === 0;
  const baseCol = (r: number) => (isHead(r) ? PAL.accentSoft : PAL.paper);
  const cells: FitText[][] = [], bgs: THREE.Mesh[][] = [];
  const colX = (c: number) => { let x = -W / 2 + 0.15; for (let i = 0; i < c; i++) x += cw[i]; return x + cw[c] / 2; };
  const rowZ = (r: number) => -D / 2 + 0.15 + r * ch + ch / 2;
  rows.forEach((row, ri) => {
    cells.push([]); bgs.push([]);
    row.forEach((txt, ci) => {
      const bgm = new THREE.Mesh(new THREE.BoxGeometry(cw[ci] - 0.06, 0.05, ch - 0.06), mat(baseCol(ri)));
      bgm.position.set(colX(ci), 0.205, rowZ(ri)); bgm.receiveShadow = true;
      g.add(bgm); bgs[ri].push(bgm);
      const t = fitText(txt, cw[ci] - 0.14, ch * 0.58, { weight: isHead(ri) ? 800 : 600, color: isHead(ri) ? PAL.ink : '#1D2321', mono: o.mono && !isHead(ri) });
      t.plane.rotation.x = -PI / 2; t.plane.position.set(colX(ci), 0.234, rowZ(ri));
      g.add(t.plane); cells[ri].push(t);
    });
  });
  if (o.title) {
    const t = M.faceText(o.title, 1, 'z', { size: 30, weight: 700, color: INK(), height: 0.16 });
    t.position.set(-W / 2 + 0.2 + t.scale.x / 2, 0.09, D / 2 + 0.004); g.add(t);
  }
  const orig = rows.map(r => [...r]);
  const cellPos = (r: number, c: number, dy = 0.3): V3 => [colX(c), 0.25 + dy, rowZ(r)];
  const set = (r: number, c: number, text: string) => cells[r][c].put(text);
  const mark = (r: number, color: string | null) => bgs[r]?.forEach(b => (b.material as THREE.MeshStandardMaterial).color.set(color ?? baseCol(r)));
  const markCell = (r: number, c: number, color: string | null) => (bgs[r][c].material as THREE.MeshStandardMaterial).color.set(color ?? baseCol(r));
  const restore = () => orig.forEach((row, r) => { mark(r, null); row.forEach((t, c) => cells[r][c].put(t)); });
  return { obj: g, parts: { cells, cellPos, set, mark, markCell, restore, W, D, rows: rows.length } };
}
export type TableParts = ReturnType<typeof ftable>['parts'];
/** world point above a table cell (table actor at its base position) */
export function cellAt(t: Actor<TableParts>, r: number, c: number, dy = 0.3): V3 {
  const p = t.parts.cellPos(r, c, dy), o = t.base.p;
  return [o.x + p[0], o.y + p[1], o.z + p[2]];
}
