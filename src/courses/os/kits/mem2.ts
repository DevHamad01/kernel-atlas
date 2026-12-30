/* =========================================================
   Memory kit, part 2: labelled slabs (registers, address
   pieces), a contiguous memory bar, address-space growth,
   bar charts and an annotated page-replacement replay.
   ========================================================= */
import * as THREE from 'three';
import type { SceneBuilder, Actor, StepCtx, TagHandle } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL, textOn, type TextPlane } from '@/engine/materials';
import { replace, type PageAlgo } from '@/sims/paging';
import { pcolor } from './common';
import { ram, pageTable } from './memory';

export const ink = () => (PAL.dark ? '#DDE5E1' : '#2C302E');
export const holeColor = () => (PAL.dark ? '#2E3532' : '#F4F2ED');

/** shrink a text plane so it is never wider than maxW */
export function fit(t: TextPlane, maxW: number) { if (t.scale.x > maxW) t.scale.multiplyScalar(maxW / t.scale.x); }

/** a labelled block: text on top (reads along x), optional caption on the front face */
export function slab(text: string, w: number, color: string, o: { h?: number; d?: number; front?: string; mono?: boolean; th?: number } = {}) {
  const g = new THREE.Group();
  const h = o.h ?? 0.45, d = o.d ?? 1.0;
  const body = M.block(w, h, d, color, [0, 0, 0], { r: 0.05 });
  g.add(body);
  const top = M.flatText(text, 1, { size: 50, weight: 800, color: textOn(color), height: o.th ?? Math.min(0.34, d * 0.34), angle: 0, mono: o.mono });
  top.position.y = h + 0.004; g.add(top);
  fit(top.text, w * 0.86);
  let front: TextPlane | null = null;
  if (o.front !== undefined) {
    front = M.faceText(o.front, 1, 'z', { size: 30, weight: 700, color: textOn(color), height: Math.min(0.2, h * 0.5) });
    front.position.set(0, h / 2, d / 2 + 0.004); g.add(front); fit(front, w * 0.9);
  }
  const m = body.material as THREE.MeshStandardMaterial;
  let cur = color;
  const set = (t: string, c?: string, f?: string) => {
    if (c) { cur = c; m.color.set(c); }
    top.text.set(t, { color: textOn(cur) }); fit(top.text, w * 0.86);
    if (front && (f !== undefined || c)) { front.set(f ?? front.text, { color: textOn(cur) }); fit(front, w * 0.9); }
  };
  return { obj: g, parts: { body, set, w, h, d, get: () => top.text.text } };
}
export type Slab = ReturnType<typeof slab>;

/* =====================================================
   Contiguous physical memory: one bar of variable blocks
   ===================================================== */
export interface BarSeg { id: string; label: string; size: number; color?: string; hole?: boolean; name?: string; desc?: string; note?: string }
export function memBar(b: SceneBuilder, id: string, segs: BarSeg[], at: V3, o: { unit: number; d?: number; label?: string; ends?: [string, string] }) {
  const total = segs.reduce((s, x) => s + x.size, 0);
  const W = total * o.unit, d = o.d ?? 1.4;
  const plat = b.add(id, M.platform(W + 1.0, d + 1.1, { label: o.label ?? 'Physical memory (RAM)' }), { at, name: 'Physical memory', desc: 'The real RAM chips, one long row of bytes numbered from 0.' });
  const x0 = at[0] - W / 2, zc = at[2] - 0.15, y0 = at[1] + 0.32;
  let acc = 0;
  const actors = segs.map(s => {
    const w = s.size * o.unit;
    const m = slab(s.label, w - 0.05, s.hole ? holeColor() : s.color!, { h: s.hole ? 0.16 : 0.5, d, front: s.hole ? undefined : s.note, th: 0.3 });
    const a = b.add(s.id, m, { at: [x0 + (acc + s.size / 2) * o.unit, y0, zc], name: s.name ?? s.label, desc: s.desc ?? '' });
    acc += s.size;
    return a;
  });
  if (o.ends) {
    b.tag(o.ends[0], [x0, y0 + 0.1, zc + d / 2 + 0.45], { cls: 'soft mono' });
    b.tag(o.ends[1], [x0 + W, y0 + 0.1, zc + d / 2 + 0.45], { cls: 'soft mono' });
  }
  const xAt = (addr: number) => x0 + addr * o.unit;
  /** point above the bar at an address */
  const above = (addr: number, y = 0.55): V3 => [xAt(addr), y0 + y, zc];
  return { plat, segs: actors, xAt, above, x0, W, y0, zc, d };
}

/* =====================================================
   Address space growth (heap up, stack down) + highlight
   ===================================================== */
type Seg = { mesh: THREE.Mesh; label: TextPlane; y: number; h: number };
export function spaceAnim(b: SceneBuilder, as: Actor) {
  const segs = as.parts.segs as Seg[];
  const base = segs.map(s => ({ py: s.mesh.position.y, ly: s.label.position.y }));
  const hi = (i: number, on: boolean) => {
    const m = segs[i].mesh.material as THREE.MeshStandardMaterial;
    m.emissive.set(on ? PAL.accent2 : '#000000'); m.emissiveIntensity = on ? 0.45 : 1;
  };
  const grow = (gh: number, gs: number) => {
    const heap = segs[2], free = segs[3], stack = segs[4];
    heap.mesh.scale.y = (heap.h + gh) / heap.h; heap.mesh.position.y = heap.y + (heap.h + gh) / 2;
    heap.label.position.y = heap.y + (heap.h + gh) / 2;
    stack.mesh.scale.y = (stack.h + gs) / stack.h; stack.mesh.position.y = stack.y - gs + (stack.h + gs) / 2;
    stack.label.position.y = stack.y - gs + (stack.h + gs) / 2;
    const fh = Math.max(0.02, free.h - gh - gs);
    free.mesh.scale.y = fh / free.h; free.mesh.position.y = free.y + gh + fh / 2;
    free.label.position.y = free.y + gh + fh / 2;
    free.label.visible = fh > 0.3;
  };
  b.onReset(() => segs.forEach((s, i) => { s.mesh.scale.y = 1; s.mesh.position.y = base[i].py; s.label.position.y = base[i].ly; s.label.visible = true; hi(i, false); }));
  /** world point at the right edge of segment i (for pointer tags) */
  const side = (i: number): V3 => {
    const s = segs[i], k = as.obj.scale.x, p = as.obj.position;
    return [p.x + 1.45 * k + 0.2, p.y + (0.32 + s.y + s.h / 2) * k, p.z + 0.2];
  };
  return { segs, hi, grow, side };
}

/* =====================================================
   Simple bar chart on a platform (thrashing curve, results)
   ===================================================== */
export function barChart(b: SceneBuilder, id: string, at: V3, n: number, o: { label: string; name: string; desc: string; maxH?: number; bw?: number; gap?: number; names?: string[]; colors?: (i: number) => string; barDesc?: (i: number) => string }) {
  const bw = o.bw ?? 0.6, gap = o.gap ?? 0.85, maxH = o.maxH ?? 3;
  const W = n * gap + 0.8;
  const plat = b.add(id, M.platform(W, 2.4, { label: o.label }), { at, name: o.name, desc: o.desc });
  const y0 = at[1] + 0.32;
  const bars = Array.from({ length: n }, (_, i) => {
    const x = at[0] - W / 2 + 0.4 + gap * (i + 0.5);
    const color = o.colors ? o.colors(i) : PAL.accent2;
    const mesh = M.block(bw, 1, 0.9, color, [0, 0, 0], { r: 0.03 });
    const g = new THREE.Group(); g.add(mesh);
    const a = b.add(`${id}:${i}`, { obj: g }, { at: [x, y0, at[2] - 0.3], name: o.names?.[i] ?? `Bar ${i + 1}`, desc: o.barDesc?.(i) ?? o.desc });
    if (o.names) {
      const t = M.flatText(o.names[i], 1, { size: 40, weight: 800, color: ink(), height: 0.24, angle: 0 });
      t.position.set(x, y0 + 0.004, at[2] + 0.62); fit(t.text, gap * 0.95); b.deco(t);
    }
    return { a, g, mesh, x };
  });
  const set = (i: number, k: number, color?: string) => {
    const g = bars[i].g; g.scale.y = Math.max(0.001, k * maxH);
    if (color) (bars[i].mesh.material as THREE.MeshStandardMaterial).color.set(color);
  };
  const top = (i: number): V3 => [bars[i].x, y0 + bars[i].g.scale.y + 0.3, at[2] - 0.3];
  b.onReset(() => bars.forEach((_, i) => set(i, 0, o.colors ? o.colors(i) : PAL.accent2)));
  return { plat, bars, set, top };
}

/* =====================================================
   Page replacement: a compact scene (reference string in
   two rows, frames, disk) and a replay with "why" notes
   ===================================================== */
export function replKit(b: SceneBuilder, refs: number[], nf: number, o: { at?: V3 } = {}) {
  const at = o.at ?? [-1.0, 0, -3.4];
  const per = Math.ceil(refs.length / 2), w = 0.9, gap = 0.1;
  const L = per * w + (per - 1) * gap;
  const plat = M.platform(L + 1.0, 3.5, { label: 'Reference string: the pages the program touches, in order' });
  const cells: M.Cell[] = [];
  const local: V3[] = [];
  for (let r = 0; r < 2; r++) {
    const n = Math.min(per, refs.length - r * per);
    const row = M.cellRow(n, { w, h: 0.32, d: 0.95, gap, labels: refs.slice(r * per, r * per + n).map(String), color: PAL.paper, index: true, indexLabel: i => `#${r * per + i + 1}` });
    const z = -0.95 + r * 1.3;
    row.obj.position.set(0, Y0, z); plat.obj.add(row.obj);
    (row.parts.cells as M.Cell[]).forEach((c, i) => { cells.push(c); const p = row.parts.pos(i) as V3; local.push([p[0], Y0 + p[1], z]); });
  }
  const strip = b.add('refs', { obj: plat.obj, parts: { cells } }, { at, name: 'Reference string', desc: 'The order in which the program touches its pages. The same string is used for every algorithm.' });
  const refPos = (i: number): V3 => [at[0] + local[i][0], at[1] + local[i][1], at[2] + local[i][2]];
  const fat: V3 = [at[0] + 0.4, 0, at[2] + 4.9];
  const frames = ram(b, nf, fat, { id: 'frames', label: `Memory: ${nf} frames`, w: 1.5 });
  const dAt: V3 = [fat[0] - 5.4, 0, fat[2] - 0.6];
  const disk = b.add('swap', M.platform(2.8, 2.4, { label: 'Disk (swap)' }), { at: dAt, name: 'Disk', desc: 'Pages that are not in RAM live here. Every fault is a slow trip to it.' });
  const dc = M.cyl(0.75, 0.75, 0.85, PAL.dark ? '#7E8886' : '#C2C6C6', { edges: true, metal: 0.3 }); dc.position.y = Y0 + 0.42; disk.obj.add(dc);
  const diskP: V3 = [dAt[0], 1.5, dAt[2]];
  b.onReset(() => cells.forEach((c, j) => c.set(String(refs[j]), PAL.paper)));
  return { strip, cells, refPos, frames, disk, diskP };
}
const Y0 = 0.32;
export type ReplKit = ReturnType<typeof replKit>;

/** colour the reference string: done / current / future */
export function markRefs(k: ReplKit, refs: number[], i: number) {
  k.cells.forEach((cell, j) => cell.set(String(refs[j]), j < i ? PAL.accentSoft : j === i ? PAL.p2 : PAL.paper));
}

export async function replay(ctx: StepCtx, k: ReplKit, refs: number[], nf: number, algo: PageAlgo, o: { ms?: number; onCount?: (faults: number) => void } = {}) {
  const ms = o.ms ?? 460, speed = 40;
  const res = replace(refs, nf, algo);
  const fr = k.frames, diskP = k.diskP;
  const tags: TagHandle[] = Array.from({ length: nf }, (_, s) => { const p = fr.pos(s); const t = ctx.tag('', [p[0], p[1] + 0.8, p[2]], { cls: 'mono' }); t.obj.visible = false; return t; });
  const p1 = fr.pos(Math.floor(nf / 2));
  const counter = ctx.tag('faults <b>0</b> · hits <b>0</b>', [p1[0] - 0.4, 0.3, p1[2] + 2.5], { cls: 'big' });
  const count = () => counter.set(`faults <b>${faults}</b> · hits <b>${hits}</b>`);
  const loadedAt: number[] = [], usedAt: number[] = [], page: number[] = [];
  const note = (s: number, t: number) => {
    if (algo === 'FIFO') return `in for ${t - loadedAt[s]}`;
    if (algo === 'LRU') return t === usedAt[s] ? 'just used' : `idle ${t - usedAt[s]}`;
    const nx = refs.indexOf(page[s], t + 1);
    return nx < 0 ? 'never again' : `next in ${nx - t}`;
  };
  const why = (v: number, s: number, t: number) => {
    if (algo === 'FIFO') return `page <b>${v}</b>, in memory longest (${t - loadedAt[s]} steps)`;
    if (algo === 'LRU') return `page <b>${v}</b>, used least recently (${t - usedAt[s]} steps ago)`;
    const nx = refs.indexOf(v, t + 1);
    return nx < 0 ? `page <b>${v}</b>: it is never needed again` : `page <b>${v}</b>: needed furthest ahead (${nx - t} steps)`;
  };
  const refresh = (t: number) => tags.forEach((tg, s) => {
    if (page[s] == null) return;
    tg.obj.visible = true; tg.set(note(s, t)); tg.cls('bad', false);
  });
  let faults = 0, hits = 0;
  for (let i = 0; i < res.cols.length; i++) {
    const c = res.cols[i];
    markRefs(k, refs, i);
    ctx.beat(i);
    refresh(i);
    const rp = k.refPos(i);
    if (c.hit) {
      hits++; count();
      usedAt[c.slot] = i;
      ctx.caption(`Page <b>${c.pg}</b> is already in frame f${c.slot}: <b>hit</b>, no disk trip`);
      await ctx.send([up(rp, 0.3), mid(rp, fr.pos(c.slot), 2.2), fr.pos(c.slot)], { color: PAL.ok, speed });
      refresh(i);
      fr.cells[c.slot].set(String(c.pg), PAL.ok);
      await ctx.wait(ms);
      fr.cells[c.slot].set(String(c.pg), pcolor(c.pg));
    } else {
      faults++; count();
      o.onCount?.(faults);
      if (c.victim != null) {
        tags[c.slot].cls('bad', true);
        ctx.caption(`Page <b>${c.pg}</b> is missing: <b>page fault</b>. Memory is full, so ${algo} evicts ${why(c.victim, c.slot, i)}`);
        fr.cells[c.slot].set(String(c.victim), PAL.danger);
        await ctx.wait(ms * 2.6);
        tags[c.slot].obj.visible = false;
        const vp = fr.pos(c.slot);
        await ctx.send([vp, mid(vp, diskP, 2.2), diskP], { color: PAL.danger, label: String(c.victim), speed });
      } else {
        ctx.caption(`Page <b>${c.pg}</b> is missing: <b>page fault</b>. Frame f${c.slot} is still free, so use it`);
        await ctx.wait(ms);
      }
      fr.cells[c.slot].set('', PAL.slabTop);
      await ctx.send([diskP, mid(diskP, fr.pos(c.slot), 2.4), fr.pos(c.slot)], { color: pcolor(c.pg), label: String(c.pg), speed });
      fr.cells[c.slot].set(String(c.pg), pcolor(c.pg));
      page[c.slot] = c.pg; loadedAt[c.slot] = i; usedAt[c.slot] = i;
      refresh(i);
    }
    await ctx.wait(ms * 0.6);
  }
  ctx.caption(`${algo}: <b>${res.faults}</b> page faults out of ${refs.length} references`);
  return res;
}
const up = (p: V3, dy: number): V3 => [p[0], p[1] + dy, p[2]];
const mid = (a: V3, b: V3, y: number): V3 => [(a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2];

/* =====================================================
   Compact translation line: CPU → MMU (+TLB) → page table
   → RAM, laid out in an L so it frames large on screen
   ===================================================== */
export function xlate(b: SceneBuilder, o: { pt: string[][]; tlb: string[][]; frames?: number }) {
  const cpu = b.add('cpu', M.cpuChip({ size: 1.8 }), { at: [-6.8, 0, 0.4], name: 'CPU', desc: 'Runs the program. Every load or store comes out as a virtual address.' });
  const mmu = b.add('mmu', M.chip('MMU', PAL.accent2, { w: 2.0, d: 1.6 }), { at: [-3.6, 0, 0.4], name: 'MMU', desc: 'Memory Management Unit: translates virtual → physical on every access.' });
  const tlb = pageTable(b, 'tlb', o.tlb, [-3.6, 0, -2.8], { title: 'TLB (cache in the MMU)', cw: [1.0, 1.0], name: 'TLB' });
  const pt = pageTable(b, 'pt', o.pt, [0.5, 0, -0.1], { title: 'P1 page table (in RAM)', cw: [1.0, 1.0, 1.0], name: 'P1’s page table' });
  const mem = ram(b, o.frames ?? 8, [3.0, 0, 3.9], { label: 'RAM frames', w: 0.95 });
  b.arrow([[-5.7, 0.4, 0.4], [-4.75, 0.4, 0.4]], { color: PAL.accent2 });
  b.arrow([[-2.45, 0.4, 0.4], [-1.3, 0.4, 0.4]], { color: PAL.accent2 });
  return {
    cpu, mmu, tlb, pt, mem,
    /** animate one translation (TLB hit when tlbRow is given, otherwise a table walk) */
    async translate(ctx: StepCtx, va: { page: number; off: string; frame: number; tlbRow?: number; ptRow: number }) {
      ctx.caption(`CPU asks for virtual address <b>page ${va.page}, offset ${va.off}</b>`);
      await ctx.send([cpu, mmu], { label: `${va.page}|${va.off}`, color: PAL.p2, speed: 90, size: 0.75 });
      if (va.tlbRow != null) {
        await ctx.send([mmu, tlb.actor], { color: PAL.ok, speed: 70 });
        tlb.mark(va.tlbRow, PAL.ok);
        ctx.caption(`<b>TLB hit</b>: page ${va.page} → frame ${va.frame} was cached. No table walk`);
        await ctx.wait(900);
      } else {
        await ctx.send([mmu, tlb.actor], { color: PAL.danger, speed: 70 });
        ctx.caption(`<b>TLB miss</b>: page ${va.page} is not cached, so walk the page table in RAM`);
        await ctx.wait(500);
        await ctx.send([mmu, up(pt.cellWorld(va.ptRow, 0), 0.3)], { color: PAL.p2, speed: 90 });
        pt.mark(va.ptRow, PAL.ok);
        ctx.caption(`Page table: page ${va.page} → frame ${va.frame}. That cost an extra memory read`);
        await ctx.wait(900);
      }
      ctx.caption(`Physical address = <b>frame ${va.frame}</b> + offset ${va.off}`);
      const fp = mem.pos(va.frame);
      await ctx.send([mmu, mid(mmu.at(0.5), fp, 2.0), fp], { color: PAL.accent2, label: `f${va.frame}`, speed: 70, size: 0.7 });
      mem.cells[va.frame].set(`p${va.page}`, PAL.ok);
      await ctx.wait(700);
    }
  };
}
