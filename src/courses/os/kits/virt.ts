/* =========================================================
   Virtualization kit: labelled stack slabs (hardware,
   hypervisor, host kernel), terraced stacks that keep a strip
   of every lower tier visible, and boxes for virtual machines
   and containers (see-through walls + guest kernel + app).
   Used by modules 09 and 10.
   ========================================================= */
import * as THREE from 'three';
import type { SceneBuilder, Actor, StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL, mat } from '@/engine/materials';
import { labelBlock, walls } from './security';

export const HW = '#5E6B67';
export const HYP = '#2E5F59';

/** a labelled slab actor (one layer of a software / hardware stack) */
export function slab(b: SceneBuilder, id: string, label: string, at: V3, w: number, d: number, color: string, desc: string, o: { h?: number; size?: number; name?: string; hidden?: boolean } = {}) {
  return b.add(id, labelBlock(w, o.h ?? 0.55, d, color, label, { left: true, size: o.size ?? 0.26 }), { at, name: o.name ?? label, desc, hidden: o.hidden });
}

/** hardware slab with CPU / RAM / disk tokens on top */
export function hardware(b: SceneBuilder, id: string, at: V3, w: number, d: number, o: { label?: string; items?: string[] } = {}) {
  const hw = slab(b, id, o.label ?? 'Hardware', at, w, d, HW, 'The physical machine: CPU cores, RAM, disk, network card.');
  const items = (o.items ?? ['CPU', 'RAM', 'Disk']).map((t, i, arr) => {
    const x = at[0] - w / 2 + (w / (arr.length + 1)) * (i + 1);
    return b.add(`${id}:${i}`, M.token(t, PAL.paper, { size: 0.8, h: 0.34 }), { at: [x, at[1] + 0.55, at[2] - 0.2], name: t, desc: 'Real hardware, shared by everything above it.' });
  });
  return { hw, items };
}

/* ---------------- terraced stacks ---------------- */
export interface Tier { id: string; label: string; color: string; desc: string; h?: number; name?: string; w?: number }
export interface TierInfo { a: Actor; y: number; top: number; z: number; w: number; d: number; x: number; strip: number }
/**
 * A stack of slabs, bottom first. Each tier is `step` shallower than the
 * one below and pushed back, so a front strip of every lower tier stays
 * visible (room for tokens). `strip` is the z of that strip's centre.
 */
export function terrace(b: SceneBuilder, at: V3, w: number, d: number, tiers: Tier[], o: { step?: number; size?: number; hidden?: boolean } = {}) {
  const step = o.step ?? 1.1;
  let y = at[1];
  const out: TierInfo[] = tiers.map((t, i) => {
    const dd = d - i * step, z = at[2] - (i * step) / 2, h = t.h ?? 0.55, ww = t.w ?? w;
    const a = b.add(t.id, labelBlock(ww, h, dd, t.color, t.label, { left: true, size: o.size ?? Math.min(0.36, h * 0.62) }), { at: [at[0], y, z], name: t.name ?? t.label, desc: t.desc, hidden: o.hidden });
    const info: TierInfo = { a, y, top: y + h, z, w: ww, d: dd, x: at[0], strip: z + dd / 2 - step / 2 };
    y += h;
    return info;
  });
  return { tiers: out, step };
}

/** labelled tokens in a row along x, standing on a tier's front strip */
export function stripTokens(b: SceneBuilder, id: string, t: TierInfo, labels: string[], o: { color?: string | ((i: number) => string); size?: number; h?: number; desc?: string | ((i: number) => string); name?: (i: number) => string; span?: number } = {}) {
  const span = o.span ?? t.w;
  return labels.map((l, i) => {
    const x = t.x - span / 2 + (span / (labels.length + 1)) * (i + 1);
    const color = typeof o.color === 'function' ? o.color(i) : (o.color ?? PAL.paper);
    const desc = typeof o.desc === 'function' ? o.desc(i) : (o.desc ?? 'Real hardware, shared by everything above it.');
    return b.add(`${id}${i}`, M.token(l, color, { size: o.size ?? 0.78, h: o.h ?? 0.34 }), { at: [x, t.top, t.strip], name: o.name ? o.name(i) : l, desc });
  });
}

/* ---------------- VM / container boxes ---------------- */
export interface Box { box: Actor; k: Actor | null; libs: Actor | null; app: Actor; at: V3; topY: number }
/**
 * A virtual machine (kernel = guest OS name) or a container (kernel = null):
 * see-through walls, a guest kernel slab (or a thin libs slab) and an app token.
 */
export function vmBox(b: SceneBuilder, id: string, at: V3, o: { label: string; color: string; kernel?: string | null; app?: string; w?: number; d?: number; h?: number; desc?: string; hidden?: boolean; appColor?: string }): Box {
  const w = o.w ?? 2.6, d = o.d ?? 2.4, isVM = o.kernel !== null && o.kernel !== undefined;
  const h = o.h ?? (isVM ? 1.9 : 1.35);
  const H = { hidden: o.hidden };
  const box = b.add(id, walls(w, d, h, o.color, { label: o.label, opacity: 0.16, labelSize: 0.3 }), { at, name: o.label, desc: o.desc ?? (isVM ? 'A virtual machine: a whole pretend computer with its own OS kernel.' : 'A container: isolated processes that share the host kernel.'), ...H });
  let k: Actor | null = null, libs: Actor | null = null, y = at[1] + 0.02;
  if (isVM) {
    k = b.add(id + ':k', labelBlock(w - 0.45, 0.45, d - 0.45, o.color, o.kernel!, { size: 0.22 }), { at: [at[0], y, at[2]], name: `Guest kernel (${o.kernel})`, desc: 'The VM’s own operating system kernel. It believes it owns the hardware.', ...H });
    y += 0.45;
  } else {
    k = null;
    libs = b.add(id + ':libs', labelBlock(w - 0.45, 0.24, d - 0.45, PAL.paper2, 'libs + files', { size: 0.15 }), { at: [at[0], y, at[2]], name: 'Container image', desc: 'The app’s own libraries and files. No kernel inside.', ...H });
    y += 0.24;
  }
  const app = b.add(id + ':app', M.token(o.app ?? 'app', o.appColor ?? (isVM ? PAL.paper : o.color), { size: 0.95, h: 0.55 }), { at: [at[0], y, at[2] + 0.15], name: `App: ${o.app ?? 'app'}`, desc: isVM ? 'A program running inside the VM.' : 'The containerised app: a normal process on the host.', ...H });
  return { box, k, libs, app, at, topY: y + 0.55 };
}
/** every actor id that belongs to a vmBox */
export const boxIds = (id: string, vm = true) => [id, vm ? id + ':k' : id + ':libs', id + ':app'];
/** show / hide all the parts of a box */
export function showBox(b: SceneBuilder | StepCtx, id: string, v: boolean) {
  const get = (x: string) => ('get' in b ? b.get(x) : b.actor(x));
  [id, id + ':k', id + ':libs', id + ':app'].forEach(x => get(x)?.show(v));
}

/* ---------------- small props ---------------- */
/** a balloon on a string (the balloon driver inside a guest) */
export function balloon(color = PAL.danger) {
  const g = new THREE.Group();
  const ball = new THREE.Group(); ball.position.y = 0.55; g.add(ball);
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.42, 28, 20), mat(color, { rough: 0.35 }));
  m.scale.y = 1.15; m.castShadow = true; ball.add(m);
  const knot = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.12, 12), mat(color));
  knot.position.y = -0.5; knot.rotation.x = Math.PI; ball.add(knot);
  const str = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 6), mat(PAL.muted));
  str.position.y = 0.3; g.add(str);
  const setSize = (k: number) => { ball.scale.setScalar(Math.max(0.05, k)); ball.position.y = 0.1 + 0.45 * Math.max(0.2, k); };
  setSize(0.4);
  return { obj: g, parts: { setSize } };
}
/** a small stopwatch-style readout plate (text on its front) */
export function readout(text: string, color = PAL.paper, w = 1.6) {
  return labelBlock(w, 0.5, 0.5, color, text, { size: 0.24 });
}

/* ---------------- animation helpers ---------------- */
/** tint a list of tokens and restore later */
export function tintAll(list: Actor[], color: string) { list.forEach(t => t.tint(color)); }
/** grow an actor up from a flat sliver (a slab "booting") */
export async function growUp(ctx: StepCtx, a: Actor, ms: number) {
  a.show(true);
  const s = a.base.s;
  a.obj.scale.set(s.x, 0.01, s.z);
  await ctx.tween(ms, k => a.obj.scale.set(s.x, Math.max(0.01, k) * s.y, s.z), k => k);
}
