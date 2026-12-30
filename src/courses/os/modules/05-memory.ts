/* =========================================================
   Module 05 · Memory
   ========================================================= */
import { defineLesson, type Module } from '@/platform/types';
import type { SceneBuilder, StepCtx, Actor } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL } from '@/engine/materials';
import { replace, type PageAlgo } from '@/sims/paging';
import { pcolor } from '../kits/common';
import { ram, addressSpace, pageTable } from '../kits/memory';
import { slab, memBar, spaceAnim, barChart, replay, holeColor, replKit, markRefs, xlate, type ReplKit } from '../kits/mem2';

const Y = 0.32; // top of a platform
const hex = (n: number) => '0x' + n.toString(16).toUpperCase();

/** carry a small labelled slab along a route (addresses, frame numbers) */
async function carry(ctx: StepCtx, text: string, color: string, route: V3[], o: { w?: number; ms?: number; keep?: boolean; hold?: number } = {}) {
  const s = ctx.spawn(slab(text, o.w ?? 1.45, color, { h: 0.26, d: 0.7, mono: true, th: 0.3 }), route[0]);
  await s.path(route.slice(1), o.ms ?? 120);
  if (!o.keep) { if (o.hold) await ctx.wait(o.hold); s.obj.removeFromParent(); }
  return s;
}
/** a lifted point between two points (for arcs) */
const mid = (a: V3, b: V3, y = 2): V3 => [(a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2];
const up = (p: V3, dy: number): V3 => [p[0], p[1] + dy, p[2]];

/* ---------------- 1. Address spaces ---------------- */
const U = 0x1000; // one bar unit = 4 KB
const BAR = ['pmem', 'sOS', 'sP1', 'h1', 'sP2', 'h2', 'sP3'];
const addressSpaces = defineLesson({
  id: 'address-spaces',
  title: 'Address Spaces',
  sub: 'Logical vs physical addresses, and why every process sees its own memory.',
  min: 7,
  learn: [
    ['What lives in a process’s address space', 1],
    ['Logical vs physical addresses and the MMU', 2],
    ['How the same address can mean different places', 3],
    ['Base and limit registers', 4],
    ['Why contiguous memory leads to fragmentation', 5]
  ],
  scene: b => {
    const as1 = addressSpace(b, 'as1', [-7.6, 0, -1.9], PAL.p1, { label: 'P1 address space', scale: 0.68 });
    const as2 = addressSpace(b, 'as2', [-7.6, 0, 2.3], PAL.p2, { label: 'P2 address space', scale: 0.68 });
    const sp1 = spaceAnim(b, as1);
    const mmu = b.add('mmu', M.chip('MMU', PAL.accent2, { w: 2.0, d: 1.6 }), { at: [-3.4, 0, 0.9], name: 'MMU', desc: 'Memory Management Unit: hardware inside the CPU that turns every logical address into a physical one.' });
    const base = b.add('base', slab('0x30000', 1.9, PAL.paper, { front: 'base register', mono: true, d: 1.1 }), { at: [-4.5, 0, -1.6], name: 'Base register', desc: 'Where the running process’s block starts in RAM. It is added to every address.' });
    const limit = b.add('limit', slab('0x20000', 1.9, PAL.paper, { front: 'limit register', mono: true, d: 1.1 }), { at: [-2.3, 0, -1.6], name: 'Limit register', desc: 'How big the running process’s block is. Any address at or past it is refused.' });
    const bar = memBar(b, 'pmem', [
      { id: 'sOS', label: 'OS', size: 48, color: PAL.chip, note: '192 KB', name: 'Operating system', desc: 'The kernel lives in low memory: 0x00000 to 0x2FFFF.' },
      { id: 'sP1', label: 'P1', size: 32, color: PAL.p1, note: '128 KB', name: 'P1 in RAM', desc: 'P1’s block: physical 0x30000 to 0x4FFFF.' },
      { id: 'h1', label: 'free', size: 32, hole: true, name: 'Hole (128 KB)', desc: 'Free memory left behind by a process that ended.' },
      { id: 'sP2', label: 'P2', size: 64, color: PAL.p2, note: '256 KB', name: 'P2 in RAM', desc: 'P2’s block: physical 0x70000 to 0xAFFFF.' },
      { id: 'h2', label: 'free', size: 24, hole: true, name: 'Hole (96 KB)', desc: 'Another gap between two processes.' },
      { id: 'sP3', label: 'P3', size: 56, color: PAL.p4, note: '224 KB', name: 'P3 in RAM', desc: 'P3’s block: physical 0xC8000 to 0xFFFFF.' }
    ], [3.4, 0, 0.9], { unit: 9.6 / 256, d: 1.5, ends: ['0x00000', '0xFFFFF'] });
    b.arrow([[-2.3, 0.4, 0.9], [-1.4, 0.4, 0.9]], { color: PAL.accent2 });
    const setRegs = (k: number) => {
      base.parts.set(k ? '0x70000' : '0x30000', PAL.paper);
      limit.parts.set(k ? '0x40000' : '0x20000', PAL.paper);
    };
    b.onReset(() => setRegs(0));
    const spaces = [as1, as2];
    const from = (k: number): V3 => { const p = spaces[k].obj.position; return [p.x + 1.3, 1.3, p.z]; };
    const mmuTop: V3 = [-3.4, 0.75, 0.9];
    const procSeg = [bar.segs[1], bar.segs[3]];
    /** logical address: process k → MMU */
    const toMMU = (ctx: StepCtx, k: number, text: string) => carry(ctx, text, pcolor(k), [from(k), mid(from(k), mmuTop, 2.0), mmuTop]);
    /** physical address: MMU → RAM bar */
    const toRAM = (ctx: StepCtx, text: string, addr: number, color: string) => {
      const dst = bar.above(addr / U, 0.75);
      return carry(ctx, text, color, [mmuTop, mid(mmuTop, dst, 2.2), dst], { hold: 900 });
    };
    return { as1, as2, sp1, mmu, base, limit, bar, setRegs, toMMU, toRAM, procSeg, spaces };
  },
  steps: [
    {
      label: 'Inside a process', icon: 'stack', title: 'What a process owns',
      body: ['Every process gets its own **address space**: a private range of addresses from 0 up to some maximum. The OS lays it out in regions.', '**Text** holds the program’s code, **Data** its global variables, the **heap** grows upward when the program asks for memory, and the **stack** grows downward with every function call. The free gap between them lets both grow.'],
      widget: [{ t: 'list', items: ['**Text**: the program’s code', '**Data**: global variables', '**Heap**: grows up with malloc()', '**Stack**: grows down with each call'], cycle: true }],
      focus: ['as1'],
      async play(ctx, a) {
        const S = a.sp1, p = a.as1.obj.position;
        ctx.tag('address 0', [p.x + 1.3, 0.35, p.z + 1.0], { cls: 'soft mono' });
        ctx.tag('top of the space', [p.x + 1.1, 3.2, p.z + 0.2], { cls: 'soft' });
        const say = async (i: number, seg: number, cap: string, note: string, ms = 1900) => {
          ctx.beat(i); ctx.caption(cap); S.hi(seg, true);
          const t = ctx.tag(note, up(S.side(seg), 0), {});
          await ctx.wait(ms);
          t.remove(); S.hi(seg, false);
        };
        await ctx.loop(async () => {
          await say(0, 0, '<b>Text</b>: the program’s machine code. Read-only, so a bug cannot overwrite it', '← code');
          await say(1, 1, '<b>Data</b>: global variables that live as long as the program', '← globals');
          ctx.beat(2); S.hi(2, true);
          ctx.caption('<b>Heap</b>: each malloc() or new asks for more, so it grows <b>upward</b>');
          const th = ctx.tag('↑ malloc()', S.side(2));
          await ctx.tween(1300, k => S.grow(0.45 * k, 0));
          await ctx.wait(600); th.remove(); S.hi(2, false);
          ctx.beat(3); S.hi(4, true);
          ctx.caption('<b>Stack</b>: each function call pushes a frame, so it grows <b>downward</b>');
          const ts = ctx.tag('↓ call()', S.side(4));
          await ctx.tween(1300, k => S.grow(0.45, 0.35 * k));
          await ctx.wait(600); ts.remove(); S.hi(4, false);
          ctx.caption('The <b>free gap</b> in the middle lets both grow toward each other');
          S.hi(3, true); await ctx.wait(1600); S.hi(3, false);
          await ctx.tween(900, k => S.grow(0.45 * (1 - k), 0.35 * (1 - k)));
          await ctx.wait(400);
        }, 200);
      }
    },
    {
      label: 'Two kinds', icon: 'swap', title: 'Logical and physical addresses',
      body: ['Programs use **logical** (virtual) addresses: numbers inside their own address space. The memory chips use **physical** addresses: real positions in RAM.', 'The **MMU**, a piece of hardware in the CPU, translates one into the other on every single memory access. The program never sees a physical address.'],
      widget: [{ t: 'layers', rows: [['Program', ['logical 0x1000']], ['MMU', ['translate'], true], ['RAM', ['physical 0x31000']]] }],
      focus: ['as1', 'mmu', 'sOS', 'sP1', 'h1'],
      async play(ctx, a) {
        const ex = [0x1000, 0xC000, 0x1F000];
        await ctx.loop(async i => {
          const la = ex[i % 3], pa = 0x30000 + la;
          ctx.caption(`P1 asks for <b>logical</b> address <b>${hex(la)}</b>. That is all the program knows`);
          await a.toMMU(ctx, 0, hex(la));
          ctx.caption('The <b>MMU</b> translates it on the fly');
          await a.mmu.pulse(2, 0.08);
          ctx.caption(`It becomes the <b>physical</b> address <b>${hex(pa)}</b>, inside P1’s block of RAM`);
          a.procSeg[0].glow(1, 200);
          await a.toRAM(ctx, hex(pa), pa, PAL.ok);
          a.procSeg[0].glow(0, 300);
        }, 200);
      }
    },
    {
      label: 'Isolation', icon: 'shield', title: 'Same address, different place',
      body: ['Two processes can both use address `0x1000` and never collide, because the MMU maps each one to a different physical place.', 'That is how the OS keeps processes from seeing each other’s memory: a process has no address that leads into another process’s RAM.'],
      widget: [{ t: 'table', head: ['Process', 'Logical', 'Physical'], rows: [['P1', '0x1000', '0x31000'], ['P2', '0x1000', '0x71000'], ['P3', '0x1000', '0xC9000']] }],
      focus: ['as1', 'as2', 'mmu', 'sOS', 'sP1', 'h1', 'sP2'],
      async play(ctx, a) {
        await ctx.loop(async i => {
          const k = i % 2, pa = (k ? 0x70000 : 0x30000) + 0x1000;
          a.spaces[k].glow(1, 200);
          ctx.caption(`<b>P${k + 1}</b> uses logical address <b>0x1000</b>`);
          await a.toMMU(ctx, k, '0x1000');
          await a.mmu.pulse(1, 0.08);
          ctx.caption(`For P${k + 1} the MMU maps it to <b>${hex(pa)}</b>${k ? ': a different place, same address' : ''}`);
          a.procSeg[k].glow(1, 200);
          await a.toRAM(ctx, hex(pa), pa, pcolor(k));
          a.procSeg[k].glow(0, 300); a.spaces[k].glow(0, 200);
          if (k === 1) {
            ctx.caption('Neither process can even name the other’s memory: <b>isolation</b>');
            await ctx.all(a.procSeg[0].pulse(1, 0.06), a.procSeg[1].pulse(1, 0.06));
            await ctx.wait(1400);
          }
        }, 200);
      }
    },
    {
      label: 'Base & limit', icon: 'lock', title: 'The simplest scheme',
      body: ['Early systems used two registers. **Base** says where the process’s block starts in RAM; **limit** says how big it is. Physical = base + logical, and any logical address at or past the limit **faults**.', 'On a context switch the OS simply loads the next process’s base and limit. Simple and fast, but every process needs one **contiguous** block of RAM.'],
      widget: [{ t: 'code', code: 'if (logical ≥ limit)\n  fault();      // trap to the OS\nphysical = base + logical;' }, { t: 'table', head: ['', 'base', 'limit'], rows: [['P1', '0x30000', '0x20000'], ['P2', '0x70000', '0x40000']] }],
      focus: ['as1', 'as2', 'mmu', 'base', 'limit', 'sOS', 'sP1', 'h1', 'sP2'],
      async play(ctx, a) {
        const tests = [[0, 0x1000], [0, 0x24000], [1, 0x2000], [1, 0x48000]] as const;
        await ctx.loop(async i => {
          const [k, la] = tests[i % 4];
          const b0 = k ? 0x70000 : 0x30000, lim = k ? 0x40000 : 0x20000;
          if (i % 4 === 0 || i % 4 === 2) {
            ctx.caption(`<b>P${k + 1}</b> is running, so its base and limit are loaded`);
            a.setRegs(k);
            await ctx.all(a.base.pulse(1, 0.1), a.limit.pulse(1, 0.1));
            await ctx.wait(500);
          }
          a.spaces[k].glow(1, 200);
          ctx.caption(`P${k + 1} uses logical address <b>${hex(la)}</b>`);
          await a.toMMU(ctx, k, hex(la));
          if (la < lim) {
            ctx.caption(`Check: ${hex(la)} &lt; limit ${hex(lim)} ✓`);
            a.limit.parts.set(hex(lim), PAL.ok); await a.limit.pulse(1, 0.1); await ctx.wait(700);
            ctx.caption(`Physical = base ${hex(b0)} + ${hex(la)} = <b>${hex(b0 + la)}</b>`);
            a.base.parts.set(hex(b0), PAL.ok); await a.base.pulse(1, 0.1);
            a.procSeg[k].glow(1, 200);
            await a.toRAM(ctx, hex(b0 + la), b0 + la, PAL.ok);
            a.procSeg[k].glow(0, 200);
          } else {
            ctx.caption(`Check: ${hex(la)} is past the limit ${hex(lim)} ✗`);
            a.limit.parts.set(hex(lim), PAL.danger); await a.limit.pulse(2, 0.1);
            ctx.caption('<b>Fault!</b> The MMU traps to the OS, which usually ends the program');
            await a.toRAM(ctx, 'fault', 24 * U, PAL.danger);
            await a.bar.segs[0].pulse(1, 0.06);
          }
          a.base.parts.set(hex(b0), PAL.paper); a.limit.parts.set(hex(lim), PAL.paper);
          a.spaces[k].glow(0, 200);
          await ctx.wait(500);
        }, 200);
      }
    },
    {
      label: 'Fragmentation', icon: 'warn', title: 'Holes everywhere',
      body: ['Processes start and end at different times. Each one that leaves a contiguous block behind leaves a **hole**, and the holes are scattered between the survivors.', 'Soon there is plenty of free memory in total, but no single hole is big enough for the next process: **external fragmentation**. The OS can **compact** memory by sliding processes together, but copying all that RAM is slow.'],
      widget: [{ t: 'mem', parts: [['OS', 18.75, '#3E978C'], ['P1', 12.5, '#8CC9C0'], ['hole', 12.5, 'transparent'], ['P2', 25, '#F2C46D'], ['hole', 9.375, 'transparent'], ['P3', 21.875, '#9DB3C9']], cap: ['0', 'external fragmentation', '1 MB'] }, { t: 'stat', v: '224 KB', c: 'free in total, but the biggest hole is only 128 KB' }],
      focus: BAR,
      async play(ctx, a) {
        const B = a.bar, unit = B.W / 256, y0 = B.y0;
        const [, , h1, p2, h2, p3] = B.segs;
        await ctx.loop(async () => {
          const junk: Actor[] = [];
          const p4 = ctx.spawn(slab('P4 · 160 KB', 40 * unit - 0.05, PAL.p5, { h: 0.5, d: 1.5, th: 0.3 }), [B.xAt(96), y0 + 2.6, B.zc]);
          junk.push(p4);
          const t1 = ctx.tag('128 KB hole', [B.xAt(96), y0 + 0.5, B.zc + 1.0], { cls: 'mono' });
          const t2 = ctx.tag('96 KB hole', [B.xAt(188), y0 + 0.5, B.zc + 1.0], { cls: 'mono' });
          ctx.caption('A new process <b>P4</b> needs <b>160 KB</b> in one piece');
          await ctx.wait(1400);
          ctx.caption('The first hole is only <b>128 KB</b>: too small');
          await p4.moveTo([B.xAt(96), y0 + 1.3, B.zc], 900);
          p4.parts.set('P4 · 160 KB', PAL.danger); h1.glow(1, 200); await p4.pulse(2, 0.06); await ctx.wait(600);
          p4.parts.set('P4 · 160 KB', PAL.p5); h1.glow(0, 200);
          ctx.caption('The second hole is only <b>96 KB</b>: too small too');
          await p4.moveTo([B.xAt(188), y0 + 1.3, B.zc], 900);
          p4.parts.set('P4 · 160 KB', PAL.danger); h2.glow(1, 200); await p4.pulse(2, 0.06); await ctx.wait(600);
          ctx.caption('<b>224 KB</b> is free in total, yet P4 cannot load: <b>external fragmentation</b>');
          await ctx.all(h1.glow(1, 200), h2.glow(1, 200));
          await ctx.wait(2200);
          t1.remove(); t2.remove();
          h1.glow(0, 100); h2.glow(0, 100);
          ctx.caption('Fix: <b>compaction</b>. The OS slides P2 and P3 down so the holes merge (slow: all of it is copied)');
          p4.parts.set('P4 · 160 KB', PAL.p5);
          await ctx.all(h1.fade(0, 300), h2.fade(0, 300));
          h1.show(false); h2.show(false);
          await ctx.all(p2.moveTo([B.xAt(112), p2.base.p.y, p2.base.p.z], 1400), p3.moveTo([B.xAt(172), p3.base.p.y, p3.base.p.z], 1400));
          const big = ctx.spawn(slab('free · 224 KB', 56 * unit - 0.05, holeColor(), { h: 0.16, d: 1.5, th: 0.28 }), [B.xAt(228), y0, B.zc]);
          junk.push(big);
          await ctx.wait(700);
          ctx.caption('Now there is one 224 KB hole, and P4 fits');
          await p4.moveTo([B.xAt(220), y0 + 1.3, B.zc], 900);
          big.obj.removeFromParent();
          junk.push(ctx.spawn(slab('free', 16 * unit - 0.05, holeColor(), { h: 0.16, d: 1.5, th: 0.26 }), [B.xAt(248), y0, B.zc]));
          await p4.moveTo([B.xAt(220), y0, B.zc], 500);
          p4.parts.set('P4 · 160 KB', PAL.ok); await p4.pulse(1, 0.06);
          ctx.caption('It works, but it is slow. <b>Paging</b> (next lesson) avoids the problem altogether');
          await ctx.wait(2600);
          junk.forEach(j => j.obj.removeFromParent());
          [h1, h2].forEach(h => { h.show(true); h.setFade(1); });
          [p2, p3].forEach(p => p.obj.position.copy(p.base.p));
          await ctx.wait(300);
        }, 100);
      }
    }
  ]
});

/* ---------------- 2. Paging ---------------- */
function pageRow(b: SceneBuilder, id: string, name: string, n: number, at: V3, color: string) {
  const row = M.cellRow(n, { w: 0.95, h: 0.45, d: 1.2, labels: Array.from({ length: n }, (_, i) => String(i)), color, index: true, indexLabel: i => `page ${i}` });
  const L = row.parts.length as number;
  const plat = M.platform(L + 1.0, 2.4, { label: `${name} pages` });
  row.obj.position.set(0, Y, -0.15); plat.obj.add(row.obj);
  const a = b.add(id, { obj: plat.obj, parts: row.parts }, { at, name: `${name}’s pages`, desc: `${name}’s logical memory, cut into ${n} page${n > 1 ? 's' : ''} of 4 KB.` });
  const cells = row.parts.cells as M.Cell[];
  const pos = (i: number): V3 => { const p = row.parts.pos(i) as V3; return [at[0] + p[0], at[1] + Y + p[1], at[2] - 0.15]; };
  b.onReset(() => cells.forEach((c, i) => c.set(String(i), color)));
  return { actor: a, cells, pos };
}
/** where each page lives: [process, page, frame] */
const PLACE: [number, number, number][] = [[0, 0, 2], [1, 0, 1], [0, 1, 6], [2, 0, 4], [0, 2, 0], [1, 1, 5], [0, 3, 7]];

const paging = defineLesson({
  id: 'paging',
  title: 'Paging',
  sub: 'Chop memory into fixed-size pages and frames.',
  min: 7,
  learn: [
    ['Pages, frames and why any page fits any frame', 1],
    ['How an address splits into page number and offset', 2],
    ['What internal fragmentation costs', 3]
  ],
  scene: b => {
    const mem = ram(b, 8, [0.3, 0, 2.4], { label: 'RAM: 8 frames of 4 KB', w: 1.0 });
    const rows = [
      pageRow(b, 'pr1', 'P1', 4, [-2.6, 0, -1.6], pcolor(0)),
      pageRow(b, 'pr2', 'P2', 2, [1.6, 0, -1.6], pcolor(1)),
      pageRow(b, 'pr3', 'P3', 1, [4.4, 0, -1.6], pcolor(2))
    ];
    const pt = pageTable(b, 'pt', [['page', 'frame'], ['0', '2'], ['1', '6'], ['2', '0'], ['3', '7']], [-2.6, 0, -5.4], { title: 'P1 page table', cw: [1.1, 1.1], name: 'P1’s page table' });
    const fill = () => PLACE.forEach(([p, pg, f]) => mem.cells[f].set(`P${p + 1}·${pg}`, pcolor(p)));
    return { mem, rows, pt, fill };
  },
  steps: [
    {
      label: 'Pages & frames', icon: 'stack', title: 'Fixed-size pieces',
      body: ['**Paging** cuts each process’s logical memory into **pages** and physical memory into **frames** of exactly the same size, usually 4 KB.', 'Because every piece is the same size, any page can go in any free frame. A process no longer needs one big contiguous block, so external fragmentation disappears.'],
      widget: [{ t: 'mem', parts: [['P1·2', 12.5, '#8CC9C0'], ['P2·0', 12.5, '#F2C46D'], ['P1·0', 12.5, '#8CC9C0'], ['free', 12.5, 'transparent'], ['P3·0', 12.5, '#EDE3D9'], ['P2·1', 12.5, '#F2C46D'], ['P1·1', 12.5, '#8CC9C0'], ['P1·3', 12.5, '#8CC9C0']], cap: ['frame 0', 'pages land anywhere', 'frame 7'] }],
      focus: ['ram', 'pr1', 'pr2', 'pr3'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          a.mem.reset();
          ctx.caption('Three processes, cut into 4 KB <b>pages</b>. RAM is cut into 4 KB <b>frames</b>');
          await ctx.wait(1500);
          for (const [p, pg, f] of PLACE) {
            ctx.caption(`P${p + 1} page ${pg} → any free frame will do: <b>frame ${f}</b>`);
            await ctx.send([up(a.rows[p].pos(pg), 0.1), up(a.rows[p].pos(pg), 1.6), up(a.mem.pos(f), 1.4), a.mem.pos(f)], { label: `P${p + 1}·${pg}`, color: pcolor(p), speed: 55, size: 0.75 });
            a.mem.cells[f].set(`P${p + 1}·${pg}`, pcolor(p));
            await ctx.wait(250);
          }
          ctx.caption('P1’s pages are scattered, and that is fine. Frame 3 is free for <b>any</b> page');
          const tags = [3].map(f => ctx.tag('free', up(a.mem.pos(f), 0.6), { cls: 'ok' }));
          await ctx.wait(3000);
          tags.forEach(t => t.remove());
        }, 200);
      }
    },
    {
      label: 'Translation', icon: 'arrow', title: 'Splitting an address',
      body: ['A logical address is split in two. The high bits are the **page number**; the low 12 bits (for 4 KB pages) are the **offset** inside that page.', 'The page number is looked up in the process’s **page table** to find the frame. The offset is copied unchanged. Physical address = frame × page size + offset.'],
      widget: [{ t: 'code', code: 'logical 0x3A7C, page size 4 KB (0x1000)\npage   = 0x3    offset = 0xA7C\npage_table[3] = frame 0x7\nphysical = 0x7A7C' }],
      focus: ['pr1', 'pt', 'ram'],
      async play(ctx, a) {
        const EX = [{ va: '0x3A7C', pg: 3, off: 'A7C', f: 7 }, { va: '0x1234', pg: 1, off: '234', f: 6 }, { va: '0x0FF0', pg: 0, off: 'FF0', f: 2 }];
        a.fill();
        await ctx.loop(async i => {
          const e = EX[i % 3];
          const c = a.rows[0].pos(e.pg);
          const st: V3 = [c[0], 2.0, 0.3];
          const pg = ctx.spawn(slab(String(e.pg), 0.8, PAL.p2, { h: 0.4, d: 0.9, mono: true, front: 'page' }), [st[0] - 0.42, st[1], st[2]]);
          const off = ctx.spawn(slab(e.off, 1.3, PAL.p4, { h: 0.4, d: 0.9, mono: true, front: 'offset' }), [st[0] + 0.64, st[1], st[2]]);
          const lt = ctx.tag(`logical <b>${e.va}</b>`, [st[0] + 0.1, st[1] + 1.0, st[2]], { cls: 'big mono' });
          a.rows[0].cells[e.pg].set(String(e.pg), PAL.p2);
          ctx.caption(`P1 reads logical address <b>${e.va}</b> (it lives in page ${e.pg})`);
          await ctx.wait(1500);
          ctx.caption(`Split it: page number <b>${e.pg}</b> | offset <b>${e.off}</b> (the low 12 bits)`);
          await ctx.all(pg.moveBy([-0.45, 0, 0], 500), off.moveBy([0.45, 0, 0], 500));
          await ctx.wait(1100);
          lt.remove();
          ctx.caption(`Look up page ${e.pg} in P1’s <b>page table</b>`);
          const cw = a.pt.cellWorld(e.pg + 1, 0);
          await pg.path([up(pg.at(), 1.0), [cw[0], 1.6, cw[2]], [cw[0], 0.75, cw[2]]], 130);
          a.pt.mark(e.pg + 1, PAL.ok);
          ctx.caption(`Page ${e.pg} is in <b>frame ${e.f}</b>`);
          await ctx.wait(700);
          pg.parts.set(String(e.f), PAL.ok, 'frame');
          await pg.pulse(1, 0.12);
          await ctx.wait(600);
          const fp = a.mem.pos(e.f);
          ctx.caption(`Frame <b>${e.f}</b> + the same offset <b>${e.off}</b> = physical <b>0x${e.f}${e.off}</b>`);
          await ctx.all(pg.path([up(pg.at(), 1.0), [fp[0] - 0.42, fp[1] + 1.4, fp[2]]], 120), off.path([up(off.at(), 0.8), [fp[0] + 0.64, fp[1] + 1.4, fp[2]]], 120));
          const pt2 = ctx.tag(`physical <b>0x${e.f}${e.off}</b>`, [fp[0] + 0.1, fp[1] + 2.5, fp[2]], { cls: 'big mono' });
          await ctx.wait(1200);
          await ctx.all(pg.moveTo(up(fp, 0.05), 500), off.moveTo(up(fp, 0.05), 500));
          pg.obj.removeFromParent(); off.obj.removeFromParent();
          const frac = parseInt(e.off, 16) / 4096;
          const mk = ctx.spawn({ obj: M.block(0.07, 0.25, 1.32, PAL.danger) }, [fp[0] - 0.5 + frac * 1.0, fp[1], fp[2]]);
          const cell = a.mem.cells[e.f], old = cell.color;
          cell.set(cell.label.text, PAL.ok);
          ctx.caption(`The byte sits ${hex(parseInt(e.off, 16))} bytes into frame ${e.f}`);
          await ctx.wait(1800);
          cell.set(cell.label.text, old); mk.obj.removeFromParent(); pt2.remove();
          a.pt.mark(e.pg + 1, null); a.rows[0].cells[e.pg].set(String(e.pg), pcolor(0));
          await ctx.wait(300);
        }, 200);
      }
    },
    {
      label: 'Internal frag.', icon: 'warn', title: 'Nothing is free',
      body: ['A process rarely needs an exact multiple of 4 KB. Memory is handed out in whole pages, so the last page is usually only partly used: **internal fragmentation**.', 'On average about half a page per process is wasted. Bigger pages waste more, but need smaller page tables.'],
      widget: [{ t: 'stat', v: '~2 KB', c: 'average waste per process with 4 KB pages' }, { t: 'table', head: ['Needs', 'Pages', 'Wasted'], rows: [['13.5 KB', '4 (16 KB)', '2.5 KB'], ['9.2 KB', '3 (12 KB)', '2.8 KB'], ['6.1 KB', '2 (8 KB)', '1.9 KB']] }],
      focus: ['pr1'],
      async play(ctx, a) {
        const R = a.rows[0];
        const sizes = [13.5, 9.2, 6.1];
        await ctx.loop(async i => {
          const s = sizes[i % 3], n = Math.ceil(s / 4), waste = +(n * 4 - s).toFixed(1);
          R.cells.forEach(c => c.set('', PAL.paper));
          const junk: Actor[] = [];
          const bar = (j: number, k0: number, k1: number, color: string) => {
            const m = M.block(0.95, 0.14, 1.2, color, [0.475, 0, 0], { r: 0.02 });
            const p = R.pos(j);
            const holder = { obj: m };
            const s0 = ctx.spawn(holder, [p[0] - 0.475 + k0 * 0.95, p[1], p[2]]);
            m.scale.x = 0.001;
            junk.push(s0);
            return ctx.tween(500 * Math.max(0.2, k1 - k0), t => { m.scale.x = Math.max(0.001, (k1 - k0) * t); });
          };
          ctx.caption(`P1 needs <b>${s} KB</b>. Memory comes in whole 4 KB pages, so it gets <b>${n}</b>`);
          for (let j = 0; j < n; j++) {
            const used = Math.min(4, s - j * 4) / 4;
            await bar(j, 0, used, pcolor(0));
            if (used < 1) {
              ctx.caption(`The last page holds only ${(used * 4).toFixed(1)} KB. The rest of it is wasted`);
              await bar(j, used, 1, PAL.danger);
              const t = ctx.tag(`${waste} KB wasted`, up(R.pos(j), 0.9), { cls: 'bad' });
              await ctx.wait(400);
              ctx.caption(`<b>${waste} KB</b> lost inside the last page: <b>internal fragmentation</b>`);
              await ctx.wait(2400); t.remove();
            }
          }
          for (let j = n; j < 4; j++) R.cells[j].set('', PAL.paper2);
          await ctx.wait(400);
          junk.forEach(j => j.obj.removeFromParent());
        }, 200);
      }
    }
  ]
});

/* ---------------- 3. Page tables & the TLB ---------------- */
const LV = ['PML4', 'PDPT', 'PD', 'PT'];
const tlbLesson = defineLesson({
  id: 'page-tables-and-tlb',
  title: 'Page Tables & the TLB',
  sub: 'Making translation fast enough to use on every access.',
  min: 7,
  learn: [
    ['What a page-table entry holds', 1],
    ['Why page tables are split into levels', 2],
    ['How the TLB skips the table walk', 3]
  ],
  scene: b => {
    const T = xlate(b, {
      pt: [['page', 'frame', 'valid'], ['0', '7', '1'], ['1', '2', '1'], ['2', '5', '1'], ['3', '—', '0']],
      tlb: [['page', 'frame'], ['2', '5'], ['0', '7']]
    });
    const pt2 = pageTable(b, 'pt2', [['page', 'frame', 'valid'], ['0', '3', '1'], ['1', '—', '0'], ['2', '6', '1'], ['3', '1', '1']], [0.5, 0, -4.4], { title: 'P2 page table (in RAM)', cw: [1.0, 1.0, 1.0], name: 'P2’s page table' });
    const cr3 = b.add('cr3', slab('P1 table', 2.2, PAL.paper, { front: 'table pointer (CR3)', d: 1.1 }), { at: [-3.6, 0, 2.6], name: 'Page-table register', desc: 'Tells the MMU where the running process’s page table is. The OS changes it on every context switch.' });
    const lv = LV.map((n, i) => {
      const rows = [['idx', 'next'], ['0', '—'], ['1', '—'], ['2', '—'], ['3', '—']];
      const hit = [1, 3, 0, 2][i];
      rows[hit + 1][1] = i < 3 ? `→ L${i + 2}` : 'frame 5';
      const t = pageTable(b, `lv${i}`, rows, [-1.0 + i * 2.65, 0, -0.6], { title: `Level ${i + 1}: ${n}`, cw: [0.75, 1.2], name: `Level ${i + 1} table (${n})` });
      t.actor.obj.userData.hiddenByDefault = true; t.actor.obj.visible = false;
      return t;
    });
    const tlbRows = [['2', '5'], ['0', '7']];
    b.onReset(() => tlbRows.forEach((r, i) => r.forEach((v, j) => T.tlb.cells[i + 1][j].set(v))));
    const P1F: [number, number][] = [[0, 7], [1, 2], [2, 5]], P2F: [number, number][] = [[0, 3], [2, 6], [3, 1]];
    const fillMem = () => {
      P1F.forEach(([p, f]) => T.mem.cells[f].set(`P1·${p}`, pcolor(0)));
      P2F.forEach(([p, f]) => T.mem.cells[f].set(`P2·${p}`, pcolor(1)));
    };
    return { ...T, pt2, cr3, lv, fillMem };
  },
  steps: [
    {
      label: 'Page tables', icon: 'list', title: 'A table per process',
      body: ['Each process has its own **page table**. Each entry holds a frame number plus a few bits: **valid** (is the page in RAM?), **read/write**, **user/kernel**, **dirty** and **accessed**.', 'A special register tells the MMU where the current table is. On a context switch the OS just points it at the next process’s table.'],
      widget: [{ t: 'table', head: ['Page', 'Frame', 'Valid', 'R/W'], rows: [['0', '7', '1', 'R'], ['1', '2', '1', 'RW'], ['2', '5', '1', 'RW'], ['3', '—', '0', '—']] }],
      focus: ['mmu', 'pt', 'pt2', 'cr3', 'ram'],
      async play(ctx, a) {
        a.fillMem();
        const caps = [
          'Page 0 → <b>frame 7</b>. Valid, read-only (R): a write here would fault',
          'Page 1 → <b>frame 2</b>. Valid, read and write',
          'Page 2 → <b>frame 5</b>. Valid, read and write',
          'Page 3: valid = <b>0</b>. It is not in RAM, so touching it causes a page fault'
        ];
        const fr = [7, 2, 5, -1];
        await ctx.loop(async () => {
          a.cr3.parts.set('P1 table', PAL.paper);
          ctx.caption('<b>P1</b> is running. The MMU uses P1’s page table');
          await ctx.send([a.cr3, a.pt.actor], { color: pcolor(0), speed: 70 });
          for (let r = 1; r <= 4; r++) {
            ctx.caption(caps[r - 1]);
            a.pt.mark(r, fr[r - 1] < 0 ? PAL.danger : PAL.ok);
            if (fr[r - 1] >= 0) await ctx.send([up(a.pt.cellWorld(r, 1), 0.3), up(a.mem.pos(fr[r - 1]), 1.2), a.mem.pos(fr[r - 1])], { color: pcolor(0), speed: 60 });
            await ctx.wait(1400);
            a.pt.mark(r, null);
          }
          ctx.caption('Context switch to <b>P2</b>: the OS points the MMU at P2’s table');
          a.cr3.parts.set('P2 table', PAL.p2);
          await a.cr3.pulse(1, 0.1);
          await ctx.send([a.cr3, a.pt2.actor], { color: pcolor(1), speed: 70 });
          a.pt2.mark(1, PAL.ok);
          ctx.caption('Same page number, different frame: P2’s page 0 is in <b>frame 3</b>');
          await ctx.send([up(a.pt2.cellWorld(1, 1), 0.3), up(a.mem.pos(3), 1.6), a.mem.pos(3)], { color: pcolor(1), speed: 60 });
          await ctx.wait(2000);
          a.pt2.mark(1, null);
        }, 200);
      }
    },
    {
      label: 'Multi-level', icon: 'tree', title: 'Tables of tables',
      body: ['A flat table for a 64-bit address space would be enormous, and almost all of it empty. So tables are **hierarchical**: 4 or 5 levels on x86-64, and only the parts in use exist.', 'The address is cut into one index per level plus the offset. The cost: one memory access can need four extra table lookups first.'],
      widget: [{ t: 'states', items: ['PML4', 'PDPT', 'PD', 'PT', 'Frame'], cycle: true }, { t: 'stat', v: '4 + 1', c: 'memory reads for one access without help: 4 table levels, then the data' }],
      focus: ['cpu', 'mmu', 'ram'],
      async play(ctx, a) {
        const idx = [1, 3, 0, 2];
        const cp = a.cpu.obj.position;
        [a.pt.actor, a.pt2.actor, a.tlb.actor, a.cr3].forEach(x => x.show(false));
        a.lv.forEach(t => { t.actor.show(true); t.actor.setFade(1); });
        ctx.focus(['cpu', 'mmu', 'lv0', 'lv1', 'lv2', 'lv3', 'ram']);
        await ctx.loop(async () => {
          let reads = 0;
          const cnt = ctx.tag('memory reads: <b>0</b>', [cp.x + 0.6, 2.8, cp.z - 2.2], { cls: 'big' });
          const xs = [-1.9, -1.2, -0.5, 0.2];
          const pieces = idx.map((v, i) => ctx.spawn(slab(String(v), 0.62, PAL.p2, { h: 0.35, d: 0.8, mono: true, front: `L${i + 1}` }), [cp.x + xs[i], 1.4, cp.z - 1.6]));
          const off = ctx.spawn(slab('A7C', 1.1, PAL.p4, { h: 0.35, d: 0.8, mono: true, front: 'offset' }), [cp.x + 1.15, 1.4, cp.z - 1.6]);
          ctx.caption('The address is cut into <b>four table indexes</b> plus the offset');
          await ctx.wait(1800);
          for (let l = 0; l < 4; l++) {
            ctx.beat(l);
            const cw = a.lv[l].cellWorld(idx[l] + 1, 0);
            await pieces[l].path([up(pieces[l].at(), 0.8), [cw[0], 1.4, cw[2]], [cw[0], 0.6, cw[2]]], 110);
            a.lv[l].mark(idx[l] + 1, PAL.ok);
            reads++; cnt.set(`memory reads: <b>${reads}</b>`);
            ctx.caption(l < 3 ? `Level ${l + 1} (${LV[l]}): entry ${idx[l]} says where the <b>level ${l + 2}</b> table is` : `Level 4 (PT): entry ${idx[l]} finally gives the <b>frame: 5</b>`);
            await ctx.wait(1100);
            if (l < 3) await ctx.send([up(a.lv[l].cellWorld(idx[l] + 1, 1), 0.3), up(a.lv[l + 1].cellWorld(0, 0), 0.5)], { color: PAL.accent2, speed: 70 });
          }
          ctx.beat(4);
          const fp = a.mem.pos(5);
          ctx.caption('Frame 5 + offset A7C: now the real data can be read');
          await off.path([up(off.at(), 1.0), up(fp, 1.4), up(fp, 0.1)], 110);
          a.mem.cells[5].set('data', PAL.ok);
          reads++; cnt.set(`memory reads: <b>${reads}</b>`);
          ctx.caption('<b>5 memory reads</b> for one access. Far too slow to do every time');
          await ctx.wait(2600);
          pieces.forEach(p => p.obj.removeFromParent()); off.obj.removeFromParent(); cnt.remove();
          a.lv.forEach((t, l) => t.mark(idx[l] + 1, null));
          a.mem.reset();
          await ctx.wait(300);
        }, 200);
      }
    },
    {
      label: 'TLB', icon: 'bolt', title: 'The TLB to the rescue',
      body: ['The **TLB** (translation lookaside buffer) is a tiny, very fast cache of recent translations inside the MMU. On a **hit** the frame number comes straight from the TLB and the page tables are skipped.', 'On a **miss** the MMU walks the table, then saves the answer in the TLB for next time. Programs touch the same pages over and over, so hit rates are typically above 99%.'],
      widget: [{ t: 'stat', v: '99%+', c: 'typical TLB hit rate' }, { t: 'compare', a: ['TLB hit', 'Frame number in about 1 cycle. No table walk.'], b: ['TLB miss', 'Walk the page tables in RAM, then cache the result.'], hl: 'a' }],
      focus: ['cpu', 'mmu', 'tlb', 'pt', 'ram'],
      async play(ctx, a) {
        const tp = a.tlb.actor.obj.position;
        void tp;
        await ctx.loop(async () => {
          [['2', '5'], ['0', '7']].forEach((r, i) => r.forEach((v, j) => a.tlb.cells[i + 1][j].set(v)));
          a.mem.reset();
          let hits = 0, miss = 0;
          const tally = ctx.tag('hits <b>0</b> · misses <b>0</b>', [a.cpu.obj.position.x, 1.6, a.cpu.obj.position.z - 2.2], { cls: 'big' });
          const seq = [
            { page: 2, off: '10', frame: 5, tlbRow: 1, ptRow: 3 },
            { page: 0, off: '84', frame: 7, tlbRow: 2, ptRow: 1 },
            { page: 1, off: '2C', frame: 2, ptRow: 2 },
            { page: 1, off: '30', frame: 2, tlbRow: 1, ptRow: 2 }
          ];
          for (const s of seq) {
            await a.translate(ctx, s);
            if (s.tlbRow != null) hits++; else miss++;
            tally.set(`hits <b>${hits}</b> · misses <b>${miss}</b>`);
            if (s.tlbRow == null) {
              ctx.caption('Save the answer in the TLB, replacing the least recently used entry (page 2)');
              await ctx.send([a.pt.actor, a.tlb.actor], { color: PAL.p2, label: '1→2', speed: 80, size: 0.7 });
              a.tlb.cells[1][0].set('1'); a.tlb.cells[1][1].set('2');
              a.tlb.mark(1, PAL.p2); await ctx.wait(1000);
            }
            a.tlb.mark(1, null); a.tlb.mark(2, null); a.pt.mark(s.ptRow, null);
            a.mem.cells[s.frame].set(`p${s.page}`, PAL.paper2);
            await ctx.wait(400);
          }
          ctx.caption('Three of four accesses skipped the table walk entirely');
          await ctx.wait(2400);
          tally.remove();
        }, 200);
      }
    }
  ]
});

/* ---------------- 4. Virtual memory & page faults ---------------- */
const vm = defineLesson({
  id: 'virtual-memory',
  title: 'Virtual Memory & Page Faults',
  sub: 'Using the disk to pretend you have more RAM.',
  min: 8,
  learn: [
    ['What demand paging is', 1],
    ['Every step of handling a page fault', 2],
    ['What thrashing is and how to stop it', 3]
  ],
  scene: b => {
    const cpu = b.add('cpu', M.cpuChip({ size: 1.8 }), { at: [-7.4, 0, -1.0], name: 'CPU', desc: 'Runs the program and issues addresses.' });
    const mmu = b.add('mmu', M.chip('MMU', PAL.accent2, { w: 1.8, d: 1.4 }), { at: [-4.4, 0, -1.0], name: 'MMU', desc: 'Checks the valid bit on every access. If it is 0, it raises a page fault.' });
    const kernel = b.add('kernel', M.chip('Kernel', PAL.chip, { w: 2.4, d: 1.5 }), { at: [-4.4, 0, 2.4], name: 'OS kernel', desc: 'Its page-fault handler finds a frame and loads the missing page from disk.' });
    const rows = [['page', 'frame', 'valid'], ...[0, 1, 2, 3, 4, 5].map(p => [String(p), '—', '0'])];
    const pt = pageTable(b, 'vpt', rows, [-0.6, 0, -1.0], { title: 'Page table', cw: [1.0, 1.0, 1.0], name: 'Page table' });
    const mem = ram(b, 4, [4.5, 0, -2.6], { id: 'vram', label: 'RAM: only 4 frames', w: 1.15 });
    const disk = b.add('disk', M.platform(5.0, 3.0, { label: 'Disk (swap area)' }), { at: [4.5, 0, 2.1], name: 'Disk', desc: 'Holds every page of the program. RAM holds only the ones in use.' });
    const pages = [0, 1, 2, 3, 4, 5].map(p => b.add(`dp${p}`, M.token(`p${p}`, pcolor(p), { size: 0.8, h: 0.5 }), { at: [3.0 + (p % 3) * 1.5, Y, 1.5 + Math.floor(p / 3) * 1.1], name: `Page ${p} on disk`, desc: 'This page’s contents wait in the swap area until someone touches it.' }));
    const util = [22, 42, 60, 74, 83, 64, 30, 12];
    const chart = barChart(b, 'chart', [-1.4, 0, -6.4], 8, { label: 'CPU use vs. number of processes', name: 'Thrashing curve', desc: 'How busy the CPU is as more processes are added.', maxH: 3.0, names: util.map((_, i) => String(i + 1)), barDesc: i => `${i + 1} process${i ? 'es' : ''}: CPU busy ${util[i]}%` });
    b.arrow([[-6.3, 0.4, -1.0], [-5.4, 0.4, -1.0]], { color: PAL.accent2 });
    b.arrow([[-3.4, 0.4, -1.0], [-2.4, 0.4, -1.0]], { color: PAL.accent2 });
    const setRow = (p: number, f: number | null) => { pt.cells[p + 1][1].set(f == null ? '—' : String(f)); pt.cells[p + 1][2].set(f == null ? '0' : '1'); };
    b.onReset(() => [0, 1, 2, 3, 4, 5].forEach(p => setRow(p, null)));
    const ptCell = (p: number): V3 => up(pt.cellWorld(p + 1, 1), 0.3);
    return { cpu, mmu, kernel, pt, mem, disk, pages, chart, util, setRow, ptCell };
  },
  steps: [
    {
      label: 'Demand paging', icon: 'drive', title: 'Load pages only when needed',
      body: ['With **demand paging**, a program starts with none of its pages in RAM. A page is loaded from disk only the first time it is touched. Programs start fast and use less RAM.', 'Pages not in memory are marked **invalid** in the page table. Pages that are never touched never take up RAM at all.'],
      widget: [{ t: 'compare', a: ['In RAM', 'valid bit = 1, frame known'], b: ['On disk', 'valid bit = 0, location in swap'], hl: 'b' }],
      focus: ['cpu', 'mmu', 'vpt', 'vram', 'disk'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          [0, 1, 2, 3, 4, 5].forEach(p => a.setRow(p, null)); a.mem.reset();
          ctx.caption('The program starts with <b>nothing</b> in RAM. Every page is marked invalid (0)');
          await ctx.wait(2000);
          const where: Record<number, number> = {};
          let next = 0;
          for (const p of [0, 2, 0, 5, 2, 1]) {
            ctx.caption(`The CPU touches page <b>${p}</b>`);
            await ctx.send([a.cpu, a.mmu, a.ptCell(p)], { color: PAL.p2, label: `p${p}`, speed: 60, size: 0.6 });
            if (where[p] == null) {
              a.pt.mark(p + 1, PAL.danger);
              ctx.caption(`Page ${p} is not in RAM yet (valid 0): load it from disk on <b>first touch</b>`);
              await a.pages[p].glow(1, 200);
              await ctx.send([a.pages[p], up(a.mem.pos(next), 1.2), a.mem.pos(next)], { color: pcolor(p), label: `p${p}`, speed: 85, size: 0.65 });
              a.pages[p].glow(0, 200);
              a.mem.cells[next].set(`p${p}`, pcolor(p)); a.setRow(p, next); where[p] = next++;
              a.pt.mark(p + 1, PAL.ok);
              ctx.caption(`Now the table says: page ${p} → frame ${where[p]}, valid`);
            } else {
              a.pt.mark(p + 1, PAL.ok);
              ctx.caption(`Page ${p} is already in frame ${where[p]}: no disk trip`);
              await ctx.send([a.ptCell(p), up(a.mem.pos(where[p]), 1.2), a.mem.pos(where[p])], { color: PAL.ok, speed: 60 });
            }
            await ctx.wait(800);
            a.pt.mark(p + 1, null);
          }
          ctx.caption('Pages 3 and 4 were never touched, so they never used any RAM');
          await ctx.all(a.pages[3].glow(1), a.pages[4].glow(1));
          await ctx.all(a.pages[3].pulse(2, 0.1), a.pages[4].pulse(2, 0.1));
          await ctx.wait(2200);
        }, 200);
      }
    },
    {
      label: 'Page fault', icon: 'warn', title: 'What a page fault does',
      body: ['Touch an invalid page and the MMU raises a **page fault**. The OS finds the page on disk, picks a free frame, reads the page in, fixes the page table and restarts the instruction.', 'The program never notices, apart from the delay. Reading from disk takes milliseconds, which is millions of CPU cycles.'],
      widget: [{ t: 'list', items: ['Access page → MMU: invalid', 'Trap into kernel', 'Find free frame', 'Read page from disk', 'Update table, retry'], cycle: true }],
      focus: ['cpu', 'mmu', 'kernel', 'vpt', 'vram', 'disk'],
      async play(ctx, a) {
        const pre: [number, number][] = [[0, 0], [2, 1], [5, 2]];
        await ctx.loop(async () => {
          a.mem.reset();
          [0, 1, 2, 3, 4, 5].forEach(p => a.setRow(p, null));
          pre.forEach(([p, f]) => { a.setRow(p, f); a.mem.cells[f].set(`p${p}`, pcolor(p)); });
          ctx.beat(0);
          ctx.caption('An instruction reads <b>page 3</b>. The MMU checks the table: valid = <b>0</b>');
          await ctx.send([a.cpu, a.mmu, a.ptCell(3)], { color: PAL.p2, label: 'p3', speed: 60, size: 0.6 });
          a.pt.mark(4, PAL.danger); await ctx.wait(1000);
          ctx.beat(1);
          ctx.caption('<b>Page fault!</b> The MMU traps into the kernel. The program is paused');
          const paused = ctx.tag('paused', [a.cpu.obj.position.x, 1.4, a.cpu.obj.position.z], { cls: 'bad' });
          await ctx.send([a.mmu, a.kernel], { color: PAL.danger, label: '!', speed: 70, size: 0.6 });
          await a.kernel.pulse(2, 0.08);
          ctx.beat(2);
          ctx.caption('The kernel looks for a free frame: <b>frame 3</b>');
          await ctx.send([a.kernel, up(a.mem.pos(3), 1.6), a.mem.pos(3)], { color: PAL.p2, speed: 55 });
          a.mem.cells[3].set('free', PAL.p2); await ctx.wait(800);
          ctx.beat(3);
          ctx.caption('It reads page 3 from disk. This takes milliseconds: <b>millions</b> of CPU cycles');
          const slow = ctx.tag('reading… ~5 ms', up(a.pages[3].at(), 1.0), { cls: 'mono' });
          await a.pages[3].glow(1, 200);
          await ctx.send([a.pages[3], up(a.mem.pos(3), 1.6), a.mem.pos(3)], { color: pcolor(3), label: 'p3', speed: 240, size: 0.65 });
          a.pages[3].glow(0, 200); slow.remove();
          a.mem.cells[3].set('p3', pcolor(3));
          ctx.beat(4);
          ctx.caption('The table is fixed (page 3 → frame 3, valid) and the instruction <b>restarts</b>. This time it works');
          a.setRow(3, 3); a.pt.mark(4, PAL.ok); paused.remove();
          await ctx.send([a.cpu, a.mmu, a.ptCell(3), up(a.mem.pos(3), 1.2), a.mem.pos(3)], { color: PAL.ok, label: 'p3', speed: 55, size: 0.6 });
          a.mem.cells[3].set('p3', PAL.ok);
          await ctx.wait(2200);
          a.pt.mark(4, null);
        }, 300);
      }
    },
    {
      label: 'Thrashing', icon: 'swap', title: 'Thrashing',
      body: ['Running more processes usually keeps the CPU busier: while one waits for the disk, another runs. But each process needs its working pages in RAM.', 'Add too many and their pages no longer fit. Every access faults, the OS spends all its time swapping pages in and out, and CPU use **collapses**: **thrashing**. The cure is to run fewer processes or add RAM.'],
      widget: [{ t: 'stat', v: '100,000×', c: 'slower: disk access vs RAM access' }],
      focus: ['chart', 'chart:0', 'chart:7', 'vram', 'disk', 'vpt'],
      async play(ctx, a) {
        const C = a.chart;
        await ctx.loop(async () => {
          a.mem.reset();
          const tags: { remove: () => void }[] = [];
          for (let i = 0; i < 8; i++) {
            const n = i + 1, u = a.util[i], bad = i >= 5;
            ctx.caption(i < 4 ? `<b>${n}</b> process${n > 1 ? 'es' : ''}: while one waits for the disk another runs. CPU busy <b>${u}%</b>` : i === 4 ? `<b>5</b> processes: the peak. CPU busy <b>${u}%</b>` : `<b>${n}</b> processes: their pages no longer fit in RAM. CPU busy only <b>${u}%</b>`);
            await ctx.tween(600, k => C.set(i, (u / 100) * k, bad ? PAL.danger : PAL.accent2));
            tags.push(ctx.tag(`${u}%`, C.top(i), { cls: bad ? 'bad' : '' }));
            if (bad) {
              const th = ctx.tag('page faults everywhere', up(a.mem.pos(1), 1.3), { cls: 'bad' });
              for (let j = 0; j < 3 + i - 5; j++) {
                const f = (j + i) % 4, pin = (j * 2 + i) % 6, pout = (j + i + 3) % 6;
                await ctx.all(
                  ctx.send([a.pages[pin], up(a.mem.pos(f), 1.0), a.mem.pos(f)], { color: pcolor(pin), label: `p${pin}`, speed: 30, size: 0.55 }),
                  ctx.send([a.mem.pos((f + 2) % 4), up(a.mem.pos((f + 2) % 4), 1.0), a.pages[pout]], { color: PAL.danger, speed: 30 })
                );
                a.mem.cells[f].set(`p${pin}`, pcolor(pin));
              }
              th.remove();
            } else {
              const f = i % 4;
              await ctx.send([a.pages[i], up(a.mem.pos(f), 1.0), a.mem.pos(f)], { color: pcolor(i), label: `p${i}`, speed: 45, size: 0.55 });
              a.mem.cells[f].set(`p${i}`, pcolor(i));
            }
            await ctx.wait(500);
          }
          ctx.caption('<b>Thrashing</b>: the system is busy moving pages instead of running programs. Fix: fewer processes or more RAM');
          await ctx.wait(3600);
          tags.forEach(t => t.remove());
          for (let i = 0; i < 8; i++) C.set(i, 0, i >= 5 ? PAL.danger : PAL.accent2);
        }, 200);
      }
    }
  ]
});

/* ---------------- 5. Page replacement ---------------- */
const REFS = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];
const ALGOS: PageAlgo[] = ['FIFO', 'LRU', 'OPT'];
const RES = ALGOS.map(al => replace(REFS, 3, al));
const FAULTS = RES.map(r => r.faults);
const MAXF = Math.max(...FAULTS);
const refTimeline = { t: 'timeline' as const, items: REFS.map(String), head: ['Reference string', '3 frames'] as [string, string] };

function replayStep(algo: PageAlgo) {
  const k = ALGOS.indexOf(algo);
  return async (ctx: StepCtx, a: { k: ReplKit; sb: ReturnType<typeof barChart> }) => {
    const t = ctx.tag('0', a.sb.top(k), { cls: 'big' });
    await ctx.loop(async () => {
      a.k.frames.reset();
      a.sb.set(k, 0); t.set('0'); t.moveTo(a.sb.top(k));
      await replay(ctx, a.k, REFS, 3, algo, { onCount: f => { a.sb.set(k, f / MAXF); t.set(String(f)); t.moveTo(a.sb.top(k)); } });
      await ctx.wait(4000);
    }, 200);
  };
}

const replacement = defineLesson({
  id: 'page-replacement',
  title: 'Page Replacement',
  sub: 'FIFO, LRU and Optimal: choosing which page to throw out.',
  min: 8,
  learn: [
    ['How FIFO picks a victim, and Belady’s anomaly', 1],
    ['Why Optimal is the unreachable best', 2],
    ['How LRU uses the past to predict the future', 3],
    ['How the three compare on the same workload', 4]
  ],
  scene: b => {
    const k = replKit(b, REFS, 3);
    const sb = barChart(b, 'score', [5.0, 0, 1.6], 3, {
      label: 'Page faults', name: 'Fault scoreboard', desc: 'Page faults per algorithm on the same reference string. Fewer is better.',
      maxH: 2.2, bw: 0.8, gap: 1.25, names: ['FIFO', 'LRU', 'OPT'], colors: i => [PAL.p5, PAL.p4, PAL.p1][i],
      barDesc: i => `${ALGOS[i]}: ${FAULTS[i]} faults on this reference string`
    });
    return { k, sb };
  },
  steps: [
    {
      label: 'FIFO', icon: 'queue', title: 'First in, first out',
      body: ['When memory is full and a new page is needed, some page must go. **FIFO** evicts the page that has been in memory longest, like a queue. It is easy to implement.', 'But “oldest” is not the same as “unused”: FIFO happily throws out a page that is used all the time. Oddly, giving FIFO more frames can even cause more faults: **Belady’s anomaly**.'],
      widget: [{ ...refTimeline, cap: ['each block = one page access', 'evict the oldest'] }],
      focus: ['refs', 'frames', 'swap', 'score', 'score:0', 'score:1', 'score:2'],
      play: replayStep('FIFO')
    },
    {
      label: 'Optimal', icon: 'flag', title: 'The perfect (impossible) choice',
      body: ['**Optimal** (OPT) evicts the page that will not be needed for the longest time. Watch the notes above the frames: it looks ahead in the reference string.', 'It gives the fewest faults possible, but a real OS cannot see the future. So OPT is used as a benchmark that other algorithms are measured against.'],
      widget: [{ ...refTimeline, cap: ['each block = one page access', 'evict: needed last'] }, { t: 'stat', v: 'OPT', c: 'the lower bound every algorithm is measured against' }],
      focus: ['refs', 'frames', 'swap', 'score', 'score:0', 'score:1', 'score:2'],
      play: replayStep('OPT')
    },
    {
      label: 'LRU', icon: 'clock', title: 'Least recently used',
      body: ['**LRU** evicts the page that has gone unused for the longest time, betting that the recent past predicts the near future. In practice it comes close to optimal.', 'Tracking exact use times is expensive, so real systems approximate LRU cheaply with the **clock** (second-chance) algorithm. Try them all in the Playground.'],
      widget: [{ ...refTimeline, cap: ['each block = one page access', 'evict: idle longest'] }, { t: 'table', head: ['Algorithm', 'Faults*'], rows: [['FIFO', String(FAULTS[0])], ['LRU', String(FAULTS[1])], ['Optimal', String(FAULTS[2])]] }],
      focus: ['refs', 'frames', 'swap', 'score', 'score:0', 'score:1', 'score:2'],
      play: replayStep('LRU')
    },
    {
      label: 'Compare', icon: 'graph', title: 'Side by side',
      body: ['Run all three on the same 20 references with the same 3 frames. **FIFO** faults most, **LRU** does clearly better, and **Optimal** sets the floor nobody can beat.', 'Good replacement matters: every fault is a trip to the disk, thousands of times slower than RAM.'],
      widget: [{ t: 'table', head: ['Algorithm', 'Faults', 'Hits'], rows: ALGOS.map((al, i) => [al === 'OPT' ? 'Optimal' : al, String(FAULTS[i]), String(REFS.length - FAULTS[i])]) }, { ...refTimeline, cap: ['3 frames for every algorithm', ''] }],
      focus: ['refs', 'score', 'score:0', 'score:1', 'score:2'],
      async play(ctx, a) {
        const tags = ALGOS.map((_, i) => ctx.tag('0', a.sb.top(i), { cls: 'big' }));
        await ctx.loop(async () => {
          const f = [0, 0, 0];
          ALGOS.forEach((_, i) => { a.sb.set(i, 0); tags[i].set('0'); tags[i].moveTo(a.sb.top(i)); });
          ctx.caption('All three algorithms, same references, same 3 frames');
          await ctx.wait(1200);
          for (let t = 0; t < REFS.length; t++) {
            markRefs(a.k, REFS, t); ctx.beat(t);
            const missed = RES.map(r => !r.cols[t].hit);
            missed.forEach((m, i) => { if (m) f[i]++; a.sb.set(i, f[i] / MAXF); tags[i].set(String(f[i])); tags[i].moveTo(a.sb.top(i)); });
            const who = ALGOS.filter((_, i) => missed[i]);
            ctx.caption(`Page <b>${REFS[t]}</b>: ${who.length ? `fault for <b>${who.join(', ')}</b>` : 'a hit for everyone'}`);
            await ctx.wait(650);
          }
          ctx.caption(`Final score: FIFO <b>${FAULTS[0]}</b>, LRU <b>${FAULTS[1]}</b>, Optimal <b>${FAULTS[2]}</b> page faults`);
          await ctx.wait(4500);
        }, 200);
      }
    }
  ]
});

export const memory: Module = {
  id: 'memory', n: '05', name: 'Memory', icon: 'memory',
  lessons: [addressSpaces, paging, tlbLesson, vm, replacement]
};
