/* =========================================================
   Module 01 · Foundations
   ========================================================= */
import { defineLesson, type Module } from '@/platform/types';
import * as M from '@/engine/models';
import { PAL } from '@/engine/materials';
import { computer, multitaskBeat, flow, layers, pcolor } from '../kits/common';

/* ---------------- 1. What is an OS ---------------- */
const whatIsOs = defineLesson({
  id: 'what-is-an-os',
  title: 'What Is an Operating System?',
  sub: 'The layer that sits under every app, handing out processor time, memory and devices so many programs can share one machine.',
  min: 8,
  learn: [
    ['Why every computer needs an OS', 1],
    ['The layer it occupies between software and hardware', 2],
    ['How apps request its services', 3],
    ['What it manages: processor time, RAM, storage and devices', 6],
    ['How the rest of the course fits together', 7]
  ],
  scene: b => computer(b, { extras: true }),
  steps: [
    {
      label: 'Meet the OS', icon: 'eye', title: 'The program behind every program',
      body: ['Every app you open, from a browser to a game, runs on top of one special program: the **operating system**. You rarely see it, but it is always working.', 'It starts when the computer boots and keeps running until shutdown, quietly deciding who gets the **CPU**, how **memory** is split, and which app may touch which **device**.'],
      widget: [{ t: 'chips', title: 'Operating systems you already use', items: [['Windows', 'Desktops & laptops', '#7FA3C9'], ['macOS', 'Apple computers', '#B9AEA6'], ['Linux', 'Servers, Android', '#E9B949'], ['iOS / Android', 'Phones & tablets', '#5E9A5B']] }],
      focus: 'all', dim: false,
      async play(ctx, c) {
        ctx.caption('The <b>OS</b> sits in the middle and every request goes through it');
        await c.os.glow(1);
        const targets = [c.cpu, c.ram, c.disk, c.monitor];
        await ctx.loop(async i => {
          const app = c.apps[i % 3], dst = targets[i % 4];
          await ctx.send([app, c.os, dst], { color: pcolor(i), speed: 75 });
        }, 150);
      }
    },
    {
      label: 'The middle layer', icon: 'layers', title: 'The layer in the middle',
      body: ['A computer is built in layers. **Apps** sit at the top, the **hardware** sits at the bottom, and the OS sits in between, running in **kernel space**.', 'Apps never drive the hardware directly. They ask the OS, and the OS talks to the CPU, memory and devices for them. That keeps every app simple and every device safe to share.'],
      widget: [{ t: 'layers', rows: [['Apps', ['Browser', 'Music', 'Editor']], ['Operating system', ['Kernel'], true], ['Hardware', ['CPU', 'RAM', 'Disk']]] }],
      focus: ['user', 'os', 'cpu', 'mem', 'io'],
      async play(ctx, c) {
        const hw = [[c.cpu, 'CPU'], [c.ram, 'memory'], [c.disk, 'disk']] as const;
        await ctx.loop(async i => {
          const [dst, name] = hw[i % 3];
          const app = c.apps[i % 3];
          ctx.caption(`${app.name} → <b>OS</b> → ${name}. The app never touches the ${name} itself`);
          await app.lift(0.5, 250);
          await ctx.send([app, c.os], { color: PAL.p2, speed: 70 });
          await c.os.pulse(1, 0.05);
          await ctx.send([c.os, dst], { color: PAL.accent2, speed: 70 });
          await app.home(250);
        }, 200);
      }
    },
    {
      label: 'System calls', icon: 'phone', title: 'Asking the OS for help',
      body: ['When an app needs something only the OS can do (open a file, send data over the network, draw a window) it makes a **system call**. Control jumps from the app into the kernel.', 'The kernel checks the request, does the work, and hands back a result. To the app it looks just like calling an ordinary function.'],
      widget: [{ t: 'calls', items: [['open("notes.txt")', 'fd 3'], ['read(3, buf, 4096)', '4096 bytes'], ['write(1, "hi\\n", 3)', '3'], ['fork()', 'pid 4182']] }],
      focus: ['user', 'os', 'io'],
      async play(ctx, c) {
        const calls = [['open()', 'fd 3', c.disk], ['read()', '4 KB', c.disk], ['write()', '3', c.monitor], ['fork()', 'pid', c.cards[0]]] as const;
        await ctx.loop(async i => {
          const [call, ret, dst] = calls[i % 4];
          const app = c.apps[i % 3];
          ctx.beat(i);
          ctx.caption(`${app.name} calls <b>${call}</b>: user mode → kernel mode`);
          await app.lift(0.6, 250);
          await ctx.send([app, c.os], { label: call, color: PAL.p2, speed: 70, size: 0.75 });
          await ctx.send([c.os, dst], { color: PAL.accent2, speed: 80 });
          await ctx.send([dst, c.os], { color: PAL.accent2, speed: 80 });
          ctx.caption(`Kernel returns <b>${ret}</b> and the app continues`);
          await ctx.send([c.os, app], { label: ret, color: PAL.paper, speed: 70, size: 0.75 });
          await app.home(250);
        }, 250);
      }
    },
    {
      label: 'Multitasking', icon: 'bolt', title: 'Sharing one CPU in turns',
      body: ['A program that is running is called a **process**. One CPU core can only work on a single process at any moment, so the rest line up in the scheduler’s ready queue.', 'Each process gets a brief **time slice**. A hardware timer ends the slice, the OS saves the process, moves it to the end of the line and loads the next. Swapping this quickly creates the illusion of everything happening together: **multitasking**.'],
      widget: [{ t: 'timeline', items: ['P1', 'P2', 'P3', 'P1', 'P2', 'P3', 'P1'], head: ['CPU core', 'time →'], cap: ['each block ≈ one time slice', '1 core'] }, { t: 'stat', v: '1000s', c: 'context switches every second on an ordinary laptop' }],
      focus: ['proc', 'sched', 'cpu', 'os', 'clock', 'card1', 'card2', 'card3', 'q0', 'q1', 'q2'],
      async play(ctx, c) { await ctx.loop(i => multitaskBeat(ctx, c, i)); }
    },
    {
      label: 'Sharing memory', icon: 'memory', title: 'Sharing memory',
      body: ['Every process believes it has memory all to itself. In reality, the OS hands out pieces of the same **RAM** and keeps a map of who owns what.', 'If a process reaches for memory that is not its own, the hardware raises an alarm and the OS steps in. One buggy app cannot scribble over another.'],
      widget: [{ t: 'mem', parts: [['OS', 18, '#3E978C'], ['P1', 26, '#8CC9C0'], ['P2', 20, '#E9B949'], ['P3', 14, '#EDE7DD'], ['free', 22, 'transparent']], cap: ['0 GB', 'RAM', '16 GB'] }],
      focus: ['mem', 'ram', 'os', 'proc', 'card1', 'card2', 'card3'],
      async play(ctx, c) {
        const chips = c.ram.parts.chips as any[];
        await ctx.loop(async i => {
          const k = i % 3;
          if (i % 4 === 3) {
            ctx.caption('P2 reaches for memory that belongs to P1: <b>blocked</b> by the OS');
            await c.cards[1].lift(0.6, 250);
            const pk = ctx.send([c.cards[1], c.os], { color: PAL.danger, speed: 70 });
            await pk;
            await c.os.pulse(2, 0.06);
            await c.cards[1].home(250);
            return;
          }
          ctx.caption(`<b>P${k + 1}</b> reads its own memory through the OS`);
          chips.forEach((ch, j) => (ch.material as any).color.set(j >= k * 2 && j < k * 2 + 2 ? pcolor(k) : PAL.chip));
          await c.cards[k].lift(0.6, 250);
          await ctx.send([c.cards[k], c.os, c.ram], { color: pcolor(k), speed: 70 });
          await c.cards[k].home(250);
        }, 150);
      }
    },
    {
      label: 'Files & devices', icon: 'drive', title: 'Files and devices',
      body: ['Disks, screens, keyboards and network cards all speak different languages. The OS hides that behind **device drivers** and simple ideas like **files**.', 'Saving a photo, printing a page or reading a key press all look alike to an app: open, read, write, close.'],
      widget: [{ t: 'chips', items: [['Disk', 'SSD or hard drive', '#B9AEA6'], ['Display', 'pixels on screen', '#7FA3C9'], ['Keyboard', 'key presses in', '#E9B949'], ['Network', 'packets in & out', '#5E9A5B']] }],
      focus: ['io', 'disk', 'monitor', 'keyboard', 'os'],
      async play(ctx, c) {
        await ctx.loop(async i => {
          if (i % 2 === 0) {
            ctx.caption('Saving a file: app → OS → disk driver → <b>disk</b>');
            await ctx.send([c.apps[2], c.os, c.disk], { label: 'save', color: PAL.p2, speed: 70, size: 0.7 });
            await c.disk.pulse(1);
          } else {
            ctx.caption('Key press: <b>keyboard</b> → OS → the app that has focus → screen');
            await ctx.send([ctx.actor('keyboard'), c.os, c.apps[2]], { label: 'K', color: PAL.p4, speed: 70, size: 0.6 });
            c.monitor.parts.setScreen(i % 4 === 1 ? 'lines' : 'boot');
            await ctx.wait(300);
          }
        }, 200);
      }
    },
    {
      label: 'Course map', icon: 'map', title: 'The map of the course',
      body: ['That is the whole job: run **processes**, share the **CPU**, divide **memory**, drive **devices**, store **files** and keep everything **protected**.', 'Each module zooms into one part of this picture. Carry on with Foundations, or jump to whatever you are curious about.'],
      widget: [{ t: 'map' }],
      focus: 'all', dim: false,
      async play(ctx, c) {
        c.showExtras();
        ctx.focus('all', 1200);
        ctx.caption('Every module of the course is one region of this machine');
        const routes = [[c.apps[0], c.os, c.cpu], [c.cards[0], c.os, c.ram], [c.os, c.disk, ctx.actor('files')], [c.os, ctx.actor('sec')], [c.os, ctx.actor('vm')]];
        await ctx.loop(async i => { await ctx.send(routes[i % routes.length], { color: pcolor(i), speed: 60 }); }, 100);
      }
    }
  ]
});

/* ---------------- 2. Inside the computer ---------------- */
const insideComputer = defineLesson({
  id: 'inside-the-computer',
  title: 'Inside the Computer',
  sub: 'The handful of parts every computer has, and how data moves between them.',
  min: 7,
  scene: b => {
    const cpu = b.add('cpu', M.cpuChip({ size: 2.6 }), { at: [0, 0, -0.4], name: 'CPU', desc: 'Fetches, decodes and executes instructions.' });
    // the instruction cycle: four stages in a row behind the CPU, looping back
    const f = flow(b, [
      { id: 'fetch', label: 'Fetch', at: [-5.4, -5.2], w: 2.8, d: 2.2, desc: 'Read the next instruction from memory.' },
      { id: 'decode', label: 'Decode', at: [-1.8, -5.2], w: 2.8, d: 2.2, desc: 'Work out what the instruction means.' },
      { id: 'execute', label: 'Execute', at: [1.8, -5.2], w: 2.8, d: 2.2, desc: 'Do it: add, compare, jump…' },
      { id: 'write', label: 'Write back', at: [5.4, -5.2], w: 2.8, d: 2.2, desc: 'Store the result, then start again.' }
    ], [['fetch', 'decode'], ['decode', 'execute'], ['execute', 'write'], ['write', 'fetch', { curve: 2.2 }]]);
    const pc = b.add('pc', M.token('PC', PAL.p2, { size: 0.8 }), { at: [-1.7, 0, 2.0], name: 'Program counter', desc: 'Holds the address of the next instruction.' });
    const ir = b.add('ir', M.token('IR', PAL.p4, { size: 0.8 }), { at: [0, 0, 2.2], name: 'Instruction register', desc: 'Holds the instruction being executed.' });
    const acc = b.add('acc', M.token('ACC', PAL.p1, { size: 0.8 }), { at: [1.7, 0, 2.0], name: 'Accumulator', desc: 'A register holding a working value.' });
    b.tag('registers', [0, 1.3, 0.8], { cls: 'soft', parent: ir });
    // memory hierarchy: a staircase, small & fast on the right, big & slow on the left
    const hier = [['Registers', 1.0, 0.5, PAL.accent], ['Cache', 1.7, 0.9, PAL.accent2], ['RAM', 2.4, 1.3, PAL.p4], ['SSD', 3.1, 1.7, '#9AA5A0']] as const;
    const hx = [-6.4, -8.2, -10.6, -13.5];
    const levels = hier.map(([n, w, h, col], i) => {
      const a = b.add('h' + i, { obj: M.block(w, h, 2.2, col as string, [0, 0, 0], { r: 0.08 }) }, { at: [hx[i], 0, 3.6], name: n, desc: ['< 1 ns, a few hundred bytes', '1–10 ns, megabytes', '~100 ns, gigabytes', '~100 µs, terabytes'][i] });
      b.tag(n, [0, h + 0.45, 0], { parent: a });
      return a;
    });
    b.tag('faster, smaller →', [0, 0.3, 1.7], { cls: 'soft', parent: levels[1] });
    const ramA = b.add('ram', M.ramStick(), { at: [-8.6, 0, -1.6], name: 'RAM', desc: 'Main memory: programs must be here to run.' });
    const ssdA = b.add('ssd', M.ssd(), { at: [-12.6, 0, -1.6], name: 'SSD', desc: 'Permanent storage.' });
    const mon = b.add('monitor', M.monitor(), { at: [10.2, 0, -2.4], name: 'Display', desc: 'Output device.' });
    const kb = b.add('keyboard', M.keyboard(), { at: [10.4, 0, 0.8], name: 'Keyboard', desc: 'Input device.' });
    const nic = b.add('nic', M.chip('NIC', PAL.p1, { w: 1.6, d: 1.2 }), { at: [10.4, 0, 3.4], name: 'Network card', desc: 'Sends and receives packets.' });
    b.deco(M.rail([-14.5, 0, 7.4], [12, 0, 7.4], { w: 0.7 }).obj);
    const bus = b.add('bus', { obj: M.block(0.01, 0.01, 0.01, PAL.slabTop) }, { at: [0, 0, 7.4], name: 'System bus', desc: 'Shared wires carrying addresses, data and control signals.' });
    b.tag('System bus', [0, 0.6, 7.4], { cls: 'soft' });
    return { cpu, f, pc, ir, acc, levels, ramA, ssdA, mon, kb, nic, bus };
  },
  steps: [
    {
      label: 'The CPU', icon: 'cpu', title: 'The CPU: a very fast instruction follower',
      body: ['The **CPU** fetches an instruction, decodes it, executes it, and moves to the next. Billions of times a second.', 'Modern CPUs have several **cores**, each one able to follow its own stream of instructions at the same time.'],
      widget: [{ t: 'states', items: ['Fetch', 'Decode', 'Execute', 'Write back'], cycle: true }],
      focus: ['cpu', 'fetch', 'decode', 'execute', 'write', 'pc', 'ir', 'acc'],
      async play(ctx, a) {
        const ins = ['LOAD 7', 'ADD 5', 'STORE x', 'JMP top'];
        const tok = ctx.spawn(M.token('', PAL.p2, { size: 0.7 }), a.f.top('fetch'));
        await ctx.loop(async i => {
          const name = ins[i % 4];
          tok.parts.set(name.split(' ')[0]);
          ctx.beat(0); ctx.caption(`<b>Fetch</b>: read the instruction at the address in PC (“${name}”)`);
          await tok.hop(a.f.top('fetch'), 450); await a.pc.pulse();
          ctx.beat(1); ctx.caption('<b>Decode</b>: the control unit works out what it means');
          await tok.hop(a.f.top('decode'), 550); await a.ir.pulse();
          ctx.beat(2); ctx.caption('<b>Execute</b>: the ALU does the work');
          await tok.hop(a.f.top('execute'), 550); await a.cpu.pulse(1, 0.05);
          ctx.beat(3); ctx.caption('<b>Write back</b>: store the result, PC moves to the next instruction');
          await tok.hop(a.f.top('write'), 550); await a.acc.pulse();
        });
      }
    },
    {
      label: 'Memory', icon: 'memory', title: 'Memory holds what is running now',
      body: ['**RAM** stores the code and data of running programs. It is fast but forgets everything when power goes off.', 'The CPU can only work on what is in memory, so programs are loaded from disk into RAM before they run. Smaller, faster memories (cache, registers) sit even closer to the CPU.'],
      widget: [{ t: 'table', head: ['Storage', 'Speed', 'Keeps data?'], rows: [['Registers', '< 1 ns', 'No'], ['Cache', '1–10 ns', 'No'], ['RAM', '~100 ns', 'No'], ['SSD', '~100 µs', 'Yes']] }],
      focus: ['h0', 'h1', 'h2', 'h3', 'ram', 'ssd', 'cpu'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.caption('Loading a program: <b>SSD → RAM</b> (slow, but only once)');
          await ctx.send([a.levels[3], a.levels[2]], { color: PAL.p2, speed: 160, label: 'app' });
          ctx.caption('Hot data moves closer: <b>RAM → cache → registers</b>');
          await ctx.send([a.levels[2], a.levels[1]], { color: PAL.p2, speed: 70 });
          await ctx.send([a.levels[1], a.levels[0]], { color: PAL.p2, speed: 40 });
          await ctx.send([a.levels[0], a.cpu], { color: PAL.accent2, speed: 40 });
          await a.cpu.pulse();
        }, 300);
      }
    },
    {
      label: 'Devices', icon: 'drive', title: 'Devices connect to the outside world',
      body: ['Disks, keyboards, screens and network cards are **I/O devices**. Each has a small controller with its own registers and buffers.', 'They are much slower than the CPU, so the OS must keep the CPU busy while devices do their work.'],
      widget: [{ t: 'chips', items: [['Storage', 'SSD, HDD, USB', '#B9AEA6'], ['Input', 'keyboard, mouse', '#E9B949'], ['Output', 'display, audio', '#7FA3C9'], ['Network', 'Wi-Fi, Ethernet', '#5E9A5B']] }],
      focus: ['monitor', 'keyboard', 'nic', 'ssd', 'cpu'],
      async play(ctx, a) {
        await ctx.loop(async i => {
          const r = i % 3;
          if (r === 0) { ctx.caption('Input: a key press travels from the <b>keyboard</b> to the CPU'); await ctx.send([a.kb, a.cpu], { color: PAL.p2, label: 'A', speed: 70, size: 0.6 }); }
          if (r === 1) { ctx.caption('Output: pixels go from the CPU to the <b>display</b>'); await ctx.send([a.cpu, a.mon], { color: PAL.p4, speed: 70 }); a.mon.parts.setScreen(i % 2 ? 'boot' : 'lines'); }
          if (r === 2) { ctx.caption('Network: a packet arrives at the <b>network card</b>'); await ctx.send([a.nic, a.cpu], { color: PAL.ok, speed: 70 }); }
        }, 250);
      }
    },
    {
      label: 'The bus', icon: 'swap', title: 'Everything talks over buses',
      body: ['Parts are wired together by **buses**: shared highways carrying addresses, data and control signals.', 'When the CPU reads memory or a device sends data, it travels over these lines. The OS coordinates who uses them and when.'],
      widget: [{ t: 'layers', rows: [['CPU', ['cores', 'cache']], ['System bus', ['address', 'data', 'control'], true], ['RAM & devices', ['DRAM', 'PCIe', 'USB']]] }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const ends = [a.ramA, a.ssdA, a.mon, a.nic, a.kb];
        await ctx.loop(async i => {
          const e = ends[i % ends.length];
          ctx.caption(`CPU ↔ <b>${e.name}</b> over the shared bus`);
          const bus = (x: number) => [x, 0.5, 7.4] as [number, number, number];
          await ctx.send([a.cpu, bus(0), bus(e.obj.position.x), e], { color: pcolor(i), speed: 55 });
        }, 120);
      }
    }
  ]
});

/* ---------------- 3. Interrupts ---------------- */
const interrupts = defineLesson({
  id: 'interrupts',
  title: 'Interrupts',
  sub: 'How hardware taps the CPU on the shoulder, and why the OS is event-driven.',
  min: 7,
  scene: b => {
    const cpu = b.add('cpu', M.cpuChip({ size: 2.6 }), { at: [0, 0, 0], name: 'CPU', desc: 'Pauses its work when an interrupt arrives.' });
    const kb = b.add('keyboard', M.keyboard(), { at: [-7.6, 0, 3.6], name: 'Keyboard', desc: 'Raises IRQ 1 when a key is pressed.' });
    const diskA = b.add('ssd', M.ssd(), { at: [-7.8, 0, -1.6], name: 'SSD', desc: 'Raises an interrupt when a transfer completes.' });
    const clk = b.add('clock', M.clock({ r: 0.85 }), { at: [-7.4, 0, -5.6], name: 'Timer', desc: 'Raises IRQ 0 many times a second.' });
    const pic = b.add('pic', M.chip('IRQ ctrl', PAL.p4, { w: 2.4, d: 1.8 }), { at: [-3.6, 0, 0], name: 'Interrupt controller', desc: 'Collects IRQ lines and tells the CPU which one fired.' });
    const vt = M.gridTable([['IRQ', 'handler'], ['0', 'timer_tick'], ['1', 'keyboard_irq'], ['14', 'disk_done'], ['128', 'syscall']], { header: true, cw: [1.0, 2.4], title: 'Interrupt vector table' });
    const vec = b.add('vector', vt, { at: [4.6, 0, -3.6], name: 'Vector table', desc: 'Maps interrupt numbers to handler addresses.' });
    const handler = b.add('handler', M.platform(3.4, 2.6, { label: 'Kernel handler' }), { at: [5.2, 0, 2.4], name: 'Interrupt handler', desc: 'Kernel code that services the device.' });
    b.add('handlerOs', M.token('ISR', PAL.accent2, { size: 1.1, h: 0.7 }), { at: [5.2, 0.32, 2.4] });
    const app = b.add('app', M.appWindow('doc', { title: 'your app' }), { at: [0.4, 0, 5.4], name: 'Running program', desc: 'Gets paused while the handler runs, then resumes.' });
    b.arrow([[-6.0, 0.35, 3.0], [-4.5, 0.35, 0.8]], { color: PAL.accentSoft }); b.arrow([[-6.0, 0.35, -1.4], [-4.8, 0.35, -0.4]], { color: PAL.accentSoft }); b.arrow([[-6.6, 0.35, -4.6], [-4.4, 0.35, -0.9]], { color: PAL.accentSoft });
    b.arrow([[-2.3, 0.35, 0], [-1.6, 0.35, 0]], { color: PAL.accent2 });
    b.onReset(() => { vt.parts.mark(1, null); vt.parts.mark(2, null); vt.parts.mark(3, null); vt.parts.mark(4, null); clk.parts.setFill(0); });
    return { cpu, kb, diskA, clk, pic, vec, vt, handler, app };
  },
  steps: [
    {
      label: 'Polling vs interrupts', icon: 'bell', title: 'Waiting without wasting time',
      body: ['The CPU could keep asking a device “are you done yet?”. That is **polling**, and it burns cycles doing nothing useful.', 'Instead, devices raise an **interrupt**: a signal that says “I need attention now”.'],
      widget: [{ t: 'compare', a: ['Polling', 'CPU checks again and again. Simple, but wasteful when devices are slow.'], b: ['Interrupts', 'Device signals when ready. CPU does other work meanwhile.'], hl: 'b' }],
      focus: ['cpu', 'keyboard', 'pic', 'app'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.caption('<b>Polling</b>: “any key yet?” … “no” … “any key yet?” … “no”');
          for (let k = 0; k < 3; k++) { await ctx.send([a.cpu, a.kb], { color: PAL.danger, speed: 45 }); await ctx.send([a.kb, a.cpu], { color: PAL.paper, speed: 45 }); }
          ctx.caption('<b>Interrupt</b>: the CPU runs your app until the keyboard speaks up');
          const stop = a.app.spin(0);
          await a.app.lift(0.4, 300);
          await ctx.wait(900);
          await ctx.send([a.kb, a.pic, a.cpu], { color: PAL.p2, label: 'IRQ', speed: 60, size: 0.7 });
          await a.cpu.pulse(2, 0.06);
          stop(); await a.app.home(300);
        }, 400);
      }
    },
    {
      label: 'The handler', icon: 'bolt', title: 'Jumping to the handler',
      body: ['When an interrupt arrives, the CPU finishes its current instruction, saves where it was, and jumps to an **interrupt handler** inside the kernel.', 'The OS finds the right handler using the **interrupt vector table**: a list of addresses, one per interrupt number.'],
      widget: [{ t: 'list', items: ['Device raises IRQ line', 'CPU saves program counter & flags', 'Look up handler in vector table', 'Run handler in kernel mode', 'Restore state and resume'], cycle: true }],
      focus: ['cpu', 'pic', 'vector', 'handler', 'keyboard', 'app'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.beat(0); ctx.caption('1 · Keyboard raises <b>IRQ 1</b>');
          await ctx.send([a.kb, a.pic, a.cpu], { color: PAL.p2, label: '1', speed: 60, size: 0.6 });
          ctx.beat(1); ctx.caption('2 · CPU saves the app’s registers');
          await ctx.send([a.app, a.cpu], { color: PAL.paper, label: 'regs', speed: 60, size: 0.7 });
          ctx.beat(2); ctx.caption('3 · Look up IRQ 1 in the <b>vector table</b>');
          await ctx.send([a.cpu, a.vec], { color: PAL.accent2, speed: 60 });
          a.vt.parts.mark(2, PAL.ok);
          ctx.beat(3); ctx.caption('4 · Run <b>keyboard_irq</b> in kernel mode');
          await ctx.send([a.vec, a.handler], { color: PAL.accent2, speed: 60 });
          await a.handler.pulse(2, 0.05);
          ctx.beat(4); ctx.caption('5 · Restore registers and resume the app');
          await ctx.send([a.handler, a.cpu, a.app], { color: PAL.paper, speed: 60 });
          a.vt.parts.mark(2, null);
        }, 500);
      }
    },
    {
      label: 'Timer', icon: 'clock', title: 'The timer interrupt keeps the OS in charge',
      body: ['A hardware **timer** fires an interrupt many times per second. Each tick gives the kernel a chance to run, even if a program never gives up the CPU.', 'This is what makes preemptive multitasking possible.'],
      widget: [{ t: 'stat', v: '250–1000', c: 'timer ticks per second on Linux' }],
      focus: ['clock', 'pic', 'cpu', 'vector', 'handler'],
      async play(ctx, a) {
        await ctx.loop(async i => {
          ctx.caption(`Tick ${i + 1}: the timer fires <b>IRQ 0</b>`);
          await ctx.tween(900, k => a.clk.parts.setFill(k));
          a.clk.parts.setFill(0);
          await ctx.send([a.clk, a.pic, a.cpu], { color: PAL.accent2, label: '0', speed: 50, size: 0.6 });
          a.vt.parts.mark(1, PAL.ok);
          ctx.caption('Kernel runs <b>timer_tick</b>: should another process get the CPU?');
          await ctx.send([a.cpu, a.handler], { color: PAL.accent2, speed: 60 });
          a.vt.parts.mark(1, null);
        }, 100);
      }
    },
    {
      label: 'Traps', icon: 'warn', title: 'Software can interrupt too',
      body: ['A **trap** (or exception) is an interrupt caused by the running program itself: dividing by zero, touching bad memory, or making a system call on purpose.', 'Hardware interrupts are asynchronous; traps happen exactly at the instruction that caused them.'],
      widget: [{ t: 'table', head: ['Kind', 'Cause', 'Example'], rows: [['Interrupt', 'Hardware', 'key pressed'], ['Trap', 'Program asks', 'syscall'], ['Fault', 'Program error', 'page fault']] }],
      focus: ['app', 'cpu', 'vector', 'handler'],
      async play(ctx, a) {
        await ctx.loop(async i => {
          if (i % 2 === 0) {
            ctx.caption('The app runs <b>syscall</b> on purpose: a trap to vector 128');
            await ctx.send([a.app, a.cpu], { color: PAL.p2, label: 'trap', speed: 60, size: 0.7 });
            a.vt.parts.mark(4, PAL.ok);
          } else {
            ctx.caption('The app divides by zero: a <b>fault</b>. The kernel decides what happens');
            await ctx.send([a.app, a.cpu], { color: PAL.danger, label: '÷0', speed: 60, size: 0.7 });
          }
          await ctx.send([a.cpu, a.vec, a.handler], { color: PAL.accent2, speed: 60 });
          a.vt.parts.mark(4, null);
          await ctx.wait(300);
        }, 300);
      }
    }
  ]
});

/* ---------------- 4. Power-on to login ---------------- */
const boot = defineLesson({
  id: 'power-on-to-login',
  title: 'From Power-On to Login',
  sub: 'The boot sequence: firmware, bootloader, kernel and the first process.',
  min: 8,
  scene: b => {
    const f = flow(b, [
      { id: 'power', label: 'Power on', at: [-12, 0], model: () => M.powerButton(), desc: 'You press the button; the CPU resets.' },
      { id: 'fw', label: 'Firmware (UEFI)', at: [-7.5, -2.2], w: 3.4, model: () => M.chip('UEFI', PAL.p4, { w: 1.6, d: 1.2 }), desc: 'Tests hardware and finds a boot disk.' },
      { id: 'bl', label: 'Bootloader', at: [-3, 0], model: () => M.ssd(), w: 4.2, desc: 'Loads the kernel file into memory.' },
      { id: 'kernel', label: 'Kernel init', at: [1.8, -2.2], w: 3.4, model: () => M.token('OS', PAL.accent2, { size: 1.5, h: 0.9 }), desc: 'Starts drivers, memory, scheduler; mounts /.' },
      { id: 'init', label: 'PID 1', at: [6.2, 0], model: () => M.token('init', PAL.p2, { size: 1.2, h: 0.8 }), desc: 'The first user process; starts everything else.' },
      { id: 'login', label: 'Login screen', at: [10.8, -2.2], w: 3.4, desc: 'Services up; you sign in.' }
    ], [['power', 'fw'], ['fw', 'bl'], ['bl', 'kernel'], ['kernel', 'init'], ['init', 'login']]);
    const mon = b.add('screen', M.monitor({ screen: 'off' }), { at: [10.8, 0.32, -2.4], name: 'Display', desc: 'Shows the login screen at the end.' });
    const ram = b.add('ram', M.ramStick({ len: 3.2 }), { at: [1.8, 0, 2.6], name: 'RAM', desc: 'The kernel is copied here.' });
    const svcs = ['net', 'log', 'gui', 'ssh'].map((s, i) => b.add('svc' + i, M.token(s, pcolor(i), { size: 0.75 }), { at: [5.0 + i * 0.85, 0, 2.8], name: `service: ${s}`, desc: 'Background service started by PID 1.', hidden: true }));
    const tok = b.add('bootTok', M.token('⚡', PAL.p2, { size: 0.7 }), { at: [-12, 1.4, 0], name: 'Boot progress', desc: 'Where we are in the boot.' });
    b.onReset(() => mon.parts.setScreen('off'));
    return { f, mon, ram, svcs, tok };
  },
  steps: [
    {
      label: 'Firmware', icon: 'power', title: 'Power on: firmware wakes up',
      body: ['When you press the power button, the CPU starts running **firmware** (UEFI or BIOS) stored on a chip on the motherboard.', 'It tests the hardware (POST), finds a boot device and loads the **bootloader** from it.'],
      widget: [{ t: 'list', items: ['Power on, CPU resets', 'Firmware runs POST', 'Find boot disk', 'Load bootloader'], cycle: true }],
      focus: ['power', 'power:m', 'fw', 'fw:m', 'bl', 'bootTok'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          a.tok.obj.position.set(-12, 1.2, 0);
          ctx.beat(0); ctx.caption('Button pressed: the CPU resets and jumps to the firmware');
          await ctx.actor('power:m').pulse(2, 0.08);
          ctx.beat(1); await a.tok.hop([-7.5, 1.2, -2.2], 800); ctx.caption('<b>POST</b>: check RAM, CPU, devices');
          await ctx.actor('fw:m').pulse(3, 0.05);
          ctx.beat(2); ctx.caption('Find a disk with a bootloader on it');
          await ctx.send([ctx.actor('fw:m'), ctx.actor('bl:m')], { color: PAL.p4, speed: 70 });
          ctx.beat(3); await a.tok.hop([-3, 1.2, 0], 800);
        }, 600);
      }
    },
    {
      label: 'Bootloader', icon: 'arrow', title: 'The bootloader loads the kernel',
      body: ['The **bootloader** (like GRUB or Windows Boot Manager) knows where the kernel file lives. It copies the kernel into memory and jumps to it.', 'It may also show a menu so you can choose between installed systems.'],
      widget: [{ t: 'code', code: '# /boot/grub/grub.cfg (excerpt)\nmenuentry "Linux" {\n  linux  /vmlinuz root=/dev/sda2\n  initrd /initrd.img\n}' }],
      focus: ['bl', 'bl:m', 'kernel', 'kernel:m', 'ram'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.caption('Bootloader reads the <b>kernel image</b> from disk…');
          await ctx.send([ctx.actor('bl:m'), a.ram], { label: 'vmlinuz', color: PAL.accent2, speed: 80, size: 0.8 });
          await a.ram.pulse();
          ctx.caption('…and jumps to its first instruction');
          await ctx.send([a.ram, ctx.actor('kernel:m')], { color: PAL.accent2, speed: 70 });
          await ctx.actor('kernel:m').pulse(2, 0.06);
        }, 500);
      }
    },
    {
      label: 'Kernel init', icon: 'gear', title: 'The kernel sets everything up',
      body: ['The kernel detects hardware, starts drivers, sets up memory management and the scheduler, and mounts the root file system.', 'Then it starts the very first user process: **init** (on Linux usually systemd), process ID 1.'],
      widget: [{ t: 'states', items: ['Detect hardware', 'Load drivers', 'Mount /', 'Start PID 1'], cycle: true }],
      focus: ['kernel', 'kernel:m', 'init', 'init:m', 'ram'],
      async play(ctx, a) {
        const steps = ['Detect hardware', 'Load drivers', 'Mount the root file system', 'Start PID 1'];
        await ctx.loop(async i => {
          const k = i % 4;
          ctx.beat(k); ctx.caption(`Kernel: <b>${steps[k]}</b>`);
          await ctx.actor('kernel:m').pulse(1, 0.06);
          if (k === 3) await ctx.send([ctx.actor('kernel:m'), ctx.actor('init:m')], { color: PAL.p2, label: '1', speed: 70, size: 0.6 });
          else await ctx.wait(700);
        }, 200);
      }
    },
    {
      label: 'Login', icon: 'user', title: 'Services start, then you log in',
      body: ['PID 1 starts background **services**: networking, logging, the display server, and finally a **login screen**.', 'After you log in, your desktop and apps are just more processes, all descended from PID 1.'],
      widget: [{ t: 'code', code: '$ pstree -p | head -4\nsystemd(1)─┬─NetworkManager(612)\n           ├─gdm(744)───gnome-shell(1180)\n           └─sshd(701)' }],
      focus: ['init', 'init:m', 'login', 'screen', 'svc0', 'svc1', 'svc2', 'svc3'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          a.mon.parts.setScreen('boot');
          for (let i = 0; i < 4; i++) {
            const s = a.svcs[i]; s.show(true);
            ctx.caption(`PID 1 starts <b>${s.name.replace('service: ', '')}</b>`);
            s.obj.position.set(6.2, 1.2, 0);
            await s.hop([5.0 + i * 0.85, 0.32, 2.8], 500);
          }
          await ctx.send([ctx.actor('init:m'), a.mon], { color: PAL.accent2, speed: 70 });
          a.mon.parts.setScreen('login');
          ctx.caption('The <b>login screen</b> appears: boot complete');
          await ctx.wait(1800);
          a.svcs.forEach(s => s.show(false));
        }, 300);
      }
    }
  ]
});

/* ---------------- 5. User mode & kernel mode ---------------- */
const modes = defineLesson({
  id: 'user-and-kernel-mode',
  title: 'User Mode & Kernel Mode',
  sub: 'Two privilege levels that keep apps from breaking the machine.',
  min: 6,
  scene: b => {
    const L = layers(b, [
      { id: 'umode', label: 'User mode (ring 3)', items: ['Browser', 'Game', 'Editor'], desc: 'Apps: limited instructions, own memory only.' },
      { id: 'kmode', label: 'Kernel mode (ring 0)', color: PAL.accent2, items: ['Scheduler', 'Memory', 'Drivers'], desc: 'The OS: every instruction, all memory and devices.' },
      { id: 'hw', label: 'Hardware', color: '#6F7C78', items: ['CPU', 'RAM', 'Disk'], desc: 'The physical machine.' }
    ], { w: 10, d: 4.6, gap: 1.8 });
    const bit = b.add('modebit', M.token('U', PAL.p2, { size: 1.5, h: 0.9 }), { at: [7.4, 2.3, 0], name: 'Mode bit', desc: 'One bit in the CPU: U = user, K = kernel.' });
    b.tag('mode bit', [7.4, 4.1, 0], { cls: 'soft' });
    const setBit = (k: boolean) => { bit.parts.set(k ? 'K' : 'U'); bit.tint(k ? PAL.accent2 : PAL.p2); };
    b.onReset(() => setBit(false));
    return { L, bit, setBit };
  },
  steps: [
    {
      label: 'Two modes', icon: 'layers', title: 'The CPU has two modes',
      body: ['In **user mode**, code can only run ordinary instructions and touch its own memory. In **kernel mode**, it can do anything.', 'A single bit in the CPU says which mode it is in. Apps always run in user mode.'],
      widget: [{ t: 'compare', a: ['User mode', 'Limited instructions. Own memory only. Apps run here.'], b: ['Kernel mode', 'All instructions. All memory and devices. Only the OS.'], hl: 'b' }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        await ctx.loop(async i => {
          const app = ctx.actor(`umode:${i % 3}`), svc = ctx.actor(`kmode:${i % 3}`);
          ctx.caption(`${app.name} runs in <b>user mode</b>`);
          a.setBit(false); await app.lift(0.4, 300); await ctx.wait(600);
          ctx.caption(`It needs the OS: switch to <b>kernel mode</b>`);
          await ctx.send([app, svc], { color: PAL.p2, speed: 70 });
          a.setBit(true); await a.bit.pulse(1, 0.12);
          await ctx.wait(500);
          await ctx.send([svc, app], { color: PAL.paper, speed: 70 });
          a.setBit(false); await app.home(300);
        }, 300);
      }
    },
    {
      label: 'Privileged work', icon: 'lock', title: 'Privileged instructions',
      body: ['Some instructions are **privileged**: halting the CPU, changing memory mappings, talking to devices, disabling interrupts.', 'If user code tries one, the CPU raises a fault and the OS decides what to do, usually ending the program.'],
      widget: [{ t: 'chips', items: [['HLT', 'stop the CPU', '#D98C6A'], ['CLI', 'disable interrupts', '#E9B949'], ['MOV CR3', 'switch page table', '#7FA3C9'], ['IN / OUT', 'device ports', '#5E9A5B']] }],
      focus: ['umode', 'kmode', 'hw', 'modebit'],
      async play(ctx, a) {
        const ins = ['HLT', 'CLI', 'OUT 0x60'];
        await ctx.loop(async i => {
          const app = ctx.actor(`umode:${i % 3}`);
          ctx.caption(`${app.name} tries <b>${ins[i % 3]}</b> in user mode…`);
          await app.lift(0.4, 250);
          await ctx.send([app, [app.at()[0], 2.3, 1.2]], { color: PAL.danger, label: ins[i % 3].split(' ')[0], speed: 70, size: 0.7 });
          ctx.caption('<b>Blocked!</b> The CPU raises a fault and the kernel takes over');
          await ctx.actor('kmode').pulse(1, 0.03);
          await ctx.send([[app.at()[0], 2.3, 1.2], ctx.actor('kmode:0')], { color: PAL.danger, speed: 70 });
          await app.home(250);
          await ctx.wait(400);
        }, 300);
      }
    },
    {
      label: 'Switching', icon: 'swap', title: 'Crossing the boundary',
      body: ['The only ways into kernel mode are **system calls**, interrupts and faults. Each jumps to a fixed, trusted entry point in the kernel.', 'When the kernel is done, it switches back to user mode and returns to the app.'],
      widget: [{ t: 'states', items: ['User mode', 'syscall / interrupt', 'Kernel mode', 'return', 'User mode'], cycle: true }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        await ctx.loop(async i => {
          const app = ctx.actor(`umode:${i % 3}`);
          ctx.beat(0); a.setBit(false); ctx.caption('Running in <b>user mode</b>');
          await ctx.wait(500);
          ctx.beat(1); ctx.caption('<b>syscall</b>: jump to the kernel’s fixed entry point');
          await ctx.send([app, ctx.actor('kmode:2')], { color: PAL.p2, label: 'syscall', speed: 70, size: 0.8 });
          ctx.beat(2); a.setBit(true); ctx.caption('Now in <b>kernel mode</b>: talk to the hardware');
          await ctx.send([ctx.actor('kmode:2'), ctx.actor('hw:2')], { color: PAL.accent2, speed: 70 });
          await ctx.send([ctx.actor('hw:2'), ctx.actor('kmode:2')], { color: PAL.accent2, speed: 70 });
          ctx.beat(3); ctx.caption('<b>return</b>: drop back to user mode');
          await ctx.send([ctx.actor('kmode:2'), app], { color: PAL.paper, speed: 70 });
          ctx.beat(4); a.setBit(false);
        }, 400);
      }
    }
  ]
});

/* ---------------- 6. System calls ---------------- */
const syscalls = defineLesson({
  id: 'system-calls',
  title: 'System Calls',
  sub: 'The API between programs and the kernel.',
  min: 7,
  scene: b => {
    const app = b.add('app', M.appWindow('term', { title: 'program' }), { at: [-6.6, 0, 0.6], name: 'Program', desc: 'Runs in user mode.' });
    const libc = b.add('libc', M.chip('C library', PAL.p2, { w: 2.4, d: 1.6 }), { at: [-3.0, 0, 0.6], name: 'C library', desc: 'Friendly wrappers like printf and fopen.' });
    const regs = ['rax', 'rdi', 'rsi', 'rdx'].map((r, i) => b.add('reg' + i, M.token(r, PAL.p4, { size: 0.8, h: 0.4 }), { at: [-3.6 + i * 1.0, 0, 3.2], name: `register ${r}`, desc: ['syscall number', 'argument 1', 'argument 2', 'argument 3'][i] }));
    const tbl = M.gridTable([['nr', 'call'], ['0', 'read'], ['1', 'write'], ['2', 'open'], ['57', 'fork']], { header: true, cw: [0.9, 1.6], title: 'Syscall table' });
    const table = b.add('table', tbl, { at: [1.6, 0, -2.6], name: 'System call table', desc: 'Kernel table: number → handler.' });
    const kern = b.add('kernel', M.osCore(), { at: [2.2, 0, 2.6], scale: 0.8, name: 'Kernel', desc: 'Checks the request and does the work.' });
    const svc = [['files', M.folder(PAL.p2)], ['process', M.token('P', PAL.p1, { size: 1.0 })], ['memory', M.ramStick({ len: 2.2, chips: 4 })], ['network', M.chip('NIC', PAL.p4, { w: 1.4, d: 1.0 })]] as const;
    const services = svc.map(([n, m], i) => b.add('svc:' + n, m as any, { at: [7.6, 0, -3.6 + i * 2.6], name: `${n} subsystem`, desc: 'Part of the kernel that does the actual work.' }));
    b.onReset(() => { for (let r = 1; r < 5; r++) tbl.parts.mark(r, null); });
    return { app, libc, regs, table, tbl, kern, services };
  },
  steps: [
    {
      label: 'The API', icon: 'phone', title: 'The kernel’s front door',
      body: ['A **system call** is a request from a program to the kernel. There are a few hundred of them: for files, processes, memory, networking and more.', 'Libraries like the C library wrap them in friendly functions such as `printf` and `fopen`.'],
      widget: [{ t: 'calls', items: [['open()', 'files'], ['fork() / exec()', 'processes'], ['mmap()', 'memory'], ['socket()', 'network']] }],
      focus: ['app', 'libc', 'kernel', 'svc:files', 'svc:process', 'svc:memory', 'svc:network'],
      async play(ctx, a) {
        const calls = ['open', 'fork', 'mmap', 'socket'];
        await ctx.loop(async i => {
          const k = i % 4;
          ctx.beat(k); ctx.caption(`<b>${calls[k]}()</b> → the ${a.services[k].name}`);
          await ctx.send([a.app, a.libc, a.kern, a.services[k]], { color: pcolor(k), label: calls[k], speed: 60, size: 0.75 });
          await a.services[k].pulse();
        }, 200);
      }
    },
    {
      label: 'What happens', icon: 'list', title: 'Step by step',
      body: ['The program puts a **syscall number** and arguments in registers, then runs a special instruction (`syscall` on x86-64).', 'The CPU switches to kernel mode, the kernel looks up the number in its table, runs the handler, and returns a value.'],
      widget: [{ t: 'code', code: '; write(1, msg, 6) on Linux x86-64\nmov  rax, 1      ; syscall number: write\nmov  rdi, 1      ; fd 1 = stdout\nlea  rsi, [msg]  ; buffer\nmov  rdx, 6      ; length\nsyscall          ; enter the kernel' }],
      focus: ['app', 'reg0', 'reg1', 'reg2', 'reg3', 'table', 'kernel'],
      async play(ctx, a) {
        const vals = ['1', '1', 'msg', '6'];
        await ctx.loop(async () => {
          for (let i = 0; i < 4; i++) {
            ctx.caption(`Put <b>${vals[i]}</b> in <b>${['rax', 'rdi', 'rsi', 'rdx'][i]}</b>`);
            await ctx.send([a.app, a.regs[i]], { color: PAL.p2, label: vals[i], speed: 60, size: 0.55 });
            a.regs[i].parts.set(vals[i]);
          }
          ctx.caption('<b>syscall</b>: enter kernel mode, look up number 1');
          await ctx.send([a.regs[0], a.table], { color: PAL.accent2, label: '1', speed: 60, size: 0.6 });
          a.tbl.parts.mark(2, PAL.ok);
          ctx.caption('Run <b>write</b>, return 6 (bytes written) in rax');
          await ctx.send([a.table, a.kern], { color: PAL.accent2, speed: 60 });
          await ctx.send([a.kern, a.regs[0]], { color: PAL.paper, label: '6', speed: 60, size: 0.55 });
          a.regs[0].parts.set('6');
          await ctx.wait(900);
          a.tbl.parts.mark(2, null);
          ['rax', 'rdi', 'rsi', 'rdx'].forEach((r, i) => a.regs[i].parts.set(r));
        }, 400);
      }
    },
    {
      label: 'Cost', icon: 'clock', title: 'Why programs batch their calls',
      body: ['Crossing into the kernel costs time: saving registers, switching modes, checking arguments. Roughly a hundred nanoseconds or more.', 'That is why libraries **buffer** output and write it in big chunks instead of one byte at a time.'],
      widget: [{ t: 'stat', v: '~100 ns', c: 'minimum cost of one system call round trip' }, { t: 'compare', a: ['1000 × write(1 byte)', '1000 kernel crossings'], b: ['1 × write(1000 bytes)', '1 kernel crossing'], hl: 'b' }],
      focus: ['app', 'libc', 'kernel'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.caption('Unbuffered: <b>one crossing per byte</b>, lots of overhead');
          for (let i = 0; i < 6; i++) { void ctx.send([a.app, a.kern], { color: PAL.danger, speed: 50, size: 0.28 }); await ctx.wait(180); }
          await ctx.wait(1200);
          ctx.caption('Buffered: the library collects bytes, then <b>one</b> big write');
          await ctx.send([a.app, a.libc], { color: PAL.p2, speed: 60, size: 0.4 });
          await a.libc.pulse(2, 0.05);
          await ctx.send([a.libc, a.kern], { color: PAL.ok, label: '1000', speed: 60, size: 0.9 });
          await ctx.wait(600);
        }, 400);
      }
    }
  ]
});

/* ---------------- 7. OS services ---------------- */
const services = defineLesson({
  id: 'os-services',
  title: 'OS Services',
  sub: 'What the OS offers programs and people.',
  min: 6,
  scene: b => {
    const os = b.add('os', M.osCore(), { at: [0, 0, 0], name: 'Operating system', desc: 'Provides services to programs and users.' });
    const defs: [string, string, () => any, number, number, string][] = [
      ['exec', 'Program execution', () => M.appWindow('game'), -7, -3, 'Load and run programs.'],
      ['io', 'I/O operations', () => M.monitor(), -7, 3, 'Talk to devices.'],
      ['fs', 'File system', () => M.folder(PAL.p2, { label: 'docs' }), 0, 7, 'Store and find data by name.'],
      ['ipc', 'Communication', () => M.chip('pipe', PAL.p4, { w: 1.6, d: 1.0 }), 7, 3, 'Processes exchange data.'],
      ['err', 'Error detection', () => M.token('!', PAL.danger, { size: 1.0 }), 7, -3, 'Notice and handle failures.'],
      ['res', 'Resource allocation', () => M.ramStick({ len: 2.4, chips: 4 }), 0, -7, 'Share CPU, memory, devices fairly.'],
      ['acct', 'Accounting', () => M.gridTable([['user', 'cpu'], ['ana', '41%'], ['ben', '12%']], { header: true, cw: [1.0, 1.0] }), -10.5, 0, 'Track who used what.'],
      ['prot', 'Protection', () => M.shield(), 10.5, 0, 'Keep users and programs apart.']
    ];
    const svc: Record<string, any> = {};
    defs.forEach(([id, label, model, x, z, desc]) => {
      svc[id] = b.add(id, M.platform(3.4, 3.0, { label }), { at: [x, 0, z], name: label, desc });
      b.add(id + ':m', model(), { at: [x, 0.32, z], name: label, desc });
      b.wire([[0, 0.08, 0], [x, 0.08, z]], { r: 0.05, color: PAL.accentSoft });
    });
    const user = b.add('person', M.worker(PAL.p1, 'you'), { at: [-3.2, 0, 9.4], name: 'User', desc: 'Uses the OS through a GUI or shell.' });
    return { os, svc, user };
  },
  steps: [
    {
      label: 'For programs', icon: 'code', title: 'Services for programs',
      body: ['The OS loads and runs programs, gives them memory, reads and writes files, does I/O and lets them talk to each other.', 'It also detects errors, like a crashed process or a failing disk, and reacts to them.'],
      widget: [{ t: 'chips', items: [['Program execution', 'load & run', '#3E978C'], ['I/O', 'devices', '#7FA3C9'], ['File system', 'store & find', '#E9B949'], ['Communication', 'pipes, sockets', '#5E9A5B']] }],
      focus: ['os', 'exec', 'io', 'fs', 'ipc', 'err', 'exec:m', 'io:m', 'fs:m', 'ipc:m', 'err:m'],
      async play(ctx, a) {
        const ids = ['exec', 'io', 'fs', 'ipc', 'err'];
        await ctx.loop(async i => {
          const id = ids[i % ids.length];
          ctx.caption(`Service: <b>${a.svc[id].name}</b>`);
          await ctx.send([a.os, a.svc[id]], { color: pcolor(i), speed: 60 });
          await ctx.actor(id + ':m').pulse();
        }, 200);
      }
    },
    {
      label: 'For the system', icon: 'gear', title: 'Services for the system',
      body: ['Behind the scenes the OS shares resources fairly, keeps **logs** and accounts for usage, and enforces **protection** so users cannot snoop on each other.', 'These services matter most on servers shared by many people.'],
      widget: [{ t: 'chips', items: [['Resource allocation', 'CPU, RAM, disk', '#3E978C'], ['Accounting', 'who used what', '#E9B949'], ['Protection', 'access control', '#7FA3C9'], ['Logging', 'audit trail', '#5E9A5B']] }],
      focus: ['os', 'res', 'acct', 'prot', 'res:m', 'acct:m', 'prot:m'],
      async play(ctx, a) {
        const ids = ['res', 'acct', 'prot'];
        await ctx.loop(async i => {
          const id = ids[i % 3];
          ctx.caption(`Behind the scenes: <b>${a.svc[id].name}</b>`);
          await ctx.send([a.os, a.svc[id]], { color: pcolor(i + 2), speed: 60 });
          await ctx.actor(id + ':m').pulse();
        }, 200);
      }
    },
    {
      label: 'Interfaces', icon: 'user', title: 'Ways to talk to the OS',
      body: ['People use the OS through a **GUI**, a **command line shell**, or scripts. Programs use it through system calls.', 'All of these end up as the same kernel requests underneath.'],
      widget: [{ t: 'code', code: '$ ls -l notes.txt     # shell\n-rw-r--r-- 1 you  12K notes.txt\n\n# underneath: stat(), open(), getdents(), write()' }],
      focus: ['person', 'os', 'fs', 'fs:m'],
      async play(ctx, a) {
        await ctx.loop(async i => {
          ctx.caption(i % 2 ? 'You double-click a folder (<b>GUI</b>)' : 'You type <b>ls</b> in a shell');
          await a.user.lift(0.3, 250);
          await ctx.send([a.user, a.os], { color: PAL.p2, label: i % 2 ? 'click' : 'ls', speed: 60, size: 0.7 });
          ctx.caption('Both become the same system calls: <b>open, getdents, stat</b>');
          await ctx.send([a.os, a.svc.fs], { color: PAL.accent2, speed: 60 });
          await ctx.send([a.svc.fs, a.os, a.user], { color: PAL.paper, speed: 60 });
          await a.user.home(250);
        }, 300);
      }
    }
  ]
});

/* ---------------- 8. Kernel designs ---------------- */
const kernelDesigns = defineLesson({
  id: 'kernel-designs',
  title: 'Kernel Designs',
  sub: 'Monolithic, microkernel and hybrid: where to put the code.',
  min: 7,
  scene: b => {
    const col = (x: number, id: string, title: string) => {
      b.add(id + ':hw', M.platform(5.4, 4.0, { label: 'Hardware' }), { at: [x, 0, 0], name: 'Hardware', desc: '' });
      b.tag(`<b>${title}</b>`, [x, 6.4, 0], { cls: 'title' });
    };
    // Monolithic
    col(-8, 'mono', 'Monolithic');
    const monoK = b.add('mono:k', { obj: M.block(4.6, 1.6, 3.4, PAL.accent2, [0, 0, 0], { r: 0.1 }) }, { at: [-8, 0.32, 0], name: 'Monolithic kernel', desc: 'Scheduler, memory, file systems and drivers all in kernel mode.' });
    const monoMods = ['sched', 'mm', 'fs', 'drv'].map((m, i) => b.add('mono:' + m, M.token(m, PAL.paper, { size: 0.9, h: 0.45 }), { at: [-9.4 + (i % 2) * 2.8, 1.92, -0.8 + Math.floor(i / 2) * 1.6], name: m, desc: 'Kernel component (kernel mode).' }));
    const monoApp = b.add('mono:app', M.appWindow('doc'), { at: [-8, 2.0, 0], name: 'App', desc: 'User mode.' });
    monoApp.obj.position.y = 4.2;
    // Microkernel
    col(0, 'micro', 'Microkernel');
    const microK = b.add('micro:k', { obj: M.block(3.0, 0.8, 2.4, PAL.accent2, [0, 0, 0], { r: 0.1 }) }, { at: [0, 0.32, 0], name: 'Microkernel', desc: 'Only IPC, basic scheduling and memory.' });
    const microSrv = ['fs', 'drv', 'net'].map((m, i) => b.add('micro:' + m, M.token(m, PAL.p2, { size: 1.0, h: 0.6 }), { at: [-1.4 + i * 1.4, 2.6, 0.4], name: `${m} server`, desc: 'Runs as a normal user-mode process.' }));
    const microApp = b.add('micro:app', M.appWindow('doc'), { at: [0, 4.2, -1.2], name: 'App', desc: 'User mode.' });
    // Hybrid
    col(8, 'hyb', 'Hybrid');
    const hybK = b.add('hyb:k', { obj: M.block(4.2, 1.2, 3.0, PAL.accent2, [0, 0, 0], { r: 0.1 }) }, { at: [8, 0.32, 0], name: 'Hybrid kernel', desc: 'Most services in kernel; some outside. Windows, macOS.' });
    const hybMods = ['sched', 'mm', 'fs'].map((m, i) => b.add('hyb:' + m, M.token(m, PAL.paper, { size: 0.9, h: 0.45 }), { at: [6.8 + i * 1.2, 1.52, 0], name: m, desc: 'Kernel component.' }));
    const hybSrv = b.add('hyb:drv', M.token('drv', PAL.p2, { size: 0.95, h: 0.55 }), { at: [9.6, 2.7, 1.0], name: 'user-mode driver', desc: 'Some drivers run outside the kernel.' });
    const hybApp = b.add('hyb:app', M.appWindow('doc'), { at: [7.4, 2.8, -1.2], name: 'App', desc: 'User mode.' });
    b.onReset(() => { [monoK, microK, hybK].forEach(k => k.tint(PAL.accent2)); });
    return { monoK, monoMods, monoApp, microK, microSrv, microApp, hybK, hybMods, hybSrv, hybApp };
  },
  steps: [
    {
      label: 'Monolithic', icon: 'box', title: 'Monolithic kernels',
      body: ['A **monolithic** kernel puts everything (scheduler, memory, file systems, drivers) into one big program running in kernel mode. Linux works this way.', 'It is fast because parts call each other directly, but one buggy driver can crash everything.'],
      widget: [{ t: 'layers', rows: [['Apps', ['user mode']], ['Kernel', ['sched', 'mm', 'fs', 'drivers'], true], ['Hardware', ['CPU', 'RAM', 'devices']]] }],
      focus: ['mono:k', 'mono:hw', 'mono:app', 'mono:sched', 'mono:mm', 'mono:fs', 'mono:drv'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.caption('App reads a file: one jump into the kernel, then <b>direct calls</b> inside it');
          await ctx.send([a.monoApp, a.monoMods[2]], { color: PAL.p2, speed: 60 });
          await ctx.send([a.monoMods[2], a.monoMods[3]], { color: PAL.accent2, speed: 40 });
          await ctx.send([a.monoMods[3], ctx.actor('mono:hw')], { color: PAL.accent2, speed: 60 });
          await ctx.wait(500);
        }, 400);
      }
    },
    {
      label: 'Microkernel', icon: 'puzzle', title: 'Microkernels',
      body: ['A **microkernel** keeps only the bare minimum in kernel mode: scheduling, memory basics and message passing. Drivers and file systems run as user-mode servers.', 'A crashing driver can simply be restarted, at the cost of extra messages between parts. Examples: MINIX, seL4, QNX.'],
      widget: [{ t: 'layers', rows: [['Servers', ['fs', 'drivers', 'net']], ['Microkernel', ['IPC', 'sched', 'mm'], true], ['Hardware', ['CPU', 'RAM', 'devices']]] }],
      focus: ['micro:k', 'micro:hw', 'micro:app', 'micro:fs', 'micro:drv', 'micro:net'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.caption('Same file read: <b>messages</b> pass through the microkernel between servers');
          await ctx.send([a.microApp, a.microK], { color: PAL.p2, label: 'msg', speed: 60, size: 0.6 });
          await ctx.send([a.microK, a.microSrv[0]], { color: PAL.p2, label: 'msg', speed: 60, size: 0.6 });
          await ctx.send([a.microSrv[0], a.microK], { color: PAL.p2, label: 'msg', speed: 60, size: 0.6 });
          await ctx.send([a.microK, a.microSrv[1]], { color: PAL.p2, label: 'msg', speed: 60, size: 0.6 });
          await ctx.send([a.microSrv[1], a.microK, ctx.actor('micro:hw')], { color: PAL.accent2, speed: 60 });
          await ctx.wait(400);
        }, 400);
      }
    },
    {
      label: 'Hybrid', icon: 'layers', title: 'Hybrids, and what happens on a crash',
      body: ['Most real systems mix the ideas. Windows and macOS are **hybrid** kernels, and Linux loads **modules** so drivers can be added without rebooting.', 'Watch a driver crash in each design: the trade-off is always speed versus isolation.'],
      widget: [{ t: 'table', head: ['Design', 'Speed', 'Isolation'], rows: [['Monolithic', 'High', 'Low'], ['Microkernel', 'Lower', 'High'], ['Hybrid', 'High', 'Medium']] }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.caption('A buggy driver crashes in every design…');
          await ctx.all(a.monoMods[3].glow(1), a.microSrv[1].glow(1), a.hybSrv.glow(1));
          a.monoMods[3].tint(PAL.danger); a.microSrv[1].tint(PAL.danger); a.hybSrv.tint(PAL.danger);
          await ctx.wait(700);
          ctx.caption('Monolithic: the <b>whole kernel</b> goes down. Micro & hybrid: only the driver server dies and is <b>restarted</b>');
          a.monoK.tint(PAL.danger);
          await ctx.all(a.monoK.pulse(3, 0.04), a.microSrv[1].fade(0.2, 500), a.hybSrv.fade(0.2, 500));
          await ctx.wait(800);
          a.microSrv[1].tint(PAL.p2); a.hybSrv.tint(PAL.p2);
          await ctx.all(a.microSrv[1].fade(1, 500), a.hybSrv.fade(1, 500), a.microSrv[1].glow(0), a.hybSrv.glow(0));
          await ctx.wait(1500);
          a.monoK.tint(PAL.accent2); a.monoMods[3].tint(PAL.paper); await a.monoMods[3].glow(0);
        }, 500);
      }
    }
  ]
});

export const foundations: Module = {
  id: 'foundations', n: '01', name: 'Foundations', icon: 'home',
  lessons: [whatIsOs, insideComputer, interrupts, boot, modes, syscalls, services, kernelDesigns]
};
