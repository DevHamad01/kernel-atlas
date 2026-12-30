/* =========================================================
   Security / virtualization kit: labelled blocks, see-through
   walls (sandboxes, VMs, containers), small props (camera,
   printer, database, server, mouse, lens, meters) and a few
   animation helpers (blocked packets, ok / denied stamps).
   Used by modules 08, 09 and 10.
   ========================================================= */
import * as THREE from 'three';
import type { SceneBuilder, Actor, StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL, mat, textOn, type TextPlane } from '@/engine/materials';

/** shrink a text plane so it is never wider than maxW */
export function fitText(tp: TextPlane, maxW: number) {
  if (tp.scale.x > maxW) tp.scale.multiplyScalar(maxW / tp.scale.x);
}

/**
 * A rounded block with a label on its +z face (left aligned or centred)
 * and optionally on its +x face and top. parts.set(text, color) relabels / recolours.
 */
export function labelBlock(w: number, h: number, d: number, color: string, label: string, o: { size?: number; side?: boolean; top?: boolean; face?: boolean; left?: boolean; r?: number; opacity?: number; mono?: boolean } = {}) {
  const g = new THREE.Group();
  const body = M.block(w, h, d, color, [0, 0, 0], { r: o.r ?? 0.06, opacity: o.opacity });
  g.add(body);
  const th = o.size ?? Math.min(0.3, h * 0.5);
  let cur = color;
  const front = M.faceText(label, 1, 'z', { size: 40, weight: 700, color: textOn(color), height: th, mono: o.mono });
  const side = o.side ? M.faceText(label, 1, 'x', { size: 40, weight: 700, color: textOn(color), height: th, mono: o.mono }) : null;
  const top = o.top ? M.flatText(label, 1, { size: 40, weight: 800, color: textOn(color), height: Math.min(th * 1.2, d * 0.4), angle: 0, mono: o.mono }) : null;
  const place = () => {
    fitText(front, w - 0.24);
    front.position.set(o.left ? -w / 2 + 0.16 + front.scale.x / 2 : 0, h / 2, d / 2 + 0.004);
    if (side) { fitText(side, d - 0.24); side.position.set(w / 2 + 0.004, h / 2, 0); }
    if (top) { fitText(top.text, w - 0.2); top.position.set(0, h + 0.004, 0); }
  };
  front.visible = o.face !== false;
  g.add(front); if (side) g.add(side); if (top) g.add(top);
  place();
  const set = (text: string, c?: string) => {
    if (c) { cur = c; (body.material as THREE.MeshStandardMaterial).color.set(c); }
    front.set(text, { color: textOn(cur) }); side?.set(text, { color: textOn(cur) }); top?.text.set(text, { color: textOn(cur) });
    place();
  };
  return { obj: g, parts: { body, front, side, set } };
}

/** four see-through walls with a solid rim: a sandbox, a VM or a container */
export function walls(w: number, d: number, h: number, color: string, o: { opacity?: number; t?: number; label?: string; labelSize?: number } = {}) {
  const g = new THREE.Group();
  const t = o.t ?? 0.07, op = o.opacity ?? 0.2;
  const panels: THREE.Mesh[] = [];
  const mk = (ww: number, dd: number, x: number, z: number) => {
    const m = M.rbox(ww, h, dd, color, { r: 0.02, opacity: op, edgeOpacity: 0.55 });
    m.position.set(x, h / 2, z); m.castShadow = false; m.receiveShadow = false;
    g.add(m); panels.push(m);
  };
  mk(w, t, 0, -d / 2); mk(w, t, 0, d / 2); mk(t, d - t, -w / 2, 0); mk(t, d - t, w / 2, 0);
  const rimH = 0.07;
  const rim = (ww: number, dd: number, x: number, z: number) => { const m = M.block(ww, rimH, dd, color, [x, h, z], { r: 0.02, edges: false }); m.castShadow = false; g.add(m); };
  rim(w + t, t + 0.04, 0, -d / 2); rim(w + t, t + 0.04, 0, d / 2); rim(t + 0.04, d, -w / 2, 0); rim(t + 0.04, d, w / 2, 0);
  if (o.label) {
    const ls = o.labelSize ?? 0.24;
    const tp = M.faceText(o.label, 1, 'z', { size: 40, weight: 800, color: PAL.dark ? '#E9EEEC' : '#1D2321', height: ls });
    fitText(tp, w - 0.3);
    tp.position.set(-w / 2 + 0.18 + tp.scale.x / 2, h - 0.04 - ls * 0.75, d / 2 + 0.05);
    g.add(tp);
  }
  return { obj: g, parts: { panels } };
}

/* ---------------- small props ---------------- */
export function cameraModel() {
  const g = new THREE.Group();
  g.add(M.block(1.0, 0.62, 0.55, '#3A4240', [0, 0, 0], { r: 0.08 }));
  g.add(M.block(0.3, 0.12, 0.3, '#3A4240', [-0.28, 0.62, 0], { r: 0.03 }));
  const lens = M.cyl(0.22, 0.24, 0.22, PAL.metal, { metal: 0.6, rough: 0.3, edges: true });
  lens.rotation.x = Math.PI / 2; lens.position.set(0.08, 0.31, 0.36); g.add(lens);
  const glass = M.cyl(0.15, 0.15, 0.05, PAL.screen, { metal: 0.3, rough: 0.2 });
  glass.rotation.x = Math.PI / 2; glass.position.set(0.08, 0.31, 0.48); g.add(glass);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), mat(PAL.danger, { emissive: PAL.danger, ei: 0.2 }));
  led.position.set(0.38, 0.5, 0.28); g.add(led);
  return { obj: g, parts: { led } };
}
export function pinModel(color = PAL.danger) {
  const g = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 24), mat(color));
  cone.rotation.x = Math.PI; cone.position.y = 0.35; cone.castShadow = true; g.add(cone);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16), mat(color));
  ball.position.y = 0.85; ball.castShadow = true; g.add(ball);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), mat(PAL.paper));
  dot.position.set(0.12, 0.9, 0.22); g.add(dot);
  return { obj: g, parts: {} };
}
export function printerModel() {
  const g = new THREE.Group();
  g.add(M.block(1.3, 0.55, 0.9, PAL.paper2, [0, 0, 0], { r: 0.08 }));
  g.add(M.block(1.0, 0.05, 0.5, PAL.slabSide, [0, 0.55, -0.1], { r: 0.02 }));
  const sheet = M.block(0.8, 0.5, 0.03, PAL.paper, [0, 0.55, -0.28], { r: 0.01 });
  g.add(sheet);
  g.add(M.block(0.9, 0.04, 0.3, PAL.paper, [0, 0.2, 0.5], { r: 0.01 }));
  return { obj: g, parts: {} };
}
export function dbModel(color = PAL.p4) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const c = M.cyl(0.5, 0.5, 0.3, color, { edges: true }); c.position.y = 0.15 + i * 0.34; g.add(c); }
  return { obj: g, parts: {} };
}
export function serverTower(label = '', color = '#4E5A56') {
  const g = new THREE.Group();
  g.add(M.block(1.1, 1.9, 1.3, color, [0, 0, 0], { r: 0.06 }));
  for (let i = 0; i < 4; i++) g.add(M.block(0.9, 0.06, 0.02, '#9AA5A0', [0, 0.35 + i * 0.3, 0.66], { edges: false }));
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), mat(PAL.ok, { emissive: PAL.ok, ei: 0.4 }));
  led.position.set(0.38, 1.65, 0.66); g.add(led);
  if (label) { const t = M.faceText(label, 1, 'x', { size: 40, weight: 700, color: '#FFFFFF', height: 0.22 }); fitText(t, 1.1); t.position.set(0.554, 1.2, 0); g.add(t); }
  return { obj: g, parts: {} };
}
export function mouseModel() {
  const g = new THREE.Group();
  g.add(M.block(0.42, 0.16, 0.62, PAL.dark ? '#3A4240' : '#E6E3DC', [0, 0, 0], { r: 0.08 }));
  const btn = M.block(0.18, 0.04, 0.24, PAL.paper, [-0.1, 0.16, -0.15], { r: 0.02 });
  g.add(btn);
  return { obj: g, parts: { btn } };
}
export function lensModel() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.09, 12, 40), mat(PAL.accent));
  ring.position.y = 1.0; ring.castShadow = true; g.add(ring);
  const glassMat = new THREE.MeshStandardMaterial({ color: PAL.screen, transparent: true, opacity: 0.3, roughness: 0.2 });
  glassMat.userData.baseOpacity = 0.3;
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), glassMat);
  glass.position.y = 1.0; g.add(glass);
  const handle = M.block(0.14, 0.7, 0.14, PAL.chip, [0, 0, 0], { r: 0.04 });
  handle.position.set(0.55, 0.38, 0); handle.rotation.z = 0.7; g.add(handle);
  g.rotation.y = Math.PI / 4;
  return { obj: g, parts: {} };
}
/** a vertical gauge: a socket, a fill bar (0..1) and an optional red limit line */
export function meter(H: number, color: string, o: { limit?: number; label?: string } = {}) {
  const g = new THREE.Group();
  g.add(M.block(0.5, 0.12, 0.5, PAL.slabSide, [0, 0, 0], { r: 0.03 }));
  const tubeMat = new THREE.MeshStandardMaterial({ color: PAL.paper, transparent: true, opacity: 0.35 });
  tubeMat.userData.baseOpacity = 0.35;
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.34, H, 0.34), tubeMat);
  shell.position.y = 0.12 + H / 2; g.add(shell);
  const fillG = new THREE.Group(); fillG.position.y = 0.12; g.add(fillG);
  const fill = M.block(0.28, 1, 0.28, color, [0, 0, 0], { r: 0.02, edges: false });
  fillG.add(fill);
  let lim: THREE.Mesh | null = null;
  if (o.limit != null) { lim = M.block(0.5, 0.04, 0.5, PAL.danger, [0, 0.12 + H * o.limit, 0], { edges: false }); g.add(lim); }
  if (o.label) { const t = M.faceText(o.label, 1, 'z', { size: 34, weight: 700, color: PAL.dark ? '#DDE5E1' : '#2C302E', height: 0.17 }); t.position.set(0, 0.06, 0.256); g.add(t); }
  const set = (k: number, c?: string) => { fillG.scale.y = Math.max(0.001, k * H); if (c) (fill.material as THREE.MeshStandardMaterial).color.set(c); };
  set(0);
  return { obj: g, parts: { set, H } };
}

/* ---------------- placement helpers ---------------- */
/** point above an actor's bounding box (ctx.send caps actor routes at y = 3, so tall scenes use this) */
export function above(a: Actor, dy = 0.3): V3 { const t = a.top(); return [t[0], t[1] + dy, t[2]]; }
export function lerp3(a: V3, b: V3, k: number): V3 { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }

/* ---------------- animation helpers ---------------- */
/** a stamp tag (✓ / ✕) that disappears after ms */
export async function stamp(ctx: StepCtx, at: V3 | Actor, ok: boolean, text?: string, ms = 900, dy?: number) {
  const t = ctx.tag(text ?? (ok ? '✓ allowed' : '✕ denied'), at, { cls: ok ? 'ok' : 'bad', dy });
  await ctx.wait(ms);
  t.remove();
}
/** send a red packet that is stopped at `stop`, flashes and vanishes */
export async function blocked(ctx: StepCtx, route: (V3 | Actor)[], o: { label?: string; text?: string; color?: string; speed?: number; size?: number; ms?: number } = {}) {
  const pk = await ctx.send(route, { color: o.color ?? PAL.danger, label: o.label, speed: o.speed ?? 70, size: o.size, keep: true });
  const p = pk.obj.position;
  const t = ctx.tag(o.text ?? '✕ blocked', [p.x, p.y + 0.9, p.z], { cls: 'bad' });
  pk.tint(PAL.danger);
  await pk.pulse(2, 0.25);
  await ctx.wait(o.ms ?? 450);
  pk.obj.removeFromParent(); t.remove();
}
/** shake an actor sideways (an error / refusal) */
export async function shake(ctx: StepCtx, a: Actor, times = 3, amp = 0.12) {
  const p = a.obj.position.clone();
  await ctx.tween(110 * times * 2, k => { a.obj.position.x = p.x + Math.sin(k * Math.PI * 2 * times) * amp; a.obj.position.z = p.z - Math.sin(k * Math.PI * 2 * times) * amp; }, k => k);
  a.obj.position.copy(p);
}
/** grow an actor from nothing (appear) */
export async function popIn(a: Actor, ms = 420) {
  a.show(true);
  const s = a.base.s.clone();
  a.obj.scale.set(s.x * 0.01, s.y * 0.01, s.z * 0.01);
  await a.scaleTo(1, ms);
}
/** relabel one of the computer() process cards (w 2.3, h 2.5) with smaller text */
export function relabelCard(card: Actor, text: string, color: string) {
  const tx = (card.parts as any).label as TextPlane;
  card.tint(color);
  tx.set(text, { color: textOn(color) });
  tx.scale.multiplyScalar(0.3 / tx.scale.y); fitText(tx, 2.0);
  tx.position.set(-2.3 / 2 + 0.18 + tx.scale.x / 2, 2.5 - 0.36, 0.22 / 2 + 0.003);
}
/** animate a M.gate() bar open (1) or closed (0) */
export async function swing(ctx: StepCtx, gate: Actor, to: number, ms = 320) {
  const from: number = gate.obj.userData.open ?? 0;
  await ctx.tween(ms, k => (gate.parts as any).setOpen(from + (to - from) * k));
  gate.obj.userData.open = to;
}
export function resetGate(b: SceneBuilder, gate: Actor) {
  b.onReset(() => { (gate.parts as any).setOpen(0); gate.obj.userData.open = 0; });
}
