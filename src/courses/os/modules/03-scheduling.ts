/* =========================================================
   Module 03 · CPU Scheduling
   Every lesson uses the scheduling stage from kits/cpusched:
   processes are pucks with a stack of work bricks, they wait in
   the ready queue, hop onto the CPU, lose a brick per tick and
   a Gantt strip fills in. All numbers come from the simulator
   (src/sims/scheduling.ts) or from small exact loops below.
   ========================================================= */
import * as THREE from 'three';
import { defineLesson, type Module } from '@/platform/types';
import type { Actor, SceneBuilder, StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL } from '@/engine/materials';
import { schedule, type Proc } from '@/sims/scheduling';
import { cpuSched, slotTray, workToken, type CpuSched, type RunProc } from '../kits/cpusched';
import { beatKeeper } from '../kits/process';
import { pcolor } from '../kits/common';

const fmt = (n: number) => String(+n.toFixed(2));
const MAIN = ['queue', 'newpad', 'sched', 'donepad', 'cpu', 'clock', 'gantt'];
/** token actors must be in focus too, or they are drawn dimmed */
const toks = (prefix: string, ids: string[]) => ids.map(i => prefix + i);
const PT = (n: number) => toks('p:', ['P1', 'P2', 'P3', 'P4', 'P5'].slice(0, n));
const MQT = toks('m:', ['S1', 'S2', 'I1', 'I2', 'B1', 'B2', 'A', 'B']);
const MCT = toks('t:', ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7']);

/* =========================================================
   1. Why scheduling
   ========================================================= */
const whyScheduling = defineLesson({
  id: 'why-scheduling',
  title: 'Why Scheduling?',
  sub: 'The goals a scheduler juggles, and why they conflict.',
  min: 6,
  learn: [['Why the OS needs a scheduler', 1], ['CPU bursts and I/O bursts', 2], ['The numbers used to judge a scheduler', 3]],
  scene: b => cpuSched(b, ['P1', 'P2', 'P3', 'P4', 'P5'], { slots: 5, io: true }),
  steps: [
    {
      label: 'The problem', icon: 'calendar', title: 'More work than cores',
      body: ['There are usually far more ready processes than CPU cores. The **scheduler** decides which one runs next and for how long.', 'A good choice makes the computer feel fast. A bad one makes it stutter.'],
      widget: [{ t: 'stat', v: '300+', c: 'processes on an idle laptop, sharing a few cores' }],
      focus: 'all', dim: false,
      async play(ctx, k) {
        const procs: RunProc[] = [{ pid: 'P1', burst: 3 }, { pid: 'P2', burst: 2 }, { pid: 'P3', burst: 4 }, { pid: 'P4', burst: 1 }, { pid: 'P5', burst: 2 }];
        await ctx.loop(async () => {
          await k.simulate(ctx, procs, 'RR', {
            q: 2, ms: 320, hop: 420,
            captions: pid => { const n = k.queueOrder().length; return `<b>${pid}</b> has the only core. ${n ? `<b>${n}</b> other${n > 1 ? 's' : ''} must wait` : 'Nobody else is waiting'}`; },
            endCaption: r => `5 processes, 1 core: the scheduler made <b>${r.segs.length}</b> choices in ${r.end} ticks`
          });
          await ctx.wait(2200);
        });
      }
    },
    {
      label: 'Bursts', icon: 'bolt', title: 'CPU bursts and I/O bursts',
      body: ['Programs alternate between **CPU bursts** (computing) and **I/O bursts** (waiting for disk, network, keyboard).', 'Interactive apps have short CPU bursts; number crunchers have long ones. While one process waits for I/O, another can use the CPU.'],
      widget: [{ t: 'timeline', items: ['CPU', 'I/O', 'I/O', 'I/O', 'CPU', 'I/O', 'I/O', 'I/O', 'CPU'], head: ['P1, the text editor, over time', 'time →'], cap: ['short CPU bursts, long waits', ''] }],
      focus: 'all', dim: false,
      async play(ctx, k) {
        const keep = beatKeeper(ctx);
        const ms = 420, hop = 520;
        const label = (pid: string, w: number) => `${pid === 'P1' ? 'editor' : 'encoder'} · wait ${w}`;
        const ioTrip = async (pid: string) => {
          await k.toIO(ctx, pid, 0, hop, false);
          await ctx.actor('disk').pulse(1, 0.06);
        };
        await ctx.loop(async () => {
          keep(0);
          k.begin(ctx, [{ pid: 'P1', burst: 3 }, { pid: 'P2', burst: 6 }], { total: 9, label });
          await k.arrive(ctx, 'P1', hop, false);
          await k.arrive(ctx, 'P2', hop, false);
          ctx.caption('<b>P1</b> is a text editor: short bursts of work. <b>P2</b> is a video encoder: one long burst');
          await ctx.wait(900);
          // t0-1: P1 computes briefly, then waits for the disk
          await k.dispatch(ctx, 'P1', hop, false);
          ctx.caption('<b>P1</b> runs a short <b>CPU burst</b> (1 unit)…');
          await k.run(ctx, 'P1', 1, ms); k.mark();
          ctx.caption('…then starts an <b>I/O burst</b>: it waits for the disk and leaves the CPU');
          await ioTrip('P1');
          // t1-4: P2 uses the CPU while P1 waits
          await k.dispatch(ctx, 'P2', hop, false);
          ctx.caption('While P1 waits, <b>P2</b> uses the CPU: no time is wasted');
          for (let i = 1; i < 4; i++) { keep(i); await k.run(ctx, 'P2', 1, ms, 3); }
          k.mark();
          keep(4);
          ctx.caption('The disk is done: <b>P1</b> is ready again. P2’s time slice is over too');
          await ctx.send([ctx.actor('disk'), k.tok.get('P1')!], { color: PAL.p4, label: 'data', size: 0.6, speed: 90 });
          await k.fromIO(ctx, 'P1', hop, false);
          await k.preempt(ctx, 'P2', hop, false);
          // t4-5: P1 again, then I/O again
          await k.dispatch(ctx, 'P1', hop, false);
          ctx.caption('<b>P1</b> computes for 1 unit again, then goes back to waiting');
          await k.run(ctx, 'P1', 1, ms); k.mark();
          await ioTrip('P1');
          // t5-8: P2 finishes its long burst
          await k.dispatch(ctx, 'P2', hop, false);
          ctx.caption('<b>P2</b> is <b>CPU-bound</b>: it just keeps computing');
          for (let i = 5; i < 8; i++) { keep(i); await k.run(ctx, 'P2', 1, ms, 3); }
          k.mark();
          await k.finish(ctx, 'P2', hop, false);
          await ctx.send([ctx.actor('disk'), k.tok.get('P1')!], { color: PAL.p4, label: 'data', size: 0.6, speed: 90 });
          await k.fromIO(ctx, 'P1', hop, false);
          await k.dispatch(ctx, 'P1', hop, false);
          keep(8);
          ctx.caption('<b>P1</b> is <b>I/O-bound</b>: it spent most of its life waiting, not computing');
          await k.run(ctx, 'P1', 1, ms); k.mark();
          await k.finish(ctx, 'P1', hop, false);
          ctx.caption('Mixing both kinds keeps the CPU <b>and</b> the disk busy');
          await ctx.wait(2400);
        });
      }
    },
    {
      label: 'Goals', icon: 'flag', title: 'What “good” means',
      body: ['Schedulers try to maximise **throughput** and CPU use, and minimise **waiting time**, **turnaround time** and **response time**, all while being fair.', 'These goals pull in different directions, so every algorithm is a compromise.'],
      widget: [{ t: 'table', head: ['Metric', 'Meaning'], rows: [['Turnaround', 'finish − arrival'], ['Waiting', 'time spent in ready queue'], ['Response', 'first run − arrival'], ['Throughput', 'jobs done per unit of time']] }],
      focus: 'all', dim: false,
      async play(ctx, k) {
        const procs: RunProc[] = [{ pid: 'P1', burst: 5 }, { pid: 'P2', burst: 3, arrival: 1 }, { pid: 'P3', burst: 1, arrival: 2 }, { pid: 'P4', burst: 2, arrival: 3 }];
        await ctx.loop(async () => {
          const res = await k.simulate(ctx, procs, 'FCFS', { ms: 330, hop: 420 });
          const r = res.rows.find(x => x.pid === 'P3')!;
          const p3 = k.tok.get('P3')!;
          await ctx.wait(1200);
          await p3.glow(1);
          const lines = [
            `<b>Turnaround</b>: P3 arrived at t=${r.arrival} and finished at t=${r.done}, so ${r.done} − ${r.arrival} = <b>${r.tat}</b>`,
            `<b>Waiting</b>: of those ${r.tat} units, P3 needed ${r.burst} on the CPU. It sat in the queue for <b>${r.wait}</b>`,
            `<b>Response</b>: P3 first got the CPU at t=${r.arrival + r.resp}, ${r.resp} units after it arrived`,
            `<b>Throughput</b>: ${res.rows.length} jobs finished in ${res.end} units, about <b>${fmt(res.rows.length / res.end)}</b> jobs per unit`
          ];
          for (const l of lines) { ctx.caption(l); await ctx.wait(2600); }
          ctx.caption(`Averages for this run: turnaround <b>${fmt(res.avg.tat)}</b>, waiting <b>${fmt(res.avg.wait)}</b>, response <b>${fmt(res.avg.resp)}</b>`);
          await ctx.wait(2600);
          await p3.glow(0);
        });
      }
    }
  ]
});

/* =========================================================
   2. FCFS & SJF
   ========================================================= */
/** exponential averaging example (alpha = 0.5, first guess 10) */
const ACTUAL = [6, 4, 6, 4, 13, 13, 13];
const GUESS = ACTUAL.reduce((g, t) => [...g, 0.5 * t + 0.5 * g[g.length - 1]], [10]);

function predictBoard() {
  const g = new THREE.Group();
  const W = 8.8, D = 2.4;
  g.add(M.platform(W, D, { label: 'Guessed (yellow) vs actual (teal) CPU burst' }).obj);
  const H = 0.2;
  const bars: { guess: THREE.Mesh; real: THREE.Mesh | null; x: number }[] = [];
  GUESS.forEach((v, i) => {
    const x = -W / 2 + 0.75 + i * 1.04;
    const guess = M.block(0.38, v * H, 0.6, PAL.p2, [x - 0.21, 0.32, -0.2], { r: 0.04 });
    g.add(guess);
    let real: THREE.Mesh | null = null;
    if (i < ACTUAL.length) { real = M.block(0.38, ACTUAL[i] * H, 0.6, PAL.p1, [x + 0.21, 0.32, -0.2], { r: 0.04 }); g.add(real); }
    bars.push({ guess, real, x });
  });
  const show = (i: number, which: 'guess' | 'real', k: number) => {
    const m = which === 'guess' ? bars[i].guess : bars[i].real;
    if (!m) return;
    const h = (which === 'guess' ? GUESS[i] : ACTUAL[i]) * H;
    m.visible = k > 0.001; m.scale.y = Math.max(0.001, k); m.position.y = 0.32 + (h * k) / 2;
  };
  /** hidden, but full height so the camera frames the finished chart */
  const hideAll = () => bars.forEach(b => [b.guess, b.real].forEach((m, j) => {
    if (!m) return;
    const h = (j === 0 ? GUESS : ACTUAL)[bars.indexOf(b)] * H;
    m.visible = false; m.scale.y = 1; m.position.y = 0.32 + h / 2;
  }));
  const top = (i: number, which: 'guess' | 'real'): V3 => {
    const m = which === 'guess' ? bars[i].guess : bars[i].real!;
    const p = new THREE.Vector3(); m.getWorldPosition(p);
    const h = (which === 'guess' ? GUESS[i] : ACTUAL[i]) * H;
    return [p.x, 0.32 + h + 0.35, p.z];
  };
  hideAll();
  return { obj: g, parts: { bars, show, hideAll, top, H } };
}

const fcfsSjf = defineLesson({
  id: 'fcfs-and-sjf',
  title: 'FCFS & SJF',
  sub: 'First come first served, and shortest job first.',
  min: 7,
  learn: [['How FCFS works and the convoy effect', 1], ['Why SJF gives the lowest average wait', 2], ['How SRTF preempts a longer job', 3], ['How the OS guesses burst lengths', 4]],
  scene: b => {
    const k = cpuSched(b, ['P1', 'P2', 'P3', 'P4'], { slots: 4 });
    const board = b.add('predict', predictBoard(), { at: [k.trayU + 0.6, 0, -6.4], name: 'Burst predictions', desc: 'Yellow bars: the OS’s guess for each CPU burst. Teal bars: how long the burst really was. Each new guess = ½ · last burst + ½ · last guess.' });
    b.onReset(() => board.parts.hideAll());
    return { k, board };
  },
  steps: [
    {
      label: 'FCFS', icon: 'queue', title: 'First come, first served',
      body: ['**FCFS** runs processes in arrival order until each finishes. Simple and fair in a way, but a long job at the front makes everyone wait.', 'That pile-up is called the **convoy effect**.'],
      widget: [{ t: 'timeline', items: ['P1', 'P1', 'P1', 'P1', 'P2', 'P3'], head: ['FCFS: P1=24, P2=3, P3=3', 'time →'], cap: ['avg wait = 17', ''] }],
      focus: [...MAIN, ...PT(4)],
      async play(ctx, { k }) {
        const keep = beatKeeper(ctx);
        await ctx.loop(async () => {
          keep(0);
          await k.simulate(ctx, [{ pid: 'P1', burst: 24 }, { pid: 'P2', burst: 3 }, { pid: 'P3', burst: 3 }], 'FCFS', {
            brick: 3, ms: 130, hop: 450,
            onTick: (t, pid) => keep(pid === 'P1' ? Math.floor(t / 6) : pid === 'P2' ? 4 : 5),
            captions: pid => pid === 'P1' ? '<b>P1</b> came first and needs 24 units. P2 and P3 need only 3 each, but must wait: the <b>convoy effect</b>' : `<b>${pid}</b> finally gets the CPU`,
            endCaption: r => `Waits: ${r.rows.map(x => `${x.pid} ${x.wait}`).join(', ')}. Average wait <b>${fmt(r.avg.wait)}</b>`
          });
          await ctx.wait(2600);
        });
      }
    },
    {
      label: 'SJF', icon: 'arrow', title: 'Shortest job first',
      body: ['**SJF** always picks the job with the shortest next CPU burst. It gives the lowest possible average waiting time.', 'Same jobs as before: run P2, P3, then P1, and average wait drops from 17 to 3.'],
      widget: [{ t: 'timeline', items: ['P2', 'P3', 'P1', 'P1', 'P1', 'P1'], head: ['SJF: same jobs', 'time →'], cap: ['avg wait = 3', ''] }],
      focus: [...MAIN, ...PT(4)],
      async play(ctx, { k }) {
        const keep = beatKeeper(ctx);
        await ctx.loop(async () => {
          keep(0);
          await k.simulate(ctx, [{ pid: 'P1', burst: 24 }, { pid: 'P2', burst: 3 }, { pid: 'P3', burst: 3 }], 'SJF', {
            brick: 3, ms: 130, hop: 450,
            onTick: (t, pid) => keep(pid === 'P2' ? 0 : pid === 'P3' ? 1 : 2 + Math.floor((t - 6) / 6)),
            captions: (pid, s, e) => pid === 'P1' ? '<b>P1</b>, the long job, goes last' : `<b>${pid}</b> is the shortest job left (${e - s} units), so it jumps ahead`,
            endCaption: r => `Waits: ${r.rows.map(x => `${x.pid} ${x.wait}`).join(', ')}. Average wait <b>${fmt(r.avg.wait)}</b> instead of 17`
          });
          await ctx.wait(2600);
        });
      }
    },
    {
      label: 'Preemptive SJF', icon: 'bolt', title: 'SRTF: shortest remaining time first',
      body: ['SJF can also be **preemptive**. When a new job arrives that needs less time than the running job has **left**, the running job is pushed back to the queue. This is called **SRTF**.', 'It gives even lower waiting times, at the cost of more switches.'],
      widget: [{ t: 'timeline', items: ['P1', 'P2', 'P4', 'P1', 'P3'], head: ['P1 8@0 · P2 4@1 · P3 9@2 · P4 5@3', 'time →'], cap: ['avg wait = 6.5', 'burst @ arrival'] }],
      focus: [...MAIN, ...PT(4)],
      async play(ctx, { k }) {
        const keep = beatKeeper(ctx);
        await ctx.loop(async () => {
          keep(0);
          await k.simulate(ctx, [{ pid: 'P1', burst: 8 }, { pid: 'P2', burst: 4, arrival: 1 }, { pid: 'P3', burst: 9, arrival: 2 }, { pid: 'P4', burst: 5, arrival: 3 }], 'SRTF', {
            ms: 190, hop: 420,
            onSeg: i => keep(i),
            preemptCaption: (cur, by) => `<b>${by}</b> needs ${k.remaining(by)}, less than the ${k.remaining(cur)} that <b>${cur}</b> has left: ${cur} is <b>preempted</b>`,
            captions: pid => `<b>${pid}</b> has the shortest remaining time (${k.remaining(pid)})`,
            endCaption: r => `Waits: ${r.rows.map(x => `${x.pid} ${x.wait}`).join(', ')}. Average wait <b>${fmt(r.avg.wait)}</b>`
          });
          await ctx.wait(2600);
        });
      }
    },
    {
      label: 'The catch', icon: 'warn', title: 'You cannot see the future',
      body: ['The OS does not know how long a burst will be. It **predicts** from past bursts, often using an exponential average.', 'SJF can also **starve** long jobs if short ones keep arriving. Try both in the Playground.'],
      widget: [{ t: 'code', code: '/* predict next burst */\ntau_next = a * t_last + (1 - a) * tau;\n/* a = 0.5 is common */' }],
      focus: ['predict'],
      async play(ctx, { board }) {
        const B = board.parts;
        await ctx.loop(async () => {
          B.hideAll();
          for (let i = 0; i < ACTUAL.length; i++) {
            ctx.caption(i === 0 ? `No history yet, so the first guess is <b>${GUESS[0]}</b>` : `Guess for burst ${i + 1}: <b>${fmt(GUESS[i])}</b>`);
            await ctx.tween(450, x => B.show(i, 'guess', x));
            const tg = ctx.tag(fmt(GUESS[i]), B.top(i, 'guess'), { cls: 'mono' });
            await ctx.wait(500);
            await ctx.tween(450, x => B.show(i, 'real', x));
            const tr = ctx.tag(String(ACTUAL[i]), B.top(i, 'real'), { cls: 'ok' });
            ctx.caption(`It really took <b>${ACTUAL[i]}</b>. Next guess = ½ · ${ACTUAL[i]} + ½ · ${fmt(GUESS[i])} = <b>${fmt(GUESS[i + 1])}</b>`);
            await ctx.wait(1700);
            tg.remove(); tr.remove();
          }
          ctx.caption(`Guess for burst 8: <b>${fmt(GUESS[7])}</b>. The guess follows the real bursts, a little late`);
          await ctx.tween(450, x => B.show(7, 'guess', x));
          const t7 = ctx.tag(fmt(GUESS[7]), B.top(7, 'guess'), { cls: 'mono' });
          await ctx.wait(2800);
          t7.remove();
        });
      }
    }
  ]
});

/* =========================================================
   3. Round Robin
   ========================================================= */
const RR_JOBS: RunProc[] = [{ pid: 'P1', burst: 5 }, { pid: 'P2', burst: 3 }, { pid: 'P3', burst: 4 }];
const roundRobin = defineLesson({
  id: 'round-robin',
  title: 'Round Robin',
  sub: 'Fixed time slices in a circle: the basis of time-sharing.',
  min: 7,
  learn: [['How time slices rotate the CPU', 1], ['How the quantum size changes behaviour', 2], ['Response time vs turnaround', 3]],
  scene: b => cpuSched(b, ['P1', 'P2', 'P3'], { slots: 3 }),
  steps: [
    {
      label: 'Time slices', icon: 'clock', title: 'Everyone gets a turn',
      body: ['**Round Robin** gives each ready process a **time quantum** (say 10 ms). When it expires, the process goes to the back of the queue.', 'No one waits more than (n − 1) × quantum to run again.'],
      widget: [{ t: 'timeline', items: ['P1', 'P2', 'P3', 'P1', 'P2', 'P3', 'P1'], head: ['RR, quantum = 2', 'time →'], cap: ['P1=5, P2=3, P3=4', '1 core'] }],
      focus: 'all', dim: false,
      async play(ctx, k) {
        const keep = beatKeeper(ctx);
        await ctx.loop(async () => {
          keep(0);
          await k.simulate(ctx, RR_JOBS, 'RR', {
            q: 2, ms: 380, hop: 480,
            onSeg: i => keep(i),
            captions: (pid, s, e) => e - s < 2 ? `<b>${pid}</b> needs only ${e - s} more unit: it finishes before the timer runs out` : `<b>${pid}</b> gets a slice of 2 units. The <b>timer</b> counts it down`,
            endCaption: r => `Everyone took turns. Average wait <b>${fmt(r.avg.wait)}</b>, ${r.switches} switches`
          });
          await ctx.wait(2400);
        });
      }
    },
    {
      label: 'Choosing q', icon: 'gear', title: 'Picking the quantum',
      body: ['If the quantum is **too large**, RR becomes FCFS. If it is **too small**, the CPU spends its time context switching.', 'A rule of thumb: about 80% of CPU bursts should finish within one quantum.'],
      widget: [{ t: 'table', head: ['Quantum', 'Effect'], rows: [['1 ms', 'snappy, high overhead'], ['10–100 ms', 'typical'], ['∞', 'same as FCFS']] }],
      focus: 'all', dim: false,
      async play(ctx, k) {
        const qs = [1, 3, 6];
        await ctx.loop(async i => {
          const q = qs[i % qs.length];
          const tag = ctx.tag(`quantum = ${q}`, k.queueA, { cls: 'accent', dy: 2.6 });
          const res = await k.simulate(ctx, RR_JOBS, 'RR', {
            q, ms: 260, hop: 380,
            onSeg: () => tag.set(`quantum = ${q} · switches ${k.switches}`),
            captions: pid => q >= 5 ? `Quantum ${q} is longer than any job: <b>${pid}</b> runs to the end, just like FCFS` : `Quantum ${q}: <b>${pid}</b> runs, then the timer forces a switch`,
            endCaption: r => `Quantum ${q}: <b>${r.switches}</b> context switches, average wait <b>${fmt(r.avg.wait)}</b>${q >= 5 ? ' (same as FCFS)' : ''}`
          });
          tag.set(`quantum = ${q} · switches ${res.switches}`);
          await ctx.wait(2600);
          tag.remove();
        });
      }
    },
    {
      label: 'Trade-offs', icon: 'swap', title: 'Response vs turnaround',
      body: ['RR gives great **response time**, which is why interactive systems love it. Average **turnaround** is often worse than SJF.', 'Experiment with the quantum in the Playground to see it change.'],
      widget: [{ t: 'compare', a: ['Good at', 'Response time, fairness, no starvation'], b: ['Weak at', 'Turnaround, switching overhead'], hl: 'a' }],
      focus: 'all', dim: false,
      async play(ctx, k) {
        const ps: Proc[] = RR_JOBS.map(p => ({ pid: p.pid, burst: p.burst, arrival: 0, prio: 0 }));
        const sjf = schedule(ps, 'SJF');
        await ctx.loop(async () => {
          const seen = new Set<string>();
          const rr = await k.simulate(ctx, RR_JOBS, 'RR', {
            q: 2, ms: 330, hop: 420,
            captions: (pid, s) => {
              if (seen.has(pid)) return `<b>${pid}</b> is back for another slice`;
              seen.add(pid);
              return `<b>${pid}</b> gets its first turn at t=${s}: response time <b>${s}</b>`;
            },
            endCaption: r => `Round Robin: average response <b>${fmt(r.avg.resp)}</b>, average turnaround <b>${fmt(r.avg.tat)}</b>`
          });
          await ctx.wait(2600);
          ctx.caption(`SJF on the same jobs: response <b>${fmt(sjf.avg.resp)}</b> (worse), turnaround <b>${fmt(sjf.avg.tat)}</b> (better than ${fmt(rr.avg.tat)})`);
          await ctx.wait(3200);
        });
      }
    }
  ]
});

/* =========================================================
   4. Priority & multilevel queues
   ========================================================= */
interface MQ { trays: Actor[]; cpu2: Actor; io2: Actor; tok: Map<string, Actor>; slot: (lvl: number, i: number) => V3; cpuTop: V3; ioTop: V3 }
function multiLevel(b: SceneBuilder, k: CpuSched): MQ {
  const SLOT = 1.35, n = 4, L = n * SLOT + 0.4;
  const right = k.trayU + (5 * SLOT + 0.4) / 2;
  const cx = right - L / 2, zs = [-5.2, -7.3, -9.4];
  const names = ['Queue 0 · highest', 'Queue 1', 'Queue 2 · lowest'];
  const descs = ['Top queue. Whenever it holds a job, that job runs first.', 'Middle queue. Runs only when queue 0 is empty.', 'Bottom queue. Runs only when both queues above are empty.'];
  const trays = zs.map((z, i) => b.add('mq' + i, slotTray(n, { label: names[i], slot: SLOT, depth: 1.7 }), { at: [cx, 0, z], name: names[i], desc: descs[i] }));
  const plat = M.platform(3.0, 3.0, { label: 'CPU core' });
  const chip = M.cpuChip({ size: 1.7 }); chip.obj.position.y = 0.32; plat.obj.add(chip.obj);
  const cpu2 = b.add('cpu2', plat, { at: [k.cpuU, 0, zs[1]], name: 'CPU core', desc: 'Always serves the highest non-empty queue.' });
  const io2 = b.add('io2', M.platform(2.4, 2.4, { label: 'I/O wait' }), { at: [k.cpuU + 3.2, 0, zs[2]], name: 'Waiting for I/O', desc: 'A job that gives up the CPU early (to wait for a key press or the disk) waits here.' });
  const defs: [string, string, string][] = [
    ['S1', PAL.p5, 'System job (part of the OS).'], ['S2', PAL.p5, 'Another system job.'],
    ['I1', PAL.p1, 'Interactive job: a text editor.'], ['I2', PAL.p1, 'Interactive job: a chat app.'],
    ['B1', PAL.p6, 'Batch job: a long backup.'], ['B2', PAL.p6, 'Batch job: a report generator.'],
    ['A', PAL.p2, 'A CPU-bound job: it always uses its whole quantum.'], ['B', PAL.p4, 'An interactive job: it gives up the CPU early to wait for I/O.']
  ];
  const tok = new Map<string, Actor>();
  defs.forEach(([id, c, d]) => tok.set(id, b.add('m:' + id, workToken(id, c), { at: [cx, 0.22, zs[0]], name: `Job ${id}`, desc: d, hidden: true })));
  tok.forEach(a => a.parts.setBricks(0));
  const slot = (lvl: number, i: number): V3 => [right - 0.2 - SLOT * (i + 0.5), 0.22, zs[lvl]];
  return { trays, cpu2, io2, tok, slot, cpuTop: [k.cpuU, 0.75, zs[1]], ioTop: [k.cpuU + 3.2, 0.32, zs[2]] };
}

/** tiny queue model for the multilevel steps */
function mqRunner(ctx: StepCtx, mq: MQ) {
  const qs: string[][] = [[], [], []];
  const T = (id: string) => mq.tok.get(id)!;
  const relayout = (ms = 320) => Promise.all(qs.flatMap((q, l) => q.map((id, i) => T(id).moveTo(mq.slot(l, i), ms))));
  return {
    qs,
    put(id: string, lvl: number) { qs[lvl].push(id); const a = T(id); a.obj.visible = true; a.obj.position.set(...mq.slot(lvl, qs[lvl].length - 1)); },
    async enter(id: string, lvl: number) { const a = T(id); a.obj.visible = true; const p = mq.slot(lvl, qs[lvl].length); a.obj.position.set(p[0] - 5, 2.5, p[2]); qs[lvl].push(id); await a.hop(p, 650, 1.0); },
    async toCpu(id: string) { qs.forEach(q => { const i = q.indexOf(id); if (i >= 0) q.splice(i, 1); }); await Promise.all([T(id).hop(mq.cpuTop, 600, 1.4), relayout()]); },
    async back(id: string, lvl: number, front = false) { if (front) qs[lvl].unshift(id); else qs[lvl].push(id); await Promise.all([T(id).hop(mq.slot(lvl, front ? 0 : qs[lvl].length - 1), 600, 1.4), relayout()]); },
    async done(id: string) { await T(id).moveTo([mq.cpuTop[0] + 2.4, 0.6, mq.cpuTop[2]], 450); T(id).obj.visible = false; },
    async run(ms: number) { await ctx.all(mq.cpu2.pulse(1, 0.04), ctx.wait(ms)); },
    relayout
  };
}

const priorityMlfq = defineLesson({
  id: 'priority-and-mlfq',
  title: 'Priority & Multilevel Queues',
  sub: 'Important work first, and learning priorities from behaviour.',
  min: 8,
  learn: [['How priority scheduling picks', 1], ['Why low priority can starve, and how aging helps', 2], ['Multilevel queues', 3], ['How MLFQ learns who is interactive', 4]],
  scene: b => {
    const k = cpuSched(b, ['P1', 'P2', 'P3', 'P4', 'P5'], { slots: 5 });
    const mq = multiLevel(b, k);
    return { k, mq };
  },
  steps: [
    {
      label: 'Priority', icon: 'flag', title: 'Priority scheduling',
      body: ['Each process gets a **priority** number, and the highest priority ready process runs. Here a **smaller number means higher priority**. Ties are broken by FCFS or RR.', 'Low-priority work can **starve**. The fix is **aging**: slowly raise a waiting process’s priority.'],
      widget: [{ t: 'table', head: ['Process', 'Priority', 'Runs'], rows: [['P2', '1 (high)', '1st'], ['P4', '2', '2nd'], ['P1', '3', '3rd'], ['P3', '4 (low)', 'last']] }],
      focus: [...MAIN, ...PT(5)],
      async play(ctx, { k }) {
        const procs: RunProc[] = [{ pid: 'P1', burst: 4, prio: 3 }, { pid: 'P2', burst: 3, prio: 1 }, { pid: 'P3', burst: 2, prio: 4 }, { pid: 'P4', burst: 2, prio: 2 }];
        const pr = new Map(procs.map(p => [p.pid, p.prio!]));
        await ctx.loop(async () => {
          await k.simulate(ctx, procs, 'PRIO', {
            ms: 330, hop: 440,
            label: (pid, w) => `prio ${pr.get(pid)} · wait ${w}`,
            captions: pid => `<b>${pid}</b> has the best priority in the queue (<b>${pr.get(pid)}</b>), so it runs`,
            endCaption: r => `Order: ${r.segs.map(s => s.pid).join(' → ')}. Priority decided everything, not arrival`
          });
          await ctx.wait(2400);
        });
      }
    },
    {
      label: 'Starvation & aging', icon: 'warn', title: 'Starvation, and the fix: aging',
      body: ['If high-priority work keeps arriving, a low-priority process may **never** run. That is **starvation**.', 'With **aging**, the longer a process waits, the better its priority gets. Here every 2 units of waiting improve it by 1, so P3 soon reaches the top and runs.'],
      widget: [{ t: 'list', items: ['No aging: P1, P2 and P4 keep coming back, so P3 waits forever', 'Aging: every 2 units waited, priority improves by 1'], cycle: true }],
      focus: [...MAIN, ...PT(5)],
      async play(ctx, { k }) {
        const keep = beatKeeper(ctx);
        const ms = 300, hop = 420, T = 12;
        const BASE: Record<string, number> = { P1: 1, P2: 1, P3: 4, P4: 1 };
        const SLOT: Record<string, number> = { P1: 0, P2: 1, P4: 2, P3: 3 };
        const phase = async (aging: boolean) => {
          keep(aging ? 1 : 0);
          const prio = new Map<string, number>(), arr = new Map<string, number>();
          k.begin(ctx, ['P1', 'P2', 'P3', 'P4'].map(pid => ({ pid, burst: 2 })), { total: T, label: (pid, w) => `prio ${prio.get(pid)} · wait ${w}` });
          const events: { pid: string; t: number }[] = [{ pid: 'P3', t: 0 }, { pid: 'P1', t: 0 }, { pid: 'P2', t: 1 }, { pid: 'P4', t: 3 }];
          const finished = new Set<string>();
          let cur: string | null = null;
          for (let t = 0; t < T; t++) {
            for (const ev of events.filter(e => e.t === t)) {
              const again = finished.has(ev.pid);
              if (again) { k.clearDone(ev.pid); k.renew(ev.pid, 2); finished.delete(ev.pid); }
              prio.set(ev.pid, BASE[ev.pid]); arr.set(ev.pid, t);
              if (t > 0) ctx.caption(again ? `<b>${ev.pid}</b> comes back with new high-priority work` : `<b>${ev.pid}</b> arrives with priority ${BASE[ev.pid]}`);
              await k.arrive(ctx, ev.pid, hop, false);
            }
            if (!cur) {
              const q = k.queueOrder().sort((a, c) => prio.get(a)! - prio.get(c)! || arr.get(a)! - arr.get(c)!);
              cur = q[0];
              await k.dispatch(ctx, cur, hop, false);
              ctx.caption(cur === 'P3'
                ? '<b>P3</b> has climbed to priority 1 and waited longest: it finally runs. <b>Aging</b> beat starvation'
                : `<b>${cur}</b> (priority ${prio.get(cur)}) runs. <b>P3</b> (priority ${prio.get('P3')}) has waited ${k.waited('P3')}`);
            }
            await k.run(ctx, cur, 1, ms);
            if (aging) {
              for (const w of k.queueOrder()) {
                if (k.waited(w) % 2 === 0 && prio.get(w)! > 1) {
                  prio.set(w, prio.get(w)! - 1); k.refreshTag(w);
                  if (w === 'P3') ctx.caption(`P3 has waited ${k.waited(w)}: aging improves its priority to <b>${prio.get(w)}</b>`);
                  k.tok.get(w)!.pulse(1, 0.15).catch(() => undefined);
                }
              }
            }
            if (k.remaining(cur) === 0) {
              k.mark();
              await k.finish(ctx, cur, hop, false, SLOT[cur]);
              finished.add(cur);
              if (cur !== 'P3') events.push({ pid: cur, t: t + 1 + 3 });
              cur = null;
            }
          }
          if (!aging) ctx.caption(`P3 has waited <b>${k.waited('P3')}</b> and high-priority work keeps coming. It may never run: <b>starvation</b>`);
          else ctx.caption('With aging, every process eventually reaches the top. Nobody starves');
          await ctx.wait(3000);
        };
        await ctx.loop(async () => {
          await phase(false);
          ctx.caption('Now switch on <b>aging</b>: every 2 units of waiting improve priority by 1');
          await ctx.wait(1800);
          await phase(true);
        });
      }
    },
    {
      label: 'Multilevel', icon: 'stack', title: 'Multilevel queues',
      body: ['A **multilevel queue** keeps separate queues: system, interactive, batch. Each queue has its own algorithm and higher queues always win.', 'Processes stay in their queue for life.'],
      widget: [{ t: 'layers', rows: [['System', ['RR q=8'], true], ['Interactive', ['RR q=16']], ['Batch', ['FCFS']]] }],
      focus: ['mq0', 'mq1', 'mq2', 'cpu2', ...MQT],
      async play(ctx, { mq }) {
        ctx.tag('System jobs · RR', mq.trays[0], { dy: 1.0, cls: 'soft' }); ctx.tag('Interactive · RR', mq.trays[1], { dy: 1.0, cls: 'soft' }); ctx.tag('Batch · FCFS', mq.trays[2], { dy: 1.0, cls: 'soft' });
        await ctx.loop(async () => {
          const r = mqRunner(ctx, mq);
          mq.tok.forEach(a => { a.obj.visible = false; });
          r.put('S1', 0); r.put('I1', 1); r.put('I2', 1); r.put('B1', 2); r.put('B2', 2);
          ctx.caption('Each kind of job has its <b>own queue</b>. Jobs never change queue');
          await ctx.wait(1400);
          ctx.caption('Queue 0 has a job, so it goes first. Lower queues must wait');
          await r.toCpu('S1'); await r.run(900); await r.done('S1');
          ctx.caption('Queue 0 is empty: now <b>queue 1</b> takes turns (Round Robin)');
          await r.toCpu('I1'); await r.run(700); await r.back('I1', 1);
          await r.toCpu('I2'); await r.run(700); await r.back('I2', 1);
          await r.toCpu('I1'); await r.run(500); await r.done('I1');
          await r.toCpu('I2'); await r.run(500); await r.done('I2');
          ctx.caption('Only when both higher queues are empty does <b>batch</b> work run');
          await r.toCpu('B1'); await r.run(800);
          ctx.caption('A new <b>system</b> job arrives: the batch job is pushed aside at once');
          await r.enter('S2', 0);
          await r.back('B1', 2, true);
          await r.toCpu('S2'); await r.run(800); await r.done('S2');
          ctx.caption('Back to batch work. If system jobs never stopped, batch work would <b>starve</b>');
          await r.toCpu('B1'); await r.run(900); await r.done('B1');
          await r.toCpu('B2'); await r.run(700); await r.done('B2');
          await ctx.wait(1200);
        });
      }
    },
    {
      label: 'MLFQ', icon: 'swap', title: 'Multilevel feedback queues',
      body: ['**MLFQ** lets processes move between queues. Use up a full quantum and you drop down; give up the CPU early (like interactive apps do) and you stay high.', 'The scheduler learns who is interactive without being told.'],
      widget: [{ t: 'list', items: ['New jobs start in top queue', 'Used whole quantum → move down', 'Yield early → stay', 'Periodically boost everyone back up'], cycle: true }],
      focus: ['mq0', 'mq1', 'mq2', 'cpu2', 'io2', ...MQT],
      async play(ctx, { mq }) {
        const keep = beatKeeper(ctx);
        ctx.tag('quantum 1', mq.trays[0], { dy: 1.0, cls: 'soft' }); ctx.tag('quantum 2', mq.trays[1], { dy: 1.0, cls: 'soft' }); ctx.tag('FCFS', mq.trays[2], { dy: 1.0, cls: 'soft' });
        const A = mq.tok.get('A')!, B = mq.tok.get('B')!;
        await ctx.loop(async () => {
          const r = mqRunner(ctx, mq);
          mq.tok.forEach(a => { a.obj.visible = false; });
          keep(0);
          ctx.caption('Two new jobs: <b>A</b> (number crunching) and <b>B</b> (a text editor). Both start at the <b>top</b>');
          await r.enter('A', 0); await r.enter('B', 0);
          await ctx.wait(600);
          keep(1);
          ctx.caption('<b>A</b> uses its whole quantum: it looks CPU-hungry, so it <b>moves down</b>');
          await r.toCpu('A'); await r.run(900); await r.back('A', 1);
          keep(2);
          ctx.caption('<b>B</b> runs briefly, then waits for a key press: it gave up the CPU early');
          await r.toCpu('B'); await r.run(350);
          await B.hop(mq.ioTop, 600, 1.2);
          ctx.caption('When the key arrives, <b>B</b> goes back to the <b>top</b> queue: it stays high');
          await ctx.wait(700);
          await r.back('B', 0);
          await r.toCpu('B'); await r.run(350);
          await B.hop(mq.ioTop, 600, 1.2);
          keep(1);
          ctx.caption('<b>A</b> uses its whole quantum again: down to the <b>bottom</b> queue');
          await r.toCpu('A'); await r.run(1100); await r.back('A', 2);
          await r.back('B', 0);
          ctx.caption('Interactive <b>B</b> always finds the top queue free, so it reacts instantly');
          await r.toCpu('B'); await r.run(350); await B.hop(mq.ioTop, 600, 1.2);
          await r.toCpu('A'); await r.run(900); await r.back('A', 2, true);
          keep(3);
          ctx.caption('Every so often, a <b>boost</b> moves everyone back to the top, so long jobs cannot starve');
          await r.back('B', 0);
          await A.pulse(1, 0.15);
          r.qs[2].splice(r.qs[2].indexOf('A'), 1);
          await r.back('A', 0);
          await ctx.wait(1800);
        });
      }
    }
  ]
});

/* =========================================================
   5. Multicore
   ========================================================= */
const CX = [-6.3, -2.1, 2.1, 6.3];
function multicore(b: SceneBuilder) {
  const cores = CX.map((x, i) => {
    const plat = M.platform(3.2, 3.0, { label: `Core ${i}` });
    const chip = M.cpuChip({ size: 1.7, label: `C${i}` }); chip.obj.position.y = 0.32; plat.obj.add(chip.obj);
    return b.add('cpu' + i, plat, { at: [x, 0, 0], name: `CPU core ${i}`, desc: 'One core: runs one process at a time.' });
  });
  const queues = CX.map((x, i) => b.add('q' + i, slotTray(3, { label: `queue ${i}`, slot: 1.2, depth: 1.5 }), { at: [x, 0, 2.9], name: `Core ${i}’s run queue`, desc: 'Each core keeps its own queue of ready processes. The front is on the right.' }));
  const caches = CX.map((x, i) => b.add('cache' + i, M.chip(`cache ${i}`, PAL.paper2, { w: 2.4, d: 1.0 }), { at: [x, 0, -2.3], name: `Core ${i}’s cache`, desc: 'Small, very fast memory next to the core. It keeps the data of the process that ran here recently.' }));
  const ram = b.add('ram', M.ramStick({ chips: 8, len: 8 }), { at: [0, 0, -4.4], name: 'RAM', desc: 'Main memory. Much slower to reach than a core’s own cache.' });
  const ids = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7'];
  const tok = new Map<string, Actor>();
  ids.forEach((id, i) => { const a = b.add('t:' + id, workToken(id, pcolor(i)), { at: [0, 0.22, 2.9], name: `Process ${id}`, desc: 'A ready or running process.', hidden: true }); a.parts.setBricks(0); tok.set(id, a); });
  const qslot = (c: number, i: number): V3 => [CX[c] + 1.2 - 1.2 * i, 0.22, 2.9];
  const top = (c: number): V3 => [CX[c], 0.72, 0];
  // EEVDF board in front
  const vrt = b.add('vrt', M.platform(7.6, 3.2, { label: 'Virtual runtime (CPU time each task has had, weighted)' }), { at: [0, 0, 7.0], name: 'Virtual runtime board', desc: 'Each bar is a task’s virtual runtime. Running makes it grow; a lower priority (higher nice) makes it grow faster.' });
  const lanes = ['A', 'B', 'C'].map((id, i) => {
    const x = -2.6 + i * 2.6, col = [PAL.p1, PAL.p4, PAL.p5][i];
    const t = b.add('v:' + id, workToken(id, col), { at: [x - 0.75, 0.32, 7.6], name: `Task ${id}`, desc: i < 2 ? 'Nice 0: normal priority (weight 1024).' : 'Nice 5: lower priority (weight 335). Its virtual time runs about 3× faster.' });
    t.parts.setBricks(0);
    const bar = M.block(0.7, 1, 0.7, col, [0, 0, 0], { r: 0.04 });
    bar.position.set(x + 0.55, 0.32, 7.0); b.deco(bar);
    return { id, t, bar, x };
  });
  return { cores, queues, caches, ram, tok, qslot, top, vrt, lanes };
}
const cacheMesh = (a: Actor) => a.obj.children[0] as THREE.Mesh;

const multicoreLesson = defineLesson({
  id: 'multicore-scheduling',
  title: 'Scheduling on Multicore',
  sub: 'Load balancing, affinity, and how Linux decides.',
  min: 7,
  learn: [['Per-core run queues and load balancing', 1], ['Why processes like to stay on one core', 2], ['How Linux shares the CPU fairly', 3]],
  scene: b => {
    const m = multicore(b);
    b.onReset(() => {
      m.caches.forEach(c => (cacheMesh(c).material as THREE.MeshStandardMaterial).color.set(PAL.paper2));
      m.lanes.forEach(l => { l.bar.scale.y = 0.001; l.bar.position.y = 0.32; });
    });
    return m;
  },
  steps: [
    {
      label: 'Many cores', icon: 'cpu', title: 'One queue or many?',
      body: ['With several cores, the OS can keep one shared ready queue, or a **per-core queue**. Per-core queues avoid locking but can become unbalanced.', 'Modern kernels use per-core queues plus **load balancing**.'],
      widget: [{ t: 'chips', items: [['Core 0', 'P1 P5', '#3E978C'], ['Core 1', 'P2', '#F2C46D'], ['Core 2', 'P3 P6 P7', '#9DB3C9'], ['Core 3', 'P4', '#8DBF8A']] }],
      focus: ['cpu0', 'cpu1', 'cpu2', 'cpu3', 'q0', 'q1', 'q2', 'q3', ...MCT],
      async play(ctx, m) {
        const T = (id: string) => m.tok.get(id)!;
        const setup = () => {
          m.tok.forEach(a => { a.obj.visible = false; });
          ([['P1', 0], ['P2', 1], ['P3', 2], ['P4', 3]] as const).forEach(([id, c]) => { T(id).obj.visible = true; T(id).obj.position.set(...m.top(c)); });
          ([['P5', 0, 0], ['P6', 2, 0], ['P7', 2, 1]] as const).forEach(([id, c, i]) => { T(id).obj.visible = true; T(id).obj.position.set(...m.qslot(c, i)); });
        };
        await ctx.loop(async () => {
          setup();
          ctx.caption('Four cores, each with its <b>own queue</b>. Core 2 has two processes waiting');
          await ctx.all(...m.cores.map(c => c.pulse(2, 0.04)));
          ctx.caption('<b>P2</b> finishes. Core 1 has nothing left in its queue');
          await T('P2').moveTo([CX[1], 2.2, 0], 450); T('P2').obj.visible = false;
          await m.cores[1].fade(0.5, 300);
          ctx.caption('Core 1 is <b>idle</b> while P6 and P7 wait on core 2: the load is <b>unbalanced</b>');
          await ctx.wait(1500);
          ctx.caption('<b>Load balancing</b>: idle core 1 pulls P7 over from core 2’s queue');
          await T('P7').hop(m.qslot(1, 0), 800, 1.6);
          await m.cores[1].fade(1, 200);
          await T('P7').hop(m.top(1), 600, 1.2);
          ctx.caption('Now every core is busy again');
          await ctx.all(...m.cores.map(c => c.pulse(2, 0.04)));
          await ctx.wait(1200);
        });
      }
    },
    {
      label: 'Affinity', icon: 'key', title: 'Stay where your cache is',
      body: ['A process that just ran on a core has its data in that core’s cache. Moving it elsewhere throws that away.', 'So schedulers prefer to keep a process on the same core: **processor affinity**.'],
      widget: [{ t: 'compare', a: ['Soft affinity', 'Try to stay on the same core'], b: ['Hard affinity', 'Pin to chosen cores (taskset)'], hl: 'a' }],
      focus: ['cpu0', 'cpu3', 'cache0', 'cache3', 'ram', 'q0', 'q3', ...MCT],
      async play(ctx, m) {
        const P = m.tok.get('P1')!;
        const fill = (c: number, k: number) => {
          (cacheMesh(m.caches[c]).material as THREE.MeshStandardMaterial).color.set(PAL.paper2).lerp(new THREE.Color(PAL.p1), k);
        };
        await ctx.loop(async () => {
          m.tok.forEach(a => { a.obj.visible = false; });
          fill(0, 0); fill(3, 0);
          P.obj.visible = true; P.obj.position.set(...m.qslot(0, 0));
          ctx.caption('<b>P1</b> starts on core 0. Its cache is empty, so data comes from RAM (slow)');
          await P.hop(m.top(0), 600, 1.2);
          for (let i = 0; i < 3; i++) { await ctx.send([m.ram, m.caches[0]], { color: PAL.p1, speed: 70 }); fill(0, (i + 1) / 3); }
          ctx.caption('Now core 0’s cache holds P1’s data: the cache is <b>warm</b>');
          await ctx.wait(900);
          ctx.caption('P1’s turn ends. It waits in core 0’s queue');
          await P.hop(m.qslot(0, 0), 500, 1.0);
          await ctx.wait(500);
          ctx.caption('<b>Same core</b>: P1 comes back to core 0 and finds its data right there (fast)');
          await P.hop(m.top(0), 500, 1.0);
          await ctx.send([m.caches[0], m.cores[0]], { color: PAL.ok, speed: 40, label: 'hit', size: 0.55 });
          await ctx.wait(700);
          ctx.caption('If P1 were moved to <b>core 3</b>, that cache knows nothing about it');
          await P.hop(m.qslot(3, 0), 900, 1.8);
          await P.hop(m.top(3), 500, 1.0);
          ctx.caption('Cold cache: every piece of data must come from <b>RAM</b> again (slow)');
          for (let i = 0; i < 3; i++) { await ctx.send([m.ram, m.caches[3]], { color: PAL.danger, speed: 70, label: 'miss', size: 0.5 }); fill(3, (i + 1) / 3); }
          ctx.caption('That is why schedulers try to keep a process on the <b>same core</b>');
          await ctx.wait(1800);
        });
      }
    },
    {
      label: 'Linux EEVDF', icon: 'gear', title: 'How Linux does it',
      body: ['Linux tracks each task’s **virtual runtime** and gives the CPU to the task that is most behind its fair share, with deadlines to keep latency low (EEVDF, successor to CFS).', 'Nice values scale how fast virtual time passes.'],
      widget: [{ t: 'code', code: '$ nice -n 10 ./backup.sh   # lower priority\n$ taskset -c 2 ./game      # pin to core 2\n$ chrt -f 50 ./audio       # real-time FIFO' }],
      focus: ['vrt', 'v:A', 'v:B', 'v:C', 'cpu0'],
      async play(ctx, m) {
        const W = [1024, 1024, 335];
        const H = 0.32;
        const barTop = (i: number): V3 => { const bar = m.lanes[i].bar; return [bar.position.x, bar.position.y + bar.scale.y / 2 + 0.35, bar.position.z]; };
        const tags = m.lanes.map((_, i) => ctx.tag('0', barTop(i), { cls: 'mono' }));
        const ranTag = ctx.tag('', m.cores[0], { dy: 2.6, cls: 'big' });
        const setBar = (i: number, v: number) => { const bar = m.lanes[i].bar, h = Math.max(0.001, v * H); bar.scale.y = h; bar.position.y = 0.32 + h / 2; tags[i].moveTo(barTop(i)); };
        await ctx.loop(async () => {
          const v = [0, 0, 0], ran = [0, 0, 0];
          v.forEach((x, i) => { setBar(i, x); tags[i].set('0'); });
          ranTag.set('ran: A 0 · B 0 · C 0');
          ctx.caption('Three tasks share core 0. <b>C</b> has a lower priority (nice 5)');
          await ctx.wait(1400);
          for (let t = 0; t < 10; t++) {
            // EEVDF with one-tick requests: eligible = not ahead of the weighted average; pick the earliest virtual deadline
            const V = v.reduce((a, x, i) => a + x * W[i], 0) / W.reduce((a, x) => a + x, 0);
            const elig = [0, 1, 2].filter(i => v[i] <= V + 1e-9);
            const pick = elig.sort((a, c) => (v[a] + 1024 / W[a]) - (v[c] + 1024 / W[c]) || a - c)[0];
            const L = m.lanes[pick];
            ctx.caption(`<b>${L.id}</b> is the furthest behind its fair share, so it gets the core`);
            await L.t.hop(m.top(0), 520, 1.6);
            const v0 = v[pick], inc = 1024 / W[pick];
            await ctx.tween(520, x => setBar(pick, v0 + inc * x), (x: number) => x);
            v[pick] = v0 + inc; ran[pick]++;
            tags[pick].set(v[pick].toFixed(1));
            ranTag.set(`ran: A ${ran[0]} · B ${ran[1]} · C ${ran[2]}`);
            if (pick === 2) ctx.caption(`<b>C</b> ran 1 unit but its virtual runtime grew by <b>${inc.toFixed(1)}</b> (nice 5)`);
            await L.t.hop([L.x - 0.75, 0.32, 7.6], 480, 1.2);
          }
          ctx.caption(`After 10 units: A ran ${ran[0]}, B ran ${ran[1]}, C ran ${ran[2]}. Higher nice = smaller share`);
          await ctx.wait(3000);
        });
      }
    }
  ]
});

export const scheduling: Module = {
  id: 'scheduling', n: '03', name: 'CPU Scheduling', icon: 'calendar',
  lessons: [whyScheduling, fcfsSjf, roundRobin, priorityMlfq, multicoreLesson]
};
