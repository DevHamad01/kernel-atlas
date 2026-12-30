/* =========================================================
   Concurrency kit: shared variables, zones, dynamic arrows
   and small helpers used by the Concurrency module.
   ========================================================= */
import * as THREE from 'three';
import type { Actor, StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL, textOn } from '@/engine/materials';

const ink = () => (PAL.dark ? '#DDE5E1' : '#2C302E');

/** a named shared variable: a pedestal with its name on the front and a value cube on top */
export function variable(name: string, value: string, o: { w?: number; color?: string } = {}) {
  const g = new THREE.Group();
  const w = o.w ?? 1.8;
  g.add(M.block(w, 0.4, w * 0.85, PAL.slabSide, [0, 0, 0], { r: 0.06 }));
  const nm = M.faceText(name, 1, 'z', { size: 34, weight: 700, color: ink(), height: 0.22 });
  nm.position.set(0, 0.2, w * 0.425 + 0.004); g.add(nm);
  const base = o.color ?? PAL.paper;
  const tok = M.token(value, base, { size: w * 0.62, h: w * 0.48 });
  tok.obj.position.y = 0.4; g.add(tok.obj);
  const bodyMat = tok.parts.body.material as THREE.MeshStandardMaterial;
  let cur = value;
  const set = (v: string, color?: string) => {
    cur = v;
    const c = color ?? base;
    bodyMat.color.set(c);
    tok.parts.top.set(v, { color: textOn(c) });
    tok.parts.front.set(v, { color: textOn(c) });
  };
  const reset = () => set(value);
  const topY = 0.4 + w * 0.48;
  return { obj: g, parts: { set, reset, get: () => cur, topY } };
}

/** coloured outline on the ground marking a region (critical section, safe zone) */
export function zone(w: number, d: number, color: string, label = '') {
  const g = new THREE.Group();
  const t = 0.14, h = 0.06;
  g.add(M.block(w, h, t, color, [0, 0, -d / 2], { edges: false }));
  g.add(M.block(w, h, t, color, [0, 0, d / 2], { edges: false }));
  g.add(M.block(t, h, d, color, [-w / 2, 0, 0], { edges: false }));
  g.add(M.block(t, h, d, color, [w / 2, 0, 0], { edges: false }));
  if (label) {
    const l = M.flatText(label, 1, { size: 36, weight: 800, color, height: 0.3, angle: 0 });
    // on the back edge, where it never collides with platform labels on the front faces
    l.position.set(-w / 2 + 0.3 + l.text.scale.x / 2, 0.03, -d / 2 + 0.36);
    g.add(l);
  }
  return { obj: g, parts: {} };
}

/** instantly put an actor somewhere (default: its home) */
export function snap(a: Actor, p?: V3) {
  if (p) a.obj.position.set(...p); else a.obj.position.copy(a.base.p);
  a.obj.rotation.copy(a.base.r);
}

/** a spawned arrow between two ground points (trimmed so it does not enter the objects) */
export function arrowFX(ctx: StepCtx, from: V3, to: V3, o: { color?: string; y?: number; trim?: number; trimEnd?: number; r?: number; bend?: number } = {}) {
  const y = o.y ?? 0.7, ta = o.trim ?? 0.9, tb = o.trimEnd ?? ta;
  const dx = to[0] - from[0], dz = to[2] - from[2], L = Math.hypot(dx, dz) || 1;
  const ux = dx / L, uz = dz / L;
  const s: V3 = [from[0] + ux * ta, y, from[2] + uz * ta], e: V3 = [to[0] - ux * tb, y, to[2] - uz * tb];
  const bend = o.bend ?? 0;
  const pts: V3[] = bend ? [s, [(s[0] + e[0]) / 2 - uz * bend, y + Math.abs(bend) * 0.3, (s[2] + e[2]) / 2 + ux * bend], e] : [s, e];
  const a = ctx.spawn(M.arrow(pts, { color: o.color ?? PAL.accent2, r: o.r ?? 0.07, head: 0.32, curved: !!bend }), [0, 0, 0]);
  a.setFade(0);
  void a.fade(1, 300);
  return a;
}
/** remove a spawned helper object now */
export function drop(a: Actor | null | undefined) { a?.obj.removeFromParent(); }
