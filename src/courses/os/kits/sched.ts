/* =========================================================
   Scheduler kit: processes are tokens with a stack of "work
   bricks" (1 brick = 1 time unit). They wait in a ready queue,
   hop onto a CPU core, lose a brick per tick, and a 3D Gantt
   strip grows in front. simulate() replays the exact result of
   the scheduling simulator, so numbers always match.
   ========================================================= */
import * as THREE from 'three';
import type { SceneBuilder, Actor, StepCtx, TagHandle } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL, mat, textOn } from '@/engine/materials';
import { schedule, type SchedAlgo, type Proc } from '@/sims/scheduling';
import { pcolor } from './common';

export interface SchedProc { pid: string; burst: number; arrival?: number; prio?: number; color?: string }

/** process token with work bricks */
export function procToken(pid: string, color: string, burst: number) {
  const g = new THREE.Group();
  const puck = M.block(1.05, 0.42, 1.05, color, [0, 0, 0], { r: 0.1 });
  g.add(puck);
  const front = M.faceText(pid, 1, 'z', { size: 60, weight: 800, color: textOn(color), height: 0.3 });
  front.position.set(0, 0.21, 0.527); g.add(front);
  const side = M.faceText(pid, 1, 'x', { size: 60, weight: 800, color: textOn(color), height: 0.3 });
  side.position.set(0.527, 0.21, 0); g.add(side);
  const bricks: THREE.Mesh[] = [];
  for (let i = 0; i < burst; i++) {
    const br = M.block(0.72, 0.15, 0.72, color, [0, 0.44 + i * 0.17, 0], { r: 0.04, edgeOpacity: 0.3 });
    g.add(br); bricks.push(br);
  }
  const setRemaining = (n: number) => bricks.forEach((b, i) => { b.visible = i < n; });
  return { obj: g, parts: { bricks, setRemaining, puck } };
}

export function schedKit(b: SceneBuilder, procs: SchedProc[], o: { cores?: number; slots?: number; gantt?: number; showGantt?: boolean; spawnX?: number } = {}) {
  const cores = o.cores ?? 1, slots = o.slots ?? Math.max(4, procs.length);
  const tray = b.add('queue', M.tray(slots, { label: 'Ready queue', slot: 1.35, depth: 1.8 }), { at: [-2.6, 0, 0], name: 'Ready queue', desc: 'Processes that are ready to run and waiting for a CPU core.' });
  const trayLen = tray.parts.length as number;
  const qStart = -2.6 - trayLen / 2 + 0.2;
  const slotPos = (i: number): V3 => [qStart + 1.35 * (i + 0.5), 0.22, 0];

  // NEW pad and DONE pad
  b.add('newpad', M.platform(2.4, 2.6, { label: 'New' }), { at: [-2.6 - trayLen / 2 - 2.4, 0, 0], name: 'New', desc: 'A process is being created.' });
  const doneX = 9.6;
  b.add('donepad', M.platform(2.8, 3.6 + (procs.length > 4 ? 1.2 : 0), { label: 'Done' }), { at: [doneX, 0, 0], name: 'Terminated', desc: 'Finished processes.' });

  // CPU cores
  const coreZ = (c: number) => (cores === 1 ? 0 : -((cores - 1) * 3.6) / 2 + c * 3.6);
  const cpus: Actor[] = [];
  for (let c = 0; c < cores; c++) {
    const plat = M.platform(3.4, 3.2, { label: cores > 1 ? `Core ${c}` : 'CPU core' });
    const chip = M.cpuChip({ size: 2.0, label: cores > 1 ? `C${c}` : 'CPU' });
    chip.obj.position.y = 0.32; plat.obj.add(chip.obj);
    cpus.push(b.add(cores > 1 ? `cpu${c}` : 'cpu', plat, { at: [5.0, 0, coreZ(c)], name: cores > 1 ? `CPU core ${c}` : 'CPU core', desc: 'Runs exactly one process at a time.' }));
  }
  const cpuTop = (c: number): V3 => [5.0, 0.74, coreZ(c)];

  // timer clock
  const clk = b.add('clock', M.clock({ r: 0.8 }), { at: [5.0, 0, coreZ(0) - (cores > 1 ? 2.6 : 2.7) - (cores > 1 ? (cores - 1) * 1.8 : 0)], name: 'Timer', desc: 'Fires an interrupt when a time slice ends.' });

  // Gantt strip
  const G_LEN = o.gantt ?? 15, gz = (cores > 1 ? (cores * 3.6) / 2 + 2.4 : 4.4);
  let gantt: Actor | null = null;
  if (o.showGantt !== false) {
    gantt = b.add('gantt', { obj: M.block(G_LEN + 0.6, 0.18, 1.5, PAL.slabTop, [0, 0, 0], { r: 0.06 }) }, { at: [1.2, 0, gz], name: 'Gantt chart', desc: 'Which process ran at each moment.' });
    const lt = M.faceText('Timeline (Gantt chart)', 1, 'z', { size: 28, weight: 600, color: PAL.dark ? '#DDE5E1' : '#2C302E', height: 0.17 });
    lt.position.set(-(G_LEN + 0.6) / 2 + 0.2 + lt.scale.x / 2, 0.09, 0.754); gantt.obj.add(lt);
  }
  const ganttG = new THREE.Group(); b.deco(ganttG);

  // tokens
  const spawnX = o.spawnX ?? -2.6 - trayLen / 2 - 2.4;
  const tok = new Map<string, Actor>();
  const meta = new Map<string, SchedProc>();
  procs.forEach((p, i) => {
    const color = p.color ?? pcolor(i);
    const a = b.add(`p:${p.pid}`, procToken(p.pid, color, p.burst), { at: [spawnX, 0.32, 0], name: `Process ${p.pid}`, desc: `Needs ${p.burst} time unit${p.burst > 1 ? 's' : ''} of CPU${p.prio != null ? `, priority ${p.prio}` : ''}.`, hidden: true });
    tok.set(p.pid, a); meta.set(p.pid, { ...p, color });
  });

  // state
  let queue: string[] = [];
  const rem = new Map<string, number>();
  const onCore: (string | null)[] = Array(cores).fill(null);
  let doneCount = 0;
  let timeTag: TagHandle | null = null;

  const reset = () => {
    queue = []; doneCount = 0; onCore.fill(null);
    procs.forEach(p => { rem.set(p.pid, p.burst); tok.get(p.pid)!.parts.setRemaining(p.burst); });
    ganttG.clear();
    clk.parts.setFill(0);
  };
  b.onReset(reset);
  reset();

  const kit = {
    tok, cpus, clock: clk, gantt, queueActor: tray,
    slotPos,
    /** show all tokens directly in the queue (no animation) */
    place(order: string[] = procs.map(p => p.pid)) {
      queue = [...order];
      order.forEach((pid, i) => { const a = tok.get(pid)!; a.obj.visible = true; a.obj.position.set(...slotPos(i)); });
    },
    async arrive(ctx: StepCtx, pid: string) {
      const a = tok.get(pid)!;
      a.obj.visible = true;
      a.obj.position.set(spawnX, 3.5, 0);
      await a.moveTo([spawnX, 0.32, 0], 380);
      queue.push(pid);
      ctx.caption(`<b>${pid}</b> arrives and joins the ready queue`);
      await a.hop(slotPos(queue.length - 1), 550, 0.9);
    },
    async relayout(_ctx: StepCtx) {
      await Promise.all(queue.map((pid, i) => tok.get(pid)!.moveTo(slotPos(i), 380)));
    },
    async dispatch(ctx: StepCtx, pid: string, core = 0) {
      queue = queue.filter(x => x !== pid);
      onCore[core] = pid;
      ctx.caption(`Scheduler picks <b>${pid}</b> → CPU${cores > 1 ? ' core ' + core : ''}`);
      await Promise.all([tok.get(pid)!.hop(cpuTop(core), 650, 1.6), kit.relayout(ctx)]);
    },
    async preempt(ctx: StepCtx, pid: string, core = 0) {
      onCore[core] = null;
      queue.push(pid);
      ctx.caption(`Time slice over: <b>${pid}</b> goes to the back of the queue`);
      await tok.get(pid)!.hop(slotPos(queue.length - 1), 650, 1.6);
    },
    async finish(ctx: StepCtx, pid: string, core = 0) {
      onCore[core] = null;
      const i = doneCount++;
      ctx.caption(`<b>${pid}</b> is finished`);
      await tok.get(pid)!.hop([doneX - 0.6 + (i % 2) * 1.2, 0.32, -1.1 + Math.floor(i / 2) * 1.25], 650, 1.4);
    },
    /** run a process for `units` ticks, drawing Gantt blocks from time t0 */
    async runUnits(ctx: StepCtx, pid: string, units: number, t0: number, total: number, msPerUnit = 520, core = 0) {
      const a = tok.get(pid)!, color = meta.get(pid)!.color!;
      const u = G_LEN / Math.max(1, total);
      let blk: THREE.Mesh | null = null;
      if (gantt) {
        blk = M.block(u, 0.3, 1.0 - (cores > 1 ? 0 : 0), color, [0, 0, 0], { r: 0.04 });
        blk.position.set(1.2 - G_LEN / 2 + u * t0 + u / 2, 0.18, gz + (cores > 1 ? (core - (cores - 1) / 2) * 0.4 : 0));
        blk.scale.x = 0.001; ganttG.add(blk);
        const lab = M.flatText(pid, 1, { size: 44, weight: 800, color: textOn(color), height: 0.28, angle: 0 });
        lab.position.y = 0.151; blk.add(lab); lab.visible = false;
        (blk as any).lab = lab;
      }
      for (let k = 0; k < units; k++) {
        const r = rem.get(pid)! - 1;
        await ctx.tween(msPerUnit, t => {
          clk.parts.setFill(t);
          if (blk) { const w = (k + t) / units; blk.scale.x = Math.max(0.001, w); blk.position.x = 1.2 - G_LEN / 2 + u * t0 + (u * units * w) / 2; }
        }, (x: number) => x);
        rem.set(pid, r); a.parts.setRemaining(r);
        if (timeTag) timeTag.set(`t = ${t0 + k + 1}`);
      }
      if (blk) { blk.scale.x = 1; blk.position.x = 1.2 - G_LEN / 2 + u * t0 + (u * units) / 2; blk.scale.x = units; const lab = (blk as any).lab; lab.visible = true; lab.scale.x = 1 / units; }
      clk.parts.setFill(0);
    },
    /** replay an entire scheduling algorithm on the scene */
    async simulate(ctx: StepCtx, algo: SchedAlgo, q = 2, msPerUnit = 480) {
      const ps: Proc[] = procs.map(p => ({ pid: p.pid, burst: p.burst, arrival: p.arrival ?? 0, prio: p.prio ?? 0 }));
      const res = schedule(ps, algo, q);
      timeTag = ctx.tag('t = 0', [5.0, 3.4, coreZ(0)], { cls: 'big' });
      const arrived = new Set<string>();
      const admit = async (t: number) => {
        for (const p of [...ps].sort((a, b) => a.arrival - b.arrival)) if (p.arrival <= t && !arrived.has(p.pid)) { arrived.add(p.pid); await kit.arrive(ctx, p.pid); }
      };
      let cur: string | null = null;
      for (const seg of res.segs) {
        await admit(seg.start);
        if (seg.pid === 'idle') {
          if (cur && rem.get(cur)! > 0) { await kit.preempt(ctx, cur); cur = null; }
          ctx.caption('CPU is <b>idle</b>: nobody is ready');
          await ctx.wait(msPerUnit * (seg.end - seg.start));
          continue;
        }
        if (cur && cur !== seg.pid) { if (rem.get(cur)! > 0) await kit.preempt(ctx, cur); cur = null; }
        if (cur !== seg.pid) { await kit.dispatch(ctx, seg.pid); cur = seg.pid; }
        ctx.caption(`<b>${seg.pid}</b> runs from t=${seg.start} to t=${seg.end}`);
        for (let t = seg.start; t < seg.end; t++) {
          await kit.runUnits(ctx, seg.pid, 1, t, res.end, msPerUnit);
          await admit(t + 1);
          if (rem.get(seg.pid) === 0) { await kit.finish(ctx, seg.pid); cur = null; break; }
        }
      }
      const avg = res.avg.wait.toFixed(2);
      ctx.caption(`All done at t=${res.end}. Average waiting time: <b>${avg}</b>`);
      timeTag.set(`avg wait ${avg}`);
      return res;
    },
    remaining: (pid: string) => rem.get(pid)!,
    queueOrder: () => [...queue]
  };
  void mat;
  return kit;
}
export type SchedKit = ReturnType<typeof schedKit>;
