/* =========================================================
   Module 02 · Processes & Threads
   ========================================================= */
import * as THREE from 'three';
import { defineLesson, type Module } from '@/platform/types';
import type { Actor, StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL, textOn } from '@/engine/materials';
import { flow, pcolor } from '../kits/common';
import { sp, wpos, bg, beatKeeper, procBox } from '../kits/process';

/* ---------- small local models ---------- */
/** a screen-facing node card: name on the front, PID on top */
function nodeCard(name: string, sub: string, color: string, w = 2.4) {
  const g = new THREE.Group();
  g.add(M.block(w, 0.42, 1.2, color, [0, 0, 0], { r: 0.08 }));
  const f = M.faceText(name, 1, 'z', { size: 40, weight: 800, color: textOn(color), height: 0.26 });
  f.position.set(0, 0.21, 0.604); g.add(f);
  const t = M.flatText(sub, 1, { size: 40, weight: 700, color: textOn(color), height: 0.36, angle: 0 });
  t.position.y = 0.423; g.add(t);
  return { obj: g, parts: { name: f, sub: t.text } };
}
/** block with a label on its front face */
function labelBlock(text: string, color: string, w: number, h: number, d: number) {
  const g = new THREE.Group();
  g.add(M.block(w, h, d, color, [0, 0, 0], { r: 0.07 }));
  const f = M.faceText(text, 1, 'z', { size: 34, weight: 700, color: textOn(color), height: Math.min(0.24, h * 0.5) });
  f.position.set(0, h / 2, d / 2 + 0.004); g.add(f);
  return { obj: g, parts: { label: f } };
}
/** a thread's private stack: up to 5 frames */
function threadStack(color: string) {
  const g = new THREE.Group();
  g.add(M.block(0.9, 0.08, 0.9, PAL.slabSide, [0, 0, 0], { r: 0.03 }));
  const frames: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) { const f = M.block(0.7, 0.2, 0.7, color, [0, 0.08 + i * 0.22, 0], { r: 0.03, edgeOpacity: 0.3 }); g.add(f); frames.push(f); }
  const set = (n: number) => frames.forEach((f, i) => { f.visible = i < n; });
  set(2);
  return { obj: g, parts: { set } };
}
const hex = (n: number) => '0x' + n.toString(16);

/* =========================================================
   1. What is a process
   ========================================================= */
const whatIsProcess = defineLesson({
  id: 'what-is-a-process',
  title: 'What Is a Process?',
  sub: 'A program in action: code plus everything it needs to run.',
  min: 6,
  learn: [['The difference between a program and a process', 1], ['What a process owns: its address space and more', 2], ['How process IDs and the process tree work', 3]],
  scene: b => {
    const disk = b.add('disk', M.platform(3.4, 3.0, { label: 'Disk' }), { at: sp(-8.4, -3.4), name: 'Disk', desc: 'Long-term storage. Programs are stored here as files.' });
    const prog = b.add('prog', M.fileDoc('firefox'), { at: sp(-8.4, -3.4, 0.32), scale: 1.6, name: 'Program: firefox', desc: 'A program is a passive file of instructions and data. It does nothing until it is run.' });
    const cpu = b.add('cpu', M.cpuChip({ size: 2.0 }), { at: sp(0, -6.0), name: 'CPU', desc: 'Runs the instructions of whichever process it is given.' });
    const p1 = b.add('p1', procBox('firefox · PID 4182', PAL.p1), { at: sp(-2.7, 0.4), name: 'Process 4182', desc: 'A running copy of firefox: its own memory, registers, open files and a PID.' });
    const p2 = b.add('p2', procBox('firefox · PID 4190', PAL.p4), { at: sp(2.7, 0.4), name: 'Process 4190', desc: 'A second process made from the same program. Its memory is completely separate.' });
    const own = [['open files', PAL.p3, 'Files this process has opened: 0, 1 and 2 are keyboard input, screen output and errors.'], ['folder /home/ana', PAL.p2, 'Its current working directory.'], ['user: ana', PAL.p5, 'Who it runs as. This decides what it is allowed to touch.']] as const;
    const chips = own.map(([t, c, d], i) => b.add('own' + i, M.chip(t, c, { w: 2.6, d: 1.0 }), { at: sp(-7.6, 0.2 + i * 2.2), rot: Math.PI / 4, name: t, desc: d }));
    // process tree
    const tdef: [string, string, string, string, number, number][] = [
      ['t0', 'systemd', 'PID 1', PAL.p3, 8.8, -5.4],
      ['t1', 'gdm', 'PID 744', PAL.paper2, 8.8, -2.6],
      ['t2', 'gnome-shell', 'PID 1180', PAL.paper2, 8.8, 0.2],
      ['t3', 'firefox', 'PID 4182', PAL.p1, 6.6, 3.2],
      ['t4', 'firefox', 'PID 4190', PAL.p4, 11.0, 3.2]
    ];
    const parentOf = [-1, 0, 1, 2, 2];
    const tree = tdef.map(([id, n, s, c, u, w], i) => b.add(id, nodeCard(n, s, c), { at: sp(u, w), rot: Math.PI / 4, name: `${n} (${s})`, desc: i === 0 ? 'The first process, started by the kernel at boot. Every other process descends from it.' : `Child of ${tdef[parentOf[i]][1]} (${tdef[parentOf[i]][2]}).` }));
    const edges = tdef.map((d, i) => {
      if (i === 0) return null;
      const P = tdef[parentOf[i]], mw = (P[5] + d[5]) / 2;
      return b.add('e' + i, M.tube([sp(P[4], P[5], 0.1), sp(P[4], mw, 0.1), sp(d[4], mw, 0.1), sp(d[4], d[5], 0.1)], { r: 0.06, color: PAL.accent2 }), {});
    });
    b.onReset(() => { p1.parts.restore(); p2.parts.restore(); });
    return { disk, prog, cpu, p1, p2, chips, tree, edges, tdef, parentOf };
  },
  steps: [
    {
      label: 'Program vs process', icon: 'copy', title: 'A program is a recipe, a process is the cooking',
      body: ['A **program** is a file on disk. A **process** is that program loaded into memory and running, with its own state.', 'Open the same app twice and you get two processes from one program.'],
      widget: [{ t: 'compare', a: ['Program', 'Passive file on disk. Just instructions and data.'], b: ['Process', 'Active. Has memory, registers, open files and a PID.'], hl: 'b' }],
      focus: ['disk', 'prog', 'cpu', 'p1', 'p2'],
      async play(ctx, a) {
        const codeOf = (p: Actor): V3 => wpos(p.parts.segs[0].mesh, 0.2);
        const hide = () => { a.p1.obj.scale.setScalar(0.001); a.p2.obj.scale.setScalar(0.001); };
        hide();
        await ctx.loop(async () => {
          hide();
          ctx.caption('<b>firefox</b> on the disk is a <b>program</b>: a file of instructions. On its own it does nothing');
          await a.prog.pulse(2, 0.06); await ctx.wait(700);
          ctx.caption('You open it: the OS copies the code into memory and creates a <b>process</b>');
          await ctx.send([a.prog, sp(-2.7, 0.4, 2.2)], { label: 'code', color: PAL.p1, speed: 60, size: 0.7 });
          await a.p1.scaleTo(1, 550);
          const t1 = ctx.tag('PID 4182', a.p1, { dy: 3.9, cls: 'accent' });
          ctx.caption('The CPU runs its instructions: now it is <b>alive</b>, with its own memory and state');
          for (let k = 0; k < 2; k++) { await ctx.send([codeOf(a.p1), a.cpu], { color: PAL.p1, speed: 55 }); await ctx.send([a.cpu, codeOf(a.p1)], { color: PAL.paper, speed: 55 }); }
          ctx.caption('Open it again: the same program becomes a <b>second process</b>');
          await ctx.send([a.prog, sp(2.7, 0.4, 2.2)], { label: 'code', color: PAL.p4, speed: 60, size: 0.7 });
          await a.p2.scaleTo(1, 550);
          const t2 = ctx.tag('PID 4190', a.p2, { dy: 3.9, cls: 'accent' });
          ctx.caption('One program, <b>two processes</b>. Each has its own memory and its own ID');
          for (let k = 0; k < 2; k++) {
            await ctx.send([codeOf(a.p1), a.cpu], { color: PAL.p1, speed: 50 });
            await ctx.send([codeOf(a.p2), a.cpu], { color: PAL.p4, speed: 50 });
          }
          await ctx.wait(900);
          t1.remove(); t2.remove();
          await ctx.all(a.p1.scaleTo(0.001, 350), a.p2.scaleTo(0.001, 350));
          await ctx.wait(300);
        });
      }
    },
    {
      label: 'Address space', icon: 'stack', title: 'What a process owns',
      body: ['Each process gets its own **address space**: code (text), global data, a **heap** that grows up, and a **stack** that grows down.', 'It also has open files, a current directory and a user identity.'],
      widget: [{ t: 'layers', rows: [['Stack', ['locals', 'calls']], ['Heap', ['malloc'], true], ['Data', ['globals']], ['Text', ['code']]] }],
      focus: ['p1', 'own0', 'own1', 'own2'],
      async play(ctx, a) {
        const p = a.p1.parts;
        const segTop = (i: number): V3 => wpos(p.segs[i].mesh, 0.5);
        const drawer = async (i: number, text: string, hold = 1500) => {
          ctx.caption(text);
          await ctx.tween(380, k => p.slide(i, k));
          await ctx.wait(hold);
          await ctx.tween(320, k => p.slide(i, 1 - k));
        };
        await ctx.loop(async () => {
          p.restore();
          await drawer(0, '<b>Code</b> (also called text): the program’s instructions. Read-only');
          await drawer(1, '<b>Data</b>: global variables that live as long as the process');
          ctx.caption('<b>Heap</b>: memory asked for while running (<b>malloc</b>, <b>new</b>). It grows <b>up</b>');
          await ctx.send([sp(-2.7, 0.4, 5.2), segTop(2)], { label: 'malloc', color: PAL.p2, speed: 70, size: 0.8 });
          await ctx.tween(800, k => p.grow(0.3 * k, 0));
          await ctx.wait(600);
          ctx.caption('<b>Stack</b>: one frame per function call. It grows <b>down</b> towards the heap');
          await ctx.send([sp(-2.7, 0.4, 5.6), segTop(4)], { label: 'call f()', color: PAL.p5, speed: 70, size: 0.8 });
          await ctx.tween(800, k => p.grow(0.3, 0.3 * k));
          await ctx.wait(700);
          ctx.caption('When f() returns, its stack frame is popped again');
          await ctx.tween(600, k => p.grow(0.3, 0.3 * (1 - k)));
          ctx.caption('A process also owns <b>open files</b>, a <b>current folder</b> and a <b>user</b> identity');
          for (const c of a.chips) { await ctx.all(c.pulse(1, 0.1), ctx.send([c, a.p1], { color: PAL.accent2, speed: 60 })); }
          await ctx.wait(900);
        }, 300);
      }
    },
    {
      label: 'PIDs', icon: 'tree', title: 'Every process has an ID',
      body: ['The OS labels each process with a **process ID** (PID). Tools like Task Manager or `ps` list them.', 'Processes form a tree: each one has a **parent** that created it. Both firefox processes are children of the desktop shell.'],
      widget: [{ t: 'code', code: '$ ps -e -o pid,ppid,comm\n  PID  PPID COMMAND\n    1     0 systemd\n  744     1 gdm\n 1180   744 gnome-shell\n 4182  1180 firefox\n 4190  1180 firefox' }],
      focus: ['t0', 't1', 't2', 't3', 't4'],
      async play(ctx, a) {
        const hideAll = () => { a.tree.forEach((n, i) => { if (i) n.obj.scale.setScalar(0.001); }); a.edges.forEach(e => e?.show(false)); };
        hideAll();
        await ctx.loop(async () => {
          hideAll();
          ctx.caption('At boot the kernel starts <b>systemd</b>, the first process: <b>PID 1</b>');
          await a.tree[0].pulse(2, 0.08);
          for (let i = 1; i < a.tree.length; i++) {
            const par = a.tree[a.parentOf[i]], kid = a.tree[i];
            const [, n, s] = a.tdef[i], [, pn, ps] = a.tdef[a.parentOf[i]];
            ctx.caption(`<b>${pn}</b> (${ps}) starts <b>${n}</b>. The new process gets <b>${s}</b> and ${pn} becomes its parent`);
            await par.pulse(1, 0.08);
            kid.obj.position.copy(par.obj.position); kid.obj.position.y += 0.2;
            await ctx.all(kid.moveTo(kid.base.p, 650), kid.scaleTo(1, 650));
            a.edges[i]?.show(true);
            await ctx.wait(500);
          }
          ctx.caption('Follow the parents upwards and you always reach <b>PID 1</b>: the process tree');
          const route = [a.tree[4], a.tree[2], a.tree[1], a.tree[0]];
          for (let k = 0; k < 3; k++) await ctx.send([route[k], route[k + 1]], { color: PAL.p4, speed: 55 });
          await ctx.wait(1400);
        }, 300);
      }
    }
  ]
});

/* =========================================================
   2. Process states
   ========================================================= */
type StateKey = 'new' | 'ready' | 'running' | 'waiting' | 'term';
const statesLesson = defineLesson({
  id: 'process-states',
  title: 'Process States',
  sub: 'New, ready, running, waiting, terminated: the life of a process.',
  min: 6,
  learn: [['The five states a process can be in', 1], ['What causes each transition', 2], ['How the OS uses queues of processes', 3]],
  scene: b => {
    const at = (u: number, w: number): [number, number] => { const p = sp(u, w); return [p[0], p[2]]; };
    const f = flow(b, [
      { id: 'new', label: 'New', at: at(-10.4, -4.2), w: 3.0, d: 2.4, desc: 'Being created: the OS sets up its PCB and memory.' },
      { id: 'ready', label: 'Ready', at: at(-4.6, 0), w: 6.4, d: 2.4, desc: 'Could run right now, but is waiting its turn for the CPU.' },
      { id: 'running', label: 'Running', at: at(4.6, 0), w: 3.4, d: 3.2, desc: 'Has the CPU. On one core, only one process is running at a time.', model: () => M.cpuChip({ size: 1.7 }) },
      { id: 'waiting', label: 'Waiting (blocked)', at: at(0, 6.4), w: 5.8, d: 2.4, desc: 'Waiting for something slow, like the disk or a key press. Does not need the CPU.' },
      { id: 'term', label: 'Terminated', at: at(10.4, -4.2), w: 3.0, d: 2.4, desc: 'Finished. The OS frees its memory and, later, its PCB.' }
    ], [['new', 'ready'], ['ready', 'running', { curve: 1.0 }], ['running', 'ready', { curve: 1.0 }], ['running', 'waiting'], ['waiting', 'ready'], ['running', 'term']]);
    const tag = (t: string, u: number, w: number) => b.tag(t, sp(u, w, 0.7), { cls: 'soft' });
    tag('admitted', -7.9, -2.9); tag('dispatch', 0, 1.5); tag('timer interrupt', 0, -1.5); tag('I/O request', 3.9, 3.6); tag('I/O done', -4.0, 3.6); tag('exit', 8.1, -3.0);
    const N = (id: string) => { const p = f.top(id); return { x: p[0], z: p[2] }; };
    const R = N('ready'), Rn = N('running'), W = N('waiting'), Nw = N('new'), T = N('term');
    const disk = b.add('disk', M.ssd(), { at: [W.x + 2.0, 0.32, W.z], rot: Math.PI / 2, scale: 0.5, name: 'Disk', desc: 'A slow device. Processes wait here for their data.' });
    const clk = b.add('clock', M.clock({ r: 0.65 }), { at: sp(4.6, -4.4), name: 'Timer', desc: 'Ends a running process’s time slice.' });
    const toks = ['P1', 'P2', 'P3', 'P4', 'P5'].map((p, i) => b.add('tk' + (i + 1), M.token(p, pcolor(i), { size: 0.72 }), { at: [Nw.x, 0.32, Nw.z], name: `Process ${p}`, desc: 'A process moving between states.', hidden: true }));
    const pos = {
      new: (): V3 => [Nw.x, 0.32, Nw.z],
      ready: (i: number): V3 => [R.x + 2.4 - i * 1.2, 0.32, R.z],
      running: (): V3 => [Rn.x, 0.76, Rn.z],
      waiting: (i: number): V3 => [W.x + 0.6 - i * 1.15, 0.32, W.z],
      term: (i: number): V3 => [T.x - 0.6 + (i % 2) * 1.2, 0.32, T.z - 0.5 + Math.floor(i / 2) * 1.0]
    };
    const plats: Record<StateKey, Actor> = { new: f.nodes.get('new')!, ready: f.nodes.get('ready')!, running: f.nodes.get('running')!, waiting: f.nodes.get('waiting')!, term: f.nodes.get('term')! };
    b.onReset(() => clk.parts.setFill(0));
    return { f, toks, pos, plats, disk, clk };
  },
  steps: [
    {
      label: 'Five states', icon: 'flag', title: 'The life cycle',
      body: ['A process is **new** while being created, **ready** when it could run, **running** when it has the CPU, **waiting** when it needs I/O, and **terminated** when done.', 'On a single core, only one process can be running at any instant.'],
      widget: [{ t: 'states', items: ['New', 'Ready', 'Running', 'Waiting', 'Terminated'], cycle: true }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const beat = beatKeeper(ctx);
        const t = a.toks[0];
        let lit: Actor | null = null;
        const light = async (k: StateKey) => { if (lit) bg(lit.glow(0, 250)); lit = a.plats[k]; await lit.glow(0.8, 250); };
        await ctx.loop(async () => {
          t.show(true); t.obj.position.set(a.pos.new()[0], 3, a.pos.new()[2]);
          beat(0); ctx.caption('<b>New</b>: the OS is creating P1 (giving it a PCB and memory)');
          await ctx.all(t.moveTo(a.pos.new(), 450), light('new'));
          await ctx.wait(900);
          beat(1); ctx.caption('<b>Ready</b>: P1 could run, but it must wait its turn for the CPU');
          await ctx.all(t.hop(a.pos.ready(0), 700), light('ready'));
          await ctx.wait(1000);
          beat(2); ctx.caption('<b>Running</b>: P1 has the CPU. On one core, only one process runs at a time');
          await ctx.all(t.hop(a.pos.running(), 750), light('running'));
          await a.plats.running.pulse(2, 0.03);
          beat(3); ctx.caption('<b>Waiting</b>: P1 asked the disk for data and cannot continue until it arrives');
          await ctx.all(t.hop(a.pos.waiting(0), 750), light('waiting'));
          await ctx.send([t, a.disk], { color: PAL.p4, label: 'read', speed: 70, size: 0.6 });
          await a.disk.pulse(2, 0.06);
          beat(1); ctx.caption('The data has arrived: P1 is <b>ready</b> again');
          await ctx.all(t.hop(a.pos.ready(0), 750), light('ready'));
          await ctx.wait(600);
          beat(2); ctx.caption('<b>Running</b> again, picking up where it left off');
          await ctx.all(t.hop(a.pos.running(), 750), light('running'));
          await ctx.wait(800);
          beat(4); ctx.caption('<b>Terminated</b>: P1 is finished and the OS frees its memory');
          await ctx.all(t.hop(a.pos.term(0), 750), light('term'));
          await ctx.wait(1000);
          await t.fade(0, 400); t.show(false); t.setFade(1);
        }, 300);
      }
    },
    {
      label: 'Transitions', icon: 'swap', title: 'Moving between states',
      body: ['The scheduler moves a process from **ready to running**. A timer interrupt moves it back to **ready**. Asking for I/O moves it to **waiting**.', 'When the I/O completes, an interrupt moves it from waiting back to ready.'],
      widget: [{ t: 'table', head: ['From', 'To', 'Because'], rows: [['Ready', 'Running', 'dispatched'], ['Running', 'Ready', 'time slice ended'], ['Running', 'Waiting', 'I/O request'], ['Waiting', 'Ready', 'I/O done']] }],
      focus: ['ready', 'running', 'waiting', 'running:m', 'disk', 'clock', 'tk1', 'tk2', 'tk3'],
      async play(ctx, a) { await stateMachine(ctx, a, 3, ['timer', 'dispatch', 'io', 'dispatch', 'iodone'], false); }
    },
    {
      label: 'Queues', icon: 'queue', title: 'Queues everywhere',
      body: ['The OS keeps a **ready queue** of processes waiting for the CPU, and a **device queue** for each device, holding the processes waiting for it.', 'Scheduling is really just choosing who comes off the front of a queue.'],
      widget: [{ t: 'timeline', items: ['P4', 'P2', 'P5', 'P1', 'P3'], head: ['Order served by the CPU', 'time →'], cap: ['each one comes off the front of the ready queue', ''] }],
      focus: ['ready', 'running', 'waiting', 'running:m', 'disk', 'clock', 'tk1', 'tk2', 'tk3', 'tk4', 'tk5'],
      async play(ctx, a) { await stateMachine(ctx, a, 5, ['io', 'dispatch', 'io', 'dispatch', 'iodone', 'timer', 'dispatch', 'iodone', 'timer', 'dispatch'], true); }
    }
  ]
});

type StatesHandles = ReturnType<typeof statesLesson.scene>;
/** a small state machine: tokens move between ready, running and waiting */
async function stateMachine(ctx: StepCtx, a: StatesHandles, n: number, pattern: string[], queues: boolean) {
  const tok = (pid: string) => a.toks[+pid.slice(1) - 1];
  const S = { ready: [] as string[], run: null as string | null, wait: [] as string[] };
  let served = 0;
  if (n === 3) { S.run = 'P1'; S.ready = ['P2', 'P3']; }
  else { S.run = 'P3'; S.ready = ['P4', 'P2', 'P5', 'P1']; }
  const place = () => {
    [S.run, ...S.ready, ...S.wait].forEach(p => tok(p!).show(true));
    tok(S.run!).obj.position.set(...a.pos.running());
    S.ready.forEach((p, i) => tok(p).obj.position.set(...a.pos.ready(i)));
  };
  place();
  const relayout = () => ctx.all(...S.ready.map((p, i) => tok(p).moveTo(a.pos.ready(i), 350)), ...S.wait.map((p, i) => tok(p).moveTo(a.pos.waiting(i), 350)));
  if (queues) ctx.beat(-1);
  let i = 0;
  await ctx.loop(async () => {
    const ev = pattern[i++ % pattern.length];
    if (ev === 'timer' && S.run) {
      const p = S.run;
      ctx.caption(queues ? `Timer: <b>${p}</b>’s slice is over. It joins the <b>back</b> of the ready queue` : `Running → Ready: the timer fired, <b>${p}</b>’s time slice ended`);
      await ctx.tween(800, k => a.clk.parts.setFill(k));
      await ctx.send([a.clk, a.plats.running], { color: PAL.accent2, label: 'tick', speed: 60, size: 0.55 });
      a.clk.parts.setFill(0);
      S.run = null; S.ready.push(p);
      await tok(p).hop(a.pos.ready(S.ready.length - 1), 800, 1.4);
    } else if (ev === 'dispatch' && !S.run && S.ready.length) {
      const p = S.ready.shift()!;
      if (queues) { ctx.beat(served % 5); served++; }
      ctx.caption(queues ? `Dispatch: the CPU takes <b>${p}</b> from the <b>front</b> of the ready queue` : `Ready → Running: the scheduler <b>dispatches</b> ${p}`);
      S.run = p;
      await ctx.all(tok(p).hop(a.pos.running(), 800, 1.6), relayout());
      await ctx.wait(500);
    } else if (ev === 'io' && S.run) {
      const p = S.run;
      ctx.caption(queues ? `<b>${p}</b> needs the disk. It joins the back of the <b>disk queue</b>` : `Running → Waiting: <b>${p}</b> asked to read a file (<b>I/O request</b>)`);
      await ctx.send([tok(p), a.disk], { color: PAL.p4, label: 'read', speed: 70, size: 0.55 });
      S.run = null; S.wait.push(p);
      await tok(p).hop(a.pos.waiting(S.wait.length - 1), 800, 1.4);
    } else if (ev === 'iodone' && S.wait.length) {
      const p = S.wait.shift()!;
      ctx.caption(queues ? `The disk serves its queue in order: <b>${p}</b>’s data is ready, back to the ready queue` : `Waiting → Ready: the disk finished, and an interrupt wakes <b>${p}</b>`);
      await a.disk.pulse(2, 0.07);
      await ctx.send([a.disk, tok(p)], { color: PAL.ok, label: 'done', speed: 70, size: 0.55 });
      S.ready.push(p);
      await ctx.all(tok(p).hop(a.pos.ready(S.ready.length - 1), 800, 1.4), relayout());
    } else return;
    await ctx.wait(350);
  });
}

/* =========================================================
   3. PCB and context switch
   ========================================================= */
const PCB_ROWS = (pid: string, state: string, r: string[]) => [['PID', pid], ['State', state], ['Program counter', r[0]], ['Stack pointer', r[1]], ['Register R1', r[2]], ['Open files', '0 1 2 3'], ['Priority', '20']];
const contextSwitch = defineLesson({
  id: 'pcb-and-context-switch',
  title: 'The PCB & Context Switch',
  sub: 'How the OS pauses one process and resumes another.',
  min: 7,
  learn: [['What the kernel stores in a process control block', 1], ['The exact steps of a context switch', 2], ['Why switching has a cost', 3]],
  scene: b => {
    const init = { P1: ['0x1a6', '0x7f0', '42'], P2: ['0x3c2', '0x9a8', '5'] };
    const cpuG = M.platform(7.2, 3.0, { label: 'CPU core' });
    const cpu = b.add('cpu', cpuG, { at: sp(0, -5.4), name: 'CPU core', desc: 'Executes one process at a time using the values in its registers.' });
    const chip = b.add('chip', M.cpuChip({ size: 1.7 }), { at: [-2.4, 0.32, 0], parent: cpu, name: 'CPU', desc: 'The processor core.' });
    const row = M.cellRow(3, { w: 1.3, h: 0.45, d: 1.15, labels: init.P1, index: true, indexLabel: i => ['PC', 'SP', 'R1'][i], color: PAL.paper });
    const regs = b.add('regs', row, { at: [1.3, 0.32, 0], parent: cpu, name: 'Registers', desc: 'PC = program counter (next instruction), SP = stack pointer, R1 = a working value. They belong to whichever process is running.' });
    const mk = (id: string, pid: string, state: string, r: string[], u: number, title: string) => {
      const t = M.gridTable(PCB_ROWS(pid, state, r), { cw: [1.9, 1.3], ch: 0.5, title });
      return { actor: b.add(id, t, { at: sp(u, 1.6), name: title, desc: 'Process control block: the kernel’s record of this process. While it is not running, its registers are saved here.' }), t };
    };
    const pcb1 = mk('pcb1', '4182', 'Running', init.P1, -5.2, 'PCB of P1');
    const pcb2 = mk('pcb2', '4190', 'Ready', init.P2, 5.2, 'PCB of P2');
    const app1 = b.add('app1', M.appWindow('globe', { title: 'P1 browser' }), { at: sp(-7.6, -3.2), name: 'P1: browser', desc: 'Process 4182 in user space.' });
    const app2 = b.add('app2', M.appWindow('music', { title: 'P2 music' }), { at: sp(7.6, -3.2), name: 'P2: music player', desc: 'Process 4190 in user space.' });
    const clk = b.add('clock', M.clock({ r: 0.6 }), { at: sp(5.0, -6.6), name: 'Timer', desc: 'Fires an interrupt when the time slice is over.' });
    const cache = b.add('cache', M.chip('cache', PAL.p1, { w: 1.6, d: 1.2 }), { at: sp(-7.8, 5.6), rot: Math.PI / 4, name: 'CPU cache', desc: 'Small fast memory inside the CPU holding the running process’s recent data. A new process finds it full of someone else’s data.' });
    b.tag('kernel memory: one PCB per process', sp(0, 1.6, 0.4), { cls: 'soft' });
    // CPU-time strip (screen-aligned)
    const stripG = new THREE.Group();
    stripG.add(M.block(11.6, 0.16, 1.4, PAL.slabTop, [0, 0, 0], { r: 0.05 }));
    const st = M.faceText('CPU time →', 1, 'z', { size: 28, weight: 600, color: PAL.dark ? '#DDE5E1' : '#2C302E', height: 0.17 });
    st.position.set(-5.8 + 0.2 + st.scale.x / 2, 0.08, 0.704); stripG.add(st);
    const strip = b.add('strip', { obj: stripG }, { at: sp(0, 5.6), rot: Math.PI / 4, name: 'CPU time', desc: 'What the CPU spent its time on, left to right.' });
    const S = { cur: 'P1' as 'P1' | 'P2', vals: { P1: [...init.P1], P2: [...init.P2] } };
    const regCells = row.parts.cells as M.Cell[];
    const setRegs = (v: string[]) => v.forEach((x, i) => regCells[i].set(x));
    b.onReset(() => {
      S.cur = 'P1'; S.vals = { P1: [...init.P1], P2: [...init.P2] };
      setRegs(init.P1);
      PCB_ROWS('4182', 'Running', init.P1).forEach((r, i) => pcb1.t.parts.cells[i][1].set(r[1]));
      PCB_ROWS('4190', 'Ready', init.P2).forEach((r, i) => pcb2.t.parts.cells[i][1].set(r[1]));
      for (let i = 0; i < 7; i++) { pcb1.t.parts.mark(i, null); pcb2.t.parts.mark(i, null); }
      clk.parts.setFill(0); cache.tint(PAL.p1);
    });
    return { cpu, chip, regs, regCells, setRegs, pcb1, pcb2, app1, app2, clk, cache, strip, S };
  },
  steps: [
    {
      label: 'The PCB', icon: 'list', title: 'The process control block',
      body: ['For every process the kernel keeps a **process control block** (PCB): its state, saved registers, program counter, memory map, open files and priority.', 'It is the process’s ID card and save file in one.'],
      widget: [{ t: 'table', head: ['PCB field', 'Example'], rows: [['PID', '4182'], ['State', 'Ready'], ['Program counter', '0x1a6'], ['Open files', '0, 1, 2, 3'], ['Priority', '20']] }],
      focus: ['pcb1', 'app1'],
      async play(ctx, a) {
        const caps = [
          '<b>PID 4182</b>: the number that names this process',
          '<b>State</b>: new, ready, running, waiting or terminated',
          '<b>Program counter</b>: the address of the next instruction to run',
          '<b>Stack pointer</b>: where the top of its stack is',
          '<b>Saved registers</b>: the values it was working with',
          '<b>Open files</b>: 0, 1 and 2 are keyboard, screen and errors; 3 is a file it opened',
          '<b>Priority</b>: how important it is to the scheduler'
        ];
        const t = a.pcb1.t;
        await ctx.loop(async i => {
          const r = i % 7;
          t.parts.mark(r, PAL.accentSoft);
          ctx.caption(caps[r]);
          await ctx.send([a.app1, wpos(t.parts.cells[r][1], 0.2)], { color: PAL.p1, speed: 55 });
          await ctx.wait(1300);
          t.parts.mark(r, null);
        }, 100);
      }
    },
    {
      label: 'Switching', icon: 'swap', title: 'The context switch',
      body: ['To switch, the kernel **saves** the running process’s registers into its PCB, picks the next process, and **restores** that one’s registers.', 'The CPU then continues exactly where the new process left off, as if it never stopped.'],
      widget: [{ t: 'list', items: ['Interrupt: stop the running process', 'Save its registers → its PCB', 'Scheduler picks the next process', 'Load that PCB → registers', 'Resume the new process'], cycle: true }],
      focus: ['cpu', 'pcb1', 'pcb2', 'app1', 'app2', 'clock'],
      async play(ctx, a) {
        const beat = beatKeeper(ctx);
        const regPos = (i: number) => wpos(a.regCells[i].obj, 0.5);
        await ctx.loop(async () => {
          const from = a.S.cur, to = from === 'P1' ? 'P2' : 'P1';
          const F = from === 'P1' ? a.pcb1 : a.pcb2, T = from === 'P1' ? a.pcb2 : a.pcb1;
          const appF = from === 'P1' ? a.app1 : a.app2, appT = from === 'P1' ? a.app2 : a.app1;
          const v = a.S.vals[from];
          beat(4); ctx.caption(`<b>${from}</b> is running: the CPU registers hold <b>its</b> values`);
          for (let k = 0; k < 2; k++) {
            await ctx.send([a.chip, appF], { color: from === 'P1' ? PAL.p1 : PAL.p4, speed: 55 });
            v[0] = hex(parseInt(v[0], 16) + 4); v[2] = String(+v[2] + 3);
            a.setRegs(v);
          }
          beat(0); ctx.caption(`Timer interrupt: <b>stop ${from}</b> and enter the kernel`);
          await ctx.tween(700, k => a.clk.parts.setFill(k));
          await ctx.send([a.clk, a.chip], { color: PAL.accent2, label: 'IRQ', speed: 55, size: 0.6 });
          a.clk.parts.setFill(0);
          beat(1); ctx.caption(`<b>Save</b> ${from}’s registers into <b>its PCB</b>`);
          for (let r = 0; r < 3; r++) {
            F.t.parts.mark(r + 2, PAL.accentSoft);
            await ctx.send([regPos(r), wpos(F.t.parts.cells[r + 2][1], 0.3)], { color: PAL.p2, label: v[r], speed: 45, size: 0.62 });
            F.t.parts.cells[r + 2][1].set(v[r]);
            a.regCells[r].set('–');
          }
          F.t.parts.cells[1][1].set('Ready'); F.t.parts.mark(1, PAL.accentSoft);
          await ctx.wait(400);
          for (let r = 1; r < 5; r++) F.t.parts.mark(r, null);
          beat(2); ctx.caption(`The <b>scheduler</b> picks the next process: <b>${to}</b>`);
          await T.actor.pulse(2, 0.04);
          beat(3); ctx.caption(`<b>Load</b> ${to}’s saved registers from its PCB into the CPU`);
          const w = a.S.vals[to];
          for (let r = 0; r < 3; r++) {
            T.t.parts.mark(r + 2, PAL.accentSoft);
            await ctx.send([wpos(T.t.parts.cells[r + 2][1], 0.3), regPos(r)], { color: PAL.p2, label: w[r], speed: 45, size: 0.62 });
            a.regCells[r].set(w[r]);
          }
          T.t.parts.cells[1][1].set('Running'); T.t.parts.mark(1, PAL.accentSoft);
          await ctx.wait(400);
          for (let r = 1; r < 5; r++) T.t.parts.mark(r, null);
          beat(4); ctx.caption(`<b>Resume ${to}</b> exactly where it stopped, at PC ${w[0]}`);
          a.S.cur = to;
          await ctx.send([a.chip, appT], { color: to === 'P1' ? PAL.p1 : PAL.p4, speed: 55 });
          await appT.pulse(1, 0.06);
        }, 300);
      }
    },
    {
      label: 'Overhead', icon: 'clock', title: 'Switching is not free',
      body: ['During a switch no useful work happens. Caches and the TLB also go cold, slowing the new process down for a while.', 'That is why time slices cannot be too short.'],
      widget: [{ t: 'stat', v: '1–5 µs', c: 'typical direct cost of a context switch' }],
      focus: ['strip', 'cache'],
      async play(ctx, a) {
        const blocks: THREE.Object3D[] = [];
        let x = -5.6;
        const seg = async (len: number, color: string, ms: number, label = '') => {
          const m = M.block(1, 0.3, 1.0, color, [0, 0, 0], { r: 0.03 });
          m.position.set(x, 0.16 + 0.15, -0.05); m.scale.x = 0.001;
          a.strip.obj.add(m); blocks.push(m);
          const x0 = x;
          await ctx.tween(ms, k => { m.scale.x = Math.max(0.001, len * k); m.position.x = x0 + (len * k) / 2; }, (k: number) => k);
          if (label) { const t = M.flatText(label, 1, { size: 40, weight: 800, color: textOn(color), height: 0.3, angle: 0 }); t.position.y = 0.151; t.scale.x = 1 / len; m.add(t); }
          x += len;
        };
        ctx.run.onKill(() => blocks.forEach(b2 => b2.removeFromParent()));
        await ctx.loop(async () => {
          blocks.splice(0).forEach(b2 => b2.removeFromParent()); x = -5.6;
          const order: ['P1' | 'P2', string][] = [['P1', PAL.p1], ['P2', PAL.p4], ['P1', PAL.p1]];
          for (let k = 0; k < order.length; k++) {
            const [p, c] = order[k];
            if (k > 0) {
              ctx.caption('<b>Context switch</b>: saving and loading registers. No app makes progress');
              await seg(0.7, PAL.danger, 900);
              a.cache.tint(PAL.paper2);
              ctx.caption(`${p} starts with a <b>cold cache</b>: its data must be fetched from RAM, so it runs slowly at first`);
              await seg(0.9, PAL.paper2, 1300);
              await ctx.tween(500, t => a.cache.tint('#' + new THREE.Color(PAL.paper2).lerp(new THREE.Color(c), t).getHexString()));
            } else a.cache.tint(c);
            ctx.caption(`<b>${p}</b> does useful work`);
            await seg(k === 0 ? 2.6 : 1.8, c, 1100, p);
          }
          ctx.caption('Each switch costs only microseconds, but very short time slices would mean <b>many</b> of them');
          await ctx.wait(2200);
        }, 200);
      }
    }
  ]
});

/* =========================================================
   4. Creating processes
   ========================================================= */
const creating = defineLesson({
  id: 'creating-processes',
  title: 'Creating Processes',
  sub: 'fork, exec and wait: how Unix makes new processes.',
  min: 7,
  learn: [['How fork() copies a process', 1], ['How exec() swaps in a new program', 2], ['How exit, wait and zombies work', 3]],
  scene: b => {
    const kern = b.add('kernel', M.osCore(), { at: sp(0, -6.6), scale: 0.55, name: 'Kernel', desc: 'Does the real work of fork, exec, exit and wait.' });
    const parent = b.add('parent', procBox('bash · PID 1180', PAL.p1), { at: sp(-4.4, 0.2), name: 'Parent: bash (PID 1180)', desc: 'Your shell. It creates a child for every command you type.' });
    const child = b.add('child', procBox('bash · PID 1181', PAL.p1), { at: sp(4.4, 0.2), name: 'Child (PID 1181)', desc: 'Created by fork(): starts as an exact copy of the parent.' });
    const disk = b.add('disk', M.platform(3.2, 2.8, { label: 'Disk' }), { at: sp(10.0, -4.4), name: 'Disk', desc: 'Program files live here.' });
    const lsFile = b.add('lsfile', M.fileDoc('ls'), { at: sp(10.0, -4.4, 0.32), scale: 1.4, name: 'Program: ls', desc: 'The program file for the ls command (list files).' });
    const mon = b.add('term', M.monitor({ screen: 'off' }), { at: sp(10.2, 3.0), name: 'Terminal', desc: 'Where the command’s output appears.' });
    const init = b.add('init', M.token('init', PAL.p3, { size: 1.0, h: 0.7 }), { at: sp(-9.8, -4.6), name: 'init (PID 1)', desc: 'Adopts orphans: children whose parent died first.' });
    b.onReset(() => { parent.parts.restore(); child.parts.restore(); mon.parts.setScreen('off'); });
    return { kern, parent, child, disk, lsFile, mon, init };
  },
  steps: [
    {
      label: 'fork', icon: 'copy', title: 'fork() clones the caller',
      body: ['On Unix, `fork()` creates a new **child** process that is a copy of the parent: same code, same data, same open files.', 'It returns twice: 0 in the child and the child’s PID in the parent.'],
      widget: [{ t: 'code', code: 'pid_t pid = fork();\nif (pid == 0) {\n  /* child */\n} else {\n  /* parent: pid = child id */\n}' }],
      focus: ['parent', 'child', 'kernel'],
      async play(ctx, a) {
        a.child.show(false);
        await ctx.loop(async () => {
          a.child.parts.restore(); a.child.show(false);
          ctx.caption('bash (PID 1180) calls <b>fork()</b>');
          await a.parent.pulse(1, 0.04);
          await ctx.send([a.parent, a.kern], { label: 'fork()', color: PAL.p2, speed: 55, size: 0.8 });
          ctx.caption('The kernel makes an <b>exact copy</b>: same code, same data, same open files');
          await a.kern.pulse(2, 0.05);
          a.child.obj.position.copy(a.parent.obj.position); a.child.show(true);
          await a.child.moveTo(a.child.base.p, 1100);
          ctx.caption('The copy is a new process with its own number: <b>PID 1181</b>');
          await ctx.wait(900);
          ctx.caption('fork() returns <b>twice</b>: the parent gets <b>1181</b>, the child gets <b>0</b>');
          await ctx.all(ctx.send([a.kern, a.parent], { label: '1181', color: PAL.paper, speed: 55, size: 0.75 }), ctx.send([a.kern, a.child], { label: '0', color: PAL.paper, speed: 55, size: 0.75 }));
          const t1 = ctx.tag('fork() returned 1181', a.parent, { dy: 4.0, cls: 'mono' });
          const t2 = ctx.tag('fork() returned 0', a.child, { dy: 4.0, cls: 'mono' });
          await ctx.wait(1200);
          ctx.caption('From now on they are separate: the child changes <b>its own copy</b>, the parent is untouched');
          await ctx.send([sp(4.4, 0.2, 5), wpos(a.child.parts.segs[2].mesh, 0.4)], { label: 'malloc', color: PAL.p2, speed: 60, size: 0.75 });
          await ctx.tween(700, k => a.child.parts.grow(0.35 * k, 0));
          await ctx.wait(1600);
          t1.remove(); t2.remove();
          await a.child.fade(0, 400); a.child.setFade(1);
        }, 300);
      }
    },
    {
      label: 'exec', icon: 'arrow', title: 'exec() replaces the program',
      body: ['`exec()` throws away the current program and loads a new one into the same process. The PID stays the same.', 'fork then exec is how a shell runs every command you type.'],
      widget: [{ t: 'code', code: 'if (fork() == 0) {\n  execlp("ls", "ls", "-l", NULL);\n}\nwait(NULL);  /* parent waits */' }],
      focus: ['child', 'kernel', 'disk', 'lsfile', 'term', 'parent'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          a.child.parts.restore(); a.mon.parts.setScreen('off');
          const tw = ctx.tag('wait(NULL)…', a.parent, { dy: 4.0, cls: 'mono' });
          ctx.caption('The child (still a copy of bash) calls <b>exec("ls")</b>');
          await ctx.send([a.child, a.kern], { label: 'exec', color: PAL.p2, speed: 55, size: 0.75 });
          ctx.caption('The kernel throws away the old program: code, data, heap and stack');
          await ctx.tween(600, k => a.child.parts.recolor('#' + new THREE.Color(PAL.p1).lerp(new THREE.Color(PAL.slabSide), k).getHexString()));
          a.child.parts.setName('(empty) · PID 1181');
          await ctx.wait(500);
          ctx.caption('…and loads <b>ls</b> from the disk into the <b>same process</b>');
          await ctx.send([a.lsFile, a.child], { label: 'ls', color: PAL.p2, speed: 60, size: 0.8 });
          a.child.parts.recolor(PAL.p2); a.child.parts.setName('ls · PID 1181');
          await a.child.pulse(1, 0.05);
          const t = ctx.tag('same PID 1181, new program', a.child, { dy: 4.0, cls: 'ok' });
          await ctx.wait(1000);
          ctx.caption('<b>ls</b> runs and prints the list of files');
          await ctx.send([a.child, a.mon], { color: PAL.p2, speed: 60 });
          a.mon.parts.setScreen('lines');
          await ctx.wait(1800);
          t.remove(); tw.remove();
        }, 300);
      }
    },
    {
      label: 'wait & exit', icon: 'flag', title: 'Exiting and waiting',
      body: ['A process ends with `exit(status)`. Its parent collects the status with `wait()`.', 'Until the parent does, the dead child lingers as a **zombie**. If the parent dies first, the child is adopted by PID 1.'],
      widget: [{ t: 'states', items: ['fork', 'exec', 'run', 'exit', 'zombie', 'reaped'], cycle: true }],
      focus: ['parent', 'child', 'kernel', 'term', 'init'],
      async play(ctx, a) {
        const beat = beatKeeper(ctx);
        a.child.show(false);
        await ctx.loop(async () => {
          a.child.parts.restore(); a.child.show(false); a.mon.parts.setScreen('off');
          beat(0); ctx.caption('The shell <b>forks</b> a child');
          await ctx.send([a.parent, a.kern], { label: 'fork', color: PAL.p2, speed: 70, size: 0.7 });
          a.child.obj.position.copy(a.parent.obj.position); a.child.show(true);
          await a.child.moveTo(a.child.base.p, 900);
          beat(1); ctx.caption('The child <b>execs</b> ls');
          await ctx.send([a.child, a.kern], { label: 'exec', color: PAL.p2, speed: 70, size: 0.7 });
          a.child.parts.recolor(PAL.p2); a.child.parts.setName('ls · PID 1181');
          await a.child.pulse(1, 0.05);
          beat(2); ctx.caption('ls <b>runs</b> while the parent waits in <b>wait()</b>');
          const tw = ctx.tag('wait()…', a.parent, { dy: 4.0, cls: 'mono' });
          await ctx.send([a.child, a.mon], { color: PAL.p2, speed: 60 });
          a.mon.parts.setScreen('lines');
          await ctx.wait(500);
          beat(3); ctx.caption('ls calls <b>exit(0)</b>: the kernel frees its memory');
          await ctx.send([a.child, a.kern], { label: 'exit(0)', color: PAL.danger, speed: 60, size: 0.8 });
          a.child.parts.recolor(PAL.slabSide);
          await a.child.fade(0.3, 600);
          beat(4); ctx.caption('Only a tiny <b>zombie</b> entry is left: its PID and exit status, until the parent collects it');
          const tz = ctx.tag('zombie', a.child, { dy: 4.0, cls: 'bad' });
          await ctx.wait(1500);
          beat(5); ctx.caption('wait() returns the status <b>0</b> to the parent: the zombie is <b>reaped</b> and disappears');
          await ctx.send([a.kern, a.parent], { label: '0', color: PAL.ok, speed: 60, size: 0.7 });
          tz.remove(); tw.remove();
          await a.child.scaleTo(0.001, 500);
          ctx.caption('(If a parent dies first, <b>init</b> (PID 1) adopts the child and reaps it later)');
          await ctx.send([a.kern, a.init], { color: PAL.p3, speed: 60 });
          await ctx.wait(1200);
        }, 300);
      }
    }
  ]
});

/* =========================================================
   5. Threads
   ========================================================= */
const threads = defineLesson({
  id: 'threads',
  title: 'Threads',
  sub: 'Many workers inside one process, sharing the same memory.',
  min: 7,
  learn: [['What threads share and what they keep private', 1], ['Why programs use threads', 2], ['Kernel threads vs user-level threads', 3]],
  scene: b => {
    const proc = b.add('proc', M.platform(10.6, 6.4, { label: 'Process: browser (PID 4182)' }), { at: [0, 0, 0], name: 'One process', desc: 'Everything on this slab belongs to one process: one address space shared by all its threads.' });
    const code = b.add('code', labelBlock('code', shadeHex(PAL.p3, -0.12), 2.2, 0.55, 1.4), { at: [-3.4, 0.32, -1.7], name: 'Code (shared)', desc: 'All threads run instructions from the same code.' });
    const heap = b.add('heap', labelBlock('heap (shared data)', PAL.p2, 2.8, 0.45, 1.5), { at: [0, 0.32, -1.7], name: 'Heap (shared)', desc: 'Data every thread can read and write. Convenient, but threads must take care not to clash.' });
    const items = [PAL.p1, PAL.p4, PAL.p5].map((c, i) => b.add('item' + i, M.token('', c, { size: 0.42 }), { at: [-0.8 + i * 0.8, 0.77, -1.7], name: 'shared data', desc: 'A value in the heap.' }));
    const files = b.add('files', M.folder(PAL.p4, { label: 'files' }), { at: [3.4, 0.32, -1.7], name: 'Open files (shared)', desc: 'Files opened by one thread can be used by all.' });
    const cols = [PAL.p1, PAL.p5, PAL.p6];
    const ws = cols.map((c, i) => b.add('w' + i, M.worker(c, `T${i + 1}`), { at: [-3.6 + i * 3.4, 0.32, 1.6], name: `Thread T${i + 1}`, desc: 'A thread: its own program counter, registers and stack, inside the shared process.' }));
    const stacks = cols.map((c, i) => b.add('s' + i, threadStack(shadeHex(c, 0.15)), { at: [-2.6 + i * 3.4, 0.32, 1.6], name: `T${i + 1}’s stack`, desc: 'Private to this thread: its function calls and local variables.' }));
    const coreAt = [[8.4, -1.6], [8.4, 1.6]] as const;
    const cores = coreAt.map(([x, z], i) => {
      const pl = M.platform(2.8, 2.8, { label: `Core ${i}` });
      const ch = M.cpuChip({ size: 1.6, label: `C${i}` });
      ch.obj.position.y = 0.32; pl.obj.add(ch.obj);
      const a = b.add('core' + i, { obj: pl.obj, parts: { label: ch.parts.label } }, { at: [x, 0, z], name: `CPU core ${i}`, desc: 'Runs one thread at a time.' });
      return a;
    });
    const kern = b.add('kern', M.platform(10.6, 2.2, { label: 'Kernel threads (the OS schedules these)' }), { at: [0, 0, 5.4], name: 'Kernel', desc: 'The OS only sees and schedules kernel threads.' });
    const kts = [0, 1, 2].map(i => b.add('k' + i, M.token(`K${i + 1}`, PAL.accent2, { size: 0.8, h: 0.55 }), { at: [-3.6 + i * 3.4, 0.32, 5.4], name: `Kernel thread K${i + 1}`, desc: 'A thread the OS knows about and can put on a core.' }));
    b.onReset(() => { cores.forEach((c, i) => c.parts.label.set(`C${i}`)); stacks.forEach(s => s.parts.set(2)); });
    return { proc, code, heap, items, files, ws, stacks, cores, kern, kts };
  },
  steps: [
    {
      label: 'What is a thread', icon: 'fork', title: 'Threads share a home',
      body: ['A **thread** is one path of execution inside a process. A process can have many threads that share its code, heap and open files.', 'Each thread has its own **stack** and registers.'],
      widget: [{ t: 'compare', a: ['Shared by threads', 'Code, heap, globals, open files'], b: ['Private per thread', 'Stack, registers, program counter'], hl: 'b' }],
      focus: ['proc', 'code', 'heap', 'files', 'w0', 'w1', 'w2', 's0', 's1', 's2'],
      async play(ctx, a) {
        const pcs = [0x1a0, 0x2c4, 0x3f8];
        const tags = a.ws.map((w, i) => ctx.tag(`PC ${hex(pcs[i])}`, w, { dy: 2.05, cls: 'mono' }));
        const depth = [2, 2, 2];
        await ctx.loop(async i => {
          const k = i % 3, w = a.ws[k];
          ctx.caption(`<b>T${k + 1}</b> runs its own path through the <b>same code</b>`);
          await w.lift(0.3, 250);
          await ctx.send([a.code, w], { color: PAL.p3, speed: 55 });
          pcs[k] += 8; tags[k].set(`PC ${hex(pcs[k])}`);
          ctx.caption(`It reads and writes the <b>shared heap</b>. The other threads see the change`);
          await ctx.send([w, a.items[k]], { color: [PAL.p1, PAL.p5, PAL.p6][k], speed: 55 });
          await a.items[k].pulse(1, 0.25);
          ctx.caption(`But each thread has its <b>own stack</b>: T${k + 1} calls a function and pushes a frame`);
          depth[k] = depth[k] >= 4 ? 1 : depth[k] + 1;
          await ctx.send([w, a.stacks[k]], { color: PAL.paper, speed: 60 });
          a.stacks[k].parts.set(depth[k]);
          await a.stacks[k].pulse(1, 0.1);
          await w.home(250);
        }, 200);
      }
    },
    {
      label: 'Why threads', icon: 'bolt', title: 'Why use threads',
      body: ['Threads let one app do several things at once: load a page while staying responsive, or split work across CPU cores.', 'Creating and switching threads is cheaper than processes because there is no memory map to swap.'],
      widget: [{ t: 'timeline', items: ['T1', 'T2', 'T1', 'T3', 'T2', 'T1'], head: ['Core 0: one process, 3 threads', 'time →'], cap: ['all share the same memory', 'then 2 cores'] }],
      focus: ['proc', 'w0', 'w1', 'w2', 'heap', 'core0', 'core1'],
      async play(ctx, a) {
        const beat = beatKeeper(ctx);
        const roles = ['UI: answers clicks', 'downloads the page', 'checks spelling'];
        roles.forEach((r, i) => ctx.tag(r, a.ws[i], { dy: 2.05, cls: 'soft' }));
        const seq = [0, 1, 0, 2, 1, 0];
        const runOn = async (core: number, k: number) => {
          a.cores[core].parts.label.set(`T${k + 1}`);
          await ctx.all(a.ws[k].lift(0.35, 220), a.ws[k].glow(0.7, 220));
          await ctx.send([a.cores[core], a.ws[k]], { color: [PAL.p1, PAL.p5, PAL.p6][k], speed: 45 });
          await ctx.send([a.ws[k], a.heap], { color: [PAL.p1, PAL.p5, PAL.p6][k], speed: 45 });
          await ctx.all(a.ws[k].home(220), a.ws[k].glow(0, 220));
        };
        await ctx.loop(async () => {
          for (let s = 0; s < seq.length; s++) {
            beat(s);
            const k = seq[s];
            ctx.caption(s === 1 ? 'Switching threads is <b>cheap</b>: same process, so the memory map stays put' : `Core 0 runs <b>T${k + 1}</b> (${roles[k]})`);
            await runOn(0, k);
          }
          a.cores[0].parts.label.set('C0');
          ctx.caption('With <b>two cores</b>, two threads of the same process truly run <b>at the same time</b>');
          for (let r = 0; r < 2; r++) await ctx.all(runOn(0, 0), runOn(1, 1 + r));
          a.cores.forEach((c, i) => c.parts.label.set(`C${i}`));
          await ctx.wait(500);
        }, 200);
      }
    },
    {
      label: 'Kernel vs user', icon: 'layers', title: 'Who manages them',
      body: ['**Kernel threads** are scheduled by the OS and can run on different cores. **User-level threads** (green threads) are juggled by a library and are lighter.', 'Many runtimes map many user threads onto a few kernel threads.'],
      widget: [{ t: 'table', head: ['Model', 'Mapping', 'Example'], rows: [['1:1', 'thread → kernel thread', 'Linux pthreads'], ['N:1', 'many → one', 'early green threads'], ['M:N', 'many → few', 'Go goroutines']] }],
      focus: ['proc', 'w0', 'w1', 'w2', 'kern', 'k0', 'k1', 'k2', 'core0', 'core1'],
      async play(ctx, a) {
        const col = [PAL.p1, PAL.p5, PAL.p6];
        const map = async (pairs: [number, number][], parallel: boolean) => {
          if (parallel) await ctx.all(...pairs.map(([t, k]) => ctx.send([a.ws[t], a.kts[k]], { color: col[t], speed: 55 })));
          else for (const [t, k] of pairs) await ctx.send([a.ws[t], a.kts[k]], { color: col[t], speed: 55 });
        };
        const toCores = async (ks: number[]) => { await ctx.all(...ks.map((k, i) => ctx.send([a.kts[k], a.cores[i]], { color: PAL.accent2, speed: 45 }))); };
        await ctx.loop(async () => {
          ctx.caption('<b>1:1</b>: every thread is its own kernel thread. The OS can spread them over cores');
          await ctx.all(...a.kts.map(k => k.fade(1, 200)));
          await map([[0, 0], [1, 1], [2, 2]], true);
          await toCores([0, 1]);
          await ctx.wait(700);
          ctx.caption('<b>N:1</b>: a library juggles all threads on <b>one</b> kernel thread. Light, but only one can run at a time');
          await ctx.all(a.kts[1].fade(0.2, 300), a.kts[2].fade(0.2, 300));
          await map([[0, 0], [1, 0], [2, 0]], false);
          await toCores([0]);
          await ctx.wait(700);
          ctx.caption('<b>M:N</b>: many user threads share a few kernel threads (Go’s goroutines work like this)');
          await ctx.all(a.kts[1].fade(1, 300));
          await map([[0, 0], [1, 1], [2, 0]], true);
          await toCores([0, 1]);
          await ctx.wait(900);
        }, 200);
      }
    }
  ]
});

function shadeHex(hexStr: string, amt: number) {
  const c = new THREE.Color(hexStr);
  c.lerp(new THREE.Color(amt > 0 ? '#FFFFFF' : '#000000'), Math.abs(amt));
  return '#' + c.getHexString();
}

export const processes: Module = {
  id: 'processes', n: '02', name: 'Processes & Threads', icon: 'copy',
  lessons: [whatIsProcess, statesLesson, contextSwitch, creating, threads]
};
