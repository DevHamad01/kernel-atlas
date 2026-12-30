/* =========================================================
   Memory kits: RAM frames, address spaces, page tables,
   address translation (CPU → TLB → page table → RAM) and
   page replacement replays driven by the paging simulator.
   ========================================================= */
import type { SceneBuilder, Actor, StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL, type TextPlane } from '@/engine/materials';
import { replace, type PageAlgo } from '@/sims/paging';
import { pcolor } from './common';

/** RAM: a platform with a row of numbered frames */
export function ram(b: SceneBuilder, n: number, at: V3, o: { id?: string; label?: string; labels?: string[]; w?: number } = {}) {
  const w = o.w ?? 1.05;
  const row = M.cellRow(n, { w, h: 0.55, d: 1.3, labels: o.labels, index: true, indexLabel: i => `f${i}` });
  const L = row.parts.length as number;
  const plat = M.platform(L + 1.2, 2.6, { label: o.label ?? 'RAM (physical frames)' });
  row.obj.position.set(0, 0.32, -0.2);
  plat.obj.add(row.obj);
  const a = b.add(o.id ?? 'ram', { obj: plat.obj, parts: row.parts }, { at, name: 'Physical memory', desc: 'RAM split into fixed-size frames.' });
  const cells = row.parts.cells as M.Cell[];
  const pos = (i: number): V3 => { const p = row.parts.pos(i) as V3; return [at[0] + p[0], at[1] + 0.32 + p[1], at[2] - 0.2]; };
  const reset = () => cells.forEach((c, i) => c.set(o.labels?.[i] ?? '', PAL.slabTop));
  b.onReset(reset);
  return { actor: a, cells, pos, reset };
}

/** a process address space: Text / Data / Heap / Stack */
export function addressSpace(b: SceneBuilder, id: string, at: V3, color: string, o: { label?: string; scale?: number } = {}) {
  const st = M.segmentStack([
    { label: 'Text (code)', h: 0.7, color: shadeC(color, -0.12) },
    { label: 'Data', h: 0.5, color: shadeC(color, -0.04) },
    { label: 'Heap ↑', h: 0.9, color: shadeC(color, 0.06) },
    { label: 'free', h: 0.9, color: PAL.dark ? '#2E3532' : '#F4F2ED' },
    { label: 'Stack ↓', h: 0.8, color: shadeC(color, 0.14) }
  ], { w: 2.6, d: 2.0 });
  const plat = M.platform(3.4, 2.8, { label: o.label ?? id });
  st.obj.position.y = 0.32; plat.obj.add(st.obj);
  return b.add(id, { obj: plat.obj, parts: st.parts }, { at, scale: o.scale, name: o.label ?? id, desc: 'One process’s private view of memory.' });
}
function shadeC(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, bl = n & 255;
  const f = (v: number) => Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt));
  return '#' + [f(r), f(g), f(bl)].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}

/** page table as a 3D tablet */
export function pageTable(b: SceneBuilder, id: string, rows: string[][], at: V3, o: { title?: string; cw?: number[]; name?: string } = {}) {
  const t = M.gridTable(rows, { header: true, cw: o.cw, title: o.title });
  const a = b.add(id, t, { at, name: o.name ?? o.title ?? 'Table', desc: 'Lookup table kept by the OS.' });
  const cellWorld = (r: number, c: number): V3 => { const p = t.parts.cellPos(r, c) as V3; return [at[0] + p[0], at[1] + p[1], at[2] + p[2]]; };
  b.onReset(() => rows.forEach((_, r) => t.parts.mark(r, null)));
  return { actor: a, cells: t.parts.cells as TextPlane[][], mark: t.parts.mark as (r: number, c: string | null) => void, cellWorld };
}

/* =====================================================
   Page replacement replay
   ===================================================== */
export function replacementKit(b: SceneBuilder, refs: number[], nf: number) {
  // reference string on a strip
  const strip = M.cellRow(refs.length, { w: 0.72, h: 0.3, d: 0.8, gap: 0.06, labels: refs.map(String), color: PAL.paper });
  const L = strip.parts.length as number;
  const sp = M.platform(L + 1, 1.8, { label: 'Reference string (pages the program touches, in order)' });
  strip.obj.position.set(0, 0.32, -0.1); sp.obj.add(strip.obj);
  const stripA = b.add('refs', { obj: sp.obj, parts: strip.parts }, { at: [0, 0, -4.4], name: 'Reference string', desc: 'The sequence of pages accessed by the program.' });
  const refCells = strip.parts.cells as M.Cell[];
  const refPos = (i: number): V3 => { const p = strip.parts.pos(i) as V3; return [p[0], 0.32 + p[1], -4.5]; };

  const fr = ram(b, nf, [0, 0, 0.6], { id: 'frames', label: `Memory: ${nf} frames`, w: 1.5 });
  const disk = b.add('swap', M.platform(3.0, 2.4, { label: 'Disk (swap)' }), { at: [-L / 2 - 1.6, 0, 0.6], name: 'Disk', desc: 'Pages not in RAM live here.' });
  const dstack = M.cyl(0.8, 0.8, 0.9, PAL.dark ? '#7E8886' : '#C2C6C6', { edges: true, metal: 0.3 });
  dstack.position.set(0, 0.32 + 0.45, 0); disk.obj.add(dstack);

  const pageColor = (p: number) => pcolor(p);

  const kit = {
    strip: stripA, frames: fr, disk,
    async run(ctx: StepCtx, algo: PageAlgo, ms = 520) {
      const res = replace(refs, nf, algo);
      const counter = ctx.tag(`faults 0 · hits 0`, [L / 2 + 1.5, 1.6, 0.6], { cls: 'big' });
      let faults = 0, hits = 0;
      for (let i = 0; i < res.cols.length; i++) {
        const c = res.cols[i];
        refCells.forEach((cell, j) => cell.set(String(refs[j]), j < i ? PAL.accentSoft : j === i ? PAL.p2 : PAL.paper));
        ctx.beat(i);
        if (c.hit) {
          hits++;
          ctx.caption(`Page <b>${c.pg}</b> is already in frame f${c.slot}: <b>hit</b>`);
          fr.cells[c.slot].set(String(c.pg), PAL.ok);
          await ctx.wait(ms);
          fr.cells[c.slot].set(String(c.pg), pageColor(c.pg));
        } else {
          faults++;
          if (c.victim != null) {
            ctx.caption(`Page <b>${c.pg}</b> is missing: <b>page fault</b>. ${algo} evicts page <b>${c.victim}</b> from f${c.slot}`);
            fr.cells[c.slot].set(String(c.victim), PAL.danger);
            await ctx.wait(ms * 0.8);
            await ctx.send([fr.pos(c.slot), [fr.pos(c.slot)[0], 2.4, 0.6], [-L / 2 - 1.6, 1.4, 0.6]], { color: PAL.danger, label: String(c.victim), speed: 45 });
          } else ctx.caption(`Page <b>${c.pg}</b> is missing: <b>page fault</b>. A free frame f${c.slot} is used`);
          fr.cells[c.slot].set('', PAL.slabTop);
          await ctx.send([[-L / 2 - 1.6, 1.4, 0.6], [refPos(i)[0], 2.2, -2], fr.pos(c.slot)], { color: pageColor(c.pg), label: String(c.pg), speed: 45 });
          fr.cells[c.slot].set(String(c.pg), pageColor(c.pg));
        }
        counter.set(`faults ${faults} · hits ${hits}`);
        await ctx.wait(ms * 0.5);
      }
      ctx.caption(`${algo}: <b>${res.faults}</b> page faults out of ${refs.length} references`);
      return res;
    }
  };
  b.onReset(() => refCells.forEach((cell, j) => cell.set(String(refs[j]), PAL.paper)));
  return kit;
}

/* =====================================================
   Address translation line: CPU → MMU/TLB → page table → RAM
   ===================================================== */
export function translator(b: SceneBuilder, o: { frames?: number; pt?: string[][]; tlb?: string[][] } = {}) {
  const cpu = b.add('cpu', M.cpuChip({ size: 2.2 }), { at: [-9.5, 0, 0], name: 'CPU', desc: 'Issues virtual addresses.' });
  const mmu = b.add('mmu', M.chip('MMU', PAL.accent2, { w: 2.0, d: 1.6 }), { at: [-5.6, 0, 0], name: 'MMU', desc: 'Memory Management Unit: translates virtual → physical on every access.' });
  const tlb = pageTable(b, 'tlb', o.tlb ?? [['page', 'frame'], ['2', '5'], ['0', '7']], [-5.6, 0, -3.6], { title: 'TLB (cache)', cw: [1.0, 1.0], name: 'TLB' });
  const pt = pageTable(b, 'pt', o.pt ?? [['page', 'frame', 'valid'], ['0', '7', '1'], ['1', '2', '1'], ['2', '5', '1'], ['3', '—', '0']], [-0.6, 0, -0.2], { title: 'Page table', cw: [1.0, 1.0, 1.0], name: 'Page table' });
  const mem = ram(b, o.frames ?? 8, [6.4, 0, 0], { label: 'RAM frames' });
  const disk = b.add('disk', M.platform(2.6, 2.2, { label: 'Disk' }), { at: [6.4, 0, 4.0], name: 'Disk', desc: 'Pages that are not in memory.' });
  const dc = M.cyl(0.7, 0.7, 0.8, PAL.dark ? '#7E8886' : '#C2C6C6', { edges: true, metal: 0.3 }); dc.position.y = 0.72; disk.obj.add(dc);
  b.arrow([[-8.2, 0.4, 0], [-6.8, 0.4, 0]], { color: PAL.accent2 });
  b.arrow([[-4.4, 0.4, 0], [-2.3, 0.4, 0]], { color: PAL.accent2 });
  b.arrow([[1.2, 0.4, 0], [1.9, 0.4, 0]], { color: PAL.accent2 });
  return {
    cpu, mmu, tlb, pt, mem, disk,
    /** animate one translation */
    async translate(ctx: StepCtx, va: { page: number; off: string; frame: number; tlbRow?: number; ptRow: number; fault?: boolean }) {
      ctx.caption(`CPU asks for virtual address <b>page ${va.page}, offset ${va.off}</b>`);
      await ctx.send([cpu, mmu], { label: `${va.page}|${va.off}`, color: PAL.p2, speed: 90, size: 0.7 });
      if (va.tlbRow != null) {
        tlb.mark(va.tlbRow, PAL.ok);
        ctx.caption('<b>TLB hit</b>: the translation was cached, no table walk needed');
        await ctx.wait(700);
      } else {
        ctx.caption('<b>TLB miss</b>: walk the page table in memory');
        await ctx.send([mmu, tlb.actor], { color: PAL.danger, speed: 90 });
        await ctx.send([mmu, pt.actor], { color: PAL.p2, speed: 90 });
        pt.mark(va.ptRow, va.fault ? PAL.danger : PAL.ok);
        await ctx.wait(600);
        if (va.fault) {
          ctx.caption('Valid bit is 0: <b>page fault</b>. The OS loads the page from disk');
          await ctx.send([disk, mem.pos(va.frame)], { color: PAL.p4, label: `p${va.page}`, speed: 60 });
          mem.cells[va.frame].set(`p${va.page}`, PAL.p4);
        }
      }
      ctx.caption(`Physical address = <b>frame ${va.frame}</b> + offset ${va.off}`);
      await ctx.send([mmu, mem.pos(va.frame)], { color: PAL.accent2, label: `f${va.frame}`, speed: 70, size: 0.7 });
      mem.cells[va.frame].set(mem.cells[va.frame].label.text || `p${va.page}`, PAL.ok);
      await ctx.wait(800);
    }
  };
}

export type ActorT = Actor;
