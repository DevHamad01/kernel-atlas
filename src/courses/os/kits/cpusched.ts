/* =========================================================
   CPU-scheduling stage (module 03). The whole stage is laid out
   along the SCREEN axes (u → right, w → towards the viewer), so
   the queue, the CPU and the Gantt chart read left-to-right.

     New ▸ ready queue ▸ scheduler ▸ CPU core ▸ Done
            I/O area behind, timer behind the CPU
            Gantt chart (timeline) in front

   It can be reset and replayed in a loop, re-configured per run
   (bursts, arrivals, priorities), shows a live tag on every
   waiting process, labels the Gantt chart with times and has an
   optional I/O device. simulate() replays the exact result of
   src/sims/scheduling.ts so every number is correct.
   ========================================================= */
import * as THREE from 'three';
import type { SceneBuilder, Actor, StepCtx, TagHandle } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL, textOn } from '@/engine/materials';
import { schedule, type SchedAlgo, type Proc, type SchedResult } from '@/sims/scheduling';
import { pcolor } from './common';

export interface RunProc { pid: string; burst: number; arrival?: number; prio?: number }
const MAXB = 10;
/** screen-aligned frame: local (u, y, w) → world */
export const ROT = 0;
export const sw = (u: number, w: number, y = 0): V3 => [(u + w) / Math.SQRT2, y, (w - u) / Math.SQRT2];
const ink = () => (PAL.dark ? '#DDE5E1' : '#2C302E');

/** process puck with a stack of work bricks (1 brick = `brick` time units) */
export function workToken(pid: string, color: string) {
  const g = new THREE.Group();
  const puck = M.block(1.05, 0.42, 1.05, color, [0, 0, 0], { r: 0.1 });
  g.add(puck);
  const front = M.faceText(pid, 1, 'z', { size: 60, weight: 800, color: textOn(color), height: 0.3 });
  front.position.set(0, 0.21, 0.527); g.add(front);
  const bricks: THREE.Mesh[] = [];
  for (let i = 0; i < MAXB; i++) {
    const br = M.block(0.72, 0.15, 0.72, color, [0, 0.44 + i * 0.17, 0], { r: 0.04, edgeOpacity: 0.3 });
    g.add(br); bricks.push(br);
  }
  const setBricks = (n: number) => bricks.forEach((b, i) => { b.visible = i < n; });
  return { obj: g, parts: { bricks, setBricks, puck } };
}

/** long slab built from short pieces (no seams visible) */
export function segSlab(len: number, depth: number, h: number, color: string, piece = 1.4) {
  const g = new THREE.Group();
  const n = Math.max(1, Math.ceil(len / piece)), pw = len / n;
  for (let i = 0; i < n; i++) g.add(M.block(pw + 0.001, h, depth, color, [-len / 2 + pw * (i + 0.5), 0, 0], { edges: false }));
  return g;
}
/** ready-queue tray made of one block per slot (front of the queue = right) */
export function slotTray(n: number, o: { slot?: number; label?: string; depth?: number } = {}) {
  const g = new THREE.Group();
  const s = o.slot ?? 1.35, D = o.depth ?? 1.8, L = n * s + 0.4;
  g.add(segSlab(L, D, 0.12, PAL.slabSide));
  for (let i = 0; i < n; i++) g.add(M.block(s - 0.08, 0.12, D - 0.16, PAL.slabTop, [-L / 2 + 0.2 + s * (i + 0.5), 0.1, 0], { r: 0.05, edgeOpacity: 0.25 }));
  if (o.label) { const t = M.faceText(o.label, 1, 'z', { size: 30, weight: 600, color: ink(), height: 0.2 }); t.position.set(-L / 2 + 0.2 + t.scale.x / 2, 0.11, D / 2 + 0.004); g.add(t); }
  return { obj: g, parts: { length: L } };
}

/** a group holding the stage (kept separate so the layout can be turned as a whole) */
export function screenRoot(b: SceneBuilder) {
  const root = new THREE.Group();
  root.rotation.y = ROT;
  b.deco(root);
  return { root, parent: { obj: root } as unknown as Actor };
}

export interface CpuSchedOpts { slots?: number; io?: boolean; doneCols?: number; queueLabel?: string; ganttW?: number }

export function cpuSched(b: SceneBuilder, pids: string[], o: CpuSchedOpts = {}) {
  const { root, parent } = screenRoot(b);
  const SLOT = 1.35, slots = o.slots ?? Math.max(4, pids.length);
  const L = slots * SLOT + 0.4;
  const doneCols = o.doneCols ?? 3, doneRows = Math.ceil(pids.length / doneCols);
  const doneW = doneCols * 1.3 + 0.5, doneD = Math.max(2.4, doneRows * 1.3 + 0.4);
  // layout along u (x), then centred. Done sits behind the CPU, the timer to its right.
  const raw = { newU: 0, trayU0: 1.3, schedU: 1.3 + L + 1.0, cpuU: 1.3 + L + 1.8 + 1.75, doneU: 0 };
  raw.doneU = raw.cpuU;
  const left = raw.newU - 1.1, right = raw.cpuU + 2.4 + 0.8;
  const sh = -(left + right) / 2;
  const newU = raw.newU + sh, trayU0 = raw.trayU0 + sh, trayU = trayU0 + L / 2, schedU = raw.schedU + sh, cpuU = raw.cpuU + sh, doneU = raw.doneU + sh;
  const doneW0 = -1.7 - doneD / 2;
  const add = <P>(id: string, model: { obj: THREE.Object3D; parts?: P }, at: V3, name: string, desc: string, hidden = false) =>
    b.add<P>(id, model as any, { at, name, desc, hidden, parent });

  const queueA = add('queue', slotTray(slots, { label: o.queueLabel ?? 'Ready queue', slot: SLOT, depth: 1.8 }), [trayU, 0, 0], 'Ready queue', 'Processes that are ready to run, waiting for the CPU. The front of the line is on the right, next to the CPU.');
  const slotPos = (i: number): V3 => [trayU0 + L - 0.2 - SLOT * (i + 0.5), 0.22, 0];
  add('newpad', M.platform(2.2, 2.4, { label: 'New' }), [newU, 0, 0], 'New processes', 'Processes appear here when they arrive.');
  const sched = add('sched', M.chip('pick', PAL.accent, { w: 1.3, d: 1.1 }), [schedU, 0, 0], 'Scheduler', 'The part of the OS that decides which ready process gets the CPU next.');
  b.tag('scheduler', [0, 0.9, 0], { cls: 'soft', parent: sched });
  add('donepad', M.platform(doneW, doneD, { label: 'Done' }), [doneU, 0, doneW0], 'Finished', 'Finished processes. Each tag shows how long that process waited in the ready queue.');
  const donePos = (i: number): V3 => [doneU - (doneCols - 1) * 0.65 + (i % doneCols) * 1.3, 0.32, doneW0 - doneD / 2 + 0.85 + Math.floor(i / doneCols) * 1.3];

  const plat = M.platform(3.2, 3.0, { label: 'CPU core' });
  const chip = M.cpuChip({ size: 1.9 });
  chip.obj.position.y = 0.32; plat.obj.add(chip.obj);
  const cpu = add('cpu', plat, [cpuU, 0, 0], 'CPU core', 'Runs exactly one process at a time. Each tick removes one unit of work (one brick).');
  const cpuTop: V3 = [cpuU, 0.75, 0];
  const clk = add<any>('clock', M.clock({ r: 0.75 }), [cpuU + 2.5, 0, -0.3], 'Timer', 'Ticks while a process runs. With time slices, a full sweep means the slice is used up.');

  // Gantt strip in front
  const G0 = trayU0 - 2.2, G_LEN = o.ganttW ?? (cpuU + 3.0 - G0 - 0.3), gw = 3.3;
  const gantt = add('gantt', { obj: M.block(G_LEN + 0.6, 0.18, 1.6, PAL.slabTop, [0, 0, 0], { r: 0.06 }) }, [G0 + G_LEN / 2, 0, gw], 'Gantt chart', 'A timeline of the CPU: which process had it at each moment. The numbers are times.');
  const lt = M.faceText('Timeline (Gantt chart)', 1, 'z', { size: 28, weight: 600, color: ink(), height: 0.2 });
  lt.position.set(-(G_LEN + 0.6) / 2 + 0.2 + lt.scale.x / 2, 0.09, 0.804); gantt.obj.add(lt);
  const ganttG = new THREE.Group(); root.add(ganttG);

  // optional I/O device behind the queue
  let io: Actor | null = null;
  const ioX = Math.min(trayU, doneU - doneW / 2 - 3.4);
  const ioSlot = (i: number): V3 => [ioX - 1.6 + i * 1.3, 0.32, -3.3];
  if (o.io) {
    io = add('io', M.platform(5.6, 2.2, { label: 'Waiting for I/O' }), [ioX, 0, -3.3], 'Waiting area (I/O)', 'Processes wait here while the disk does their I/O. They do not need the CPU.');
    add('disk', M.ssd(), [ioX + 1.7, 0.32, -3.3], 'Disk', 'A slow device: one read takes many CPU ticks.');
  }

  // tokens
  const tok = new Map<string, Actor>();
  const color = new Map<string, string>();
  pids.forEach((pid, i) => {
    const c = pcolor(i);
    color.set(pid, c);
    tok.set(pid, add<any>(`p:${pid}`, workToken(pid, c), [newU, 0.32, 0], `Process ${pid}`, 'A process. Each brick on top is one unit of CPU work it still needs.', true));
  });

  // run state
  let queue: string[] = [];
  const rem = new Map<string, number>(), waitN = new Map<string, number>();
  const tags = new Map<string, TagHandle>();
  let brick = 1, total = 10, now = 0, doneCount = 0, onCpu: string | null = null, sliceStart = 0, switches = 0, lastPid: string | null = null;
  let timeTag: TagHandle | null = null;
  let tagMode: 'wait' | 'none' = 'wait';
  let label: ((pid: string, wait: number) => string) | null = null;
  let curBlk: THREE.Mesh | null = null, curBlkT0 = 0;
  const u = () => G_LEN / Math.max(1, total);
  const bricksOf = (r: number) => Math.min(MAXB, Math.ceil(r / brick));

  const reset = () => {
    queue = []; doneCount = 0; onCpu = null; now = 0; switches = 0; lastPid = null; curBlk = null; label = null;
    tags.forEach(t => t.remove()); tags.clear();
    timeTag?.remove(); timeTag = null;
    tok.forEach(a => { a.obj.visible = false; a.obj.position.set(newU, 0.32, 0); a.parts.setBricks(0); });
    ganttG.clear();
    clk.parts.setFill(0);
  };
  b.onReset(reset);

  const tagText = (pid: string) => (label ? label(pid, waitN.get(pid) ?? 0) : `wait ${waitN.get(pid)}`);
  /** tags of neighbours in the queue are staggered so they do not overlap */
  const tagDy = (pid: string) => { const qi = queue.indexOf(pid); return 0.95 + bricksOf(rem.get(pid) ?? 0) * 0.17 + (qi >= 0 && qi % 2 === 1 ? 0.6 : 0); };
  const refreshTag = (pid: string) => { const tg = tags.get(pid); if (tg) { tg.set(tagText(pid)); tg.obj.position.y = tagDy(pid); } };
  const ageQueue = () => queue.forEach(w => { waitN.set(w, (waitN.get(w) ?? 0) + 1); refreshTag(w); });

  const tick = (t: number, txt?: string) => {
    const tl = M.flatText(txt ?? String(t), 1, { size: 40, weight: 700, color: PAL.dark ? '#C9D2CF' : '#3A403D', height: 0.36, angle: 0 });
    tl.position.set(G0 + u() * t, 0.19, gw + 0.58);
    ganttG.add(tl);
    const mk = M.block(0.04, 0.05, 1.1, PAL.dark ? '#8C9692' : '#6B706A', [G0 + u() * t, 0.18, gw - 0.12], { edges: false });
    ganttG.add(mk);
  };
  /** label a finished Gantt block; shrink the label if the block is narrow */
  const labelBlock = (blk: THREE.Mesh, span: number) => {
    const lab = (blk as any).lab as THREE.Object3D;
    const w = Math.min(1, span * 0.8);
    lab.visible = true; lab.scale.set(w / span, 1, w);
  };

  const kit = {
    tok, cpu, sched, clock: clk, gantt, io, queueA, slotPos, cpuTop, trayU, cpuU, doneU, newU, root, color,
    /** world position of a local (u, y, w) point */
    world: (p: V3): V3 => { const v = new THREE.Vector3(...p); root.localToWorld(v); return [v.x, v.y, v.z]; },
    reset,
    get now() { return now; },
    get switches() { return switches; },
    /** prepare a run: set bursts, totals and tags */
    begin(ctx: StepCtx, procs: RunProc[], opt: { total: number; brick?: number; tags?: 'wait' | 'none'; timeTag?: boolean; label?: (pid: string, wait: number) => string }) {
      reset();
      brick = opt.brick ?? 1; total = opt.total; tagMode = opt.tags ?? 'wait'; label = opt.label ?? null;
      procs.forEach(p => {
        rem.set(p.pid, p.burst); waitN.set(p.pid, 0);
        const a = tok.get(p.pid)!;
        a.parts.setBricks(bricksOf(p.burst));
        a.desc = `Needs ${p.burst} time unit${p.burst > 1 ? 's' : ''} of CPU${p.arrival ? `, arrives at t=${p.arrival}` : ''}${p.prio != null ? `, priority ${p.prio}` : ''}.${brick > 1 ? ` One brick = ${brick} units.` : ' One brick = one unit.'}`;
      });
      if (opt.timeTag !== false) timeTag = ctx.tag('t = 0', cpu, { cls: 'big', dy: 3.2 });
      tick(0);
    },
    setTime(txt: string) { timeTag?.set(txt); },
    /** give a token a fresh job (a process that comes back with new work) */
    renew(pid: string, burst: number) {
      rem.set(pid, burst); waitN.set(pid, 0);
      tok.get(pid)!.parts.setBricks(bricksOf(burst));
      const t = tags.get(pid); if (t) { t.remove(); tags.delete(pid); }
    },
    /** show tokens directly in the queue (no animation) */
    place(ctx: StepCtx, order: string[]) {
      queue = [...order];
      order.forEach((pid, i) => { const a = tok.get(pid)!; a.obj.visible = true; a.obj.position.set(...slotPos(i)); kit.showTag(ctx, pid); });
    },
    showTag(ctx: StepCtx, pid: string) {
      if (tagMode === 'none' || tags.has(pid)) return;
      tags.set(pid, ctx.tag(tagText(pid), tok.get(pid)!, { dy: tagDy(pid), cls: 'mono' }));
    },
    refreshTag,
    async arrive(ctx: StepCtx, pid: string, hop = 520, caption = true) {
      const a = tok.get(pid)!;
      a.obj.visible = true;
      a.obj.position.set(newU, 3.2, 0);
      if (caption) ctx.caption(`<b>${pid}</b> arrives (needs ${rem.get(pid)} unit${rem.get(pid) === 1 ? '' : 's'} of CPU) and joins the ready queue`);
      await a.moveTo([newU, 0.32, 0], 320);
      queue.push(pid);
      await a.hop(slotPos(queue.length - 1), hop, 0.9);
      kit.showTag(ctx, pid);
    },
    async relayout(ms = 360) { queue.forEach(refreshTag); await Promise.all(queue.map((pid, i) => tok.get(pid)!.moveTo(slotPos(i), ms))); },
    async dispatch(ctx: StepCtx, pid: string, hop = 600, caption = true) {
      queue = queue.filter(x => x !== pid);
      onCpu = pid; sliceStart = now;
      if (lastPid && lastPid !== pid) switches++;
      lastPid = pid;
      const t = tags.get(pid); if (t) { t.remove(); tags.delete(pid); }
      if (caption) ctx.caption(`The scheduler picks <b>${pid}</b> and puts it on the CPU`);
      sched.pulse(1, 0.12).catch(() => undefined);
      await Promise.all([tok.get(pid)!.hop(cpuTop, hop, 1.5), kit.relayout()]);
    },
    async preempt(ctx: StepCtx, pid: string, hop = 600, caption: string | boolean = true) {
      onCpu = null; curBlk = null;
      queue.push(pid);
      if (caption) ctx.caption(typeof caption === 'string' ? caption : `Time slice over: <b>${pid}</b> goes to the back of the queue`);
      await tok.get(pid)!.hop(slotPos(queue.length - 1), hop, 1.5);
      kit.showTag(ctx, pid);
    },
    /** put a preempted process back at a given queue position (front = 0) */
    async requeue(ctx: StepCtx, pid: string, at: number, hop = 600) {
      onCpu = null; curBlk = null;
      queue.splice(Math.min(at, queue.length), 0, pid);
      await Promise.all([tok.get(pid)!.hop(slotPos(queue.indexOf(pid)), hop, 1.5), kit.relayout()]);
      kit.showTag(ctx, pid);
    },
    async finish(ctx: StepCtx, pid: string, hop = 600, caption = true, slot?: number) {
      onCpu = null; curBlk = null;
      const i = slot ?? doneCount++;
      if (caption) ctx.caption(`<b>${pid}</b> is finished. It waited <b>${waitN.get(pid)}</b> unit${waitN.get(pid) === 1 ? '' : 's'} in the queue`);
      await tok.get(pid)!.hop(donePos(i), hop, 1.4);
      if (tagMode !== 'none') {
        const t = ctx.tag(`waited ${waitN.get(pid)}`, tok.get(pid)!, { dy: 0.9 + (i % doneCols) * 0.55, cls: 'ok' });
        tags.set(pid, t);
      }
    },
    /** leave the Done pad (for a process that will come back with new work) */
    clearDone(pid: string) { const t = tags.get(pid); if (t) { t.remove(); tags.delete(pid); } tok.get(pid)!.obj.visible = false; },
    async toIO(ctx: StepCtx, pid: string, slot = 0, hop = 600, caption = true) {
      onCpu = null; curBlk = null;
      if (caption) ctx.caption(`<b>${pid}</b> asks the disk for data and must <b>wait</b>, so it leaves the CPU`);
      await tok.get(pid)!.hop(ioSlot(slot), hop, 1.5);
    },
    async fromIO(ctx: StepCtx, pid: string, hop = 600, caption = true) {
      queue.push(pid);
      if (caption) ctx.caption(`The disk is done: <b>${pid}</b> is ready again and rejoins the queue`);
      await tok.get(pid)!.hop(slotPos(queue.length - 1), hop, 1.2);
      kit.showTag(ctx, pid);
    },
    /** run the process on the CPU for n ticks, drawing the Gantt chart */
    async run(ctx: StepCtx, pid: string, n: number, msPerUnit = 450, q = 0) {
      const a = tok.get(pid)!, c = color.get(pid)!;
      if (!curBlk) {
        curBlk = M.block(1, 0.3, 1.0, c, [0, 0, 0], { r: 0.03 });
        curBlk.position.set(G0 + u() * now, 0.18 + 0.15, gw - 0.12);
        curBlk.scale.x = 0.001; ganttG.add(curBlk); curBlkT0 = now;
        const lab = M.flatText(pid, 1, { size: 44, weight: 800, color: textOn(c), height: 0.36, angle: 0 });
        lab.position.y = 0.151; lab.visible = false; curBlk.add(lab); (curBlk as any).lab = lab;
      }
      const blk = curBlk;
      for (let k = 0; k < n; k++) {
        const t0 = now;
        await ctx.tween(msPerUnit, t => {
          const span = (t0 - curBlkT0 + t) * u();
          blk.scale.x = Math.max(0.001, span);
          blk.position.x = G0 + u() * curBlkT0 + span / 2;
          clk.parts.setFill(q ? Math.min(1, ((t0 - sliceStart) % q + t) / q) : Math.min(1, (t0 - sliceStart + t) / Math.max(1, rem.get(pid)! + t0 - sliceStart)));
        }, (x: number) => x);
        now++;
        const r = rem.get(pid)! - 1;
        rem.set(pid, r); a.parts.setBricks(bricksOf(r));
        ageQueue();
        timeTag?.set(`t = ${now}`);
        if (q && (now - sliceStart) % q === 0) clk.parts.setFill(0);
      }
      labelBlock(blk, Math.max(0.001, (now - curBlkT0) * u()));
    },
    /** idle CPU for n ticks */
    async idle(ctx: StepCtx, n: number, msPerUnit = 450) {
      for (let k = 0; k < n; k++) {
        await ctx.wait(msPerUnit); now++;
        ageQueue();
        timeTag?.set(`t = ${now}`);
      }
    },
    mark(t = now, txt?: string) { tick(t, txt); },
    remaining: (pid: string) => rem.get(pid)!,
    waited: (pid: string) => waitN.get(pid)!,
    queueOrder: () => [...queue],
    running: () => onCpu,

    /** replay a whole scheduling algorithm */
    async simulate(ctx: StepCtx, procs: RunProc[], algo: SchedAlgo, opt: {
      q?: number; ms?: number; hop?: number; brick?: number; total?: number;
      label?: (pid: string, wait: number) => string;
      onTick?: (t: number, pid: string) => void;
      onSeg?: (i: number, pid: string, start: number, end: number) => void;
      captions?: (pid: string, start: number, end: number) => string | null;
      preemptCaption?: (pid: string, by: string, t: number) => string | null;
      endCaption?: (res: SchedResult) => string;
    } = {}): Promise<SchedResult> {
      const q = opt.q ?? 2, ms = opt.ms ?? 420, hop = opt.hop ?? 560;
      const ps: Proc[] = procs.map(p => ({ pid: p.pid, burst: p.burst, arrival: p.arrival ?? 0, prio: p.prio ?? 0 }));
      const res = schedule(ps, algo, q);
      kit.begin(ctx, procs, { total: opt.total ?? res.end, brick: opt.brick, label: opt.label });
      const arrived = new Set<string>();
      const admit = async (t: number) => {
        for (const p of [...ps].sort((a, c) => a.arrival - c.arrival)) if (p.arrival <= t && !arrived.has(p.pid)) { arrived.add(p.pid); await kit.arrive(ctx, p.pid, hop); }
      };
      let cur: string | null = null;
      for (let si = 0; si < res.segs.length; si++) {
        const seg = res.segs[si];
        await admit(seg.start);
        if (seg.pid === 'idle') {
          if (cur && rem.get(cur)! > 0) { await kit.preempt(ctx, cur, hop); cur = null; }
          ctx.caption('The CPU is <b>idle</b>: nobody is ready');
          await kit.idle(ctx, seg.end - seg.start, ms);
          kit.mark(seg.end);
          continue;
        }
        if (cur && cur !== seg.pid) {
          if (rem.get(cur)! > 0) {
            const pc = algo === 'RR' ? true : (opt.preemptCaption?.(cur, seg.pid, seg.start) ?? `<b>${seg.pid}</b> beats <b>${cur}</b>: ${cur} is <b>preempted</b> and goes back to the queue`);
            await kit.preempt(ctx, cur, hop, pc);
          }
          cur = null;
        }
        if (cur !== seg.pid) { await kit.dispatch(ctx, seg.pid, hop); cur = seg.pid; }
        opt.onSeg?.(si, seg.pid, seg.start, seg.end);
        ctx.caption(opt.captions?.(seg.pid, seg.start, seg.end) ?? `<b>${seg.pid}</b> runs from t=${seg.start} to t=${seg.end}`);
        let t = seg.start;
        while (t < seg.end) {
          opt.onTick?.(t, seg.pid);
          await kit.run(ctx, seg.pid, 1, ms, algo === 'RR' ? q : 0);
          t += 1;
          if (rem.get(seg.pid) === 0) break;
          if (t < seg.end) await admit(t);
        }
        kit.mark(seg.end);
        if (rem.get(seg.pid) === 0) { await kit.finish(ctx, seg.pid, hop); cur = null; }
      }
      ctx.caption(opt.endCaption?.(res) ?? `All done at t=${res.end}. Average waiting time: <b>${+res.avg.wait.toFixed(2)}</b>`);
      timeTag?.set(`avg wait ${+res.avg.wait.toFixed(2)}`);
      return res;
    }
  };
  return kit;
}
export type CpuSched = ReturnType<typeof cpuSched>;
