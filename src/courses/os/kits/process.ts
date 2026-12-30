/* =========================================================
   Process kit (module 02): helpers for screen-aligned layout,
   steady widget beats, and a "process box" model (a platform
   holding the process's address space: code, data, heap, free,
   stack) that can grow its heap/stack, slide a segment out,
   recolour itself (exec) and rename itself.
   ========================================================= */
import * as THREE from 'three';
import type { StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL, shade, textOn, type TextPlane } from '@/engine/materials';

/** place by screen axes: u → right on screen, w → down (towards the viewer) */
export const sp = (u: number, w: number, y = 0): V3 => [(u + w) / Math.SQRT2, y, (w - u) / Math.SQRT2];

/** world position of any object (optionally lifted) */
export function wpos(obj: THREE.Object3D, dy = 0): V3 {
  const p = new THREE.Vector3(); obj.getWorldPosition(p); return [p.x, p.y + dy, p.z];
}

/** fire-and-forget an animation promise without unhandled-rejection noise */
export function bg(p: Promise<unknown>) { p.catch(() => undefined); }

/**
 * Keep a cycling widget on a given item: emits ctx.beat(i) now and keeps
 * re-emitting it so the panel's automatic fallback beat never takes over.
 */
export function beatKeeper(ctx: StepCtx) {
  let cur = 0, acc = 0;
  ctx.every(dt => { acc += dt; if (acc > 1100) { acc = 0; ctx.beat(cur); } });
  return (i: number) => { cur = i; acc = 0; ctx.beat(i); };
}

/* ---------- process box: platform + address space ---------- */
const FREE = () => (PAL.dark ? '#2E3532' : '#F4F2ED');
export function procBox(name: string, color: string, o: { w?: number; d?: number } = {}) {
  const W = o.w ?? 3.2, D = o.d ?? 2.6;
  const g = new THREE.Group();
  const plat = M.platform(W, D, {});
  g.add(plat.obj);
  const segColors = (c: string) => [shade(c, -0.18), shade(c, -0.06), shade(c, 0.12), FREE(), shade(c, 0.26)];
  const defs = [
    { label: 'code', h: 0.55 }, { label: 'data', h: 0.4 }, { label: 'heap ↑', h: 0.6 }, { label: 'free', h: 0.75 }, { label: 'stack ↓', h: 0.55 }
  ];
  const cols = segColors(color);
  const st = M.segmentStack(defs.map((d, i) => ({ ...d, color: cols[i] })), { w: W - 0.9, d: D - 0.9, gap: 0.05 });
  st.obj.position.y = 0.32;
  g.add(st.obj);
  const segs = st.parts.segs as { mesh: THREE.Mesh; label: TextPlane; y: number; h: number }[];
  const nameT = M.faceText(name, 1, 'z', { size: 30, weight: 700, color: PAL.dark ? '#DDE5E1' : '#2C302E', height: 0.2 });
  const placeName = () => nameT.position.set(-W / 2 + 0.22 + nameT.scale.x / 2, 0.16, D / 2 + 0.004);
  placeName();
  g.add(nameT);
  const frontZ = (D - 0.9) / 2 + 0.004;

  const setName = (n: string) => { nameT.set(n); placeName(); };
  const recolor = (c: string) => {
    const cs = segColors(c);
    segs.forEach((s, i) => {
      if (i === 3) return;
      (s.mesh.material as THREE.MeshStandardMaterial).color.set(cs[i]);
      s.label.set(s.label.text, { color: textOn(cs[i]) });
    });
  };
  /** grow the heap up by dh and the stack down by ds (eats the free gap) */
  const grow = (dh: number, ds: number) => {
    const heap = segs[2], free = segs[3], stack = segs[4];
    heap.mesh.scale.y = (heap.h + dh) / heap.h; heap.mesh.position.y = heap.y + (heap.h + dh) / 2;
    stack.mesh.scale.y = (stack.h + ds) / stack.h; stack.mesh.position.y = stack.y + stack.h - (stack.h + ds) / 2;
    const fh = Math.max(0.02, free.h - dh - ds);
    free.mesh.scale.y = fh / free.h; free.mesh.position.y = free.y + dh + fh / 2;
    free.label.visible = fh > 0.3;
  };
  /** slide segment i out towards the viewer (k = 0..1) */
  const slide = (i: number, k: number) => {
    segs[i].mesh.position.z = k * 0.6;
    segs[i].label.position.z = frontZ + k * 0.6;
  };
  const restore = () => { grow(0, 0); segs.forEach((_, i) => slide(i, 0)); recolor(color); setName(name); };
  /** world-local y of a segment's middle (add the actor's y) */
  const segY = (i: number) => 0.32 + segs[i].y + segs[i].h / 2;
  return { obj: g, parts: { segs, setName, recolor, grow, slide, restore, segY, plat } };
}
