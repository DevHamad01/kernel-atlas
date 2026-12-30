/* =========================================================
   Module 06 · I/O & Storage
   ========================================================= */
import * as THREE from 'three';
import { defineLesson, type Module } from '@/platform/types';
import type { Actor, StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL } from '@/engine/materials';
import { box, terraces, bg, beats, until, spinPlatter, swingArm, diskSched, type BoxParts } from '../kits/iofs';

type BoxActor = Actor<BoxParts>;
const DARKTXT = '#1D2321';
/** frame colours for the buffering demos (strong, solid colours that read well on paper) */
const fcol = (f: number) => [PAL.p2, PAL.p4, PAL.p1, PAL.p6][f % 4];

/* =========================================================
   1. How devices talk
   ========================================================= */
const devicesTalk = defineLesson({
  id: 'how-devices-talk',
  title: 'How Devices Talk',
  sub: 'Controllers, registers, interrupts and DMA.',
  min: 7,
  learn: [
    ['What a device controller and its registers are', 1],
    ['How the CPU reaches those registers', 2],
    ['Programmed I/O, interrupt-driven I/O and DMA', 3],
    ['Why DMA leaves the CPU free', 4]
  ],
  scene: b => {
    const BZ = 1.3;
    const cpu = b.add('cpu', M.cpuChip({ size: 2.2 }), { at: [-6.6, 0, -2.6], name: 'CPU', desc: 'Runs your programs. It talks to a device by reading and writing the device’s registers.' });
    const app = b.add('app', M.appWindow('game', { title: 'your app', w: 1.4, h: 1.6 }), { at: [-6.6, 0, -6.0], name: 'Your app', desc: 'The program the CPU would rather be running than copying bytes.' });
    const dma = b.add('dma', M.chip('DMA', PAL.p4, { w: 1.9, d: 1.5 }), { at: [-1.0, 0, -2.6], name: 'DMA controller', desc: 'A helper chip that copies data between a device and RAM without the CPU.' });
    const ctrl = b.add('ctrl', M.platform(5.6, 3.0, { label: 'Disk controller' }), { at: [3.9, 0, -2.6], name: 'Device controller', desc: 'The small computer on every device. The CPU drives it through a few registers.' });
    const reg = (id: string, name: string, x: number, desc: string) => b.add(id, box('', PAL.paper, { w: 1.55, d: 1.2, h: 0.6, name, nameColor: DARKTXT }), { at: [x, 0.32, -2.8], name: `${name[0].toUpperCase() + name.slice(1)} register`, desc });
    const sts = reg('sts', 'status', 2.2, 'Tells the CPU how the device is doing: idle, busy, ready, error.');
    const cmd = reg('cmd', 'command', 3.9, 'The CPU writes an order here, e.g. “read block 7”.');
    const dat = reg('dat', 'data', 5.6, 'Data waiting to be picked up (or to be sent).');
    const disk = b.add('disk', M.hardDisk({ size: 0.6 }), { at: [8.6, 0, -2.6], name: 'Hard disk', desc: 'The device itself: slow and mechanical compared with the CPU.' });
    // bus + stubs
    b.deco(M.rail([-8.4, 0, BZ], [10.2, 0, BZ], { w: 0.5 }).obj);
    const bus = b.add('bus', { obj: M.block(0.01, 0.01, 0.01, PAL.slabTop) }, { at: [0, 0, BZ], name: 'System bus', desc: 'Shared wires that carry addresses, data and signals between the parts.' });
    b.tag('system bus', [8.6, 0.55, BZ + 0.1], { cls: 'soft' });
    const W = (x: number, z0: number, z1: number) => b.wire([[x, 0.08, z0], [x, 0.08, z1]], { r: 0.06, color: PAL.accentSoft });
    W(-6.6, -1.2, BZ); W(-1.0, -1.85, BZ); W(3.9, -1.1, BZ); W(2.0, 3.4, BZ);
    b.wire([[-6.6, 0.08, -3.9], [-6.6, 0.08, -5.9]], { r: 0.06, color: PAL.accentSoft });
    b.wire([[6.7, 0.08, -2.6], [7.6, 0.08, -2.6]], { r: 0.06, color: PAL.accentSoft });
    // RAM buffer
    const ram = b.add('ram', M.platform(5.8, 2.4, { label: 'RAM' }), { at: [2.0, 0, 4.6], name: 'Main memory (RAM)', desc: 'Where the data must end up so programs can use it.' });
    const mem = [0, 1, 2, 3].map(i => b.add(`m${i}`, box('', PAL.paper, { w: 1.0, d: 1.0, h: 0.42, name: `0x100${i}`, nameColor: DARKTXT }), { at: [0.35 + i * 1.1, 0.32, 4.45], name: `RAM byte 0x100${i}`, desc: 'One byte of the buffer the data is copied into.' }));
    // address map (memory-mapped I/O)
    const amap = M.gridTable([['address', 'goes to'], ['0x1000…', 'RAM'], ['0xFE00', 'status reg'], ['0xFE04', 'command reg'], ['0xFE08', 'data reg']], { header: true, cw: [2.0, 2.4], ch: 0.55, title: 'Address map' });
    const map = b.add('amap', amap, { at: [-1.2, 0, -7.2], name: 'Address map', desc: 'Some addresses lead to RAM, others to device registers. The hardware routes each access.' });
    const WORD = ['C', 'A', 'F', 'E'];
    const clearRam = () => mem.forEach(m => m.parts.set('', PAL.paper));
    b.onReset(() => {
      sts.parts.set('idle', PAL.paper); cmd.parts.set('—', PAL.paper); dat.parts.set('—', PAL.paper);
      clearRam(); for (let r = 1; r < 5; r++) amap.parts.mark(r, null);
      disk.parts.pivot.rotation.y = disk.parts.toAngle(0.5);
    });
    const busPt = (x: number): V3 => [x, 0.6, BZ];
    /** route from actor A to actor C along the bus */
    const via = (A: Actor, C: Actor): (V3 | Actor)[] => [A, busPt(A.obj.position.x), busPt(C.obj.position.x), C];
    /** the disk produces one byte into the data register */
    const deviceByte = async (ctx: StepCtx, ch: string, ms = 600) => {
      sts.parts.set('busy', PAL.warn);
      const stop = spinPlatter(ctx, disk, 0.014);
      await swingArm(ctx, disk, 0.25 + 0.17 * (ch.charCodeAt(0) % 4), ms);
      await ctx.send([disk, dat], { label: ch, color: PAL.p1, speed: 55, size: 0.5 });
      stop();
      dat.parts.set(ch); sts.parts.set('ready', PAL.ok);
    };
    return { cpu, app, dma, ctrl, sts, cmd, dat, disk, bus, ram, mem, map, amap, WORD, clearRam, via, busPt, deviceByte };
  },
  steps: [
    {
      label: 'Controllers', icon: 'drive', title: 'Every device has a controller',
      body: ['The CPU never touches a disk’s motors or a keyboard’s keys directly. Every device has a small **controller** chip that does the hands-on work.', 'The controller shows the CPU a few **registers**: a **command** register to give orders, a **status** register that says busy or ready, and a **data** register where the bytes pass through.'],
      widget: [{ t: 'table', head: ['Register', 'Purpose'], rows: [['Status', 'idle? busy? ready? error?'], ['Command', 'what to do: read / write'], ['Data', 'the bytes going in or out']] }],
      focus: ['cpu', 'ctrl', 'sts', 'cmd', 'dat', 'disk', 'bus'],
      async play(ctx, a) {
        await ctx.loop(async i => {
          const blk = 7 + (i % 3);
          ctx.caption(`The CPU writes <b>READ ${blk}</b> into the controller’s <b>command</b> register`);
          await ctx.send(a.via(a.cpu, a.cmd), { label: 'READ', color: PAL.p2, speed: 45, size: 0.7 });
          a.cmd.parts.set(`READ ${blk}`, PAL.p2);
          ctx.caption('The <b>status</b> register switches to <b>busy</b> while the disk does the work');
          await a.deviceByte(ctx, 'C', 1100);
          ctx.caption('The byte waits in the <b>data</b> register and status says <b>ready</b>');
          await ctx.wait(1100);
          ctx.caption('The CPU reads the data register. Request done');
          await ctx.send(a.via(a.dat, a.cpu), { label: 'C', color: PAL.p1, speed: 45, size: 0.55 });
          await a.cpu.pulse(1, 0.05);
          a.sts.parts.set('idle', PAL.paper); a.cmd.parts.set('—', PAL.paper); a.dat.parts.set('—', PAL.paper);
        }, 700);
      }
    },
    {
      label: 'Reaching registers', icon: 'target', title: 'Ports and memory-mapped I/O',
      body: ['How does the CPU name a register? Older designs use special **I/O port** instructions (`in` and `out` on x86).', 'Most hardware today uses **memory-mapped I/O**: each register gets an ordinary memory address. A normal load or store to that address reaches the device instead of RAM.'],
      widget: [
        { t: 'compare', a: ['Port I/O', 'Special in / out instructions with their own port numbers'], b: ['Memory-mapped I/O', 'Registers get addresses; ordinary loads and stores reach them'], hl: 'b' },
        { t: 'code', code: '; memory-mapped: plain moves\nmov [0xFE04], READ  ; command register\nmov eax, [0xFE00]   ; status register\nmov eax, [0x1000]   ; ordinary RAM' }
      ],
      focus: ['cpu', 'amap', 'sts', 'cmd', 'dat', 'ram', 'm0', 'm1', 'm2', 'm3', 'ctrl'],
      async play(ctx, a) {
        const acc: [string, number, BoxActor, string][] = [
          ['0xFE04', 3, a.cmd, 'Store to <b>0xFE04</b>: the address map sends it to the <b>command register</b>'],
          ['0xFE00', 2, a.sts, 'Load from <b>0xFE00</b>: that is the <b>status register</b>'],
          ['0x1000', 1, a.mem[0], 'Load from <b>0x1000</b>: just ordinary <b>RAM</b>']
        ];
        const cell = (r: number): V3 => { const p = a.amap.parts.cellPos(r, 0) as V3; return [-1.2 + p[0] + 0.9, 0.7, -7.2 + p[2]]; };
        await ctx.loop(async i => {
          const [addr, row, dst, cap] = acc[i % 3];
          ctx.caption(`Same kind of instruction, different address: <b>${addr}</b>`);
          await ctx.send([a.cpu, cell(row)], { label: addr.slice(-2), color: PAL.p2, speed: 55, size: 0.6 });
          a.amap.parts.mark(row, PAL.accentSoft);
          ctx.caption(cap);
          await ctx.send([cell(row), dst], { color: row === 1 ? PAL.p4 : PAL.p2, speed: 55 });
          await dst.pulse(1, 0.12);
          if (row === 3) a.cmd.parts.set('READ', PAL.p2);
          if (row === 2) await ctx.send(a.via(a.sts, a.cpu), { label: 'idle', color: PAL.paper, speed: 45, size: 0.6 });
          if (row === 1) { a.mem[0].parts.set('C', PAL.p1); await ctx.send([a.mem[0], a.busPt(2), a.busPt(-6.6), a.cpu], { label: 'C', color: PAL.p1, speed: 45, size: 0.5 }); }
          await ctx.wait(500);
          a.amap.parts.mark(row, null);
        }, 300);
      }
    },
    {
      label: 'Three styles', icon: 'swap', title: 'Programmed I/O, interrupts, DMA',
      body: ['With **programmed I/O** the CPU asks “ready yet?” again and again, then copies every byte itself. It can do nothing else meanwhile.', 'With **interrupt-driven I/O** the CPU runs your app and the device taps it on the shoulder for each byte. With **DMA**, a helper copies the whole block into RAM and interrupts just once at the end.'],
      widget: [{ t: 'states', items: ['Programmed I/O', 'Interrupt-driven', 'DMA'], cycle: true }],
      focus: ['cpu', 'app', 'dma', 'ctrl', 'sts', 'cmd', 'dat', 'disk', 'ram', 'm0', 'm1', 'm2', 'm3'],
      async play(ctx, a) {
        const beat = beats(ctx);
        const meter = ctx.tag('', [-10.6, 0.8, 0.4], { cls: 'big' });
        await ctx.loop(async i => {
          const k = i % 3;
          beat(k); a.clearRam();
          if (k === 0) {
            meter.set('CPU: 100% busy copying');
            await a.app.fade(0.3, 300);
            for (let j = 0; j < 4; j++) {
              const ch = a.WORD[j];
              ctx.caption('<b>Programmed I/O</b>: the CPU keeps asking “ready yet?”');
              let done = false;
              const dev = a.deviceByte(ctx, ch, 500).then(() => { done = true; }).catch(() => {});
              do {
                await ctx.send(a.via(a.cpu, a.sts), { color: PAL.danger, label: '?', speed: 22, size: 0.4 });
                await ctx.send(a.via(a.sts, a.cpu), { color: PAL.paper, label: done ? 'ok' : 'no', speed: 22, size: 0.4 });
              } while (!done);
              await dev;
              ctx.caption(`Ready! The CPU copies byte <b>${ch}</b> into RAM by itself`);
              await ctx.send(a.via(a.dat, a.cpu), { label: ch, color: PAL.p1, speed: 22, size: 0.5 });
              await ctx.send(a.via(a.cpu, a.mem[j]), { label: ch, color: PAL.p1, speed: 22, size: 0.5 });
              a.mem[j].parts.set(ch, PAL.p1);
            }
            await a.app.fade(1, 300);
          } else if (k === 1) {
            meter.set('CPU: runs the app between bytes');
            let copying = false;
            const work = bg(ctx, async () => { if (copying) return ctx.wait(80); await ctx.send([a.app, a.cpu], { color: PAL.p5, speed: 30, size: 0.3 }); });
            for (let j = 0; j < 4; j++) {
              const ch = a.WORD[j];
              ctx.caption('<b>Interrupt-driven</b>: the CPU runs your app while the disk works');
              await a.deviceByte(ctx, ch, 700);
              copying = true;
              ctx.caption(`The controller raises an <b>interrupt</b>: byte ${ch} is ready`);
              await ctx.send(a.via(a.ctrl, a.cpu), { label: 'IRQ', color: PAL.danger, speed: 22, size: 0.6 });
              ctx.caption('The CPU pauses the app just long enough to copy one byte');
              await ctx.send(a.via(a.dat, a.cpu), { label: ch, color: PAL.p1, speed: 22, size: 0.5 });
              await ctx.send(a.via(a.cpu, a.mem[j]), { label: ch, color: PAL.p1, speed: 22, size: 0.5 });
              a.mem[j].parts.set(ch, PAL.p1);
              copying = false;
            }
            work.stop();
          } else {
            meter.set('CPU: free almost all the time');
            ctx.caption('<b>DMA</b>: the CPU gives one order to the DMA controller');
            await ctx.send(a.via(a.cpu, a.dma), { label: '×4', color: PAL.p4, speed: 30, size: 0.6 });
            const work = bg(ctx, () => ctx.send([a.app, a.cpu], { color: PAL.p5, speed: 30, size: 0.3 }));
            for (let j = 0; j < 4; j++) {
              const ch = a.WORD[j];
              ctx.caption('The DMA controller moves each byte <b>straight into RAM</b>. The CPU keeps running the app');
              await a.deviceByte(ctx, ch, 500);
              await ctx.send([a.dat, a.busPt(5.6), a.busPt(-1.0), a.dma], { label: ch, color: PAL.p1, speed: 22, size: 0.5 });
              await ctx.send([a.dma, a.busPt(-1.0), a.busPt(a.mem[j].obj.position.x), a.mem[j]], { label: ch, color: PAL.p1, speed: 22, size: 0.5 });
              a.mem[j].parts.set(ch, PAL.p1);
            }
            ctx.caption('Only <b>one interrupt</b>, at the very end: “all 4 bytes are in RAM”');
            await ctx.send(a.via(a.dma, a.cpu), { label: 'IRQ', color: PAL.danger, speed: 30, size: 0.6 });
            await a.cpu.pulse(1, 0.05);
            work.stop();
          }
          await ctx.wait(1300);
        }, 300);
      }
    },
    {
      label: 'DMA', icon: 'bolt', title: 'Direct memory access',
      body: ['The driver tells the DMA engine three things: **where** the data should go in RAM, **how much** to copy, and which device to copy from. Then the CPU goes back to running programs.', 'The data streams into RAM on its own, and a single interrupt says “done”. Disks, network cards and GPUs all rely on DMA.'],
      widget: [{ t: 'list', items: ['Driver programs the DMA: RAM address and length', 'CPU goes back to running programs', 'Device data is copied straight into RAM', 'One interrupt: transfer complete'], cycle: true }],
      focus: ['cpu', 'app', 'dma', 'ctrl', 'dat', 'disk', 'ram', 'm0', 'm1', 'm2', 'm3'],
      async play(ctx, a) {
        const beat = beats(ctx);
        await ctx.loop(async () => {
          a.clearRam();
          beat(0); ctx.caption('1 · The driver programs the DMA: <b>copy 4 bytes</b> from the disk <b>to RAM 0x1000</b>');
          await ctx.send(a.via(a.cpu, a.dma), { label: 'go', color: PAL.p4, speed: 40, size: 0.6 });
          const note = ctx.tag('to 0x1000 · 4 bytes', a.dma, { cls: 'mono', dy: 1.0 });
          await a.dma.pulse(1, 0.08);
          beat(1); ctx.caption('2 · The CPU goes straight back to <b>your app</b>');
          const work = bg(ctx, () => ctx.send([a.app, a.cpu], { color: PAL.p5, speed: 30, size: 0.3 }));
          await ctx.wait(1400);
          beat(2);
          for (let j = 0; j < 4; j++) {
            const ch = a.WORD[j];
            ctx.caption(`3 · Byte ${j + 1} of 4 flows <b>disk → DMA → RAM</b>, no CPU involved`);
            await a.deviceByte(ctx, ch, 350);
            await ctx.send([a.dat, a.busPt(5.6), a.busPt(-1.0), a.dma, a.busPt(-1.0), a.busPt(a.mem[j].obj.position.x), a.mem[j]], { label: ch, color: PAL.p1, speed: 20, size: 0.5 });
            a.mem[j].parts.set(ch, PAL.p1);
            note.set(`to 0x100${j + 1} · ${3 - j} left`);
          }
          beat(3); ctx.caption('4 · One <b>interrupt</b>: transfer complete. The data is already in RAM');
          await ctx.send(a.via(a.dma, a.cpu), { label: 'IRQ', color: PAL.danger, speed: 30, size: 0.6 });
          await a.cpu.pulse(2, 0.05);
          work.stop();
          note.remove();
          await ctx.wait(1500);
        }, 300);
      }
    }
  ]
});

/* =========================================================
   2. Device drivers
   ========================================================= */
const drivers = defineLesson({
  id: 'device-drivers',
  title: 'Device Drivers',
  sub: 'Translators between the kernel and the hardware.',
  min: 6,
  learn: [
    ['What a driver translates, and why the kernel needs one per device', 1],
    ['Block, character and network devices', 2],
    ['Why a buggy driver can crash the whole system', 3]
  ],
  scene: b => {
    const T = terraces(b, [
      { id: 'apps', label: 'Apps (user mode)', desc: 'Programs. They only make generic requests like read() and write().' },
      { id: 'kern', label: 'Kernel: generic I/O', color: PAL.accent2, desc: 'Device-independent code: the block layer, the input layer and the network stack.' },
      { id: 'drv', label: 'Device drivers (kernel mode)', color: PAL.p4, desc: 'One driver per kind of hardware. Each one knows its device’s registers and commands.' },
      { id: 'hw', label: 'Hardware', color: '#6F7C78', desc: 'The devices themselves, each with its own controller.' }
    ], { w: 14, d: 3.0, rise: 1.3, run: 4.0, at: [0, 0, 6] });
    const on = T.on;
    const app = (id: string, icon: M.AppIcon, title: string, x: number, desc: string) => b.add(id, M.appWindow(icon, { title, w: 1.3, h: 1.45 }), { at: on('apps', x, 0.2), name: title, desc });
    const editor = app('editor', 'doc', 'editor', -3.2, 'Reads and saves files: block-device requests.');
    const term = app('term', 'term', 'terminal', 0.8, 'Reads key presses: a character-device stream.');
    const browser = app('browser', 'globe', 'browser', 3.6, 'Sends and receives packets: network-device traffic.');
    const K = (id: string, label: string, x: number, w: number, desc: string) => b.add(id, box(label, PAL.paper, { w, d: 1.5, h: 0.45 }), { at: on('kern', x), name: label, desc });
    const blk = K('blk', 'block layer', -3.2, 4.8, 'Generic code for every storage device: “read block 7”.');
    const inp = K('inp', 'input layer', 1.6, 2.4, 'Generic code for keyboards, mice and touchpads.');
    const net = K('net', 'network stack', 4.8, 2.4, 'TCP/IP: turns data into packets and back.');
    const D = (id: string, label: string, x: number, desc: string) => b.add(id, box(label, PAL.paper, { w: 2.5, d: 1.5, h: 0.5 }), { at: on('drv', x), name: `${label} driver`, desc });
    const sata = D('sata', 'SATA', -4.8, 'Speaks the ATA command set used by hard disks.');
    const nvme = D('nvme', 'NVMe', -1.6, 'Speaks NVMe: command queues in memory plus a “doorbell” register.');
    const usb = D('usb', 'USB HID', 1.6, 'Decodes keyboard reports into key codes.');
    const wifi = D('wifi', 'Wi-Fi', 4.8, 'Drives the wireless network chip: packets in and out.');
    const hdd = b.add('hdd', M.hardDisk({ size: 0.5 }), { at: on('hw', -4.8), name: 'Hard disk (SATA)', desc: 'Spinning disk. Wants ATA commands.' });
    const ssd = b.add('ssd', M.ssd(), { at: on('hw', -1.6), scale: 0.72, name: 'SSD (NVMe)', desc: 'Flash drive. Wants NVMe commands: a totally different language.' });
    const kb = b.add('kb', M.keyboard(), { at: on('hw', 1.6), scale: 0.95, name: 'USB keyboard', desc: 'Sends a small report every time a key changes.' });
    const nic = b.add('nic', M.chip('Wi-Fi', PAL.p1, { w: 1.8, d: 1.3 }), { at: on('hw', 4.8), name: 'Wi-Fi chip', desc: 'Network device: sends and receives packets.' });
    const boxes = [blk, inp, net, sata, nvme, usb, wifi];
    b.onReset(() => {
      boxes.forEach(x => x.parts.set(null, PAL.paper));
      [T.layers.get('kern')!, T.layers.get('drv')!].forEach((l, i) => l.tint(i ? PAL.p4 : PAL.accent2));
      hdd.parts.pivot.rotation.y = hdd.parts.toAngle(0.5);
    });
    return { T, editor, term, browser, blk, inp, net, sata, nvme, usb, wifi, hdd, ssd, kb, nic };
  },
  steps: [
    {
      label: 'What they do', icon: 'code', title: 'Speaking the device’s language',
      body: ['Every disk, keyboard and network chip has its own commands. A **driver** is the piece of kernel code that knows one family of hardware: which registers to poke, and in what order.', 'Above the drivers, the kernel speaks one generic language (“read block 7”). The driver **translates** it into the device’s own commands. Drivers are the largest part of most kernels.'],
      widget: [{ t: 'calls', items: [['read block 7 (HDD)', 'SATA: READ DMA, sector 56'], ['read block 7 (SSD)', 'NVMe: opcode 02, LBA 56']] }, { t: 'stat', v: '~70%', c: 'of the Linux kernel source code is drivers' }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const beat = beats(ctx);
        await ctx.loop(async i => {
          const isHdd = i % 2 === 0;
          const drv = isHdd ? a.sata : a.nvme, dev = isHdd ? a.hdd : a.ssd;
          beat(i % 2);
          ctx.caption(`The editor asks for <b>block 7</b> of a file on the ${isHdd ? 'hard disk' : 'SSD'}. It does not care which`);
          await ctx.send([a.editor, a.blk], { label: 'read 7', color: PAL.p2, speed: 45, size: 0.75 });
          ctx.caption(`The block layer passes the same generic request to the <b>${isHdd ? 'SATA' : 'NVMe'} driver</b>`);
          await ctx.send([a.blk, drv], { label: 'read 7', color: PAL.p2, speed: 45, size: 0.75 });
          await drv.pulse(1, 0.06);
          const t = ctx.tag(isHdd ? 'READ DMA · sector 56 · count 8' : 'opcode 0x02 · LBA 56 · ring doorbell', drv, { cls: 'mono', dy: 1.1 });
          ctx.caption(isHdd ? 'The driver <b>translates</b> it into ATA commands for this disk' : 'The driver <b>translates</b> it into an NVMe command for this SSD');
          await ctx.wait(1200);
          await ctx.send([drv, dev], { label: isHdd ? 'ATA' : 'NVMe', color: PAL.p4, speed: 45, size: 0.75 });
          if (isHdd) {
            const stop = spinPlatter(ctx, a.hdd, 0.012);
            await swingArm(ctx, a.hdd, 0.2 + (i % 3) * 0.3, 700);
            await ctx.wait(400); stop();
          } else await a.ssd.pulse(2, 0.05);
          ctx.caption('The data comes back up, and the editor never knew which device it was');
          await ctx.send([dev, drv, a.blk, a.editor], { label: '4 KB', color: PAL.p1, speed: 40, size: 0.7 });
          t.remove();
        }, 500);
      }
    },
    {
      label: 'Classes', icon: 'list', title: 'Block, character, network',
      body: ['**Block** devices (disks, SSDs) store fixed-size blocks you can read in any order. **Character** devices (keyboards, serial ports) are a stream of bytes, one after another. **Network** devices send and receive **packets**.', 'Each class has its own generic kernel interface, so a new driver only has to fill in that one shape.'],
      widget: [{ t: 'chips', items: [['Block', '/dev/nvme0n1', '#B9AEA6'], ['Character', '/dev/tty1', '#E9B949'], ['Network', 'eth0, wlan0', '#5E9A5B'], ['Other', 'GPU, sound, USB', '#7FA3C9']] }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        await ctx.loop(async i => {
          const k = i % 3;
          if (k === 0) {
            ctx.caption('<b>Block device</b>: whole 4 KB blocks, in any order: block 912, then block 7');
            await a.nvme.glow(1, 200);
            await ctx.send([a.ssd, a.nvme, a.blk, a.editor], { label: '912', color: PAL.p3, speed: 40, size: 0.8 });
            await ctx.send([a.ssd, a.nvme, a.blk, a.editor], { label: '7', color: PAL.p3, speed: 40, size: 0.8 });
            await a.nvme.glow(0, 200);
          } else if (k === 1) {
            ctx.caption('<b>Character device</b>: a stream of bytes, one at a time: <b>l</b>, <b>s</b>, <b>⏎</b>');
            await a.usb.glow(1, 200);
            for (const ch of ['l', 's', '⏎']) {
              await a.kb.pulse(1, 0.06);
              await ctx.send([a.kb, a.usb, a.inp, a.term], { label: ch, color: PAL.p2, speed: 32, size: 0.5 });
            }
            await a.usb.glow(0, 200);
          } else {
            ctx.caption('<b>Network device</b>: packets arrive whenever the network sends them');
            await a.wifi.glow(1, 200);
            for (let p = 0; p < 3; p++) { void ctx.send([a.nic, a.wifi, a.net, a.browser], { label: 'pkt', color: PAL.ok, speed: 40, size: 0.6 }).catch(() => {}); await ctx.wait(450); }
            await ctx.wait(1800);
            await a.wifi.glow(0, 200);
          }
        }, 500);
      }
    },
    {
      label: 'Risk', icon: 'warn', title: 'Why drivers can crash systems',
      body: ['Drivers run in **kernel mode**, with full access to all memory. A single bug in one driver can overwrite anything and take down the whole machine: the blue screen or kernel panic.', 'That is why vendors sign and test drivers, and why some systems run drivers as ordinary **user-space** processes that can simply be restarted.'],
      widget: [{ t: 'compare', a: ['Kernel driver', 'Fast, but a bug can crash everything'], b: ['User-space driver', 'Isolated and restartable, but slower'], hl: 'a' }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const kern = a.T.layers.get('kern')!, drv = a.T.layers.get('drv')!;
        await ctx.loop(async i => {
          let on = true;
          const traffic = bg(ctx, async () => { if (!on) return ctx.wait(100); await ctx.send([a.editor, a.blk, a.nvme], { color: PAL.p2, speed: 40, size: 0.32 }); });
          if (i % 2 === 0) {
            ctx.caption('Everything is running. Then the <b>Wi-Fi driver</b> hits a bug…');
            await ctx.wait(1400);
            a.wifi.parts.set('Wi-Fi ✗', PAL.danger);
            await a.wifi.pulse(2, 0.08);
            ctx.caption('It runs in kernel mode, so its bad writes land on <b>other kernel code</b>');
            await ctx.all(ctx.send([a.wifi, a.net], { color: PAL.danger, speed: 40, size: 0.4 }), ctx.send([a.wifi, a.blk], { color: PAL.danger, speed: 40, size: 0.4 }), ctx.send([a.wifi, a.nvme], { color: PAL.danger, speed: 40, size: 0.4 }));
            on = false;
            [a.blk, a.inp, a.net, a.sata, a.nvme, a.usb].forEach(x => x.parts.set(null, PAL.danger));
            kern.tint(PAL.danger); drv.tint(PAL.danger);
            ctx.caption('<b>Kernel panic</b>: the whole system stops, every app with it');
            await ctx.all(a.editor.fade(0.25), a.term.fade(0.25), a.browser.fade(0.25));
            await ctx.wait(2600);
            [a.blk, a.inp, a.net, a.sata, a.nvme, a.usb, a.wifi].forEach(x => x.parts.set(null, PAL.paper));
            a.wifi.parts.set('Wi-Fi', PAL.paper);
            kern.tint(PAL.accent2); drv.tint(PAL.p4);
            await ctx.all(a.editor.fade(1), a.term.fade(1), a.browser.fade(1));
          } else {
            ctx.caption('Now run the Wi-Fi driver as a <b>user-space process</b> instead');
            const up = a.T.on('apps', 6.0, 0.2);
            await a.wifi.hop(up, 900, 1.2);
            await ctx.wait(700);
            ctx.caption('Same bug. But it can only damage <b>its own memory</b>…');
            a.wifi.parts.set('Wi-Fi ✗', PAL.danger);
            await a.wifi.pulse(2, 0.08);
            await a.wifi.fade(0.2, 500);
            ctx.caption('…so only the driver dies. The kernel <b>restarts</b> it, and the other apps never notice');
            await ctx.wait(1500);
            a.wifi.parts.set('Wi-Fi', PAL.paper);
            await a.wifi.fade(1, 500);
            await ctx.send([a.nic, a.wifi, a.net, a.browser], { label: 'pkt', color: PAL.ok, speed: 40, size: 0.6 });
            await ctx.wait(600);
            await a.wifi.home(700);
          }
          traffic.stop();
          await ctx.wait(400);
        }, 500);
      }
    }
  ]
});

/* =========================================================
   3. Disks & SSDs
   ========================================================= */
const disksSsds = defineLesson({
  id: 'disks-and-ssds',
  title: 'Disks & SSDs',
  sub: 'Spinning platters versus flash cells.',
  min: 7,
  learn: [
    ['Seek, rotation and transfer: why hard disks are slow', 1],
    ['How SSDs read, write and erase flash', 2],
    ['The storage hierarchy and its huge speed gaps', 3]
  ],
  scene: b => {
    const S = 1.35, R = 1.45 * S;
    const hdd = b.add('hdd', M.hardDisk({ size: S }), { at: [-6.6, 0, -1.6], name: 'Hard disk drive', desc: 'Magnetic platters spin at 7200 rpm; an arm moves the read/write head across the tracks.' });
    const rr = (r01: number) => (0.32 + 0.6 * r01) * R;
    const sector = M.block(0.42, 0.05, 0.26, PAL.danger, [0, 0, 0], { r: 0.02, edges: false });
    sector.position.set(rr(0.7), 0.04, 0);
    hdd.parts.platter.add(sector);
    const ram = b.add('ram', M.ramStick({ len: 3.0, chips: 5 }), { at: [-1.4, 0, 4.0], name: 'RAM', desc: 'Where the data goes after it is read.' });
    // SSD board
    const board = b.add('ssdBoard', M.platform(8.0, 6.0, { label: 'SSD' }), { at: [4.6, 0, -1.4], name: 'Solid-state drive', desc: 'Flash memory chips plus a controller. No moving parts.' });
    const ftl = b.add('ftl', box('LBA 7 → A0', PAL.chip, { w: 2.0, d: 1.6, h: 0.4, name: 'controller' }), { at: [2.0, 0.32, -1.4], name: 'SSD controller (FTL)', desc: 'Keeps a map from block numbers (LBAs) to the flash pages that hold them right now.' });
    const page = (row: 'A' | 'B', i: number) => b.add(`${row}${i}`, box('', PAL.paper, { w: 0.78, d: 1.0, h: 0.36, name: `${row}${i}`, nameColor: DARKTXT }), { at: [4.0 + i * 0.88, 0.32, row === 'A' ? -2.9 : 0.1], name: `Flash page ${row}${i}`, desc: `Part of erase block ${row}. A page can be written once; then the whole block must be erased.` });
    const A = [0, 1, 2, 3, 4, 5].map(i => page('A', i)), B = [0, 1, 2, 3, 4, 5].map(i => page('B', i));
    const tagA = b.tag('erase block A', [1.6, 0.4, -2.6], { cls: 'soft', parent: board });
    const tagB = b.tag('erase block B', [1.6, 0.4, 0.45], { cls: 'soft', parent: board });
    // hierarchy staircase
    const levels: [string, number, number, string, string][] = [
      ['Registers', 1.1, 0.5, PAL.accent, 'Inside the CPU. About 1 ns.'],
      ['Cache', 1.7, 0.85, PAL.accent2, 'On the CPU chip. A few ns.'],
      ['RAM', 2.3, 1.2, PAL.p4, 'Main memory. About 100 ns.'],
      ['SSD', 2.9, 1.55, '#9AA5A0', 'Flash storage. About 100 µs.'],
      ['Hard disk', 3.5, 1.9, '#7B8581', 'Spinning disk. About 10 ms.']
    ];
    let x = -9.6;
    const lv = levels.map(([n, w, h, col, desc], i) => {
      const g = new THREE.Group();
      g.add(M.block(w, h, 2.0, col, [0, 0, 0], { r: 0.08 }));
      const t = M.faceText(n, 1, 'z', { size: 34, weight: 700, color: '#FFFFFF', height: 0.24 });
      t.position.set(0, h / 2, 1.004); g.add(t);
      const a = b.add('lv' + i, { obj: g }, { at: [x + w / 2, 0, 10.6], name: n, desc, hidden: true });
      x += w + 0.35;
      return a;
    });
    const reset = () => {
      A.forEach(p => p.parts.set('', PAL.paper)); B.forEach(p => p.parts.set('', PAL.paper));
      ftl.parts.set('LBA 7 → A0');
      hdd.parts.pivot.rotation.y = hdd.parts.toAngle(0.2);
      tagA.set('erase block A'); tagB.set('erase block B');
    };
    b.onReset(reset);
    return { hdd, sector, rr, ram, board, ftl, A, B, tagA, tagB, lv };
  },
  steps: [
    {
      label: 'Hard disks', icon: 'clock', title: 'Spinning platters',
      body: ['A **hard disk** stores bits magnetically on spinning **platters**. To read, the arm first swings to the right ring of data, the **track**: that is the **seek**.', 'Then it waits for the right **sector** to spin around under the head (**rotation**), and only then reads it (**transfer**). These mechanical waits cost milliseconds: millions of CPU instructions.'],
      widget: [{ t: 'states', items: ['Seek', 'Rotate', 'Transfer'], cycle: true }, { t: 'table', head: ['Delay', 'Typical'], rows: [['Seek (arm moves)', '4–9 ms'], ['Rotation (7200 rpm)', '~4 ms'], ['Transfer 4 KB', '~0.03 ms']] }],
      focus: ['hdd', 'ram'],
      async play(ctx, a) {
        const beat = beats(ctx);
        spinPlatter(ctx, a.hdd, 0.0045);
        const head = a.hdd.parts.head as THREE.Object3D;
        const hp = new THREE.Vector3(), sp = new THREE.Vector3();
        await ctx.loop(async i => {
          const r01 = [0.75, 0.25, 0.5][i % 3];
          a.sector.position.x = a.rr(r01);
          const t = ctx.tag('', a.hdd, { cls: 'big', dy: 2.0 });
          beat(0); ctx.caption('<b>Seek</b>: the arm swings to the track that holds the red sector');
          t.set('seek ≈ 6 ms');
          await swingArm(ctx, a.hdd, r01, 1100);
          beat(1); ctx.caption('<b>Rotate</b>: now wait for the red sector to spin round under the head');
          t.set('seek 6 ms + rotate ≈ 4 ms');
          await until(ctx, () => { head.getWorldPosition(hp); a.sector.getWorldPosition(sp); return Math.hypot(hp.x - sp.x, hp.z - sp.z) < 0.32; });
          beat(2); ctx.caption('<b>Transfer</b>: the sector passes under the head and is read in a flash');
          t.set('≈ 10 ms total');
          await ctx.send([a.hdd.parts.head.getWorldPosition(new THREE.Vector3()).toArray() as V3, a.ram], { label: '4 KB', color: PAL.p1, speed: 60, size: 0.6 });
          await a.ram.pulse(1, 0.05);
          await ctx.wait(1300);
          t.remove();
        }, 300);
      }
    },
    {
      label: 'SSDs', icon: 'bolt', title: 'Flash storage',
      body: ['An **SSD** stores bits in **flash** memory chips, with no moving parts. Any block can be read in about 100 µs, wherever it is.', 'The catch: a flash page cannot be overwritten in place. New data goes to a fresh page, the old copy is marked stale, and later a whole **erase block** is wiped at once. The controller spreads erases evenly (**wear levelling**) because each block survives only a few thousand.'],
      widget: [{ t: 'compare', a: ['HDD', 'Cheap per TB, slow random access, moving parts'], b: ['SSD', 'Fast and silent, but pages wear out with erases'], hl: 'b' }],
      focus: ['ssdBoard', 'ftl', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'B0', 'B1', 'B2', 'B3', 'B4', 'B5', 'ram'],
      async play(ctx, a) {
        let erases = 0;
        await ctx.loop(async () => {
          a.A.forEach(p => p.parts.set('', PAL.paper)); a.B.forEach(p => p.parts.set('', PAL.paper));
          a.A[0].parts.set('7 v1', PAL.p2); a.A[1].parts.set('3', PAL.p4);
          a.ftl.parts.set('LBA 7 → A0');
          ctx.caption('<b>Reading</b> is quick: no arm, no spinning, just look up the page');
          await ctx.send([a.ftl, a.A[0]], { color: PAL.accent2, speed: 45 });
          await ctx.send([a.A[0], a.ram], { label: '7', color: PAL.p2, speed: 45, size: 0.55 });
          for (let v = 2; v <= 5; v++) {
            const tgt = a.A[v], old = a.A[v === 2 ? 0 : v - 1];
            ctx.caption(`Save block 7 again (version ${v}). Flash <b>cannot overwrite</b> a page, so it goes to a fresh one`);
            await ctx.send([a.ram, a.ftl, tgt], { label: 'v' + v, color: PAL.p2, speed: 40, size: 0.5 });
            tgt.parts.set(`7 v${v}`, PAL.p2);
            old.parts.set('stale', PAL.line);
            a.ftl.parts.set(`LBA 7 → A${v}`);
            await ctx.wait(500);
          }
          ctx.caption('Block A is full, mostly of stale pages. <b>Garbage collection</b> copies the live pages to block B…');
          await ctx.send([a.A[1], a.B[0]], { label: '3', color: PAL.p4, speed: 45, size: 0.5 });
          a.B[0].parts.set('3', PAL.p4);
          await ctx.send([a.A[5], a.B[1]], { label: '7', color: PAL.p2, speed: 45, size: 0.5 });
          a.B[1].parts.set('7 v5', PAL.p2);
          a.ftl.parts.set('LBA 7 → B1');
          ctx.caption('…then <b>erases all of block A at once</b>. Every erase wears the flash a little');
          await ctx.all(...a.A.map(p => p.pulse(1, 0.12)));
          a.A.forEach(p => p.parts.set('', PAL.paper));
          erases++;
          a.tagA.set(`erase block A · erased ${erases}×`);
          await ctx.wait(1800);
        }, 400);
      }
    },
    {
      label: 'The gap', icon: 'stack', title: 'The storage hierarchy',
      body: ['Each level down is bigger, cheaper and much slower. If one register access took **1 second**, a RAM access would take about **2 minutes**, an SSD read about **a day**, and a hard-disk read about **4 months**.', 'That is why the OS keeps caches at every step: good OS design is mostly about not waiting on the slow levels.'],
      widget: [{ t: 'layers', rows: [['Registers & cache', ['~1 ns']], ['RAM', ['~100 ns'], true], ['SSD', ['~100 µs']], ['Hard disk', ['~10 ms']]] }],
      focus: ['lv0', 'lv1', 'lv2', 'lv3', 'lv4'],
      async play(ctx, a) {
        // the staircase only exists in this step, so the other steps stay uncluttered
        a.lv.forEach(l => l.show(true));
        ctx.focus(['lv0', 'lv1', 'lv2', 'lv3', 'lv4'], 1000);
        const human = ['1 second', 'a few seconds', '≈ 2 minutes', '≈ 1 day', '≈ 4 months'];
        const real = ['~1 ns', '~4 ns', '~100 ns', '~100 µs', '~10 ms'];
        const waits = [500, 650, 900, 1400, 2200];
        await ctx.loop(async () => {
          const tags: ReturnType<StepCtx['tag']>[] = [];
          for (let i = 0; i < 5; i++) {
            const lv = a.lv[i];
            ctx.caption(`<b>${lv.name}</b>: ${real[i]}. Scaled so a register takes 1 s, that is <b>${human[i]}</b>`);
            await lv.glow(1, 200);
            await lv.pulse(1, 0.05);
            tags.push(ctx.tag(`${real[i]} · “${human[i]}”`, lv, { cls: i < 3 ? '' : 'bad', dy: lv.top()[1] + 0.6 }));
            await ctx.wait(waits[i]);
            await lv.glow(0, 200);
          }
          await ctx.wait(2200);
          tags.forEach(t => t.remove());
        }, 300);
      }
    }
  ]
});

/* =========================================================
   4. Disk scheduling
   ========================================================= */
const REQS = [98, 183, 37, 122, 14, 124, 65, 67];
const diskScheduling = defineLesson({
  id: 'disk-scheduling',
  title: 'Disk Scheduling',
  sub: 'Ordering requests to minimise head movement.',
  min: 8,
  learn: [
    ['FCFS: simple but zig-zagging', 1],
    ['SSTF: short moves, but starvation', 2],
    ['SCAN and C-SCAN: the elevator idea', 4],
    ['LOOK, and why SSDs barely need any of this', 6]
  ],
  scene: b => {
    const k = diskSched(b, REQS, { head: 53, max: 199 });
    const ssd = b.add('ssd', M.ssd(), { at: [8.4, 0, -4.4], name: 'NVMe SSD', desc: 'No arm and no platter: every block is about equally quick to reach.' });
    b.tag('queue: 98 183 37 122 14 124 65 67 · head at 53', [-1.5, 0.3, 5.3], { cls: 'soft' });
    return { ...k, ssd };
  },
  steps: [
    {
      label: 'FCFS', icon: 'queue', title: 'First come, first served',
      body: ['Eight requests wait in the queue: cylinders **98, 183, 37, 122, 14, 124, 65, 67**. The head starts at **53**.', '**FCFS** serves them strictly in arrival order. It is fair and simple, but the arm zig-zags wildly across the disk: **640** cylinders of movement in total.'],
      widget: [{ t: 'timeline', items: ['98', '183', '37', '122', '14', '124', '65', '67'], head: ['arm visits', 'order →'], cap: ['start at 53', 'total 640'] }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const beat = beats(ctx);
        const tag = ctx.tag('', [9.6, 1.4, 2.2], { cls: 'big' });
        await ctx.loop(async () => { a.reset(); await a.serve(ctx, 'FCFS', 'down', beat, { tag }); await ctx.wait(2600); });
      }
    },
    {
      label: 'SSTF', icon: 'target', title: 'Shortest seek time first',
      body: ['**SSTF** always picks the request **closest** to where the head is now. Total movement drops to **236** cylinders.', 'The catch is **starvation**: if new requests keep arriving near the head, a request far away (like 183) can wait a very long time.'],
      widget: [{ t: 'timeline', items: ['65', '67', '37', '14', '98', '122', '124', '183'], head: ['arm visits', 'order →'], cap: ['start at 53', 'total 236'] }, { t: 'table', head: ['Algorithm', 'Head movement'], rows: [['FCFS', '640'], ['SSTF', '236']] }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const beat = beats(ctx);
        const tag = ctx.tag('', [9.6, 1.4, 2.2], { cls: 'big' });
        await ctx.loop(async () => {
          a.reset();
          await a.serve(ctx, 'SSTF', 'down', beat, { tag });
          await ctx.wait(1600);
          ctx.caption('Fast, but unfair: <b>183</b> waited for everyone, and newcomers near the head could push it back forever');
          await a.toks[1].fade(1, 200); await a.toks[1].pulse(2, 0.15); await a.toks[1].fade(0.15, 200);
          await ctx.wait(2400);
        });
      }
    },
    {
      label: 'SCAN', icon: 'arrow', title: 'SCAN: the elevator',
      body: ['**SCAN** moves the arm in one direction to the edge of the disk, serving every request on the way, then turns around, just like a lift.', 'Heading down from 53: 37, 14, the edge at 0, then back up through 65 … 183. Total **236**, and nobody starves.'],
      widget: [{ t: 'timeline', items: ['37', '14', '0', '65', '67', '98', '122', '124', '183'], head: ['arm visits', 'order →'], cap: ['heading down first', 'total 236'] }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const beat = beats(ctx);
        const tag = ctx.tag('', [9.6, 1.4, 2.2], { cls: 'big' });
        await ctx.loop(async () => { a.reset(); await a.serve(ctx, 'SCAN', 'down', beat, { tag }); await ctx.wait(2600); });
      }
    },
    {
      label: 'C-SCAN', icon: 'replay', title: 'C-SCAN: one direction only',
      body: ['With SCAN, requests at the ends of the disk wait longer than ones in the middle. **C-SCAN** (circular SCAN) only serves while moving in one direction.', 'At the edge it jumps straight to the other edge and sweeps again, so waiting times are more even. The return jump counts as movement: total **386**.'],
      widget: [{ t: 'timeline', items: ['37', '14', '0', '199', '183', '124', '122', '98', '67', '65'], head: ['arm visits', 'order →'], cap: ['serving downward only', 'total 386'] }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const beat = beats(ctx);
        const tag = ctx.tag('', [9.6, 1.4, 2.2], { cls: 'big' });
        await ctx.loop(async () => { a.reset(); await a.serve(ctx, 'C-SCAN', 'down', beat, { tag, msPerCyl: 7 }); await ctx.wait(2600); });
      }
    },
    {
      label: 'LOOK', icon: 'eye', title: 'LOOK: turn at the last request',
      body: ['Why travel all the way to the edge if nobody is waiting there? **LOOK** turns around at the last request in each direction instead.', 'Same elevator idea, less wasted travel: total **208**. (C-LOOK does the same for C-SCAN.)'],
      widget: [{ t: 'timeline', items: ['37', '14', '65', '67', '98', '122', '124', '183'], head: ['arm visits', 'order →'], cap: ['turns at 14', 'total 208'] }, { t: 'table', head: ['Algorithm', 'Head movement'], rows: [['FCFS', '640'], ['SSTF', '236'], ['SCAN', '236'], ['C-SCAN', '386'], ['LOOK', '208']] }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const beat = beats(ctx);
        const tag = ctx.tag('', [9.6, 1.4, 2.2], { cls: 'big' });
        await ctx.loop(async () => { a.reset(); await a.serve(ctx, 'LOOK', 'down', beat, { tag }); await ctx.wait(2600); });
      }
    },
    {
      label: 'Today', icon: 'gear', title: 'Schedulers today',
      body: ['An SSD has no arm, so the order of requests matters much less. Linux uses very simple schedulers such as **mq-deadline**, or **none** at all for fast NVMe drives.', 'Try every algorithm on your own queue in the Playground’s disk scheduler.'],
      widget: [{ t: 'code', code: '$ cat /sys/block/nvme0n1/queue/scheduler\n[none] mq-deadline kyber bfq' }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        await ctx.loop(async () => {
          a.reset();
          ctx.caption('On a hard disk, every request means moving the arm…');
          for (const c of [98, 183, 37]) { await a.seek(ctx, c, 0, 6); await a.toks[REQS.indexOf(c)].fade(0.15, 200); }
          await ctx.wait(500);
          a.reset();
          ctx.caption('On an <b>SSD</b> there is nothing to move: all requests are served about equally fast, in any order');
          await a.ssd.glow(1, 200);
          await ctx.all(...a.toks.map((t, i) => ctx.wait(i * 90).then(() => ctx.send([t, a.ssd], { label: String(REQS[i]), color: PAL.p2, speed: 55, size: 0.5 })).then(() => t.fade(0.15, 200))));
          await a.ssd.pulse(1, 0.06);
          await a.ssd.glow(0, 200);
          ctx.caption('So for NVMe drives Linux often uses the <b>none</b> scheduler: just pass requests straight through');
          await ctx.wait(2600);
        }, 300);
      }
    }
  ]
});

/* =========================================================
   5. Buffering & caching
   ========================================================= */
const buffering = defineLesson({
  id: 'buffering-and-caching',
  title: 'Buffering & Caching',
  sub: 'Hiding slow devices behind fast memory.',
  min: 7,
  learn: [
    ['What a buffer is for', 1],
    ['Double buffering', 2],
    ['The page cache: why the second read is instant', 3],
    ['Write-back, power cuts and fsync()', 4]
  ],
  scene: b => {
    // --- buffering corner (back)
    const nic = b.add('nic', M.chip('NIC', PAL.p1, { w: 1.8, d: 1.4 }), { at: [-9.0, 0, -5.4], name: 'Network card', desc: 'Delivers video frames in sudden bursts.' });
    const bufRow = (id: string, label: string, z: number) => {
      const plat = b.add(id, M.platform(5.4, 1.9, { label }), { at: [-2.8, 0, z], name: label, desc: 'A buffer: a small area of RAM that holds data in transit.' });
      const slots = [0, 1, 2, 3].map(i => b.add(`${id}${i}`, box('', PAL.paper, { w: 1.0, d: 1.0, h: 0.4 }), { at: [-4.45 + i * 1.1, 0.32, z - 0.1], name: `${label}, slot ${i + 1}`, desc: 'Holds one frame until the player takes it.' }));
      return { plat, slots };
    };
    const bufA = bufRow('bufA', 'Buffer A', -6.6), bufB = bufRow('bufB', 'Buffer B', -4.0);
    const player = b.add('player', M.appWindow('image', { title: 'video player', w: 1.5, h: 1.6 }), { at: [3.6, 0, -5.4], name: 'Video player', desc: 'Shows frames at a steady pace, 30 per second.' });
    // --- caching corner (front)
    const editor = b.add('editor', M.appWindow('doc', { title: 'editor', w: 1.5, h: 1.6 }), { at: [-9.0, 0, 3.6], name: 'Editor', desc: 'Opens and saves files with read() and write().' });
    const cachePlat = b.add('cache', M.platform(6.2, 2.2, { label: 'RAM: page cache' }), { at: [-2.6, 0, 3.6], name: 'Page cache', desc: 'Spare RAM where the OS keeps copies of recently used file data.' });
    const pages = [0, 1, 2, 3].map(i => b.add(`pg${i}`, box('', PAL.paper, { w: 1.25, d: 1.1, h: 0.4 }), { at: [-4.6 + i * 1.35, 0.32, 3.5], name: `Cached page ${i + 1}`, desc: 'A 4 KB piece of some file, copied into RAM.' }));
    const hdd = b.add('hdd', M.hardDisk({ size: 0.7 }), { at: [5.2, 0, 3.6], name: 'Disk', desc: 'Slow: milliseconds per access.' });
    const reset = () => {
      [...bufA.slots, ...bufB.slots].forEach(s => s.parts.set('', PAL.paper));
      pages.forEach(p => p.parts.set('', PAL.paper));
    };
    b.onReset(reset);
    return { nic, bufA, bufB, player, editor, cachePlat, pages, hdd };
  },
  steps: [
    {
      label: 'Buffers', icon: 'queue', title: 'Buffering',
      body: ['A **buffer** is a holding area in memory for data on its way from one place to another, when the two sides work at different speeds or in different-sized chunks.', 'Here the network card delivers frames in **bursts**, but the player wants them at a **steady pace**. The buffer soaks up the difference.'],
      widget: [{ t: 'compare', a: ['Buffer', 'Temporary holding area for data in transit'], b: ['Cache', 'A copy of data kept for fast reuse'], hl: 'a' }],
      focus: ['nic', 'bufA', 'bufA0', 'bufA1', 'bufA2', 'bufA3', 'player'],
      async play(ctx, a) {
        const q: number[] = []; let n = 1;
        const slots = a.bufA.slots;
        const draw = () => slots.forEach((s, i) => s.parts.set(q[i] ? `f${q[i]}` : '', q[i] ? fcol(q[i]) : PAL.paper));
        const level = ctx.tag('', a.bufA.plat, { dy: 1.5 });
        const show = () => level.set(`buffer: ${q.length} / 4 full`);
        show();
        // consumer: steady pace
        bg(ctx, async () => {
          await ctx.wait(1150);
          if (!q.length) { ctx.caption('Buffer empty: the player has to <b>wait</b> (that is when video stutters)'); return; }
          const f = q.shift()!; draw(); show();
          await ctx.send([slots[0], a.player], { label: `f${f}`, color: fcol(f), speed: 40, size: 0.5 });
          await a.player.pulse(1, 0.04);
        });
        await ctx.loop(async () => {
          ctx.caption('A <b>burst</b> arrives: the network card drops several frames at once');
          for (let k = 0; k < 3; k++) {
            if (q.length >= 4) { ctx.caption('Buffer <b>full</b>: the network card must wait for space'); await until(ctx, () => q.length < 4); }
            await ctx.send([a.nic, slots[q.length]], { label: `f${n}`, color: fcol(n), speed: 25, size: 0.5 });
            q.push(n++); draw(); show();
          }
          ctx.caption('Meanwhile the player takes <b>one frame at a time</b>, at its own steady pace');
          await ctx.wait(3200);
        });
      }
    },
    {
      label: 'Double buffering', icon: 'copy', title: 'Double buffering',
      body: ['With one buffer, someone often waits: the device cannot fill it while the program is still reading it.', '**Double buffering** uses two. The device fills buffer A while the program works through buffer B; then they **swap**. Graphics cards do exactly this for every frame you see.'],
      widget: [{ t: 'states', items: ['Fill A · read B', 'Swap', 'Fill B · read A', 'Swap'], cycle: true }],
      focus: ['nic', 'bufA', 'bufB', 'bufA0', 'bufA1', 'bufA2', 'bufA3', 'bufB0', 'bufB1', 'bufB2', 'bufB3', 'player'],
      async play(ctx, a) {
        const beat = beats(ctx);
        const tA = ctx.tag('', a.bufA.plat, { dy: 1.4 }), tB = ctx.tag('', a.bufB.plat, { dy: 1.4 });
        let n = 1;
        a.bufB.slots.forEach((s, i) => s.parts.set(`f${n + i}`, fcol(n + i)));
        n += 4;
        await ctx.loop(async i => {
          const fill = i % 2 === 0 ? a.bufA : a.bufB, read = i % 2 === 0 ? a.bufB : a.bufA;
          beat((i % 2) * 2);
          (i % 2 === 0 ? tA : tB).set('device fills'); (i % 2 === 0 ? tB : tA).set('player reads');
          ctx.caption(`The card fills <b>buffer ${i % 2 ? 'B' : 'A'}</b> while the player reads <b>buffer ${i % 2 ? 'A' : 'B'}</b>, both at the same time`);
          const filling = (async () => { for (let k = 0; k < 4; k++) { const f = n + k; await ctx.send([a.nic, fill.slots[k]], { label: `f${f}`, color: fcol(f), speed: 30, size: 0.5 }); fill.slots[k].parts.set(`f${f}`, fcol(f)); } })();
          const reading = (async () => { for (let k = 0; k < 4; k++) { const s = read.slots[k]; const lbl = s.parts.value(); const col = s.parts.color(); s.parts.set('', PAL.paper); await ctx.send([s, a.player], { label: lbl, color: col, speed: 30, size: 0.5 }); await a.player.pulse(1, 0.03); } })();
          await ctx.all(filling, reading);
          n += 4;
          beat((i % 2) * 2 + 1);
          ctx.caption('Both done: <b>swap</b> the roles, and nobody ever waited');
          await ctx.all(a.bufA.plat.pulse(1, 0.03), a.bufB.plat.pulse(1, 0.03));
          await ctx.wait(900);
        }, 200);
      }
    },
    {
      label: 'Page cache', icon: 'memory', title: 'The page cache',
      body: ['The OS keeps recently read file data in spare RAM: the **page cache**. The first read of a file has to wait for the disk. The second read comes straight from memory, thousands of times faster.', 'That is why “free” memory on a busy system is often close to zero, and that is fine: the cache gives RAM back the moment a program needs it.'],
      widget: [{ t: 'mem', parts: [['apps', 40, '#8CC9C0'], ['page cache', 45, '#7FA3C9'], ['free', 15, 'transparent']], cap: ['0', 'RAM', '16 GB'] }],
      focus: ['editor', 'cache', 'pg0', 'pg1', 'pg2', 'pg3', 'hdd'],
      async play(ctx, a) {
        const files: [string, string][] = [['photo', PAL.p4], ['notes', PAL.p2], ['song', PAL.p6]];
        await ctx.loop(async i => {
          const [name, col] = files[i % 3], slot = a.pages[i % 3];
          if (i % 3 === 0) a.pages.forEach(p => p.parts.set('', PAL.paper));
          const t = ctx.tag('', a.cachePlat, { cls: 'big', dy: 1.6 });
          ctx.caption(`The editor opens <b>${name}</b>. Is it in the page cache? <b>No</b>: a miss`);
          t.set('cache miss');
          await ctx.send([a.editor, a.cachePlat], { label: 'read', color: PAL.p2, speed: 40, size: 0.6 });
          await ctx.send([a.cachePlat, a.hdd], { color: PAL.danger, speed: 40 });
          const stop = spinPlatter(ctx, a.hdd, 0.012);
          await swingArm(ctx, a.hdd, 0.3 + 0.2 * (i % 3), 800);
          await ctx.wait(500); stop();
          ctx.caption('So it waits for the slow disk, and keeps a copy in RAM on the way back');
          await ctx.send([a.hdd, slot], { label: name, color: col, speed: 40, size: 0.6 });
          slot.parts.set(name, col);
          await ctx.send([slot, a.editor], { label: name, color: col, speed: 40, size: 0.6 });
          t.set('miss: ≈ 10 ms');
          await ctx.wait(900);
          ctx.caption(`Open <b>${name}</b> again: this time it is a <b>hit</b>, served straight from RAM`);
          t.set('cache hit');
          await ctx.send([a.editor, slot], { label: 'read', color: PAL.p2, speed: 30, size: 0.6 });
          await slot.glow(1, 150);
          await ctx.send([slot, a.editor], { label: name, color: col, speed: 22, size: 0.6 });
          await slot.glow(0, 150);
          t.set('hit: under 1 µs');
          await ctx.wait(1600);
          t.remove();
        }, 300);
      }
    },
    {
      label: 'Write-back', icon: 'clock', title: 'Writing later',
      body: ['Writes usually land in the page cache first and reach the disk a little later (**write-back**). `write()` returns at once, which makes saving feel instant.', 'The risk: if the power fails before the flush, the change is lost. Programs that must not lose data (databases, editors) call `fsync()`, which waits until the data is really on disk.'],
      widget: [{ t: 'code', code: 'write(fd, buf, n);   /* lands in the page cache */\n                     /* …a power cut here loses it */\nfsync(fd);           /* now it is safe on disk */' }, { t: 'states', items: ['write-back', 'power cut', 'fsync'], cycle: true }],
      focus: ['editor', 'cache', 'pg0', 'pg1', 'pg2', 'pg3', 'hdd'],
      async play(ctx, a) {
        const beat = beats(ctx);
        const pg = a.pages[1];
        await ctx.loop(async i => {
          const k = i % 3;
          beat(k);
          a.pages.forEach(p => p.parts.set('', PAL.paper));
          pg.parts.set('notes', PAL.p2);
          const t = ctx.tag('', a.cachePlat, { cls: 'big', dy: 1.6 });
          ctx.caption('The editor saves <b>notes</b>: the new data goes into the page cache');
          await ctx.send([a.editor, pg], { label: 'write', color: PAL.warn, speed: 40, size: 0.6 });
          pg.parts.set('notes*', PAL.warn);
          t.set('dirty: newer than the disk');
          if (k === 0) {
            ctx.caption('<b>write()</b> returns immediately. The page is <b>dirty</b>: newer than the copy on disk');
            await ctx.wait(1800);
            ctx.caption('A few seconds later the kernel <b>flushes</b> dirty pages to the disk in the background');
            await ctx.send([pg, a.hdd], { label: 'flush', color: PAL.warn, speed: 40, size: 0.6 });
            const stop = spinPlatter(ctx, a.hdd, 0.012); await ctx.wait(700); stop();
            pg.parts.set('notes', PAL.p2); t.set('clean: saved on disk');
            await ctx.wait(1600);
          } else if (k === 1) {
            ctx.caption('<b>write()</b> returned, the user thinks it is saved… but it is only in RAM');
            await ctx.wait(1500);
            const cut = ctx.tag('⚡ power cut', a.cachePlat, { cls: 'bad', dy: 2.6 });
            ctx.caption('<b>Power cut</b> before the flush: RAM forgets everything');
            await ctx.all(...a.pages.map(p => p.fade(0.15, 500)), a.editor.fade(0.15, 500));
            a.pages.forEach(p => p.parts.set('', PAL.paper));
            await ctx.wait(1000);
            await ctx.all(...a.pages.map(p => p.fade(1, 400)), a.editor.fade(1, 400));
            cut.remove();
            t.set('change lost ✗'); t.cls('bad');
            ctx.caption('After the reboot the disk still has the <b>old</b> notes: the change is lost');
            await ctx.wait(2200);
          } else {
            ctx.caption('This time the editor calls <b>fsync()</b> and waits…');
            const w = ctx.tag('waiting…', a.editor, { cls: 'mono', dy: 2.1 });
            await ctx.send([pg, a.hdd], { label: 'flush', color: PAL.warn, speed: 40, size: 0.6 });
            const stop = spinPlatter(ctx, a.hdd, 0.012); await ctx.wait(700); stop();
            pg.parts.set('notes', PAL.p2); t.set('clean: saved on disk'); t.cls('ok');
            w.set('fsync() ✓');
            ctx.caption('<b>fsync()</b> returns only when the data is on disk. Now a power cut cannot lose it');
            await ctx.wait(2200);
          }
          t.remove();
        }, 300);
      }
    }
  ]
});

export const io: Module = {
  id: 'io', n: '06', name: 'I/O & Storage', icon: 'drive',
  lessons: [devicesTalk, drivers, disksSsds, diskScheduling, buffering]
};
