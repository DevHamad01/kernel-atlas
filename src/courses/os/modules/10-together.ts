/* =========================================================
   Module 10 · Putting It All Together
   Every lesson traces one real action end to end across the
   whole-computer scene, lighting up each part as it is used.
   ========================================================= */
import { defineLesson, type Module } from '@/platform/types';
import type { SceneBuilder, Actor, StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL } from '@/engine/materials';
import { computer, pcolor, type Computer } from '../kits/common';
import { labelBlock, mouseModel, lensModel, serverTower, above, blocked, stamp, shake, popIn, relabelCard } from '../kits/security';

/* ---------------- shared helpers ---------------- */
const ED = '#A58CC9'; // PAL.p6 (PAL is empty at import time)
/** make some of the computer()'s hidden extras part of this lesson's scene */
function unhide(b: SceneBuilder, ids: string[]) {
  ids.forEach(id => { const a = b.get(id); if (a) { a.obj.userData.hiddenByDefault = false; a.obj.visible = true; } });
}
/** lay the process cards out so a fourth card fits on the platform */
function fourCards(b: SceneBuilder, c: Computer, label4: string, color4: string, desc4: string, hidden = true) {
  c.cards.forEach((k, i) => k.obj.position.set(-7.7 + i * 0.75, 0.32, 1.6 + i * 0.85));
  const k4 = b.add('card4', M.card('', color4, { w: 2.3, h: 2.5 }), { at: [-5.45, 0.32, 4.15], name: `Process: ${label4}`, desc: desc4, hidden });
  relabelCard(k4, label4, color4);
  return k4;
}
/** a temporary tag near the CPU saying which mode it is in */
const modeTag = (ctx: StepCtx, c: Computer, txt: string, cls = 'mono') => ctx.tag(txt, c.cpu, { cls, dy: 2.6 });
/** a device raises an interrupt: packet to the CPU, CPU flashes, then the kernel */
async function irq(ctx: StepCtx, c: Computer, from: Actor | V3, label = 'IRQ') {
  await ctx.send([from, c.cpu], { color: PAL.danger, label, speed: 55, size: 0.6 });
  const t = ctx.tag('interrupt!', c.cpu, { cls: 'bad', dy: 2.2 });
  await ctx.all(c.cpu.glow(1, 200), c.cpu.pulse(1, 0.05));
  await ctx.send([c.cpu, c.os], { color: PAL.accent2, speed: 60 });
  t.remove();
  await ctx.all(c.cpu.glow(0, 200), c.os.pulse(1, 0.04));
}
/** light a set of actors for a moment */
async function flash(ctx: StepCtx, list: Actor[], ms = 600) {
  await ctx.all(...list.map(a => a.glow(1, 200)));
  await ctx.wait(ms);
  await ctx.all(...list.map(a => a.glow(0, 200)));
}

/* =========================================================
   1. Running a program
   ========================================================= */
const runProgram = defineLesson({
  id: 'running-a-program',
  title: 'What Happens When You Run a Program',
  sub: 'From double-click to the first instruction.',
  min: 8,
  learn: [['How a click becomes an interrupt', 1], ['What fork and exec do', 2], ['Why loading is lazy', 3], ['How the scheduler starts the process', 4], ['Why the first instruction page-faults', 5], ['How the window reaches the screen', 6]],
  scene: b => {
    const c = computer(b, { extras: true });
    relabelCard(c.cards[0], 'desktop', pcolor(0));
    c.cards[0].name = 'Process: desktop'; c.cards[0].desc = 'The desktop (shell) is itself an ordinary process. It turns your double-click into a request to start a program.';
    const ed = fourCards(b, c, 'editor', ED, 'The new process the kernel creates for the program you opened.');
    const mouse = b.add('mouse', mouseModel(), { at: [9.95, 0.32, 0.95], scale: 1.6, name: 'Mouse', desc: 'Each click raises an interrupt.' });
    const exe = b.add('exe', M.fileDoc('editor', { color: ED }), { at: [6.6, 0.32, -0.3], scale: 1.2, name: 'editor (program file)', desc: 'The executable on disk: a header, the code and the data.' });
    const qE = b.add('qE', M.token('ed', ED, { size: 0.62 }), { at: [5.0, 0.32, -6.2], name: 'editor waiting', desc: 'The new process in the ready queue.', hidden: true });
    // the new process's address space
    const asp = b.add('asp', M.platform(3.2, 2.8, { label: 'editor’s memory' }), { at: [-0.6, 0, 6.8], name: 'Address space', desc: 'The virtual memory map the kernel builds for the new process.', hidden: true });
    const segDefs = [['code', PAL.p6], ['heap', PAL.p3], ['libc', PAL.p4], ['stack', PAL.p2]] as const;
    const segs = b.add('segs', M.segmentStack(segDefs.map(([l]) => ({ label: l, h: 0.45, color: PAL.paper2 })), { w: 2.2, d: 1.6 }), { at: [-0.6, 0.32, 6.8], name: 'Segments', desc: 'Code, heap, shared libraries and stack. Pale = mapped but not yet loaded into RAM.', hidden: true });
    const segMesh = (i: number) => (segs.parts as any).segs[i].mesh as any;
    const paintSeg = (i: number, col: string | null) => segMesh(i).material.color.set(col ?? PAL.paper2);
    b.onReset(() => { segDefs.forEach((_, i) => paintSeg(i, null)); });
    return { ...c, ed, mouse, exe, qE, asp, segs, segDefs, paintSeg };
  },
  steps: [
    {
      label: 'You double-click', icon: 'cursor', title: 'You double-click',
      body: ['Your finger presses the mouse button. The mouse raises an **interrupt**: the CPU drops what it was doing and runs the kernel’s mouse driver.', 'The kernel hands the click to the **desktop**, which is just another process. It sees a double-click on “editor” and asks the kernel to start that program with a **system call**: `fork` then `exec` on Unix, `CreateProcess` on Windows.'],
      widget: [{ t: 'list', items: ['Mouse button → interrupt', 'Kernel runs the mouse driver', 'Desktop process gets the double-click', 'Desktop calls fork + exec'], cycle: true }],
      focus: ['io', 'mouse', 'monitor', 'cpu', 'os', 'proc', 'card1', 'exe'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.beat(0); ctx.caption('You double-click <b>editor</b>: the mouse raises an <b>interrupt</b>');
          await a.mouse.pulse(2, 0.2);
          ctx.beat(1); ctx.caption('The CPU pauses and jumps into the <b>kernel</b>’s mouse driver');
          await irq(ctx, a, a.mouse, 'click');
          ctx.beat(2); ctx.caption('The kernel passes the click to the <b>desktop</b> process');
          await ctx.send([a.os, a.cards[0]], { color: PAL.p4, label: '2×', speed: 60, size: 0.6 });
          await a.cards[0].lift(0.6, 250);
          ctx.beat(3); ctx.caption('The desktop asks the kernel: <b>start “editor”</b> (a system call)');
          await ctx.send([a.cards[0], a.os], { color: pcolor(0), label: 'exec', speed: 60, size: 0.7 });
          await a.os.pulse(1, 0.05);
          await a.cards[0].home(250);
          await ctx.wait(600);
        }, 300);
      }
    },
    {
      label: 'New process', icon: 'fork', title: 'The kernel creates a process',
      body: ['`fork()` makes a copy of the desktop process: the kernel fills in a new **process control block** (PCB) with a fresh process ID.', '`exec("editor")` then throws away the copied program and gives the process a new, empty **address space**. The kernel reads the executable’s **header** from disk to learn where the code and data must go.'],
      widget: [{ t: 'list', items: ['Desktop calls fork + exec', 'Kernel creates a PCB', 'New, empty address space', 'Read the executable’s header'], cycle: true }],
      focus: ['proc', 'card1', 'card4', 'os', 'asp', 'segs', 'io', 'exe', 'diskstack'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.beat(0); ctx.caption('The <b>fork + exec</b> request arrives in the kernel');
          await ctx.send([a.cards[0], a.os], { color: pcolor(0), label: 'fork', speed: 60, size: 0.7 });
          ctx.beat(1); ctx.caption('fork(): a new process appears, with its own <b>PCB</b> and ID');
          await popIn(a.ed, 450);
          const pid = ctx.tag('PID 4182', a.ed, { cls: 'mono', dy: 3.0 });
          await ctx.wait(700);
          ctx.beat(2); ctx.caption('exec(): it gets a brand-new, empty <b>address space</b>');
          await ctx.send([a.os, a.asp], { color: PAL.accent2, speed: 60 });
          await popIn(a.asp, 350); await popIn(a.segs, 350);
          ctx.beat(3); ctx.caption('The kernel reads the program file’s <b>header</b>: where code and data go');
          await ctx.send([a.os, a.exe], { color: PAL.accent2, speed: 60 });
          await a.exe.pulse(1, 0.12);
          await ctx.send([a.exe, a.os], { color: ED, label: 'header', speed: 60, size: 0.65 });
          await ctx.wait(800);
          pid.remove();
          a.ed.show(false); a.asp.show(false); a.segs.show(false);
          await ctx.wait(300);
        }, 200);
      }
    },
    {
      label: 'Loading', icon: 'drive', title: 'Loading, lazily',
      body: ['The **loader** maps the program into the new address space: code and data from the file, shared libraries such as **libc**, an empty heap, and a **stack** holding the program’s arguments.', 'Mapping only fills in the **page table**. Nothing is copied from disk yet: thanks to **demand paging**, each page is read the first time it is touched.'],
      widget: [{ t: 'layers', rows: [['Stack', ['argv', 'env']], ['Libraries', ['libc.so'], true], ['Heap', ['empty']], ['Code & data', ['editor']]] }],
      focus: ['asp', 'segs', 'os', 'mem', 'ram', 'io', 'exe', 'card4'],
      async play(ctx, a) {
        a.ed.show(true); a.asp.show(true); a.segs.show(true);
        await ctx.loop(async () => {
          [0, 1, 2, 3].forEach(i => a.paintSeg(i, null));
          const zero = ctx.tag('read from disk so far: 0 bytes', a.exe, { cls: 'mono', dy: 1.4 });
          ctx.caption('Map the <b>code</b>: the page table points at the file. Nothing is read yet');
          await ctx.send([a.exe, a.os, above(a.segs, 0.2)], { color: ED, label: 'map', speed: 60, size: 0.6 });
          await a.segs.pulse(1, 0.04);
          const t1 = ctx.tag('mapped, not loaded', a.asp, { cls: 'soft', dy: 2.8 });
          await ctx.wait(700);
          ctx.caption('Map <b>libc</b>: already in RAM, shared with every other program');
          await ctx.send([a.ram, above(a.segs, 0.2)], { color: PAL.p4, label: 'libc', speed: 60, size: 0.6 });
          a.paintSeg(2, PAL.p4);
          ctx.caption('Set up the <b>stack</b> with the program’s arguments; the heap starts empty');
          await ctx.send([a.os, above(a.segs, 0.2)], { color: PAL.p2, label: 'argv', speed: 60, size: 0.6 });
          a.paintSeg(3, PAL.p2);
          await ctx.wait(1300);
          t1.remove(); zero.remove();
        }, 300);
      }
    },
    {
      label: 'Ready, run', icon: 'bolt', title: 'Ready, set, run',
      body: ['The new process joins the **ready queue**. When the scheduler picks it, the kernel switches the CPU to **user mode** and jumps to the program’s **entry point**.', 'From now on it is one process among many, getting its time slices like everyone else.'],
      widget: [{ t: 'states', items: ['New', 'Ready', 'Running'], cycle: true }],
      focus: ['proc', 'card4', 'sched', 'q0', 'q1', 'q2', 'qE', 'clock', 'cpu', 'os'],
      async play(ctx, a) {
        a.ed.show(true);
        await ctx.loop(async () => {
          ctx.beat(0); ctx.caption('The editor process is <b>new</b>…');
          await a.ed.lift(0.5, 250);
          ctx.beat(1); ctx.caption('…and joins the <b>ready queue</b>, behind the others');
          await ctx.send([a.ed, a.os, [5.0, 1.2, -6.2]], { color: ED, speed: 60 });
          await popIn(a.qE, 300);
          await a.ed.home(250);
          for (let k = 0; k < 3; k++) {
            ctx.caption(`The scheduler gives the CPU to <b>${a.queue[k].name.split(' ')[0]}</b> for one slice`);
            await ctx.send([a.queue[k], a.cpu], { color: pcolor([1, 2, 0][k]), speed: 70 });
            await ctx.tween(500, t => a.clock.parts.setFill(t));
            a.clock.parts.setFill(0);
          }
          ctx.beat(2); ctx.caption('Its turn: the kernel switches to <b>user mode</b> and jumps to the entry point');
          await ctx.send([a.qE, a.os, a.cpu], { color: ED, label: 'ed', speed: 60, size: 0.6 });
          const t = modeTag(ctx, a, 'user mode · editor', 'accent');
          await ctx.all(a.cpu.glow(0.8, 200), a.ed.glow(1, 200));
          await ctx.tween(900, k => a.clock.parts.setFill(k));
          t.remove(); a.qE.show(false); a.clock.parts.setFill(0);
          await ctx.all(a.cpu.glow(0, 200), a.ed.glow(0, 200));
          await ctx.wait(300);
        }, 200);
      }
    },
    {
      label: 'First page fault', icon: 'warn', title: 'The first instruction page-faults',
      body: ['The CPU fetches the very first instruction, but that code page was only mapped, never loaded. The MMU finds no page in RAM and raises a **page fault**.', 'The kernel reads that page from disk into a free frame, fixes the page table and restarts the instruction. A handful of faults later, the code that is actually used is in RAM and your app is alive.'],
      widget: [{ t: 'states', items: ['Running', 'Page fault', 'Read page from disk', 'Running'], cycle: true }],
      focus: ['cpu', 'os', 'mem', 'ram', 'io', 'exe', 'diskstack', 'asp', 'segs', 'card4'],
      async play(ctx, a) {
        a.ed.show(true); a.asp.show(true); a.segs.show(true);
        const chips = a.ram.parts.chips as any[];
        await ctx.loop(async i => {
          a.paintSeg(2, PAL.p4); a.paintSeg(3, PAL.p2);
          if (i % 2 === 0) { a.paintSeg(0, null); a.paintSeg(1, null); chips.forEach(ch => ch.material.color.set(PAL.chip)); }
          const which = i % 2 === 0 ? 'code' : 'heap';
          ctx.beat(0); ctx.caption(i % 2 === 0 ? 'The CPU fetches the <b>first instruction</b> of the editor…' : 'The program touches its <b>heap</b> for the first time…');
          await ctx.send([above(a.segs, 0.2), a.cpu], { color: ED, label: which === 'code' ? 'fetch' : 'write', speed: 60, size: 0.6 });
          ctx.beat(1); ctx.caption('…but that page is not in RAM: <b>page fault!</b>');
          const t = ctx.tag('page fault!', a.cpu, { cls: 'bad', dy: 2.2 });
          await ctx.all(a.cpu.pulse(2, 0.06), a.cpu.glow(1, 200));
          await ctx.send([a.cpu, a.os], { color: PAL.danger, speed: 60 });
          t.remove(); await a.cpu.glow(0, 200);
          ctx.beat(2);
          if (which === 'code') {
            ctx.caption('The kernel reads the code page from the <b>disk</b> into a free frame of RAM');
            await ctx.send([a.os, a.exe], { color: PAL.accent2, speed: 60 });
            await ctx.all(a.disk.pulse(1, 0.1), a.exe.pulse(1, 0.1));
            await ctx.send([a.exe, a.ram], { color: ED, label: 'page', speed: 50, size: 0.6 });
            chips[2].material.color.set(ED);
            a.paintSeg(0, ED);
          } else {
            ctx.caption('A heap page needs no disk read: the kernel hands over a <b>zero-filled</b> frame');
            await ctx.send([a.os, a.ram], { color: PAL.p3, label: '0000', speed: 55, size: 0.6 });
            chips[3].material.color.set(PAL.p3);
            a.paintSeg(1, PAL.p3);
          }
          ctx.beat(3); ctx.caption('Page table fixed, the instruction is <b>restarted</b> and now it works');
          await ctx.send([a.ram, a.cpu], { color: ED, speed: 55 });
          await ctx.all(a.cpu.glow(0.8, 200), a.ed.glow(1, 200));
          await ctx.wait(700);
          await ctx.all(a.cpu.glow(0, 200), a.ed.glow(0, 200));
        }, 300);
      }
    },
    {
      label: 'On screen', icon: 'eye', title: 'Pixels on the screen',
      body: ['The editor asks the window system for a window and draws into it. The compositor combines all windows, and the **graphics driver** in the kernel sends the finished frame to the display.', 'From click to window: an interrupt, a system call, a new process, a ready queue, a few page faults, some disk reads and a driver. Every module of this course, in about a tenth of a second.'],
      widget: [{ t: 'stat', v: '≈ 100 ms', c: 'from double-click to a window on screen, on a warm machine' }, { t: 'list', items: ['Interrupt', 'System call', 'New process', 'Scheduling', 'Page faults', 'Disk I/O', 'Graphics driver'], cycle: true }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        a.ed.show(true); a.asp.show(true); a.segs.show(true);
        [0, 2, 3].forEach(i => a.paintSeg(i, [ED, '', PAL.p4, PAL.p2][i]));
        const win = a.apps[2];
        await ctx.loop(async () => {
          win.show(false); a.monitor.parts.setScreen('off');
          ctx.caption('The <b>editor</b> asks for a window and draws its contents');
          await a.ed.lift(0.5, 250);
          await ctx.send([a.ed, a.os], { color: ED, label: 'draw', speed: 60, size: 0.65 });
          ctx.caption('The kernel’s <b>graphics driver</b> sends the finished frame to the display');
          await ctx.send([a.os, a.monitor], { color: PAL.p4, speed: 60 });
          a.monitor.parts.setScreen('lines'); await a.monitor.pulse(1, 0.06);
          await popIn(win, 400);
          await a.ed.home(250);
          ctx.caption('Done: the parts that took part, in order');
          const chain: [Actor[], number][] = [[[ctx.actor('mouse'), a.cpu], 0], [[a.os], 1], [[a.ed, a.proc], 2], [[a.sched, a.cpu], 3], [[a.ram, a.mem], 4], [[a.disk, a.io], 5], [[a.monitor], 6]];
          for (const [list, k] of chain) { ctx.beat(k); await flash(ctx, list, 250); }
          await ctx.wait(800);
        }, 300);
      }
    }
  ]
});

/* =========================================================
   2. Opening a file
   ========================================================= */
const openFile = defineLesson({
  id: 'opening-a-file',
  title: 'Opening a File End-to-End',
  sub: 'One read() call, through every layer.',
  min: 7,
  learn: [['How read() enters the kernel', 1], ['How the file system finds the blocks', 2], ['What the page cache is for', 3], ['How the driver and DMA fetch data', 4], ['Why the process sleeps and how it wakes', 5], ['How the data reaches the app', 6]],
  scene: b => {
    const c = computer(b, { extras: true });
    unhide(b, ['files', 'folderX', 'docX']);
    relabelCard(c.cards[2], 'editor', pcolor(2));
    c.cards[2].name = 'Process: editor'; c.cards[2].desc = 'The process behind the Text editor window. It calls read().';
    const cache = M.cellRow(4, { w: 1.0, h: 0.3, d: 0.8, labels: ['a.png', '·', '·', 'x.so'] });
    const pc = b.add('pcache', cache, { at: [4.6, 0.32, 8.4], name: 'Page cache', desc: 'Recently used file blocks kept in RAM, so a second read needs no disk at all.' });
    b.tag('page cache', [4.6, 0.3, 9.6], { cls: 'soft' });
    const inode = b.add('inode', labelBlock(1.9, 0.3, 0.8, PAL.p2, 'inode 77', { top: true, face: false, size: 0.26 }), { at: [12.6, 0.32, 6.6], name: 'inode', desc: 'The file’s record: owner, size, permissions and which disk blocks hold the data.' });
    const cells = (pc.parts as any).cells as M.Cell[];
    const reset = () => { cells.forEach((cl, i) => cl.set(['a.png', '·', '·', 'x.so'][i], i === 0 || i === 3 ? PAL.paper2 : PAL.slabTop)); };
    b.onReset(reset); reset();
    const slot: V3 = [4.6 - 0.54, 0.9, 8.4];
    return { ...c, pc, cells, inode, slot, ed: c.cards[2], app: c.apps[2] };
  },
  steps: [
    {
      label: 'read() traps', icon: 'phone', title: 'From app to kernel',
      body: ['The editor wants the next 4 KB of notes.txt, so it calls `read(fd, buf, 4096)`. That is a **system call**: a special instruction traps from user mode into the kernel.', 'The kernel looks up file descriptor 3 in the process’s table of open files and finds which file it means.'],
      widget: [{ t: 'calls', items: [['read(3, buf, 4096)', 'trap'], ['fd 3 → notes.txt', 'open file'], ['check: opened for reading', 'ok']] }],
      focus: ['user', 'app3', 'proc', 'card3', 'os', 'cpu'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.beat(0); ctx.caption('The editor calls <b>read(3, buf, 4096)</b>');
          await a.app.lift(0.5, 250);
          await ctx.send([a.app, a.os], { color: PAL.p2, label: 'read', speed: 60, size: 0.7 });
          const t = modeTag(ctx, a, 'kernel mode', 'accent');
          await ctx.all(a.cpu.glow(0.8, 200), a.os.pulse(1, 0.05));
          ctx.beat(1); ctx.caption('The kernel looks up <b>fd 3</b> in the editor process’s open-file table');
          await ctx.send([a.os, a.ed], { color: PAL.accent2, speed: 60 });
          await a.ed.pulse(1, 0.06);
          const t2 = ctx.tag('fd 3 → notes.txt', a.ed, { cls: 'mono', dy: 3.0 });
          ctx.beat(2); ctx.caption('It was opened for reading: <b>go ahead</b>');
          await ctx.wait(1200);
          t.remove(); t2.remove();
          await ctx.all(a.cpu.glow(0, 200), a.app.home(250));
          await ctx.wait(300);
        }, 300);
      }
    },
    {
      label: 'File system', icon: 'folder', title: 'The file system finds the blocks',
      body: ['The **VFS** (virtual file system) passes the request to the right file system. It follows the file’s **inode**: its record of size, owner and the list of disk **blocks** holding the data.', 'Byte 8192 of notes.txt turns out to live in disk block 7731.'],
      widget: [{ t: 'layers', rows: [['App', ['read()']], ['VFS → file system', ['inode', 'block'], true], ['Page cache', ['?']], ['Driver → disk', ['DMA']]] }],
      focus: ['os', 'files', 'folderX', 'docX', 'inode', 'io', 'diskstack'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.caption('The kernel’s <b>VFS</b> hands the read to the file system');
          await ctx.send([a.os, ctx.actor('files')], { color: PAL.accent2, label: 'VFS', speed: 60, size: 0.6 });
          await ctx.actor('files').glow(0.6, 200);
          ctx.caption('/home → notes.txt → its <b>inode</b>');
          await ctx.send([ctx.actor('folderX'), ctx.actor('docX'), a.inode], { color: PAL.p2, speed: 55 });
          await a.inode.pulse(2, 0.1);
          const t = ctx.tag('bytes 8192–12287 → block 7731', a.inode, { cls: 'mono', dy: 1.0 });
          ctx.caption('The inode says: these bytes are in <b>disk block 7731</b>');
          await ctx.wait(1700);
          t.remove(); await ctx.actor('files').glow(0, 200);
          await ctx.wait(300);
        }, 300);
      }
    },
    {
      label: 'Page cache', icon: 'memory', title: 'Check the page cache first',
      body: ['Before touching the disk, the kernel checks the **page cache**: copies of recently used file blocks kept in spare RAM. A hit means the data is returned almost instantly.', 'This time block 7731 is not there, a **miss**, so it must come from the disk.'],
      widget: [{ t: 'compare', a: ['Cache hit', 'Copy from RAM: about a microsecond'], b: ['Cache miss', 'Ask the disk: 100 µs (SSD) to 10 ms (HDD)'], hl: 'b' }],
      focus: ['os', 'mem', 'ram', 'pcache'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.caption('Is block 7731 already in the <b>page cache</b>?');
          await ctx.send([a.os, a.slot], { color: PAL.accent2, label: '7731?', speed: 60, size: 0.6 });
          for (let i = 0; i < 4; i++) { a.cells[i].set(a.cells[i].label.text || '·', PAL.p2); await ctx.wait(220); a.cells[i].set(['a.png', '·', '·', 'x.so'][i], i === 0 || i === 3 ? PAL.paper2 : PAL.slabTop); }
          await stamp(ctx, a.pc, false, '✕ miss: not cached', 1300, 0.9);
          ctx.caption('A <b>miss</b>: the data has to come from the disk');
          await ctx.send([a.slot, a.os], { color: PAL.danger, speed: 60 });
          await ctx.wait(700);
        }, 300);
      }
    },
    {
      label: 'Driver & DMA', icon: 'drive', title: 'The driver and DMA',
      body: ['The file system sends a **block request** to the disk driver, which programs the disk controller: “read block 7731 into this RAM frame”.', 'The controller copies the data straight into memory with **DMA** (direct memory access), without bothering the CPU for every byte.'],
      widget: [{ t: 'calls', items: [['submit: read block 7731', 'queued'], ['controller: DMA → frame 0x3f2000', 'copying'], ['IRQ: request complete', 'done']] }],
      focus: ['os', 'io', 'diskstack', 'mem', 'ram', 'pcache', 'cpu'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.beat(0); ctx.caption('The <b>disk driver</b> sends the request: read block 7731');
          await ctx.send([a.os, a.disk], { color: PAL.accent2, label: '7731', speed: 60, size: 0.6 });
          ctx.beat(1); ctx.caption('The disk finds the block and copies it into RAM by <b>DMA</b>, with no CPU help');
          await a.disk.pulse(2, 0.08);
          await ctx.send([a.disk, [6.4, 2.2, 5.0], a.slot], { color: PAL.p4, label: 'DMA', speed: 50, size: 0.65 });
          a.cells[1].set('notes', PAL.p4);
          ctx.beat(2); ctx.caption('When it is done, the disk raises an <b>interrupt</b>');
          await irq(ctx, a, a.disk);
          await ctx.wait(700);
        }, 300);
      }
    },
    {
      label: 'Sleep & wake', icon: 'clock', title: 'The process sleeps, the CPU works on',
      body: ['A disk read takes ages in CPU time, so the kernel puts the editor to **sleep** (waiting state) and the scheduler runs someone else meanwhile.', 'When the disk’s **interrupt** arrives, the handler marks the I/O complete and moves the editor back to **ready**. Soon it gets the CPU again.'],
      widget: [{ t: 'states', items: ['Running', 'Waiting', 'Interrupt', 'Ready', 'Running'], cycle: true }],
      focus: ['proc', 'card1', 'card2', 'card3', 'sched', 'cpu', 'os', 'io', 'diskstack'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.beat(0); ctx.caption('The editor is <b>running</b>, then calls read()…');
          await ctx.all(a.ed.glow(1, 200), a.ed.lift(0.5, 250));
          ctx.beat(1); ctx.caption('…so it goes to <b>sleep</b> until the disk is done');
          await ctx.all(a.ed.glow(0, 200), a.ed.home(250));
          await a.ed.fade(0.35, 300);
          const z = ctx.tag('waiting for disk', a.ed, { cls: 'soft', dy: 3.0 });
          ctx.caption('Meanwhile the CPU runs <b>other processes</b>');
          for (const k of [0, 1]) {
            await a.cards[k].lift(0.5, 200);
            await ctx.send([a.cards[k], a.os, a.cpu], { color: pcolor(k), speed: 75 });
            await a.cards[k].home(200);
          }
          ctx.beat(2); ctx.caption('The disk finishes: <b>interrupt</b>');
          await a.disk.pulse(1, 0.1);
          await irq(ctx, a, a.disk);
          ctx.beat(3); ctx.caption('The handler wakes the editor: back to <b>ready</b>');
          z.remove();
          await ctx.send([a.os, a.ed], { color: PAL.ok, label: 'wake', speed: 60, size: 0.6 });
          await a.ed.fade(1, 300);
          ctx.beat(4); ctx.caption('Its turn comes: <b>running</b> again');
          await ctx.send([a.ed, a.os, a.cpu], { color: pcolor(2), speed: 70 });
          await a.ed.glow(1, 200); await ctx.wait(500); await a.ed.glow(0, 200);
        }, 300);
      }
    },
    {
      label: 'Back to the app', icon: 'arrow', title: 'Back up to the app',
      body: ['Running again, the editor finishes its system call in the kernel: the data is copied from the page cache into the app’s buffer (`copy_to_user`) and `read()` returns 4096.', 'The block stays in the page cache. Read it again and there is no disk, no sleep and no interrupt: just a fast copy from RAM.'],
      widget: [{ t: 'calls', items: [['read(3, buf, 4096)', 'blocked…'], ['IRQ: disk complete', 'wake editor'], ['copy_to_user()', '4096 bytes'], ['return to user', '4096']] }],
      focus: ['os', 'mem', 'ram', 'pcache', 'user', 'app3', 'cpu'],
      async play(ctx, a) {
        await ctx.loop(async i => {
          a.cells[1].set('notes', PAL.p4);
          const again = i % 2 === 1;
          if (again) {
            ctx.beat(0); ctx.caption('Read it a <b>second time</b>: the page cache already has it');
            await ctx.send([a.app, a.os, a.slot], { color: PAL.p2, label: 'read', speed: 60, size: 0.6 });
            await stamp(ctx, a.pc, true, '✓ cache hit', 900, 0.9);
          } else { ctx.beat(1); ctx.caption('The editor is back on the CPU, still inside its read() call'); await a.cpu.glow(0.8, 200); await ctx.wait(500); }
          ctx.beat(2); ctx.caption('<b>copy_to_user</b>: page cache → the editor’s buffer');
          await ctx.send([a.slot, a.os, a.app], { color: PAL.p4, label: '4 KB', speed: 55, size: 0.65 });
          ctx.beat(3); ctx.caption(again ? 'Returned in microseconds: <b>no disk at all</b>' : '<b>read() returns 4096</b>. Back to user mode');
          await ctx.all(a.app.pulse(1, 0.1), a.cpu.glow(0, 200));
          await stamp(ctx, a.app, true, '→ 4096', 1000, 2.4);
          await ctx.wait(400);
        }, 300);
      }
    }
  ]
});

/* =========================================================
   3. A keypress's journey
   ========================================================= */
const keypress = defineLesson({
  id: 'keypress-journey',
  title: 'A Keypress’s Journey',
  sub: 'From your finger to a letter on screen.',
  min: 6,
  learn: [['How a key press becomes an interrupt', 1], ['How the event finds the right app', 2], ['How the letter is drawn', 3], ['How fast the whole trip is', 4]],
  scene: b => {
    const c = computer(b, { extras: true });
    relabelCard(c.cards[1], 'window server', pcolor(1));
    c.cards[1].name = 'Process: window server'; c.cards[1].desc = 'Knows where every window is and which one has keyboard focus. Also composites the final picture.';
    relabelCard(c.cards[2], 'editor', pcolor(2));
    c.cards[2].name = 'Process: editor'; c.cards[2].desc = 'The app with keyboard focus, sleeping until a key arrives.';
    const kb = b.get('keyboard');
    return { ...c, kb, ws: c.cards[1], ed: c.cards[2], app: c.apps[2] };
  },
  steps: [
    {
      label: 'Interrupt', icon: 'bell', title: 'The key goes down',
      body: ['You press **A**. The keyboard controller raises an **interrupt**. The CPU finishes its current instruction, saves where it was, and jumps to the keyboard driver’s handler in the kernel.', 'The handler reads a **scan code** (0x1E means “the A key”) from the controller, turns it into a key event and returns as fast as it can.'],
      widget: [{ t: 'list', items: ['Key pressed', 'IRQ to the CPU', 'Driver reads scan code 0x1E', 'Key event queued'], cycle: true }],
      focus: ['io', 'keyboard', 'cpu', 'os', 'proc', 'card1'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.beat(0); ctx.caption('You press <b>A</b>');
          await a.kb.pulse(1, 0.08);
          ctx.caption('The CPU is busy running <b>P1</b>…');
          await ctx.send([a.cards[0], a.os, a.cpu], { color: pcolor(0), speed: 80 });
          ctx.beat(1); ctx.caption('…when the keyboard raises an <b>interrupt</b>');
          await irq(ctx, a, a.kb, '0x1E');
          ctx.beat(2); ctx.caption('The driver reads <b>scan code 0x1E</b>: that is the A key');
          const t = ctx.tag('0x1E → “a”', a.os, { cls: 'mono', dy: 2.6 });
          await ctx.wait(1100);
          ctx.beat(3); ctx.caption('A key event is queued, and the CPU goes back to P1');
          await ctx.send([a.os, a.cpu], { color: pcolor(0), speed: 80 });
          t.remove(); await ctx.wait(400);
        }, 300);
      }
    },
    {
      label: 'Delivery', icon: 'arrow', title: 'Finding the right app',
      body: ['The key event goes to the kernel’s **input** layer, then to the **window server**, the process that knows which window has keyboard **focus**.', 'The editor was **sleeping** in a wait for input. Delivering the event wakes it: it moves to the ready queue and soon gets the CPU.'],
      widget: [{ t: 'states', items: ['Driver', 'Input layer', 'Window server', 'Editor'], cycle: true }],
      focus: ['os', 'proc', 'card2', 'card3', 'sched', 'user', 'app3'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          a.ed.setFade(0.4);
          const z = ctx.tag('sleeping: waiting for input', a.ed, { cls: 'soft', dy: 3.0 });
          ctx.beat(0); ctx.caption('The driver hands the key to the kernel’s <b>input layer</b>');
          await a.os.pulse(1, 0.05);
          ctx.beat(1); await ctx.wait(400);
          ctx.beat(2); ctx.caption('The <b>window server</b> checks which window has focus: the editor');
          await ctx.send([a.os, a.ws], { color: PAL.p2, label: 'a', speed: 60, size: 0.6 });
          await a.ws.lift(0.4, 200);
          const f = ctx.tag('focus', a.app, { cls: 'accent', dy: 2.2 });
          await ctx.wait(600);
          ctx.beat(3); ctx.caption('The event is delivered, which <b>wakes</b> the sleeping editor');
          await ctx.send([a.ws, a.os, a.ed], { color: PAL.p2, label: 'a', speed: 60, size: 0.6 });
          z.remove(); await a.ed.fade(1, 300);
          await ctx.send([a.ed, a.sched], { color: pcolor(2), speed: 60 });
          ctx.caption('It joins the ready queue and quickly gets the CPU');
          await ctx.send([a.sched, a.cpu], { color: pcolor(2), speed: 60 });
          await a.ws.home(200); f.remove();
          await ctx.wait(500);
        }, 300);
      }
    },
    {
      label: 'On screen', icon: 'eye', title: 'Drawing the letter',
      body: ['The editor inserts “a” into its text and redraws the changed part of its window. The **window server** (compositor) combines all the windows into one picture.', 'The **graphics driver** hands that frame to the GPU, which shows it at the display’s next refresh.'],
      widget: [{ t: 'states', items: ['Editor redraws', 'Compositor', 'GPU driver', 'Display'], cycle: true }],
      focus: ['user', 'app3', 'proc', 'card2', 'card3', 'os', 'io', 'monitor'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          ctx.beat(0); ctx.caption('The editor adds <b>“a”</b> and redraws its window');
          await a.app.pulse(1, 0.08);
          await ctx.send([a.ed, a.ws], { color: pcolor(2), label: 'a', speed: 60, size: 0.6 });
          ctx.beat(1); ctx.caption('The <b>compositor</b> stacks every window into one picture');
          await ctx.all(a.ws.lift(0.4, 200), ...a.apps.map(x => x.pulse(1, 0.05)));
          ctx.beat(2); ctx.caption('The kernel’s <b>graphics driver</b> sends the frame to the GPU');
          await ctx.send([a.ws, a.os, a.monitor], { color: PAL.p4, label: 'frame', speed: 60, size: 0.65 });
          ctx.beat(3); ctx.caption('At the next refresh, the letter appears on the <b>display</b>');
          a.monitor.parts.setScreen('boot'); await a.monitor.pulse(1, 0.06);
          await ctx.wait(700); a.monitor.parts.setScreen('lines');
          await a.ws.home(200);
          await ctx.wait(400);
        }, 300);
      }
    },
    {
      label: 'The whole trip', icon: 'speed', title: 'The whole trip in a blink',
      body: ['Interrupt, driver, input layer, window server, a wake-up, a scheduling decision, a redraw, the compositor and the graphics driver: all for one letter.', 'It usually takes well under **50 ms**, roughly the time a display needs for three refreshes.'],
      widget: [{ t: 'stat', v: '< 50 ms', c: 'typical keypress-to-pixel time' }, { t: 'list', items: ['Keyboard interrupt', 'Driver → input layer', 'Window server picks the focused app', 'Editor wakes and redraws', 'Compositor + graphics driver → display'], cycle: true }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        await ctx.loop(async () => {
          const t = ctx.tag('0 ms', a.monitor, { cls: 'mono', dy: 2.4 });
          const t0 = performance.now();
          const stop = ctx.every(() => t.set(`${Math.min(48, Math.round((performance.now() - t0) / 120))} ms`));
          ctx.caption('One letter, every layer');
          ctx.beat(0); await a.kb.pulse(1, 0.08); await ctx.send([a.kb, a.cpu, a.os], { color: PAL.danger, speed: 45 });
          ctx.beat(1); await a.os.pulse(1, 0.05);
          ctx.beat(2); await ctx.send([a.os, a.ws], { color: PAL.p2, speed: 45 });
          ctx.beat(3); await ctx.send([a.ws, a.ed, a.app], { color: pcolor(2), speed: 45 });
          ctx.beat(4); await ctx.send([a.app, a.os, a.monitor], { color: PAL.p4, speed: 45 });
          a.monitor.parts.setScreen('boot'); stop(); t.set('≈ 40 ms'); t.cls('ok');
          ctx.caption('Under <b>50 ms</b> from finger to pixel');
          await ctx.wait(1400); a.monitor.parts.setScreen('lines'); t.remove();
        }, 300);
      }
    }
  ]
});

/* =========================================================
   4. Loading a web page
   ========================================================= */
const webPage = defineLesson({
  id: 'loading-a-web-page',
  title: 'Loading a Web Page',
  sub: 'Processes, sockets, memory and devices working together.',
  min: 7,
  learn: [['Why a browser is many processes', 1], ['How sockets turn into packets', 2], ['How the page is rendered', 3], ['Which parts of the OS took part', 4]],
  scene: b => {
    const c = computer(b, { extras: true });
    unhide(b, ['sec', 'shieldX']);
    const names: [string, string][] = [['browser', 'The browser’s main process: tabs, address bar, coordinates the others.'], ['renderer', 'One per site: parses HTML, runs JavaScript. Sandboxed.'], ['network', 'Owns the sockets and talks to the kernel’s network stack.']];
    names.forEach(([n, d], i) => { relabelCard(c.cards[i], n, pcolor(i)); c.cards[i].name = `Process: ${n}`; c.cards[i].desc = d; });
    const gpu = fourCards(b, c, 'GPU', pcolor(3), 'Turns drawing commands into pixels through the graphics driver.', false);
    b.add('netpad', M.platform(3.6, 3.4, { label: 'Network' }), { at: [11.6, 0, -3.6], name: 'Network device', desc: 'The network card (Wi-Fi or Ethernet).' });
    const nic = b.add('nic', M.chip('NIC', PAL.p1, { w: 1.7, d: 1.3 }), { at: [11.4, 0.32, -3.7], name: 'Network card', desc: 'Sends and receives packets, using DMA and interrupts.' });
    const server = b.add('server', serverTower('example.com'), { at: [11.2, 0, -8.6], name: 'Web server', desc: 'A computer on the internet that sends back the page.' });
    b.wire([[11.4, 0.1, -5.3], [11.2, 0.1, -7.6]], { r: 0.06, color: PAL.accentSoft });
    const sock = b.add('sock', labelBlock(1.6, 0.3, 0.8, PAL.p1, 'socket 7', { top: true, face: false, size: 0.24 }), { at: [1.9, 0.32, -2.7], name: 'Socket', desc: 'The kernel object the network process reads and writes: one end of a TCP connection.', hidden: true });
    return { ...c, gpu, nic, server, sock, br: c.cards[0], rd: c.cards[1], net: c.cards[2] };
  },
  steps: [
    {
      label: 'Processes', icon: 'copy', title: 'A browser is many processes',
      body: ['Modern browsers split the work into separate processes: one for the browser itself, one **renderer** per site, one for the **GPU**, one for the **network**.', 'Each runs in its own address space and the renderers are **sandboxed**. If a tab crashes, only that process dies; the rest carry on. That is OS isolation at work.'],
      widget: [{ t: 'chips', items: [['Browser', 'UI process', '#8CC9C0'], ['Renderer', 'one per site, sandboxed', '#F2C46D'], ['GPU', 'drawing', '#9DB3C9'], ['Network', 'sockets', '#EDE3D9']] }],
      focus: ['proc', 'card1', 'card2', 'card3', 'card4', 'os', 'sec', 'shieldX', 'user', 'app1'],
      async play(ctx, a) {
        await ctx.loop(async i => {
          ctx.caption('You type a web address. The <b>browser</b> process coordinates the others');
          await a.br.lift(0.5, 200);
          for (const k of [a.rd, a.net, a.gpu]) await ctx.send([a.br, a.os, k], { color: pcolor(0), speed: 70 });
          await a.br.home(200);
          if (i % 2 === 1) {
            ctx.caption('A bad page crashes the <b>renderer</b>…');
            a.rd.tint(PAL.danger);
            await ctx.all(shake(ctx, a.rd), stamp(ctx, a.rd, false, '✕ crashed', 1000, 3.0));
            ctx.caption('…the kernel cleans it up. The browser and the other tabs <b>keep running</b>');
            await a.rd.fade(0.2, 300);
            await ctx.all(a.br.pulse(1, 0.05), a.net.pulse(1, 0.05), a.gpu.pulse(1, 0.05));
            await ctx.wait(700);
            a.rd.tint(pcolor(1)); await popIn(a.rd, 350); a.rd.setFade(1);
          } else {
            ctx.caption('The renderer is <b>sandboxed</b>: it may not touch files or the network itself');
            await blocked(ctx, [a.rd, ctx.actor('sec')], { text: '✕ sandbox', speed: 60 });
          }
          await ctx.wait(400);
        }, 300);
      }
    },
    {
      label: 'Sockets', icon: 'globe', title: 'Sockets and packets',
      body: ['The network process opens a **socket** and connects to the server. Each `send()` is a system call; the kernel’s **TCP/IP stack** cuts the data into packets and the driver hands them to the network card by **DMA**.', 'The reply arrives as packets; the card raises an **interrupt**, the kernel reassembles the data and wakes the thread waiting in `recv()`.'],
      widget: [{ t: 'calls', items: [['socket(AF_INET, SOCK_STREAM)', 'fd 7'], ['connect(7, 93.184.216.34:443)', '0'], ['send(7, "GET /", …)', '512'], ['recv(7, buf, 65536)', '14231']] }],
      focus: ['proc', 'card3', 'os', 'sock', 'netpad', 'nic', 'server'],
      async play(ctx, a) {
        a.sock.show(true);
        await ctx.loop(async () => {
          ctx.beat(0); ctx.caption('The network process asks for a <b>socket</b>');
          await ctx.send([a.net, a.os], { color: pcolor(2), label: 'socket', speed: 60, size: 0.65 });
          await a.sock.pulse(2, 0.12);
          ctx.beat(1); ctx.caption('<b>connect()</b>: the kernel’s TCP stack says hello to the server');
          await ctx.send([a.sock, a.nic, a.server], { color: PAL.p1, label: 'SYN', speed: 55, size: 0.55 });
          await ctx.send([a.server, a.nic], { color: PAL.p1, label: 'ACK', speed: 55, size: 0.55 });
          ctx.beat(2); ctx.caption('<b>send(“GET /”)</b>: packets go out through the driver and the card');
          await ctx.send([a.net, a.os, a.sock], { color: pcolor(2), label: 'GET', speed: 60, size: 0.6 });
          await ctx.send([a.sock, a.nic, a.server], { color: PAL.p1, speed: 55 });
          ctx.beat(3); ctx.caption('<b>recv()</b>: the thread sleeps until the reply arrives…');
          await a.net.fade(0.4, 250);
          await a.server.pulse(1, 0.05);
          for (let k = 0; k < 3; k++) await ctx.send([a.server, a.nic], { color: PAL.p4, label: 'pkt', speed: 45, size: 0.5 });
          ctx.caption('…the card raises an <b>interrupt</b>, the kernel reassembles the page and wakes the thread');
          await irq(ctx, a, a.nic);
          await ctx.send([a.os, a.sock, a.net], { color: PAL.p4, label: 'HTML', speed: 55, size: 0.65 });
          await a.net.fade(1, 250);
          await ctx.wait(500);
        }, 300);
      }
    },
    {
      label: 'Rendering', icon: 'eye', title: 'Turning bytes into pixels',
      body: ['The renderer parses the HTML, allocates **memory** for the page, and runs its JavaScript on several **threads** that the scheduler spreads over the CPU cores.', 'It then sends drawing commands to the **GPU process**, which goes through the graphics driver to put the pixels on the **display**.'],
      widget: [{ t: 'states', items: ['Parse HTML', 'Allocate memory', 'Run JavaScript', 'Draw'], cycle: true }],
      focus: ['proc', 'card2', 'card4', 'os', 'cpu', 'sched', 'mem', 'ram', 'io', 'monitor'],
      async play(ctx, a) {
        const chips = a.ram.parts.chips as any[];
        await ctx.loop(async () => {
          chips.forEach(ch => ch.material.color.set(PAL.chip));
          ctx.beat(0); ctx.caption('The network process hands the HTML to the <b>renderer</b>, which parses it');
          await ctx.send([a.net, a.os, a.rd], { color: PAL.p4, label: 'HTML', speed: 60, size: 0.6 });
          await a.rd.pulse(1, 0.06);
          ctx.beat(1); ctx.caption('It asks the kernel for <b>memory</b> to hold the page');
          await ctx.send([a.rd, a.os, a.ram], { color: pcolor(1), label: 'mmap', speed: 60, size: 0.6 });
          [0, 1, 2].forEach(j => chips[j].material.color.set(pcolor(1)));
          ctx.beat(2); ctx.caption('JavaScript runs on <b>threads</b>, scheduled onto the CPU like everything else');
          for (let k = 0; k < 3; k++) { await ctx.send([a.rd, a.sched, a.cpu], { color: pcolor(1), label: `T${k + 1}`, speed: 70, size: 0.5 }); await ctx.tween(300, t => a.clock.parts.setFill(t)); a.clock.parts.setFill(0); }
          ctx.beat(3); ctx.caption('Drawing commands go to the <b>GPU process</b>, then the driver and the <b>display</b>');
          await ctx.send([a.rd, a.gpu], { color: pcolor(3), label: 'draw', speed: 60, size: 0.6 });
          a.monitor.parts.setScreen('off');
          await ctx.send([a.gpu, a.os, a.monitor], { color: pcolor(3), speed: 60 });
          a.monitor.parts.setScreen('lines'); await a.monitor.pulse(1, 0.06);
          await ctx.wait(800);
        }, 300);
      }
    },
    {
      label: 'Everything', icon: 'map', title: 'Every part of the course, in one page load',
      body: ['Processes and isolation, system calls, scheduling, threads, memory, interrupts, drivers and DMA, files for the cache and cookies, and the sandbox that keeps each site in its box.', 'Every module of this course was used along the way. Click any module below to revisit it.'],
      widget: [{ t: 'map' }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const steps: [string, Actor[]][] = [
          ['<b>Processes</b>: browser, renderer, network, GPU', [a.proc, a.br, a.rd, a.net, a.gpu]],
          ['<b>Scheduling</b>: their threads share the CPU', [a.sched, a.cpu, a.clock]],
          ['<b>Memory</b>: each process has its own address space', [a.mem, a.ram]],
          ['<b>I/O</b>: network card, disk cache, display', [a.io, a.nic, a.disk, a.monitor]],
          ['<b>Security</b>: the renderer runs in a sandbox', [ctx.actor('sec'), ctx.actor('shieldX')]],
          ['The <b>kernel</b> sits in the middle of every step', [a.os]]
        ];
        await ctx.loop(async i => {
          const [cap, list] = steps[i % steps.length];
          ctx.caption(cap);
          await flash(ctx, list, 1100);
        }, 150);
      }
    }
  ]
});

/* =========================================================
   5. Where to go next
   ========================================================= */
const nextSteps = defineLesson({
  id: 'where-to-go-next',
  title: 'Where to Go Next',
  sub: 'Books, projects and tools to keep learning.',
  min: 5,
  learn: [['Tools to watch your own OS at work', 1], ['Small projects that teach the most', 2], ['Books for going deeper', 3]],
  scene: b => {
    const c = computer(b, { extras: true });
    relabelCard(c.cards[0], 'shell', pcolor(0));
    c.cards[0].name = 'Process: your shell'; c.cards[0].desc = 'A tiny shell is a great first project: read a line, fork, exec, wait.';
    const child = fourCards(b, c, 'ls', PAL.p5, 'The child process your shell forks to run a command.');
    const lens = b.add('lens', lensModel(), { at: [-2.6, 0, -2.6], scale: 1.6, name: 'Watching the OS', desc: 'Tools such as top, strace and vmstat let you see the OS at work.' });
    return { ...c, child, lens, shell: c.cards[0] };
  },
  steps: [
    {
      label: 'Explore', icon: 'search', title: 'Look inside your own OS',
      body: ['Your own computer shows everything from this course if you know where to look. **Task Manager** or `top` lists processes and CPU use, `strace` prints every system call a program makes, and `vmstat` shows memory and swapping live.', 'Pick a program you use daily and watch it: how many system calls does `ls` make?'],
      widget: [{ t: 'code', code: '$ top                  # processes & CPU\n$ strace -c ls         # count system calls\n$ vmstat 1             # memory, swap, I/O\n$ cat /proc/<pid>/status # one process' }],
      focus: ['proc', 'card1', 'card2', 'card3', 'os', 'mem', 'ram', 'lens', 'cpu'],
      async play(ctx, a) {
        const looks: [string, Actor, V3][] = [
          ['<b>top</b>: which processes run, and how much CPU each one uses', a.proc, [-6.4, 0.4, 3.0]],
          ['<b>strace</b>: every system call crossing into the kernel', a.os, [0, 2.0, 0]],
          ['<b>vmstat</b>: free memory, swapping and I/O, every second', a.mem, [4.6, 0.6, 7.2]]
        ];
        await ctx.loop(async i => {
          const [cap, tgt, p] = looks[i % 3];
          ctx.caption(cap);
          await a.lens.moveTo([p[0] + 1.2, p[1] + 0.6, p[2] - 1.2], 900);
          await tgt.glow(1, 250);
          if (i % 3 === 1) for (const call of ['open', 'read', 'write']) await ctx.send([a.apps[2], a.os], { color: PAL.p2, label: call, speed: 45, size: 0.6 });
          else if (i % 3 === 0) await ctx.all(...a.cards.map(k => k.pulse(1, 0.05)));
          else await a.ram.pulse(2, 0.05);
          await ctx.wait(600);
          await tgt.glow(0, 250);
        }, 200);
      }
    },
    {
      label: 'Build', icon: 'code', title: 'Build something',
      body: ['Write a **tiny shell**: read a command, `fork()`, `exec()` it in the child, `wait()` in the parent. Fifty lines of C teach you more about processes than a chapter.', 'Then try a thread-safe queue, your own `malloc`, or add a system call to a teaching OS such as **xv6**. Nothing teaches like making it work yourself.'],
      widget: [{ t: 'code', code: 'while (read_line(cmd)) {\n  pid_t pid = fork();\n  if (pid == 0) execvp(cmd[0], cmd);\n  else waitpid(pid, NULL, 0);\n}' }, { t: 'list', items: ['Mini shell (fork, exec, pipes)', 'Thread-safe queue', 'malloc / free', 'xv6: add a system call'], cycle: true }],
      focus: ['proc', 'card1', 'card4', 'os', 'cpu', 'user', 'app3'],
      async play(ctx, a) {
        await ctx.loop(async i => {
          ctx.beat(0);
          ctx.caption('Your shell reads a command: <b>ls</b>');
          await a.shell.lift(0.5, 250);
          ctx.caption('<b>fork()</b>: the kernel makes a child process');
          await ctx.send([a.shell, a.os], { color: pcolor(0), label: 'fork', speed: 60, size: 0.65 });
          a.child.show(true); await popIn(a.child, 400);
          ctx.caption('<b>exec(“ls”)</b> in the child; the parent <b>waits</b>');
          await ctx.send([a.child, a.os, a.cpu], { color: PAL.p5, label: 'exec', speed: 60, size: 0.65 });
          const w = ctx.tag('wait()', a.shell, { cls: 'soft', dy: 3.0 });
          await ctx.send([a.child, a.os, a.apps[2]], { color: PAL.p5, label: 'out', speed: 60, size: 0.6 });
          ctx.caption('The child exits; the parent wakes up and prints the next prompt');
          await a.child.scaleTo(0.01, 350); a.child.show(false);
          await ctx.send([a.os, a.shell], { color: PAL.ok, label: 'exit 0', speed: 60, size: 0.6 });
          w.remove(); await a.shell.home(250);
          await ctx.wait(500); void i;
        }, 200);
      }
    },
    {
      label: 'Keep reading', icon: 'book', title: 'Keep reading',
      body: ['Classic books: *Operating Systems: Three Easy Pieces* (free online), *Operating System Concepts*, and *Modern Operating Systems*.', 'Then try the **Playground** and **Exercises** tabs to test yourself, and come back to any module on the map below.'],
      widget: [{ t: 'map' }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        a.showExtras();
        ctx.focus('all', 1200);
        const regions: [string, Actor[]][] = [
          ['Foundations: the <b>OS</b> in the middle of everything', [a.os]],
          ['Processes and threads', [a.proc, ...a.cards]],
          ['Scheduling', [a.sched, a.clock]],
          ['Memory', [a.mem, a.ram]],
          ['I/O and storage', [a.io, a.disk, a.monitor]],
          ['File systems', [ctx.actor('files')]],
          ['Protection and security', [ctx.actor('sec')]],
          ['Virtualization', [ctx.actor('vm')]]
        ];
        await ctx.loop(async i => {
          const [cap, list] = regions[i % regions.length];
          ctx.caption(cap);
          await flash(ctx, list, 900);
        }, 100);
      }
    }
  ]
});

export const together: Module = {
  id: 'together', n: '10', name: 'Putting It All Together', icon: 'puzzle',
  lessons: [runProgram, openFile, keypress, webPage, nextSteps]
};
