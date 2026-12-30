/* =========================================================
   Module 04 · Concurrency
   ========================================================= */
import { defineLesson, type Module } from '@/platform/types';
import type { Actor, StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL } from '@/engine/materials';
import { pcolor } from '../kits/common';
import { variable, zone, snap, arrowFX, drop } from '../kits/sync';

const Y = 0.32; // top of a platform

/** read the number held by a variable actor */
const num = (v: Actor) => +v.parts.get();
/** flash a variable with a colour, then restore */
async function flash(ctx: StepCtx, v: Actor, value: string, color: string, ms = 450) {
  v.parts.set(value, color);
  await v.pulse(1, 0.08);
  await ctx.wait(ms);
  v.parts.set(value);
}

/* ---------------- 1. Race conditions ---------------- */
const race = defineLesson({
  id: 'race-conditions',
  title: 'Race Conditions',
  sub: 'When the result depends on who gets there first.',
  min: 7,
  learn: [
    ['Why count++ is really three machine steps', 1],
    ['How two threads can lose an update', 2],
    ['What a critical section is', 3],
    ['How atomic instructions make it safe', 4]
  ],
  scene: b => {
    b.add('memPad', M.platform(4.6, 3.6, { label: 'Shared memory' }), { at: [-1.4, 0, -1.4], name: 'Shared memory', desc: 'Memory that both threads of the process can read and write.' });
    const count = b.add('count', variable('count', '5', { w: 2.1 }), { at: [-1.4, Y, -1.65], name: 'count (shared variable)', desc: 'One integer in shared memory. Both threads run count++ on it.' });
    const th: Actor[] = [], reg: Actor[] = [];
    ([[-2.4, 3.9], [3.9, -2.4]] as const).forEach(([x, z], i) => {
      b.add(`pad${i + 1}`, M.platform(3.4, 2.4, { label: `Thread ${i + 1}` }), { at: [x, 0, z], name: `Thread ${i + 1}`, desc: 'A thread has its own registers and program counter, but shares memory with the other thread.' });
      th.push(b.add(`t${i + 1}`, M.worker(pcolor(i), `T${i + 1}`), { at: [x - 0.75, Y, z], name: `Thread T${i + 1}`, desc: 'Runs count++ on the shared counter.' }));
      const r = b.add(`r${i + 1}`, M.token('–', PAL.paper, { size: 1.05, h: 0.62 }), { at: [x + 0.8, Y, z], name: `T${i + 1}’s register`, desc: 'A CPU register: the thread’s private scratch copy of count.' });
      reg.push(r);
      b.tag('register', [0, 1.4 - Y, 0], { cls: 'soft', parent: r });
    });
    const hist = M.cellRow(6, { w: 1.5, h: 0.3, d: 0.9, gap: 0.08, color: PAL.paper });
    const hp = M.platform(10.2, 1.8, { label: 'What the CPU actually ran, in order' });
    hist.obj.position.set(0, Y, -0.12); hp.obj.add(hist.obj);
    b.add('hist', { obj: hp.obj, parts: hist.parts }, { at: [3.6, 0, 6.6], name: 'Order of events', desc: 'Each box is one machine step, in the order the CPU really ran them.' });
    const cells = hist.parts.cells as M.Cell[];
    const cs = b.add('cs', zone(6.4, 5.0, PAL.danger, 'CRITICAL SECTION'), { at: [-1.4, 0.01, -1.4], hidden: true, name: 'Critical section', desc: 'The code that touches shared data. Only one thread may be inside at a time.' });
    b.onReset(() => {
      reg.forEach(r => r.parts.set('–'));
      cells.forEach(c => c.set('', PAL.paper));
    });
    return { count, th, reg, cells, cs };
  },
  steps: [
    {
      label: 'count++', icon: 'code', title: 'One line, three steps',
      body: ['To the CPU, the single line `count++` is not one action. It is three: **load** the value from memory into a register, **add** 1 inside the register, then **store** the result back to memory.', 'When one thread finishes all three before the other starts, everything is fine: 5 becomes 6, then 7.'],
      widget: [{ t: 'states', items: ['Load', 'Add', 'Store'], cycle: true }, { t: 'code', code: 'count++;\n/* what the CPU really does: */\nreg = count;     // load\nreg = reg + 1;   // add\ncount = reg;     // store' }],
      focus: ['memPad', 'count', 'pad1', 'pad2', 't1', 't2', 'r1', 'r2'],
      async play(ctx, a) {
        await ctx.loop(async i => {
          const k = i % 2, t = a.th[k], r = a.reg[k];
          if (k === 0) { a.count.parts.set('5'); a.reg.forEach(x => x.parts.set('–')); }
          const v = num(a.count);
          await t.lift(0.3, 200);
          ctx.beat(0); ctx.caption(`<b>Load</b>: T${k + 1} copies count (<b>${v}</b>) into its register`);
          await ctx.send([a.count, r], { label: String(v), color: PAL.p4, speed: 75, size: 0.6 });
          r.parts.set(String(v)); await r.pulse();
          ctx.beat(1); ctx.caption(`<b>Add</b>: inside the register, ${v} + 1 = <b>${v + 1}</b>`);
          await ctx.wait(400); r.parts.set(String(v + 1)); await r.pulse(2, 0.15);
          ctx.beat(2); ctx.caption(`<b>Store</b>: T${k + 1} writes <b>${v + 1}</b> back to count`);
          await ctx.send([r, a.count], { label: String(v + 1), color: pcolor(k), speed: 75, size: 0.6 });
          await flash(ctx, a.count, String(v + 1), PAL.ok, 300);
          await t.home(200);
          if (k === 1) { ctx.caption('One after the other: two increments, <b>5 → 7</b>. Correct!'); await ctx.wait(1800); }
        }, 300);
      }
    },
    {
      label: 'Shared data', icon: 'fork', title: 'Two threads, one counter',
      body: ['Two threads each run `count++` a million times. You expect 2,000,000. You often get less.', 'The three steps of `count++` can **interleave**: both threads load the old value before either stores, and one update is silently lost. This bug is a **race condition**.'],
      widget: [{ t: 'code', code: 'T1: load  count  (5)\nT2: load  count  (5)\nT1: add → 6\nT2: add → 6\nT1: store count  (6)\nT2: store count  (6)   /* lost update! */' }],
      focus: ['memPad', 'count', 'pad1', 'pad2', 't1', 't2', 'r1', 'r2', 'hist'],
      async play(ctx, a) {
        const ops: [number, 'load' | 'add' | 'store', string][] = [
          [0, 'load', 'T1 loads count: <b>5</b>'],
          [1, 'load', 'Before T1 stores, T2 loads count too: still <b>5</b>'],
          [0, 'add', 'T1 adds 1 in its register: <b>6</b>'],
          [1, 'add', 'T2 adds 1 in its own register: also <b>6</b>'],
          [0, 'store', 'T1 stores <b>6</b> into count'],
          [1, 'store', 'T2 stores <b>6</b> too, wiping out T1’s update']
        ];
        await ctx.loop(async () => {
          a.count.parts.set('5'); a.reg.forEach(r => r.parts.set('–')); a.cells.forEach(c => c.set('', PAL.paper));
          const val = ['', ''];
          for (let j = 0; j < ops.length; j++) {
            const [k, op, cap] = ops[j]; const t = a.th[k], r = a.reg[k];
            ctx.caption(cap);
            await t.lift(0.3, 150);
            if (op === 'load') {
              await ctx.send([a.count, r], { label: a.count.parts.get(), color: PAL.p4, speed: 75, size: 0.6 });
              val[k] = a.count.parts.get(); r.parts.set(val[k]); await r.pulse();
            } else if (op === 'add') {
              await ctx.wait(250); val[k] = String(+val[k] + 1); r.parts.set(val[k]); await r.pulse(2, 0.15);
            } else {
              await ctx.send([r, a.count], { label: val[k], color: pcolor(k), speed: 75, size: 0.6 });
              a.count.parts.set(val[k], j === 5 ? PAL.danger : PAL.ok); await a.count.pulse(1, 0.08);
              if (j !== 5) a.count.parts.set(val[k]);
            }
            a.cells[j].set(`T${k + 1} ${op}`, pcolor(k));
            await t.home(150);
            await ctx.wait(300);
          }
          const tg = ctx.tag('expected <b>7</b> · got <b>6</b>', a.count, { cls: 'bad', dy: 2.1 });
          ctx.caption('<b>Lost update!</b> Both threads added 1, but count only went from 5 to <b>6</b>');
          await ctx.wait(3000);
          tg.remove();
        }, 300);
      }
    },
    {
      label: 'Critical section', icon: 'lock', title: 'The critical section',
      body: ['The code that touches shared data is a **critical section**. Only one thread should be inside it at a time.', 'A correct solution needs **mutual exclusion** (one at a time), **progress** (if it is free, someone gets in) and **bounded waiting** (nobody waits forever).'],
      widget: [{ t: 'list', items: ['Entry section: ask to enter', 'Critical section: touch shared data', 'Exit section: let others in', 'Remainder: everything else'], cycle: true }],
      focus: ['memPad', 'count', 'cs', 'pad1', 'pad2', 't1', 't2'],
      async play(ctx, a) {
        a.cs.show(true);
        const W = (j: number): V3 => (j ? [2.4, 0, -0.2] : [-1.2, 0, 1.75]);
        const I = (j: number): V3 => (j ? [0.35, Y, -0.6] : [-2.6, Y, -0.05]);
        await ctx.loop(async i => {
          const k = i % 2, o = 1 - k, t = a.th[k], u = a.th[o];
          ctx.beat(0); ctx.caption(`<b>Entry</b>: T${k + 1} asks to enter. The section is empty, so it may go in`);
          await ctx.all(t.hop(W(k), 600, 0.6), u.hop(W(o), 700, 0.6));
          await t.hop(I(k), 550, 0.7);
          const wt = ctx.tag('waiting', u, { cls: 'bad' });
          ctx.beat(1); ctx.caption(`<b>Critical section</b>: T${k + 1} does load, add, store. T${o + 1} must wait outside`);
          const v = num(a.count);
          await ctx.send([a.count, t], { label: String(v), color: PAL.p4, speed: 70, size: 0.55 });
          await t.pulse(1, 0.08);
          await ctx.send([t, a.count], { label: String(v + 1), color: pcolor(k), speed: 70, size: 0.55 });
          await flash(ctx, a.count, String(v + 1), PAL.ok, 250);
          ctx.beat(2); ctx.caption(`<b>Exit</b>: T${k + 1} leaves and lets the waiting thread in`);
          wt.remove();
          await t.hop(W(k), 500, 0.7);
          ctx.beat(3); ctx.caption(`<b>Remainder</b>: T${k + 1} does other work that touches no shared data`);
          await t.home(600);
          await t.pulse(2, 0.06);
        }, 100);
      }
    },
    {
      label: 'Atomic ops', icon: 'bolt', title: 'Hardware helps',
      body: ['CPUs provide **atomic instructions** like test-and-set and compare-and-swap (CAS) that read and write memory in one unbreakable step. No other thread can sneak in between.', 'CAS says: “if count is still what I read, put my new value”. If someone changed it, CAS fails and the thread simply retries. Every lock is built on top of instructions like this.'],
      widget: [{ t: 'code', code: 'bool CAS(int *p, int old, int new) {\n  /* done atomically by hardware */\n  if (*p != old) return false;\n  *p = new; return true;\n}' }],
      focus: ['memPad', 'count', 'pad1', 'pad2', 't1', 't2', 'r1', 'r2'],
      async play(ctx, a) {
        const [r1, r2] = a.reg;
        await ctx.loop(async () => {
          a.count.parts.set('5'); a.reg.forEach(r => r.parts.set('–'));
          ctx.caption('Both threads read count: <b>5</b>. Each wants to make it 6');
          await ctx.all(ctx.send([a.count, r1], { label: '5', color: PAL.p4, speed: 75, size: 0.55 }), ctx.send([a.count, r2], { label: '5', color: PAL.p4, speed: 75, size: 0.55 }));
          r1.parts.set('5'); r2.parts.set('5');
          await ctx.wait(500);
          ctx.caption('T1 runs <b>CAS(count, 5, 6)</b>: compare and swap in one unbreakable step');
          await a.th[0].lift(0.3, 150);
          await ctx.send([r1, a.count], { label: 'CAS', color: pcolor(0), speed: 75, size: 0.7 });
          const top = a.count.at(a.count.parts.topY);
          const lk = ctx.spawn(M.padlock(0.6), [top[0], top[1] + 0.05, top[2]]);
          await lk.pulse(1, 0.15);
          ctx.caption('count is still 5, as T1 expected, so it becomes <b>6</b>. Nobody could get in between');
          await flash(ctx, a.count, '6', PAL.ok, 600);
          drop(lk); await a.th[0].home(150);
          ctx.caption('T2 runs <b>CAS(count, 5, 6)</b> too…');
          await a.th[1].lift(0.3, 150);
          await ctx.send([r2, a.count], { label: 'CAS', color: pcolor(1), speed: 75, size: 0.7 });
          ctx.caption('…but count is 6 now, not 5, so CAS <b>fails</b> and changes nothing');
          a.count.parts.set('6', PAL.danger); await a.count.pulse(2, 0.06); a.count.parts.set('6');
          await ctx.send([a.count, r2], { label: 'fail', color: PAL.danger, speed: 75, size: 0.7 });
          ctx.caption('T2 reloads <b>6</b> and retries: CAS(count, 6, 7) succeeds');
          await ctx.send([a.count, r2], { label: '6', color: PAL.p4, speed: 75, size: 0.55 });
          r2.parts.set('6'); await ctx.wait(300);
          await ctx.send([r2, a.count], { label: 'CAS', color: pcolor(1), speed: 75, size: 0.7 });
          a.count.parts.set('7', PAL.ok); await a.count.pulse(1, 0.08);
          await a.th[1].home(150);
          const tg = ctx.tag('count = <b>7</b>: no update lost', a.count, { cls: 'ok', dy: 2.1 });
          await ctx.wait(2600);
          tg.remove();
        }, 300);
      }
    }
  ]
});

/* ---------------- 2. Locks & mutexes ---------------- */
const mutexes = defineLesson({
  id: 'locks-and-mutexes',
  title: 'Locks & Mutexes',
  sub: 'The simplest tool for mutual exclusion.',
  min: 6,
  learn: [['How lock() and unlock() protect a critical section', 1], ['Spinning versus sleeping while you wait', 2], ['Why lock size matters', 3]],
  scene: b => {
    b.add('room', M.platform(5.0, 4.2, { label: 'Critical section' }), { at: [2.4, 0, 0], name: 'Critical section', desc: 'Code that uses the shared counter. Guarded by the mutex.' });
    const count = b.add('count', variable('count', '0'), { at: [3.5, Y, -0.6], name: 'count (shared)', desc: 'Shared data protected by mutex m.' });
    const gate = b.add('gate', M.gate({ w: 2.6 }), { at: [-0.9, 0, 0], rot: Math.PI / 2, name: 'Door to the critical section', desc: 'Opens only for the thread that holds the mutex.' });
    const post = b.add('post', M.platform(1.9, 1.9, { label: 'mutex m' }), { at: [-0.9, 0, -2.95], name: 'Mutex m', desc: 'Where the lock hangs while it is free.' });
    const lock = b.add('lock', M.padlock(0.75), { at: [-0.9, Y, -2.95], name: 'The lock (mutex m)', desc: 'Only one thread can hold it. lock() takes it, unlock() gives it back.' });
    const th = [0, 1, 2].map(i => b.add(`t${i + 1}`, M.worker(pcolor(i), `T${i + 1}`), { at: [-2.3 - 1.3 * i, 0, 0], rot: Math.PI / 2, name: `Thread T${i + 1}`, desc: 'Wants to run count++.' }));
    // spin vs sleep props
    const core = b.add('core', M.cpuChip({ size: 1.4 }), { at: [-3.7, 0, -3.3], name: 'T2’s CPU core', desc: 'The core the waiting thread is running on.' });
    const tray = b.add('sleepq', M.tray(2, { slot: 1.4, depth: 1.8, label: 'Asleep (wait queue)' }), { at: [-6.9, 0, -3.3], name: 'Wait queue', desc: 'Threads the OS has put to sleep until the mutex is free.' });
    const other = b.add('other', M.token('T4', pcolor(3), { size: 0.8 }), { at: [-3.7, 0.45, -3.3], hidden: true, name: 'Another thread', desc: 'Gets the core while T2 sleeps.' });
    // granularity area
    b.add('data', M.platform(9.6, 2.8, { label: 'Shared data' }), { at: [0.9, 0, 7.4], name: 'Shared data', desc: 'Three independent items: A, B and C.' });
    const GX = [-2.0, 0.9, 3.8];
    const items = ['A', 'B', 'C'].map((n, i) => b.add(`v${n}`, variable(n, '0', { w: 1.3 }), { at: [GX[i], Y, 6.95], name: `Item ${n}`, desc: 'A piece of shared data.' }));
    const small = GX.map((x, i) => b.add(`sl${i}`, M.padlock(0.42), { at: [x + 1.0, Y, 7.6], name: `Lock for ${'ABC'[i]}`, desc: 'A small lock that guards just this item.' }));
    b.add('bigpost', M.platform(2.2, 2.2, { label: 'Big lock' }), { at: [-5.9, 0, 7.4], name: 'One big lock', desc: 'A single lock guarding all of A, B and C.' });
    const big = b.add('big', M.padlock(0.8), { at: [-5.9, Y, 7.4], name: 'Big lock', desc: 'Whoever holds it may touch A, B or C.' });
    const gw = GX.map((x, i) => b.add(`g${i + 1}`, M.worker(pcolor(i + 3), `G${i + 1}`), { at: [x, 0, 10.2], name: `Thread G${i + 1}`, desc: `Only needs item ${'ABC'[i]}.` }));
    const postTag = b.tag('m: <b>free</b>', [0, 2.0, 0], { cls: 'soft', parent: post });
    b.onReset(() => {
      gate.parts.setOpen(0); lock.parts.open(1); big.parts.open(1); small.forEach(s => s.parts.open(1));
      postTag.set('m: <b>free</b>');
    });
    const setPost = (free: boolean) => postTag.set(free ? 'm: <b>free</b>' : 'm: <b>taken</b>');
    return { count, gate, lock, th, core, tray, other, items, small, big, gw, GX, setPost };
  },
  steps: [
    {
      label: 'Mutex', icon: 'lock', title: 'Lock, work, unlock',
      body: ['A **mutex** (mutual exclusion lock) has two operations: `lock()` and `unlock()`. Only one thread can hold it at a time.', 'A thread that calls `lock()` while someone else holds it has to wait. Wrap every critical section in lock/unlock and the race disappears: count goes up by exactly one per visit.'],
      widget: [{ t: 'code', code: 'pthread_mutex_lock(&m);\ncount++;            /* safe now */\npthread_mutex_unlock(&m);' }],
      focus: ['room', 'count', 'gate', 'post', 'lock', 't1', 't2', 't3'],
      async play(ctx, a) {
        const Q = (i: number): V3 => [-2.3 - 1.3 * i, 0, 0];
        const head = (p: V3): V3 => [p[0], 2.0, p[2]];
        const IN: V3 = [1.3, Y, 0.7], POST: V3 = [-0.9, Y, -2.95];
        await ctx.loop(async i => {
          const order = [0, 1, 2].map(j => (i + j) % 3);
          const [h, w, z] = order.map(j => a.th[j]);
          const [hn, wn] = [order[0] + 1, order[1] + 1];
          ctx.caption(`T${hn} calls <b>lock(m)</b>. The mutex is free, so T${hn} takes it`);
          a.lock.parts.open(0); a.setPost(false);
          await a.lock.hop(head(Q(0)), 600, 0.8);
          await ctx.tween(400, k => a.gate.parts.setOpen(k));
          await ctx.all(h.hop(IN, 700, 0.8), a.lock.hop(head(IN), 700, 0.8));
          await ctx.tween(350, k => a.gate.parts.setOpen(1 - k));
          await ctx.all(w.moveTo(Q(0), 500), z.moveTo(Q(1), 500));
          ctx.caption(`T${wn} calls lock(m) too. It is taken, so T${wn} <b>waits</b>`);
          const wt = ctx.tag('waiting for m', w, { cls: 'bad' });
          await w.moveTo([Q(0)[0] + 0.45, 0, 0], 220); await a.gate.pulse(1, 0.04); await w.moveTo(Q(0), 260);
          const v = num(a.count);
          ctx.caption(`Inside, T${hn} runs count++ safely: <b>${v} → ${v + 1}</b>`);
          await ctx.send([a.count, h], { label: String(v), color: PAL.p4, speed: 70, size: 0.55 });
          await ctx.send([h, a.count], { label: String(v + 1), color: pcolor(order[0]), speed: 70, size: 0.55 });
          await flash(ctx, a.count, String(v + 1), PAL.ok, 250);
          ctx.caption(`T${hn} calls <b>unlock(m)</b>: the mutex is free again`);
          await a.lock.hop(POST, 650, 0.8); a.lock.parts.open(1); a.setPost(true);
          wt.remove();
          await h.hop([2.4, 0, 3.0], 500, 0.6);
          await h.path([[-4.0, 0, 3.0], [-5.9, 0, 1.8], Q(2)], 75);
          snap(h, Q(2));
        }, 200);
      }
    },
    {
      label: 'Spin vs sleep', icon: 'swap', title: 'Spinning or sleeping',
      body: ['A **spinlock** loops “is it free yet?” until the lock is released: great for very short waits on a multicore machine, but the core does no useful work meanwhile.', 'A blocking mutex puts the thread to **sleep** in a wait queue, so the core can run someone else. Waking it later costs a context switch. Kernels use spinlocks heavily; apps mostly use sleeping mutexes.'],
      widget: [{ t: 'compare', a: ['Spinlock', 'Burns CPU while waiting. Fast for tiny sections.'], b: ['Sleeping mutex', 'Frees the CPU. Costs a context switch.'], hl: 'b' }],
      focus: ['room', 'count', 'gate', 'post', 'lock', 't1', 't2', 'core', 'sleepq'],
      async play(ctx, a) {
        const [t1, t2, t3] = a.th;
        const Q0: V3 = [-2.3, 0, 0], IN: V3 = [1.3, Y, 0.7], POST: V3 = [-0.9, Y, -2.95];
        const SLOT: V3 = [-7.6, 0.22, -3.3];
        const setup = () => {
          snap(t1, IN); snap(t2, Q0); snap(t3, [-3.6, 0, 0]); t3.setFade(0.25);
          snap(a.lock, [IN[0], 2.0, IN[2]]); a.lock.parts.open(0); a.setPost(false);
          a.other.show(false); a.gate.parts.setOpen(0);
        };
        const enter = async (t: Actor) => {
          a.lock.parts.open(0); a.setPost(false);
          await a.lock.hop([Q0[0], 2.0, 0], 450, 0.6);
          await ctx.tween(300, k => a.gate.parts.setOpen(k));
          await ctx.all(t.hop(IN, 600, 0.8), a.lock.hop([IN[0], 2.0, IN[2]], 600, 0.8));
          await ctx.tween(300, k => a.gate.parts.setOpen(1 - k));
        };
        await ctx.loop(async () => {
          setup();
          // --- spinlock
          ctx.caption('T1 holds the lock. With a <b>spinlock</b>, T2 keeps asking “free yet?” in a tight loop');
          const stop = t2.spin(420);
          void a.core.glow(1);
          const busy = ctx.tag('core 100% busy, no useful work', a.core, { cls: 'bad', dy: 1.3 });
          for (let j = 0; j < 4; j++) await ctx.send([t2, a.lock.base.p.toArray() as V3], { color: PAL.danger, speed: 40, size: 0.28 });
          ctx.caption('T1 calls <b>unlock(m)</b>…');
          await a.lock.hop(POST, 500, 0.7); a.lock.parts.open(1); a.setPost(true);
          stop(); snap(t2, Q0); busy.remove(); void a.core.glow(0);
          ctx.caption('…and T2 grabs it <b>instantly</b>: no sleeping, no waking up');
          await ctx.all(t1.hop([2.4, 0, 3.0], 500, 0.6), enter(t2));
          await ctx.wait(1400);
          // --- sleeping mutex
          setup(); snap(t1, IN);
          ctx.caption('Now a <b>sleeping mutex</b>: T2 asks the OS to put it to sleep until m is free');
          await t2.hop(SLOT, 750, 0.9);
          void t2.fade(0.45, 300);
          const zz = ctx.tag('asleep', t2, { cls: 'soft' });
          a.other.show(true); snap(a.other, [-3.7, 2.6, -3.3]);
          await a.other.moveTo([-3.7, 0.45, -3.3], 450);
          void a.core.glow(1);
          ctx.caption('Its core is free, so the OS runs <b>T4</b> there instead: no wasted cycles');
          await a.other.pulse(3, 0.08);
          const v = num(a.count);
          await ctx.send([t1, a.count], { label: String(v + 1), color: pcolor(0), speed: 70, size: 0.55 });
          await flash(ctx, a.count, String(v + 1), PAL.ok, 200);
          ctx.caption('T1 calls <b>unlock(m)</b>: the OS <b>wakes</b> T2 (one context switch)');
          await a.lock.hop(POST, 500, 0.7); a.lock.parts.open(1); a.setPost(true);
          await ctx.send([a.lock, t2], { color: PAL.accent2, label: 'wake', speed: 70, size: 0.6 });
          zz.remove(); void t2.fade(1, 300); void a.core.glow(0);
          await ctx.all(a.other.moveTo([-3.7, 2.6, -3.3], 400), t2.hop(Q0, 750, 0.9));
          a.other.show(false);
          await ctx.all(t1.hop([2.4, 0, 3.0], 500, 0.6), enter(t2));
          ctx.caption('T2 is in. Sleeping cost a wake-up, but the core did useful work while it waited');
          await ctx.wait(2000);
        }, 200);
      }
    },
    {
      label: 'Granularity', icon: 'gear', title: 'Big locks, small locks',
      body: ['One giant lock is simple but **serialises** everything: threads wait even when they want different data. Many fine-grained locks allow more parallelism but are easier to get wrong.', 'Linux spent years removing its “Big Kernel Lock”, one piece at a time.'],
      widget: [{ t: 'stat', v: '2011', c: 'year the Big Kernel Lock was finally removed from Linux' }],
      focus: ['data', 'vA', 'vB', 'vC', 'sl0', 'sl1', 'sl2', 'bigpost', 'big', 'g1', 'g2', 'g3'],
      async play(ctx, a) {
        const spot = (i: number): V3 => [a.GX[i], Y, 8.4];
        const headOf = (i: number, z = 10.2): V3 => [a.GX[i], 2.0, z];
        await ctx.loop(async () => {
          a.items.forEach(v => v.parts.set('0'));
          // big lock
          a.small.forEach(l => l.setFade(0.15)); a.big.setFade(1);
          const tt = ctx.tag('1 lock · turns used: 0', [7.4, 0.8, 10.2], { cls: 'big' });
          ctx.caption('<b>One big lock</b> guards A, B and C together');
          await ctx.wait(900);
          for (let j = 0; j < 3; j++) {
            const g = a.gw[j];
            ctx.caption(`G${j + 1} only needs <b>${'ABC'[j]}</b>, but must take the big lock, so the others wait`);
            a.big.parts.open(0);
            await a.big.hop(headOf(j), 650, 1.0);
            await ctx.all(g.hop(spot(j), 550, 0.7), a.big.hop(headOf(j, 8.4), 550, 0.7));
            await flash(ctx, a.items[j], '1', PAL.ok, 250);
            await ctx.all(g.hop(g.base.p.toArray() as V3, 550, 0.7), a.big.hop(headOf(j), 550, 0.7));
            await a.big.hop(a.big.base.p.toArray() as V3, 600, 1.0); a.big.parts.open(1);
            tt.set(`1 lock · turns used: ${j + 1}`);
          }
          ctx.caption('Safe and simple, but three jobs took <b>3 turns</b>, one at a time');
          await ctx.wait(1600);
          // fine-grained
          a.items.forEach(v => v.parts.set('0'));
          a.big.setFade(0.15); a.small.forEach(l => l.setFade(1));
          tt.set('3 locks · turns used: 0');
          ctx.caption('<b>One lock per item</b>: each thread locks only what it touches');
          await ctx.wait(900);
          await ctx.all(...[0, 1, 2].map(async j => {
            const g = a.gw[j], l = a.small[j];
            l.parts.open(0);
            await l.hop(headOf(j), 600, 0.9);
            await ctx.all(g.hop(spot(j), 550, 0.7), l.hop(headOf(j, 8.4), 550, 0.7));
            await flash(ctx, a.items[j], '1', PAL.ok, 250);
            await ctx.all(g.hop(g.base.p.toArray() as V3, 550, 0.7), l.hop(headOf(j), 550, 0.7));
            await l.hop(l.base.p.toArray() as V3, 600, 0.9); l.parts.open(1);
          }));
          tt.set('3 locks · turns used: 1');
          ctx.caption('All three work <b>in parallel</b>: done in 1 turn. More locks, though, means more to get right');
          await ctx.wait(2400);
          tt.remove();
        }, 200);
      }
    }
  ]
});

/* ---------------- 3. Semaphores ---------------- */
const semaphores = defineLesson({
  id: 'semaphores',
  title: 'Semaphores',
  sub: 'Counters that block: Dijkstra’s classic tool.',
  min: 7,
  learn: [['How wait() and signal() move a counter', 1], ['Using a semaphore to order two threads', 2], ['How semaphores go wrong', 3]],
  scene: b => {
    // zone P: parking with 3 spaces
    const gate = b.add('gate', M.gate({ w: 2.6 }), { at: [0.6, 0, 0], rot: Math.PI / 2, name: 'Entrance', desc: 'A thread passes only after wait(slots) succeeds.' });
    b.add('semPad', M.platform(2.3, 2.2, { label: 'semaphore' }), { at: [1.7, 0, -3.5], name: 'Semaphore slots', desc: 'An integer plus a waiting room. Starts at 3.' });
    const sem = b.add('sem', variable('slots', '3', { w: 1.5 }), { at: [1.7, Y, -3.6], name: 'Semaphore value', desc: 'How many more threads may enter right now.' });
    const park = b.add('park', M.tray(3, { slot: 1.4, depth: 2.2, label: 'Parking: 3 spaces' }), { at: [4.3, 0, 0], name: 'The resource', desc: 'Only three threads fit at once (think: 3 database connections).' });
    const th = [0, 1, 2, 3, 4].map(i => b.add(`t${i + 1}`, M.worker(pcolor(i), `T${i + 1}`), { at: [-0.8 - 1.25 * i, 0, 0], rot: Math.PI / 2, name: `Thread T${i + 1}`, desc: 'Wants one of the three spaces.' }));
    // zone S: signalling
    b.add('sigPad', M.platform(8.4, 3.4, { label: 'Signalling: B must run after A' }), { at: [-4.6, 0, -8.2], name: 'Ordering two threads', desc: 'A semaphore that starts at 0 makes B wait for A.' });
    const thA = b.add('ta', M.worker(PAL.p1, 'A'), { at: [-7.7, Y, -7.9], name: 'Thread A', desc: 'Does some work, then signals.' });
    const done = b.add('done', variable('done', '0', { w: 1.4 }), { at: [-4.6, Y, -8.6], name: 'Semaphore done', desc: 'Starts at 0: “A has not finished yet”.' });
    const thB = b.add('tb', M.worker(PAL.p2, 'B'), { at: [-1.6, Y, -7.9], name: 'Thread B', desc: 'Must not continue until A is done.' });
    // zone D: two semaphores, two orders
    b.add('dlPad', M.platform(8.4, 3.4, { label: 'Two semaphores, S and Q' }), { at: [5.0, 0, -8.2], name: 'Two semaphores', desc: 'Both start at 1, like two mutexes.' });
    const sS = b.add('sS', variable('S', '1', { w: 1.3 }), { at: [3.6, Y, -8.8], name: 'Semaphore S', desc: 'Starts at 1.' });
    const sQ = b.add('sQ', variable('Q', '1', { w: 1.3 }), { at: [6.4, Y, -8.8], name: 'Semaphore Q', desc: 'Starts at 1.' });
    const d1 = b.add('d1', M.worker(pcolor(0), 'T1'), { at: [1.8, Y, -7.7], name: 'Thread T1', desc: 'Needs both S and Q.' });
    const d2 = b.add('d2', M.worker(pcolor(1), 'T2'), { at: [8.2, Y, -7.7], name: 'Thread T2', desc: 'Needs both S and Q.' });
    b.onReset(() => { gate.parts.setOpen(0); [d1, d2].forEach((d, i) => d.tint(pcolor(i))); });
    const slotPos = (i: number): V3 => { const p = park.parts.slotPos(i) as V3; return [4.3 + p[0], p[1], p[2]]; };
    return { gate, sem, th, slotPos, thA, done, thB, sS, sQ, d1, d2 };
  },
  steps: [
    {
      label: 'Counting', icon: 'stack', title: 'A counter with a waiting room',
      body: ['A **semaphore** holds an integer. `wait()` (also called P) decrements it, and **blocks** the thread if the value is already 0. `signal()` (V) increments it and wakes one waiting thread.', 'Here the value counts free parking spaces. A semaphore that starts at 1 behaves like a mutex.'],
      widget: [{ t: 'code', code: 'sem_t slots;\nsem_init(&slots, 0, 3); /* 3 spaces */\n\nsem_wait(&slots); /* take one */\npark();\nsem_post(&slots); /* leave */' }],
      focus: ['gate', 'semPad', 'sem', 'park', 't1', 't2', 't3', 't4', 't5'],
      async play(ctx, a) {
        const Q = (i: number): V3 => [-0.8 - 1.25 * i, 0, 0];
        let queue = [0, 1, 2, 3, 4];
        const slots: (number | null)[] = [null, null, null];
        const parked: number[] = [];
        let count = 3, blocked = -1;
        let btag: ReturnType<StepCtx['tag']> | null = null;
        await ctx.loop(async () => {
          if (queue.length && count > 0) {
            const t = queue.shift()!, s = slots.indexOf(null);
            const wakeup = t === blocked;
            ctx.caption(wakeup ? `T${t + 1} wakes up: wait(slots) now succeeds, ${count} → <b>${count - 1}</b>` : `T${t + 1} calls <b>wait(slots)</b>: ${count} → <b>${count - 1}</b>, it may enter`);
            if (wakeup) { btag?.remove(); btag = null; blocked = -1; }
            count--; await flash(ctx, a.sem, String(count), PAL.ok, 200);
            await ctx.tween(300, k => a.gate.parts.setOpen(k));
            slots[s] = t; parked.push(t);
            await a.th[t].hop(a.slotPos(s), 700, 0.9);
            await ctx.tween(300, k => a.gate.parts.setOpen(1 - k));
            await ctx.all(...queue.map((q, i) => a.th[q].moveTo(Q(i), 400)));
          } else if (queue.length && blocked !== queue[0]) {
            const t = queue[0];
            blocked = t;
            ctx.caption(`T${t + 1} calls wait(slots): the value is <b>0</b>, so T${t + 1} <b>blocks</b>`);
            await a.th[t].moveTo([Q(0)[0] + 0.45, 0, 0], 220); await a.gate.pulse(1, 0.04); await a.th[t].moveTo(Q(0), 260);
            await flash(ctx, a.sem, '0', PAL.danger, 300);
            btag = ctx.tag('blocked', a.th[t], { cls: 'bad' });
            await ctx.wait(700);
          } else {
            const t = parked.shift()!, s = slots.indexOf(t);
            slots[s] = null;
            ctx.caption(`T${t + 1} leaves and calls <b>signal(slots)</b>: ${count} → <b>${count + 1}</b>${blocked >= 0 ? `, waking T${blocked + 1}` : ''}`);
            count++; await flash(ctx, a.sem, String(count), PAL.ok, 200);
            const sp = a.slotPos(s);
            await a.th[t].hop([sp[0], 0, 2.1], 500, 0.7);
            queue.push(t);
            await a.th[t].path([[-3.0, 0, 2.1], [-7.4, 0, 1.6], Q(queue.length - 1)], 55);
            snap(a.th[t], Q(queue.length - 1));
          }
        }, 250);
      }
    },
    {
      label: 'Signalling', icon: 'bell', title: 'Ordering events',
      body: ['Semaphores can also **signal** between threads. Start one at 0: a thread that waits on it blocks until another thread posts.', 'This lets you say “B must happen after A”, whichever thread the scheduler happens to run first.'],
      widget: [{ t: 'list', items: ['done = 0', 'Thread B: wait(done) → blocks', 'Thread A: finish work, signal(done)', 'Thread B wakes and continues'], cycle: true }],
      focus: ['sigPad', 'ta', 'done', 'tb'],
      async play(ctx, a) {
        const bench = (j: number): V3 => [-6.6, Y + j * 0.32, -8.9];
        await ctx.loop(async () => {
          a.done.parts.set('0'); snap(a.thB);
          ctx.beat(0); ctx.caption('Semaphore <b>done</b> starts at <b>0</b>: A has not finished yet');
          await a.done.pulse(1, 0.08); await ctx.wait(900);
          ctx.beat(1); ctx.caption('B runs first and calls <b>wait(done)</b>. The value is 0, so B <b>sleeps</b>');
          await a.thB.lift(0.3, 200);
          await ctx.send([a.thB, a.done], { label: 'wait', color: PAL.p2, speed: 70, size: 0.6 });
          await flash(ctx, a.done, '0', PAL.danger, 300);
          await a.thB.home(200); void a.thB.fade(0.4, 300);
          const zz = ctx.tag('asleep', a.thB, { cls: 'soft' });
          ctx.caption('Meanwhile A does its work…');
          for (let j = 0; j < 3; j++) {
            const brick = ctx.spawn(M.token('', PAL.p1, { size: 0.8, h: 0.28 }), [bench(j)[0], 2.2, bench(j)[2]]);
            await brick.moveTo(bench(j), 380);
            await a.thA.pulse(1, 0.06);
          }
          ctx.beat(2); ctx.caption('A finishes and calls <b>signal(done)</b>: 0 → <b>1</b>');
          await ctx.send([a.thA, a.done], { label: 'signal', color: PAL.p1, speed: 70, size: 0.6 });
          await flash(ctx, a.done, '1', PAL.ok, 500);
          ctx.beat(3); ctx.caption('B wakes: wait(done) takes it back to <b>0</b> and B continues, <b>after</b> A');
          zz.remove(); void a.thB.fade(1, 300);
          await ctx.send([a.done, a.thB], { color: PAL.ok, speed: 70 });
          a.done.parts.set('0');
          await a.thB.hop([-1.6, Y, -7.0], 500, 0.6);
          const ok = ctx.tag('running ✓', a.thB, { cls: 'ok' });
          await ctx.wait(2000); ok.remove();
        }, 300);
      }
    },
    {
      label: 'Pitfalls', icon: 'warn', title: 'Easy to misuse',
      body: ['Forget a `signal` and threads wait forever. Take two semaphores in **opposite orders** in two threads and you can **deadlock**: each holds one and waits for the other.', 'Agreeing on one order fixes it. Higher-level tools like monitors and condition variables make such mistakes harder.'],
      widget: [{ t: 'code', code: '/* T1 */            /* T2 */\nwait(S);            wait(Q);\nwait(Q);  /* ✗ */   wait(S);  /* ✗ */\n\n/* fix: both do wait(S) then wait(Q) */' }, { t: 'compare', a: ['Semaphore', 'Flexible counter; easy to get wrong'], b: ['Monitor + condition var', 'Lock and waiting bundled together'], hl: 'b' }],
      focus: ['dlPad', 'sS', 'sQ', 'd1', 'd2'],
      async play(ctx, a) {
        const held = (w: Actor, label: string, color: string, slot: number) => ctx.spawn(M.token(label, color, { size: 0.42 }), [w.at()[0] - 0.25 + slot * 0.5, 1.85, w.at()[2]]);
        const take = async (w: Actor, s: Actor, name: string, slot: number) => {
          await ctx.send([s, w], { label: name, color: PAL.p4, speed: 70, size: 0.5 });
          await flash(ctx, s, '0', PAL.warn, 150);
          return held(w, name, PAL.p4, slot);
        };
        const give = async (w: Actor, s: Actor, tok: Actor, name: string) => {
          drop(tok);
          await ctx.send([w, s], { label: name, color: PAL.p4, speed: 70, size: 0.5 });
          await flash(ctx, s, '1', PAL.ok, 150);
        };
        await ctx.loop(async () => {
          a.sS.parts.set('1'); a.sQ.parts.set('1');
          // opposite order → deadlock
          ctx.caption('T1 does wait(S) then wait(Q). T2 does them in the <b>opposite</b> order');
          await ctx.wait(1200);
          ctx.caption('T1: <b>wait(S)</b> succeeds, S → 0');
          const h1 = await take(a.d1, a.sS, 'S', 0);
          ctx.caption('T2: <b>wait(Q)</b> succeeds, Q → 0');
          const h2 = await take(a.d2, a.sQ, 'Q', 0);
          ctx.caption('T1: wait(Q)… Q is 0, so T1 <b>blocks</b>');
          const ar1 = arrowFX(ctx, a.d1.at(), a.sQ.at(), { color: PAL.danger, trim: 0.6, trimEnd: 0.9, y: 1.0 });
          const b1 = ctx.tag('waits for Q', a.d1, { cls: 'bad' });
          await ctx.wait(800);
          ctx.caption('T2: wait(S)… S is 0, so T2 <b>blocks</b> too');
          const ar2 = arrowFX(ctx, a.d2.at(), a.sS.at(), { color: PAL.danger, trim: 0.6, trimEnd: 0.9, y: 1.25 });
          const b2 = ctx.tag('waits for S', a.d2, { cls: 'bad' });
          a.d1.tint(PAL.danger); a.d2.tint(PAL.danger);
          ctx.caption('<b>Deadlock</b>: each holds one semaphore and waits forever for the other');
          await ctx.all(a.d1.pulse(3, 0.05), a.d2.pulse(3, 0.05));
          await ctx.wait(2200);
          [ar1, ar2, h1, h2].forEach(drop); b1.remove(); b2.remove();
          a.d1.tint(pcolor(0)); a.d2.tint(pcolor(1));
          a.sS.parts.set('1'); a.sQ.parts.set('1');
          // same order → fine
          ctx.caption('The fix: <b>both</b> threads take S first, then Q');
          await ctx.wait(1200);
          ctx.caption('T1: wait(S) succeeds');
          const k1 = await take(a.d1, a.sS, 'S', 0);
          ctx.caption('T2: wait(S)… S is 0, so T2 waits, <b>holding nothing</b>');
          const ar3 = arrowFX(ctx, a.d2.at(), a.sS.at(), { color: PAL.danger, trim: 0.6, trimEnd: 0.9, y: 1.25 });
          const w2 = ctx.tag('waits for S', a.d2, { cls: 'bad' });
          await ctx.wait(700);
          ctx.caption('T1: wait(Q) succeeds. T1 has both and runs');
          const k2 = await take(a.d1, a.sQ, 'Q', 1);
          await a.d1.pulse(2, 0.08);
          ctx.caption('T1 signals Q and S. Now T2 can go');
          await give(a.d1, a.sQ, k2, 'Q'); await give(a.d1, a.sS, k1, 'S');
          drop(ar3); w2.remove();
          const k3 = await take(a.d2, a.sS, 'S', 0);
          const k4 = await take(a.d2, a.sQ, 'Q', 1);
          await a.d2.pulse(2, 0.08);
          ctx.caption('T2 runs and releases both. <b>No cycle, no deadlock</b>');
          await give(a.d2, a.sQ, k4, 'Q'); await give(a.d2, a.sS, k3, 'S');
          await ctx.wait(1600);
        }, 300);
      }
    }
  ]
});

/* ---------------- 4. Classic problems ---------------- */
const classic = defineLesson({
  id: 'classic-problems',
  title: 'Classic Problems',
  sub: 'Producer–consumer, readers–writers and dining philosophers.',
  min: 8,
  learn: [['The bounded buffer (producer–consumer)', 1], ['Readers share, writers need it alone', 2], ['How the dining philosophers deadlock', 3]],
  scene: b => {
    // producer–consumer
    const buf = b.add('buf', M.tray(6, { slot: 1.1, depth: 1.6, label: 'Buffer: 6 slots' }), { at: [-5.4, 0, 2.6], name: 'Bounded buffer', desc: 'Fixed-size shelf between the producer and the consumer.' });
    b.add('prodPad', M.platform(2.2, 2.2, { label: 'Producer' }), { at: [-10.4, 0, 2.6], name: 'Producer', desc: 'Makes items and puts them in the buffer.' });
    const prod = b.add('prod', M.worker(PAL.p1, 'P'), { at: [-10.4, Y, 2.6], name: 'Producer thread', desc: 'Must wait when the buffer is full.' });
    b.add('consPad', M.platform(2.2, 2.2, { label: 'Consumer' }), { at: [-0.4, 0, 2.6], name: 'Consumer', desc: 'Takes items out of the buffer.' });
    const cons = b.add('cons', M.worker(PAL.p4, 'C'), { at: [-0.4, Y, 2.6], name: 'Consumer thread', desc: 'Must wait when the buffer is empty.' });
    const empty = b.add('empty', variable('empty', '6', { w: 1.4 }), { at: [-8.0, 0, -0.2], name: 'Semaphore empty', desc: 'Counts free slots. The producer waits on it.' });
    const full = b.add('full', variable('full', '0', { w: 1.4 }), { at: [-2.8, 0, -0.2], name: 'Semaphore full', desc: 'Counts filled slots. The consumer waits on it.' });
    const mtx = b.add('mtx', M.padlock(0.6), { at: [-5.4, 0, -0.2], name: 'Mutex', desc: 'Only one thread touches the buffer’s slots at a time.' });
    b.tag('mutex', [0, 1.35, 0], { cls: 'soft', parent: mtx });
    // readers–writers
    b.add('rwPad', M.platform(4.6, 3.8, { label: 'Shared data' }), { at: [6.6, 0, 1.4], name: 'Shared data', desc: 'Many may read it together; a writer needs it alone.' });
    const doc = b.add('doc', M.fileDoc(), { at: [6.6, Y, 1.0], scale: 1.6, name: 'Shared document', desc: 'The data being read and written.' });
    const readers = [0, 1, 2].map(i => b.add(`rd${i + 1}`, M.worker(PAL.p4, `R${i + 1}`), { at: [4.0 + 1.4 * i, 0, 5.8], name: `Reader R${i + 1}`, desc: 'Only looks at the data.' }));
    const writer = b.add('wr', M.worker(PAL.p5, 'W'), { at: [10.3, 0, 4.4], name: 'Writer W', desc: 'Changes the data, so it needs it alone.' });
    // dining philosophers
    const T: V3 = [0, 0, -7.8];
    const table = b.add('table', M.diningTable(5), { at: T, name: 'Dining table', desc: 'Five plates and five forks; each philosopher needs both neighbouring forks.' });
    const ang = (i: number) => (i / 5) * Math.PI * 2;
    const phil = [0, 1, 2, 3, 4].map(i => {
      const a = ang(i), R = 2.75;
      return b.add(`ph${i}`, M.worker(pcolor(i), String(i + 1)), { at: [T[0] + Math.cos(a) * R, 0, T[2] + Math.sin(a) * R], rot: Math.atan2(-Math.cos(a), -Math.sin(a)), name: `Philosopher ${i + 1}`, desc: 'Thinks, gets hungry, needs both forks to eat.' });
    });
    const forks = table.parts.forks as import('three').Object3D[];
    const forkHome = forks.map(f => f.position.clone());
    b.onReset(() => {
      forks.forEach((f, i) => f.position.copy(forkHome[i]));
      phil.forEach((p, i) => p.tint(pcolor(i)));
      mtx.parts.open(0);
    });
    const slotPos = (i: number): V3 => { const p = buf.parts.slotPos(i) as V3; return [-5.4 + p[0], p[1], 2.6 + p[2]]; };
    return { slotPos, prod, cons, empty, full, mtx, doc, readers, writer, phil, forks, forkHome, ang };
  },
  steps: [
    {
      label: 'Bounded buffer', icon: 'queue', title: 'Producer–consumer',
      body: ['Producers put items into a fixed-size **buffer**; consumers take them out. A producer must wait when the buffer is full, a consumer when it is empty.', 'The classic solution uses a mutex plus two semaphores: `empty` counts free slots, `full` counts filled ones.'],
      widget: [{ t: 'list', items: ['Producer: wait(empty), lock', 'Put the item, unlock, signal(full)', 'Consumer: wait(full), lock', 'Take the item, unlock, signal(empty)'], cycle: true }],
      focus: ['buf', 'prodPad', 'prod', 'consPad', 'cons', 'empty', 'full', 'mtx'],
      async play(ctx, a) {
        const script = 'PPPPPPpCPCCCCCCcPC';
        const slotItem: (Actor | null)[] = Array(6).fill(null);
        let inP = 0, outP = 0, n = 0, made = 0;
        await ctx.loop(async i => {
          const ev = script[i % script.length];
          if (ev === 'p') {
            ctx.caption('Buffer full: the producer’s <b>wait(empty)</b> finds 0 and it <b>blocks</b>');
            await flash(ctx, a.empty, '0', PAL.danger, 300);
            const t = ctx.tag('waiting: buffer full', a.prod, { cls: 'bad' });
            await a.prod.pulse(2, 0.05); await ctx.wait(900); t.remove();
          } else if (ev === 'c') {
            ctx.caption('Buffer empty: the consumer’s <b>wait(full)</b> finds 0 and it <b>blocks</b>');
            await flash(ctx, a.full, '0', PAL.danger, 300);
            const t = ctx.tag('waiting: buffer empty', a.cons, { cls: 'bad' });
            await a.cons.pulse(2, 0.05); await ctx.wait(900); t.remove();
          } else if (ev === 'P') {
            ctx.beat(0); ctx.caption(`Producer: <b>wait(empty)</b> ${6 - n} → ${5 - n}, then lock the mutex`);
            await flash(ctx, a.empty, String(5 - n), PAL.ok, 120);
            made++;
            const it = ctx.spawn(M.token(String(made), pcolor(made), { size: 0.7 }), a.prod.at(1.9));
            a.mtx.parts.open(0); void a.mtx.glow(1);
            await it.hop(a.slotPos(inP), 650, 0.9);
            slotItem[inP] = it; inP = (inP + 1) % 6; n++;
            ctx.beat(1); ctx.caption(`Item ${made} is in. Unlock, then <b>signal(full)</b>: ${n - 1} → ${n}`);
            void a.mtx.glow(0);
            await flash(ctx, a.full, String(n), PAL.ok, 220);
          } else {
            ctx.beat(2); ctx.caption(`Consumer: <b>wait(full)</b> ${n} → ${n - 1}, then lock the mutex`);
            await flash(ctx, a.full, String(n - 1), PAL.ok, 120);
            const it = slotItem[outP]!; slotItem[outP] = null; outP = (outP + 1) % 6; n--;
            void a.mtx.glow(1);
            await it.hop(a.cons.at(1.9), 650, 0.9);
            drop(it);
            ctx.beat(3); ctx.caption(`Item taken. Unlock, then <b>signal(empty)</b>: ${5 - n} → ${6 - n}`);
            void a.mtx.glow(0);
            await flash(ctx, a.empty, String(6 - n), PAL.ok, 220);
            await a.cons.pulse(1, 0.06);
          }
        }, 150);
      }
    },
    {
      label: 'Readers–writers', icon: 'eye', title: 'Readers and writers',
      body: ['Many readers can look at data at once, because reading changes nothing. A writer needs it **alone**.', 'Favour readers and writers can starve; favour writers and readers wait. **Read–write locks** implement a balance.'],
      widget: [{ t: 'compare', a: ['Readers', 'Share the lock with each other'], b: ['Writer', 'Needs exclusive access'], hl: 'b' }],
      focus: ['rwPad', 'doc', 'rd1', 'rd2', 'rd3', 'wr'],
      async play(ctx, a) {
        const spots: V3[] = [[5.0, Y, 2.65], [6.6, Y, 2.85], [8.2, Y, 2.65]];
        const WSPOT: V3 = [8.25, Y, 0.3], WWAIT: V3 = [9.9, 0, 2.2];
        await ctx.loop(async () => {
          const cnt = ctx.tag('readers inside: <b>0</b>', [6.6, 2.4, 1.0], { cls: 'big' });
          let n = 0;
          for (let i = 0; i < 3; i++) {
            ctx.caption(i === 0 ? '<b>R1</b> starts reading the data' : `<b>R${i + 1}</b> joins: readers can share`);
            await a.readers[i].hop(spots[i], 600, 0.8);
            n++; cnt.set(`readers inside: <b>${n}</b>`);
            void ctx.send([a.doc, a.readers[i]], { color: PAL.p4, speed: 60, size: 0.3 });
          }
          await ctx.all(...a.readers.map(r => ctx.send([a.doc, r], { color: PAL.p4, speed: 60, size: 0.3 })));
          ctx.caption('<b>W</b> wants to write. It must wait until <b>no one</b> is reading');
          await a.writer.hop(WWAIT, 600, 0.8);
          const wt = ctx.tag('waiting', a.writer, { cls: 'bad' });
          await ctx.wait(800);
          for (let i = 0; i < 3; i++) {
            ctx.caption(`R${i + 1} is done and leaves`);
            await a.readers[i].hop(a.readers[i].base.p.toArray() as V3, 550, 0.8);
            n--; cnt.set(`readers inside: <b>${n}</b>`);
          }
          wt.remove();
          ctx.caption('Nobody is reading: <b>W</b> gets the data <b>alone</b>');
          await a.writer.hop(WSPOT, 600, 0.8);
          cnt.set('writer inside');
          await ctx.send([a.writer, a.doc], { label: 'edit', color: PAL.p5, speed: 60, size: 0.6 });
          await a.doc.pulse(2, 0.06);
          ctx.caption('R1 comes back, but a writer is inside, so R1 <b>waits</b>');
          await a.readers[0].hop([4.6, 0, 4.2], 550, 0.7);
          const rt = ctx.tag('waiting', a.readers[0], { cls: 'bad' });
          await ctx.send([a.writer, a.doc], { label: 'edit', color: PAL.p5, speed: 60, size: 0.6 });
          ctx.caption('W finishes and leaves. Readers may enter again');
          await a.writer.hop(a.writer.base.p.toArray() as V3, 600, 0.8);
          rt.remove(); cnt.set('readers inside: <b>0</b>');
          await a.readers[0].hop(spots[0], 500, 0.7);
          cnt.set('readers inside: <b>1</b>');
          await ctx.send([a.doc, a.readers[0]], { color: PAL.p4, speed: 60, size: 0.3 });
          await ctx.wait(900);
          await a.readers[0].home(500);
          cnt.remove();
        }, 300);
      }
    },
    {
      label: 'Philosophers', icon: 'puzzle', title: 'Dining philosophers',
      body: ['Five philosophers, five forks, and each needs **two** forks to eat. If everyone grabs their left fork first, nobody can ever get a right one: **deadlock**.', 'Fixes: grab forks in a global order, or allow at most four to sit down at once. Then at least one philosopher can always eat.'],
      widget: [{ t: 'states', items: ['Think', 'Hungry', 'Pick left', 'Pick right', 'Eat'], cycle: true }],
      focus: ['table', 'ph0', 'ph1', 'ph2', 'ph3', 'ph4'],
      async play(ctx, a) {
        const T: V3 = [0, 0, -7.8];
        // fork i lies between philosopher i and i+1; left of i = fork i, right of i = fork i-1
        const holdPos = (p: number, side: 1 | -1) => {
          const an = a.ang(p) + side * 0.36;
          return { x: Math.cos(an) * 1.95, y: 1.25, z: Math.sin(an) * 1.95 };
        };
        const moveFork = (f: number, p: number, side: 1 | -1) => {
          const from = a.forks[f].position.clone(), to = holdPos(p, side);
          return ctx.tween(450, k => a.forks[f].position.set(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k + Math.sin(k * Math.PI) * 0.3, from.z + (to.z - from.z) * k));
        };
        const returnFork = (f: number) => {
          const from = a.forks[f].position.clone(), to = a.forkHome[f];
          return ctx.tween(400, k => a.forks[f].position.lerpVectors(from, to, k));
        };
        void T;
        await ctx.loop(async () => {
          a.forks.forEach((f, i) => f.position.copy(a.forkHome[i]));
          a.phil.forEach((p, i) => { p.tint(pcolor(i)); snap(p); });
          // --- deadlock
          ctx.beat(0); ctx.caption('Everyone is <b>thinking</b>');
          await ctx.wait(1200);
          ctx.beat(1); ctx.caption('Everyone gets <b>hungry</b> at the same moment');
          a.phil.forEach(p => p.tint(PAL.warn));
          await ctx.all(...a.phil.map(p => p.pulse(1, 0.06)));
          ctx.beat(2); ctx.caption('Each philosopher picks up their <b>left</b> fork');
          for (let i = 0; i < 5; i++) await moveFork(i, i, 1);
          ctx.beat(3); ctx.caption('Now each reaches for the <b>right</b> fork… but a neighbour is holding it');
          await ctx.all(...a.phil.map(p => p.lift(0.25, 300)));
          await ctx.all(...a.phil.map(p => p.home(300)));
          a.phil.forEach(p => p.tint(PAL.danger));
          const dl = ctx.tag('DEADLOCK: everyone holds one fork, waits for another', [T[0], 3.2, T[2]], { cls: 'bad' });
          ctx.caption('<b>Deadlock</b>: all five wait forever. Nobody eats');
          await ctx.wait(2600);
          dl.remove();
          await ctx.all(...[0, 1, 2, 3, 4].map(f => returnFork(f)));
          a.phil.forEach((p, i) => p.tint(pcolor(i)));
          // --- fix: at most four at the table
          ctx.beat(0); ctx.caption('Fix: allow at most <b>four</b> at the table. Philosopher 5 steps away');
          const p5 = a.phil[4], aw = a.ang(4);
          await p5.moveTo([T[0] + Math.cos(aw) * 4.0, 0, T[2] + Math.sin(aw) * 4.0], 600);
          void p5.fade(0.35, 300);
          ctx.beat(2); ctx.caption('Philosophers 1–4 each pick up their left fork');
          for (let i = 0; i < 4; i++) await moveFork(i, i, 1);
          ctx.beat(3); ctx.caption('Fork 5 is still free, so philosopher 1 can take it as a <b>right</b> fork');
          await moveFork(4, 0, -1);
          ctx.beat(4); ctx.caption('Philosopher 1 <b>eats</b>, then puts both forks down');
          a.phil[0].tint(PAL.ok); await a.phil[0].pulse(3, 0.08);
          await ctx.all(returnFork(0), returnFork(4)); a.phil[0].tint(pcolor(0));
          ctx.beat(3); ctx.caption('Now philosopher 2 gets fork 1 as its right fork');
          await moveFork(0, 1, -1);
          ctx.beat(4); ctx.caption('Philosopher 2 <b>eats</b>. Somebody can always make progress');
          a.phil[1].tint(PAL.ok); await a.phil[1].pulse(3, 0.08);
          await ctx.wait(1400);
          void p5.fade(1, 200);
        }, 300);
      }
    }
  ]
});

/* ---------------- 5. Deadlock ---------------- */
const deadlock = defineLesson({
  id: 'deadlock',
  title: 'Deadlock',
  sub: 'When everyone waits for everyone else.',
  min: 8,
  learn: [['The four conditions for deadlock', 1], ['Prevention and avoidance', 2], ['Detection and recovery', 3]],
  scene: b => {
    const PP: V3[] = [[0, 0, -4.2], [3.9, 0, 2.4], [-3.9, 0, 2.4]];
    const RP: V3[] = [[-3.2, 0, -1.6], [3.2, 0, -1.6], [0, 0, 3.9]];
    const procs = PP.map((p, i) => {
      b.add(`pp${i + 1}`, M.platform(2.2, 2.2, { label: `Process P${i + 1}` }), { at: p, name: `Process P${i + 1}`, desc: 'A running program that needs resources.' });
      return b.add(`p${i + 1}`, M.worker(pcolor(i), `P${i + 1}`), { at: [p[0], Y, p[2]], name: `Process P${i + 1}`, desc: 'Holds some resources and may wait for others.' });
    });
    const res = RP.map((p, i) => {
      b.add(`rp${i + 1}`, M.platform(1.9, 1.9, { label: `R${i + 1}` }), { at: p, name: `Resource R${i + 1}`, desc: 'Only one process can use it at a time (a printer, a file, a lock).' });
      return b.add(`r${i + 1}`, M.token(`R${i + 1}`, PAL.p4, { size: 1.0, h: 0.7 }), { at: [p[0], Y, p[2]], name: `Resource R${i + 1}`, desc: 'Exclusive: one owner at a time.' });
    });
    const os = b.add('os', M.osCore(), { at: [0, 0, 0.2], scale: 0.42, name: 'Operating system', desc: 'Grants requests, and can check for or recover from deadlock.' });
    b.onReset(() => procs.forEach((p, i) => p.tint(pcolor(i))));
    return { PP, RP, procs, res, os };
  },
  steps: [
    {
      label: 'Conditions', icon: 'warn', title: 'Four conditions',
      body: ['Deadlock needs all four at once: **mutual exclusion**, **hold and wait**, **no preemption** and **circular wait**.', 'Arrows show the story: a green arrow from a resource means “held by”, a red arrow to a resource means “waiting for”. Break any one condition and deadlock cannot happen.'],
      widget: [{ t: 'list', items: ['Mutual exclusion', 'Hold and wait', 'No preemption', 'Circular wait'], cycle: true }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const Rat = (i: number) => a.RP[i], Pat = (i: number) => a.PP[i];
        const hold = (r: number, p: number) => arrowFX(ctx, Rat(r), Pat(p), { color: PAL.ok, trim: 1.0, trimEnd: 1.2 });
        const want = (p: number, r: number) => arrowFX(ctx, Pat(p), Rat(r), { color: PAL.danger, trim: 1.2, trimEnd: 1.0, y: 0.9 });
        await ctx.loop(async () => {
          const fx: Actor[] = [];
          ctx.beat(0); ctx.caption('<b>Mutual exclusion</b>: P1 takes R1. Only one process may use it');
          await ctx.send([a.res[0], a.procs[0]], { color: PAL.ok, label: 'R1', speed: 70, size: 0.5 });
          fx.push(hold(0, 0));
          ctx.caption('P3 asks for R1 too, and is turned away: it is <b>taken</b>');
          await ctx.send([a.procs[2], a.res[0]], { color: PAL.danger, speed: 70 });
          await a.res[0].pulse(1, 0.1);
          await ctx.send([a.res[0], a.procs[2]], { color: PAL.danger, label: 'busy', speed: 70, size: 0.55 });
          ctx.beat(1); ctx.caption('<b>Hold and wait</b>: P2 takes R2. P1 <b>keeps</b> R1 while waiting for R2');
          await ctx.send([a.res[1], a.procs[1]], { color: PAL.ok, label: 'R2', speed: 70, size: 0.5 });
          fx.push(hold(1, 1));
          fx.push(want(0, 1));
          await ctx.wait(1200);
          ctx.beat(2); ctx.caption('<b>No preemption</b>: the OS cannot take R1 away from P1. Only P1 can give it back');
          await ctx.send([a.os, a.res[0]], { color: PAL.accent2, speed: 70 });
          await a.res[0].pulse(2, 0.1);
          await ctx.send([a.res[0], a.os], { color: PAL.danger, label: 'no', speed: 70, size: 0.55 });
          ctx.beat(3); ctx.caption('<b>Circular wait</b>: P3 holds R3 and waits for R1; P2 waits for R3');
          await ctx.send([a.res[2], a.procs[2]], { color: PAL.ok, label: 'R3', speed: 70, size: 0.5 });
          fx.push(hold(2, 2));
          fx.push(want(1, 2)); await ctx.wait(400);
          fx.push(want(2, 0));
          a.procs.forEach(p => p.tint(PAL.danger));
          ctx.caption('P1 → R2 → P2 → R3 → P3 → R1 → P1: a closed loop. <b>Deadlock!</b>');
          await ctx.all(...a.procs.map(p => p.pulse(3, 0.06)));
          await ctx.wait(2400);
          fx.forEach(drop);
          a.procs.forEach((p, i) => p.tint(pcolor(i)));
          await ctx.wait(400);
        }, 200);
      }
    },
    {
      label: 'Prevention', icon: 'shield', title: 'Prevent or avoid',
      body: ['**Prevention** designs a rule that breaks a condition. The favourite: always take resources in the **same order** (R1 before R2 before R3), so a cycle can never close.', '**Avoidance** checks each request at run time. The **Banker’s algorithm** only grants a request if the system stays in a safe state, where everyone can still finish.'],
      widget: [{ t: 'compare', a: ['Prevention', 'Static rules, e.g. lock ordering'], b: ['Avoidance', 'Banker’s algorithm checks safety'], hl: 'a' }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const hold = (r: number, p: number) => arrowFX(ctx, a.RP[r], a.PP[p], { color: PAL.ok, trim: 1.0, trimEnd: 1.2 });
        const want = (p: number, r: number) => arrowFX(ctx, a.PP[p], a.RP[r], { color: PAL.danger, trim: 1.2, trimEnd: 1.0, y: 0.9 });
        const run = async (p: number, arrows: Actor[]) => {
          a.procs[p].tint(PAL.ok); await a.procs[p].pulse(2, 0.08);
          const t = ctx.tag('done ✓', a.procs[p], { cls: 'ok' });
          arrows.forEach(drop);
          return t;
        };
        await ctx.loop(async () => {
          const tags: { remove: () => void }[] = [];
          // prevention: global order
          ctx.caption('Rule: always take resources in number order. <b>R1, then R2, then R3</b>');
          await ctx.wait(1300);
          ctx.caption('P1 takes R1. P2 takes R2');
          const h11 = hold(0, 0), h22 = hold(1, 1); await ctx.wait(700);
          ctx.caption('P3 needs R1 and R3. The rule says <b>R1 first</b>, so P3 waits, holding nothing');
          const w31 = want(2, 0); await ctx.wait(1200);
          ctx.caption('R3 is still free, so P2 takes it, has all it needs and finishes');
          const h32 = hold(2, 1); await ctx.wait(600);
          tags.push(await run(1, [h22, h32]));
          ctx.caption('P1 takes R2, finishes and frees R1');
          const h21 = hold(1, 0); await ctx.wait(600);
          tags.push(await run(0, [h11, h21]));
          ctx.caption('Now P3 gets R1 and R3. <b>No cycle could ever form</b>');
          drop(w31); const h13 = hold(0, 2), h33 = hold(2, 2); await ctx.wait(600);
          tags.push(await run(2, [h13, h33]));
          await ctx.wait(1500);
          tags.forEach(t => t.remove()); a.procs.forEach((p, i) => p.tint(pcolor(i)));
          // avoidance: banker
          ctx.caption('<b>Avoidance</b>: the OS checks every request first (Banker’s algorithm)');
          const g11 = hold(0, 0), g22 = hold(1, 1); await ctx.wait(1000);
          ctx.caption('P3 asks for R3…');
          await ctx.send([a.procs[2], a.os], { label: 'R3?', color: PAL.p2, speed: 70, size: 0.6 });
          await a.os.pulse(2, 0.05);
          ctx.caption('If P3 got R3, P2 could never finish: an <b>unsafe</b> state. P3 must wait');
          await ctx.send([a.os, a.procs[2]], { label: 'wait', color: PAL.danger, speed: 70, size: 0.6 });
          await ctx.wait(700);
          ctx.caption('P2 asks for R3: still <b>safe</b>, so the OS grants it');
          await ctx.send([a.procs[1], a.os], { label: 'R3?', color: PAL.p2, speed: 70, size: 0.6 });
          await ctx.send([a.os, a.procs[1]], { label: 'ok', color: PAL.ok, speed: 70, size: 0.6 });
          const g32 = hold(2, 1); await ctx.wait(500);
          tags.push(await run(1, [g22, g32]));
          ctx.caption('P2 finishes and frees everything. The system never left a <b>safe state</b>');
          await ctx.wait(1800);
          drop(g11); tags.forEach(t => t.remove()); a.procs.forEach((p, i) => p.tint(pcolor(i)));
        }, 300);
      }
    },
    {
      label: 'Detection', icon: 'search', title: 'Detect and recover',
      body: ['Or let it happen, then find it: build a **wait-for graph** (who waits for whom) and look for a **cycle**.', 'Recovery means killing a process or taking a resource away. Most desktop OSes simply ignore deadlock and leave it to programmers.'],
      widget: [{ t: 'code', code: 'P1 → waits for → P2\nP2 → waits for → P3\nP3 → waits for → P1   /* cycle = deadlock */' }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const hold = (r: number, p: number) => arrowFX(ctx, a.RP[r], a.PP[p], { color: PAL.ok, trim: 1.0, trimEnd: 1.2 });
        const want = (p: number, r: number) => arrowFX(ctx, a.PP[p], a.RP[r], { color: PAL.danger, trim: 1.2, trimEnd: 1.0, y: 0.9 });
        await ctx.loop(async () => {
          ctx.caption('Deadlock has happened: every process holds one resource and waits for the next');
          const H = [hold(0, 0), hold(1, 1), hold(2, 2)];
          const Wt = [want(0, 1), want(1, 2), want(2, 0)];
          a.procs.forEach(p => p.tint(PAL.danger));
          await ctx.wait(1800);
          ctx.caption('The OS builds a <b>wait-for graph</b>: P1 waits for P2, P2 for P3, P3 for P1');
          [...H, ...Wt].forEach(x => void x.fade(0.25, 300));
          const WF = [arrowFX(ctx, a.PP[0], a.PP[1], { color: PAL.warn, y: 2.0, trim: 1.0, bend: -0.8 }), arrowFX(ctx, a.PP[1], a.PP[2], { color: PAL.warn, y: 2.0, trim: 1.0, bend: -0.8 }), arrowFX(ctx, a.PP[2], a.PP[0], { color: PAL.warn, y: 2.0, trim: 1.0, bend: -0.8 })];
          await ctx.wait(900);
          ctx.caption('It follows the arrows… and comes back to where it started: a <b>cycle</b>');
          await ctx.send([a.procs[0], a.procs[1], a.procs[2], a.procs[0]], { color: PAL.warn, label: '?', speed: 55, size: 0.5, lift: 2.2 });
          const dl = ctx.tag('cycle found = deadlock', a.os, { cls: 'bad', dy: 1.6 });
          await ctx.wait(1200); dl.remove();
          ctx.caption('Recovery: the OS <b>kills P3</b>. R3 is released');
          void a.procs[2].fade(0.2, 500);
          const kt = ctx.tag('killed', a.procs[2], { cls: 'bad' });
          [WF[1], WF[2], H[2], Wt[2]].forEach(drop);
          [H[0], H[1], Wt[0], Wt[1]].forEach(x => void x.fade(1, 300));
          await ctx.wait(1000);
          ctx.caption('P2 gets R3, finishes, and frees R2 and R3');
          drop(Wt[1]); const h32 = hold(2, 1); await ctx.wait(600);
          a.procs[1].tint(PAL.ok); await a.procs[1].pulse(2, 0.08);
          [h32, H[1], WF[0]].forEach(drop);
          ctx.caption('P1 gets R2 and finishes too. Only P3 must start over');
          drop(Wt[0]); const h21 = hold(1, 0); await ctx.wait(600);
          a.procs[0].tint(PAL.ok); await a.procs[0].pulse(2, 0.08);
          await ctx.wait(1800);
          [h21, H[0]].forEach(drop); kt.remove();
          a.procs.forEach((p, i) => { p.tint(pcolor(i)); p.setFade(1); });
          await ctx.wait(300);
        }, 200);
      }
    }
  ]
});

export const concurrency: Module = {
  id: 'concurrency', n: '04', name: 'Concurrency', icon: 'fork',
  lessons: [race, mutexes, semaphores, classic, deadlock]
};
