/* =========================================================
   Module 09 · Virtualization
   ========================================================= */
import * as THREE from 'three';
import { defineLesson, type Module } from '@/platform/types';
import type { Actor, StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL } from '@/engine/materials';
import { pcolor } from '../kits/common';
import { labelBlock, walls, serverTower, meter, above, blocked, stamp, shake, popIn, lerp3 } from '../kits/security';
import { HW, HYP, terrace, stripTokens, vmBox, boxIds, balloon, growUp, type Box } from '../kits/virt';

const HOST = '#4F6F94';
const KERN = '#3E978C';

/* ---------------- helpers local to this module ---------------- */
/** every actor of a vmBox */
const parts = (bx: Box) => [bx.box, ...(bx.k ? [bx.k] : []), ...(bx.libs ? [bx.libs] : []), bx.app];
/** move a whole VM / container box by d with a hop */
async function hopBox(ctx: StepCtx, bx: Box, d: V3, ms = 900, h = 1.6) {
  await ctx.all(...parts(bx).map(a => { const p = a.obj.position; return a.hop([p.x + d[0], p.y + d[1], p.z + d[2]], ms, h); }));
}
async function popBox(bx: Box, ms = 320) {
  await popIn(bx.box, ms);
  if (bx.k) await popIn(bx.k, ms * 0.8);
  if (bx.libs) await popIn(bx.libs, ms * 0.8);
  await popIn(bx.app, ms * 0.8);
}
const hideBox = (bx: Box) => parts(bx).forEach(a => a.show(false));
/** a point on a tier's front strip, at x */
const onStrip = (t: { top: number; strip: number }, x: number, dy = 0.4): V3 => [x, t.top + dy, t.strip];

/* =========================================================
   1. What is virtualization
   ========================================================= */
const whatIs = defineLesson({
  id: 'what-is-virtualization',
  title: 'What Is Virtualization?',
  sub: 'Pretending one computer is many.',
  min: 6,
  learn: [['What a virtual machine is', 1], ['How each guest is fooled into owning the hardware', 2], ['Why clouds and developers use VMs', 3], ['The three rules every VM must follow', 4]],
  scene: b => {
    const X = -1.4;
    const st = terrace(b, [X, 0, 0], 9.6, 5.4, [
      { id: 'hw', label: 'Hardware', color: HW, h: 0.6, desc: 'One physical computer: 8 CPU cores, 32 GB of RAM, one disk, one network card.' },
      { id: 'hyp', label: 'Hypervisor', color: HYP, h: 0.5, desc: 'The virtual machine monitor: a thin layer that splits one real machine into several virtual ones.' }
    ], { step: 1.3 });
    const [hwT, hypT] = st.tiers;
    const hwi = stripTokens(b, 'hwi', hwT, ['CPU', 'CPU', 'RAM', 'Disk', 'NIC'], {
      desc: i => ['A real CPU core.', 'Another real CPU core.', 'The real memory chips (32 GB).', 'The one real disk.', 'The one real network card.'][i]
    });
    const defs: [string, string, string][] = [['Linux VM', 'Linux', PAL.p2], ['Windows VM', 'Windows', PAL.p4], ['BSD VM', 'BSD', PAL.p5]];
    const vms = defs.map(([label, k, color], i) => vmBox(b, 'vm' + i, [X - 3.1 + i * 3.1, hypT.top, hypT.z - 0.15], { label, kernel: k, color, app: ['web', 'game', 'db'][i], w: 2.8, d: 2.9 }));
    // a second machine for live migration
    const B = terrace(b, [8.6, 0, 0.4], 3.8, 5.4, [
      { id: 'hwB', label: 'Machine B', color: HW, h: 0.6, desc: 'A second physical computer in the same data centre.' },
      { id: 'hypB', label: 'Hypervisor', color: HYP, h: 0.5, desc: 'Machine B’s hypervisor, ready to receive a running VM.' }
    ], { step: 1.3, hidden: true }).tiers;
    // the old way: three separate servers
    b.add('before', M.platform(2.8, 6.6, { label: 'Before' }), { at: [-10.0, 0, 0], name: 'Before virtualization', desc: 'One service per physical server, each mostly idle.' });
    const servers = ['web', 'game', 'db'].map((l, i) => b.add('srv' + i, serverTower(l), { at: [-10.0, 0.32, -2.0 + i * 2.0], name: `${l} server`, desc: 'A whole physical machine running one service, busy about 10% of the time.' }));
    b.onReset(() => hwi.forEach(t => t.tint(PAL.paper)));
    return { X, hwT, hypT, hwi, vms, B, servers, hw: hwT.a, hyp: hypT.a };
  },
  steps: [
    {
      label: 'The idea', icon: 'box', title: 'Many computers in one',
      body: ['**Virtualization** lets one physical machine run several **virtual machines** (VMs). Each VM runs its own operating system and believes it owns the hardware.', 'A thin layer called the **hypervisor** sits on the real hardware and hands each VM a slice of the CPU, memory and disk. Clouds are built on this.'],
      widget: [{ t: 'layers', rows: [['VMs', ['Linux', 'Windows', 'BSD']], ['Hypervisor', ['VMM'], true], ['Hardware', ['CPU', 'RAM', 'disk']]] }],
      focus: ['hw', 'hyp', ...boxIds('vm0'), ...boxIds('vm1'), ...boxIds('vm2'), 'hwi0', 'hwi1', 'hwi2', 'hwi3', 'hwi4'],
      async play(ctx, a) {
        a.vms.forEach(hideBox);
        ctx.caption('One real machine, with the <b>hypervisor</b> running directly on it');
        await a.hyp.glow(0.6); await ctx.wait(700);
        for (let i = 0; i < 3; i++) {
          ctx.caption(`The hypervisor carves out a virtual machine: <b>${a.vms[i].box.name}</b>`);
          await a.hyp.pulse(1, 0.03);
          await popBox(a.vms[i]);
          await ctx.wait(250);
        }
        await a.hyp.glow(0);
        await ctx.loop(async i => {
          const v = a.vms[i % 3], cpu = a.hwi[i % 2], col = [PAL.p2, PAL.p4, PAL.p5][i % 3];
          ctx.caption(`<b>${v.box.name}</b> gets a turn on a real CPU core, handed out by the hypervisor`);
          await v.app.lift(0.3, 200);
          await ctx.send([above(v.app, 0.15), above(v.k!, 0.1), onStrip(a.hypT, v.at[0], 0.3), above(cpu, 0.2)], { color: col, speed: 70 });
          cpu.tint(col); await cpu.pulse(1, 0.15);
          await ctx.wait(350);
          cpu.tint(PAL.paper);
          await v.app.home(200);
        }, 100);
      }
    },
    {
      label: 'The illusion', icon: 'eye', title: 'Every guest thinks it owns the machine',
      body: ['The OS inside a VM is called the **guest**. It sees a CPU, memory and a disk, and drives them just as it would on a real PC.', 'But those are **virtual devices**. When the guest writes to “its disk”, the hypervisor quietly stores the data in an ordinary file on the real disk. Each guest is fooled, and none can see the others.'],
      widget: [{ t: 'table', head: ['', 'Guest sees', 'Really is'], rows: [['CPU', '2 cores', 'turns on 8 shared cores'], ['RAM', '8 GB', 'a slice of 32 GB'], ['Disk', 'a 100 GB drive', 'one file on the real disk'], ['Network', 'its own card', 'a virtual switch']] }],
      focus: ['hw', 'hyp', ...boxIds('vm0'), ...boxIds('vm1'), ...boxIds('vm2'), 'hwi0', 'hwi1', 'hwi2', 'hwi3', 'hwi4'],
      async play(ctx, a) {
        const files = ['linux.vhd', 'win.vhd', 'bsd.vhd'];
        await ctx.loop(async i => {
          const k = i % 3, v = a.vms[k], col = [PAL.p2, PAL.p4, PAL.p5][k];
          const t = ctx.tag(`${['Linux', 'Windows', 'BSD'][k]} sees: 2 CPUs · 8 GB · its own disk`, v.box, { dy: 2.5 });
          ctx.caption(`The <b>${v.box.name.split(' ')[0]}</b> kernel writes to what it thinks is its own disk`);
          await v.k!.glow(1, 250);
          await ctx.send([above(v.k!, 0.2), onStrip(a.hypT, v.at[0], 0.3)], { color: col, label: 'disk', speed: 70, size: 0.6 });
          await a.hyp.pulse(1, 0.03);
          ctx.caption(`The hypervisor turns it into a write to the file <b>${files[k]}</b> on the real disk`);
          await ctx.send([onStrip(a.hypT, v.at[0], 0.3), above(a.hwi[3], 0.2)], { color: col, label: files[k].split('.')[0], speed: 60, size: 0.6 });
          a.hwi[3].tint(col); await a.hwi[3].pulse(1, 0.15);
          await ctx.wait(600);
          a.hwi[3].tint(PAL.paper); t.remove(); await v.k!.glow(0, 200);
        }, 150);
      }
    },
    {
      label: 'Why', icon: 'flag', title: 'Why bother',
      body: ['**Consolidation**: three half-idle servers become three VMs on one machine. **Isolation**: a crash in one VM leaves the others running.', '**Snapshots** save a whole running machine to disk, and **live migration** moves it to another host without stopping it. It is the OS idea of sharing hardware safely, applied one level down.'],
      widget: [{ t: 'list', items: ['**Consolidation**: fewer physical servers', '**Isolation**: one VM crashes, others run on', '**Snapshots**: save and restore a whole machine', '**Migration**: move a running VM to another host'], cycle: true }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        await ctx.loop(async i => {
          const k = i % 4;
          ctx.beat(k);
          if (k === 0) {
            ctx.caption('Before: <b>three servers</b>, each mostly idle');
            await ctx.all(...a.servers.map(s => s.pulse(1, 0.05)));
            await ctx.wait(500);
            ctx.caption('<b>Consolidation</b>: each one becomes a VM on a single machine');
            for (let j = 0; j < 3; j++) {
              await ctx.send([above(a.servers[j], 0.2), [-6, 4.2, 0], above(a.vms[j].app, 0.1)], { color: [PAL.p2, PAL.p4, PAL.p5][j], label: ['web', 'game', 'db'][j], speed: 45, size: 0.6 });
              a.servers[j].fade(0.25, 300); await a.vms[j].app.pulse(1, 0.15);
            }
            await ctx.wait(900);
          } else if (k === 1) {
            const w = a.vms[1];
            ctx.caption('<b>Isolation</b>: the Windows VM crashes…');
            w.k!.tint(PAL.danger); const t = ctx.tag('✕ crashed', w.box, { cls: 'bad', dy: 2.4 });
            await ctx.all(shake(ctx, w.box), shake(ctx, w.k!), shake(ctx, w.app));
            ctx.caption('…while Linux and BSD keep running as if nothing happened');
            for (const v of [a.vms[0], a.vms[2]]) await ctx.send([above(v.app, 0.1), onStrip(a.hypT, v.at[0], 0.3), above(a.hwi[v === a.vms[0] ? 0 : 1], 0.2)], { color: v === a.vms[0] ? PAL.p2 : PAL.p5, speed: 60 });
            t.remove(); w.k!.tint(PAL.p4);
          } else if (k === 2) {
            const v = a.vms[2];
            ctx.caption('<b>Snapshot</b>: the whole BSD machine is saved to disk in one go');
            await v.box.glow(1, 250);
            await ctx.send([above(v.app, 0.2), onStrip(a.hypT, v.at[0], 0.3), above(a.hwi[3], 0.2)], { color: PAL.p5, label: 'snap', speed: 60, size: 0.65 });
            await a.hwi[3].pulse(1, 0.15);
            await stamp(ctx, a.hwi[3], true, '✓ snapshot saved', 900, 1.0);
            ctx.caption('Something broke? <b>Restore</b> the snapshot and it is back, exactly as it was');
            await ctx.send([above(a.hwi[3], 0.2), onStrip(a.hypT, v.at[0], 0.3), above(v.app, 0.2)], { color: PAL.p5, label: 'snap', speed: 60, size: 0.65 });
            await v.box.glow(0, 250);
          } else {
            const v = a.vms[2];
            const dx = a.B[1].x - v.at[0], dz = a.B[1].z - 0.15 - v.at[2];
            ctx.caption('<b>Live migration</b>: the running BSD VM moves to another machine, B');
            await ctx.all(popIn(a.B[0].a, 350), popIn(a.B[1].a, 350));
            ctx.focus('all', 800);
            await a.B[1].a.glow(0.6, 250);
            await hopBox(ctx, v, [dx, 0, dz], 1300, 2.2);
            await ctx.send([above(v.app, 0.1), onStrip(a.B[1], v.app.obj.position.x, 0.3)], { color: PAL.p5, speed: 60 });
            ctx.caption('Its programs never stopped. Now machine A can be repaired');
            await ctx.wait(1100);
            await hopBox(ctx, v, [-dx, 0, -dz], 1300, 2.2);
            await a.B[1].a.glow(0, 250);
            a.B.forEach(t => t.a.show(false));
            ctx.focus('all', 800);
          }
          await ctx.wait(300);
        }, 200);
      }
    },
    {
      label: 'Requirements', icon: 'list', title: 'What a VM needs',
      body: ['A virtual machine must **behave like the real thing**, run most instructions **directly at full speed**, and stay fully **under the hypervisor’s control**.', 'These three rules were written down by Popek and Goldberg in 1974, and every hypervisor today still follows them.'],
      widget: [{ t: 'list', items: ['**Equivalence**: the guest behaves as on a real PC', '**Efficiency**: ordinary instructions run natively', '**Control**: the hypervisor owns every resource'], cycle: true }],
      focus: ['hw', 'hyp', ...boxIds('vm0'), 'hwi0', 'hwi1', 'hwi2'],
      async play(ctx, a) {
        const v = a.vms[0];
        await ctx.loop(async i => {
          const k = i % 3;
          ctx.beat(k);
          if (k === 0) {
            ctx.caption('<b>Equivalence</b>: Linux boots and runs exactly as it would on a real PC');
            const t = ctx.tag('“looks like a real PC”', v.box, { dy: 2.5 });
            await v.k!.glow(1, 250); await v.k!.pulse(1, 0.05);
            await ctx.send([above(v.app, 0.1), above(v.k!, 0.1), onStrip(a.hypT, v.at[0], 0.3), above(a.hwi[0], 0.2)], { color: PAL.p2, speed: 65 });
            await ctx.wait(500); t.remove(); await v.k!.glow(0, 200);
          } else if (k === 1) {
            ctx.caption('<b>Efficiency</b>: ordinary instructions (add, compare, jump) go straight to the real CPU');
            for (const op of ['add', 'cmp', 'jmp']) {
              await ctx.send([above(v.app, 0.1), above(a.hwi[0], 0.2)], { color: PAL.p2, label: op, speed: 32, size: 0.55 });
              a.hwi[0].pulse(1, 0.12);
            }
            await ctx.wait(400);
          } else {
            ctx.caption('<b>Control</b>: the guest kernel tries to grab all the RAM…');
            await v.k!.glow(1, 250);
            await blocked(ctx, [above(v.k!, 0.2), onStrip(a.hypT, v.at[0] + 0.6, 0.4)], { label: 'RAM', size: 0.55, text: '✕ hypervisor says no', speed: 60 });
            ctx.caption('…the hypervisor decides, and hands it only its own 8 GB slice');
            await a.hyp.pulse(1, 0.03);
            await ctx.send([above(a.hwi[2], 0.2), onStrip(a.hypT, v.at[0] + 0.6, 0.4), above(v.k!, 0.2)], { color: PAL.p2, label: '8 GB', speed: 60, size: 0.6 });
            await v.k!.glow(0, 200);
          }
          await ctx.wait(400);
        }, 200);
      }
    }
  ]
});

/* =========================================================
   2. Hypervisors
   ========================================================= */
const hypervisors = defineLesson({
  id: 'hypervisors',
  title: 'Hypervisors',
  sub: 'Type 1 and Type 2 virtual machine monitors.',
  min: 6,
  learn: [['Type 1: the hypervisor is the OS on the metal', 1], ['Type 2: the hypervisor is an app', 2], ['How trap-and-emulate keeps guests in check', 3], ['How VT-x and AMD-V make it fast', 4]],
  scene: b => {
    // Type 1 (left)
    const LX = -4.4, LZ = 3.4, RX = 4.4, RZ = -3.4;
    const L = terrace(b, [LX, 0, LZ], 7.4, 5.4, [
      { id: 'hw1', label: 'Hardware', color: HW, h: 0.6, desc: 'The bare metal: CPU, RAM, disk.' },
      { id: 'hyp1', label: 'Type 1 hypervisor', color: HYP, h: 0.55, desc: 'Runs straight on the hardware, with nothing underneath. Examples: Xen, VMware ESXi, Hyper-V, KVM.' }
    ], { step: 1.3 }).tiers;
    const hw1 = stripTokens(b, 'h1i', L[0], ['CPU', 'RAM', 'Disk'], { span: 5.6 });
    const v1 = [vmBox(b, 'g1', [LX - 1.8, L[1].top, L[1].z - 0.35], { label: 'VM 1', kernel: 'Linux', color: PAL.p2, app: 'web', w: 3.1, d: 2.8 }),
                vmBox(b, 'g2', [LX + 1.8, L[1].top, L[1].z - 0.35], { label: 'VM 2', kernel: 'Windows', color: PAL.p4, app: 'app', w: 3.1, d: 2.8 })];
    const vcpu = b.add('vcpu', labelBlock(2.6, 0.4, 0.8, PAL.paper, 'vCPU: IF=1', { size: 0.28, mono: true }), { at: [LX + 1.8, L[1].top, L[1].strip + 0.05], name: 'Virtual CPU state', desc: 'The hypervisor’s record of VM 2’s CPU: registers and flags it pretends the guest has.' });
    // Type 2 (right)
    const R = terrace(b, [RX, 0, RZ], 7.4, 5.4, [
      { id: 'hw2', label: 'Hardware', color: HW, h: 0.6, desc: 'An ordinary laptop or desktop.' },
      { id: 'host', label: 'Host OS', color: HOST, h: 0.55, desc: 'Windows, macOS or Linux, running directly on the laptop.' }
    ], { step: 1.3 }).tiers;
    const hw2 = stripTokens(b, 'h2i', R[0], ['CPU', 'RAM', 'Disk'], { span: 5.6 });
    const hostApps = ['Browser', 'Mail'].map((l, i) => b.add('ha' + i, M.token(l, PAL.paper, { size: 1.0, h: 0.5 }), { at: [RX - 3.0 + i * 1.15, R[1].top, R[1].z - 0.3], name: l, desc: 'An ordinary app on the host OS, a neighbour of the hypervisor.' }));
    const hyp2 = b.add('hyp2', labelBlock(4.0, 0.5, 3.2, HYP, 'Type 2 hypervisor', { left: true, size: 0.3 }), { at: [RX + 1.7, R[1].top, R[1].z - 0.35], name: 'Type 2 hypervisor', desc: 'An app on the host OS: VirtualBox, VMware Workstation, Parallels.' });
    const v3 = vmBox(b, 'g3', [RX + 1.7, R[1].top + 0.5, R[1].z - 0.45], { label: 'Guest VM', kernel: 'Linux', color: PAL.p5, app: 'test', w: 3.2, d: 2.6 });
    b.tag('Type 1 · bare metal', [-2.2, 0, 4.3], { cls: 'title', parent: L[0].a });
    b.tag('Type 2 · hosted', [-2.2, 0, 4.3], { cls: 'title', parent: R[0].a });
    b.onReset(() => { [...hw1, ...hw2].forEach(t => t.tint(PAL.paper)); (vcpu.parts as any).set('vCPU: IF=1'); });
    return { L, R, LX, RX, hw1, hw2, v1, vcpu, hostApps, hyp2, v3, hyp1: L[1].a, host: R[1].a };
  },
  steps: [
    {
      label: 'Type 1', icon: 'layers', title: 'Bare-metal hypervisors',
      body: ['A **Type 1** hypervisor runs directly on the hardware. Nothing sits underneath it: it is a small, specialised OS whose only job is running VMs. Examples: Xen, VMware ESXi, Hyper-V, KVM.', 'With one less layer in the way, it is fast and well isolated, which is why data centres and clouds use it.'],
      widget: [{ t: 'layers', rows: [['Guest OSes', ['VM1', 'VM2']], ['Hypervisor', ['Type 1'], true], ['Hardware', ['bare metal']]] }],
      focus: ['hw1', 'hyp1', ...boxIds('g1'), ...boxIds('g2'), 'h1i0', 'h1i1', 'h1i2', 'vcpu'],
      async play(ctx, a) {
        await ctx.loop(async i => {
          const v = a.v1[i % 2], col = i % 2 ? PAL.p4 : PAL.p2, dst = a.hw1[i % 3];
          ctx.caption(`${v.box.name}: app → guest kernel → <b>Type 1 hypervisor</b> → hardware. Only one layer in between`);
          await v.app.lift(0.3, 200);
          await ctx.send([above(v.app, 0.1), above(v.k!, 0.1), onStrip(a.L[1], v.at[0], 0.3), above(dst, 0.2)], { color: col, speed: 65 });
          dst.tint(col); await dst.pulse(1, 0.12); await ctx.wait(250); dst.tint(PAL.paper);
          await v.app.home(200);
        }, 150);
      }
    },
    {
      label: 'Type 2', icon: 'box', title: 'Hosted hypervisors',
      body: ['A **Type 2** hypervisor is an ordinary app on a normal OS: VirtualBox, VMware Workstation, Parallels. It sits next to your browser and mail.', 'It is easy to install on a laptop to try another OS, but every request takes the longer road through the **host OS** too, so it has a little more overhead.'],
      widget: [{ t: 'layers', rows: [['Guest OS', ['VM']], ['Hypervisor app', ['Type 2'], true], ['Host OS', ['Windows / macOS']], ['Hardware', ['laptop']]] }, { t: 'compare', a: ['Type 1', 'Servers and clouds, fastest'], b: ['Type 2', 'Laptops, easiest to install'] }],
      focus: ['hw2', 'host', 'ha0', 'ha1', 'hyp2', ...boxIds('g3'), 'h2i0', 'h2i1', 'h2i2'],
      async play(ctx, a) {
        await ctx.loop(async i => {
          const v = a.v3, dst = a.hw2[i % 3];
          if (i % 3 === 2) {
            ctx.caption('The <b>browser</b> next door talks to the host OS directly');
            await a.hostApps[0].lift(0.3, 200);
            await ctx.send([above(a.hostApps[0], 0.1), onStrip(a.R[1], a.hostApps[0].obj.position.x, 0.3), above(a.hw2[0], 0.2)], { color: PAL.p1, speed: 60 });
            await a.hostApps[0].home(200);
            return;
          }
          ctx.caption('Guest app → guest kernel → <b>hypervisor app</b> → host OS → hardware: one more layer');
          await v.app.lift(0.3, 200);
          await ctx.send([above(v.app, 0.1), above(v.k!, 0.1), above(a.hyp2, 0.1)], { color: PAL.p5, speed: 65 });
          await a.hyp2.pulse(1, 0.04);
          await ctx.send([above(a.hyp2, 0.1), onStrip(a.R[1], a.RX + 1.0, 0.3)], { color: PAL.p5, speed: 65 });
          await a.host.pulse(1, 0.03);
          await ctx.send([onStrip(a.R[1], a.RX + 1.0, 0.3), above(dst, 0.2)], { color: PAL.p5, speed: 65 });
          dst.tint(PAL.p5); await dst.pulse(1, 0.12); await ctx.wait(250); dst.tint(PAL.paper);
          await v.app.home(200);
        }, 150);
      }
    },
    {
      label: 'Trap & emulate', icon: 'swap', title: 'Trap and emulate',
      body: ['A guest kernel still runs **privileged instructions**, such as “turn off interrupts”. If it really did that, it would freeze the whole machine, including the other VMs.', 'So the hypervisor runs the guest with reduced privilege. A privileged instruction makes the CPU **trap** into the hypervisor, which **emulates** its effect on that VM’s **virtual CPU** only, then resumes the guest.'],
      widget: [{ t: 'states', items: ['Guest: privileged op', 'Trap to hypervisor', 'Emulate on vCPU', 'Resume guest'], cycle: true }],
      focus: ['hw1', 'hyp1', ...boxIds('g2'), 'h1i0', 'vcpu'],
      async play(ctx, a) {
        const v = a.v1[1], cpu = a.hw1[0];
        await ctx.loop(async i => {
          ctx.beat(0); ctx.caption('Ordinary instructions run directly on the CPU…');
          await ctx.send([above(v.app, 0.1), above(cpu, 0.2)], { color: PAL.p4, label: 'add', speed: 40, size: 0.55 });
          ctx.caption('…then the Windows kernel runs a <b>privileged</b> one: <b>cli</b> (interrupts off)');
          await v.k!.glow(1, 200);
          const pk = await ctx.send([above(v.k!, 0.1), above(cpu, 0.25)], { color: PAL.danger, label: 'cli', speed: 55, size: 0.6, keep: true });
          ctx.beat(1); ctx.caption('The CPU refuses: guests are not fully privileged. <b>Trap</b> to the hypervisor');
          const t = ctx.tag('trap!', cpu, { cls: 'bad', dy: 1.1 });
          await cpu.pulse(2, 0.15);
          await pk.moveTo(onStrip(a.L[1], a.LX + 3.5, 0.35), 600);
          t.remove();
          await a.hyp1.glow(1, 200); await a.hyp1.pulse(1, 0.03);
          ctx.beat(2); ctx.caption('The hypervisor <b>emulates</b> it: interrupts off for VM 2’s virtual CPU only');
          await pk.moveTo(above(a.vcpu, 0.3), 450);
          pk.obj.removeFromParent();
          (a.vcpu.parts as any).set('vCPU: IF=0'); await a.vcpu.pulse(2, 0.12);
          await ctx.wait(500);
          ctx.beat(3); ctx.caption('<b>Resume</b>: back to the guest, which never noticed. VM 1 was not affected');
          await ctx.send([above(a.vcpu, 0.2), above(v.k!, 0.2)], { color: PAL.ok, label: 'ok', speed: 60, size: 0.5 });
          await ctx.all(v.k!.glow(0, 200), a.hyp1.glow(0, 200));
          await ctx.wait(500);
          (a.vcpu.parts as any).set('vCPU: IF=1');
          void i;
        }, 300);
      }
    },
    {
      label: 'Hardware help', icon: 'chip', title: 'Help from the CPU: VT-x and AMD-V',
      body: ['Trapping on every privileged instruction is slow. Modern CPUs add **hardware virtualization** (Intel **VT-x**, AMD **AMD-V**): the guest kernel gets its own full-power mode, and the CPU keeps each VM’s state itself.', 'Only a few events still cause a **VM exit** into the hypervisor, such as touching a real device. Everything else runs at nearly native speed.'],
      widget: [{ t: 'compare', a: ['Trap and emulate', 'Every privileged instruction exits to the hypervisor'], b: ['VT-x / AMD-V', 'Guest kernel runs natively; only rare VM exits'], hl: 'b' }, { t: 'stat', v: '~95–99%', c: 'of native speed for typical VM workloads' }],
      focus: ['hw1', 'hyp1', ...boxIds('g1'), ...boxIds('g2'), 'h1i0', 'h1i2'],
      async play(ctx, a) {
        const cpu = a.hw1[0];
        await ctx.loop(async i => {
          const v = a.v1[i % 2], col = i % 2 ? PAL.p4 : PAL.p2;
          if (i % 4 === 3) {
            ctx.caption(`${v.box.name} touches a device: a rare <b>VM exit</b> into the hypervisor`);
            await ctx.send([above(v.k!, 0.1), above(cpu, 0.25)], { color: PAL.danger, label: 'out', speed: 55, size: 0.55 });
            await ctx.send([above(cpu, 0.25), onStrip(a.L[1], a.LX + 0.2, 0.35)], { color: PAL.danger, label: 'exit', speed: 55, size: 0.55 });
            await a.hyp1.pulse(1, 0.03);
            await ctx.send([onStrip(a.L[1], a.LX + 0.2, 0.35), above(a.hw1[2], 0.2)], { color: PAL.accent2, speed: 60 });
            ctx.caption('The hypervisor does the device work, then a <b>VM entry</b> resumes the guest');
            await ctx.send([above(a.hw1[2], 0.2), onStrip(a.L[1], a.LX + 0.2, 0.35), above(v.k!, 0.1)], { color: PAL.ok, label: 'entry', speed: 55, size: 0.55 });
            return;
          }
          ctx.caption(`${v.box.name}’s kernel runs its own privileged code <b>directly</b> on the CPU`);
          for (const op of ['cli', 'mov', 'sti']) {
            await ctx.send([above(v.k!, 0.1), above(cpu, 0.25)], { color: col, label: op, speed: 30, size: 0.5 });
            cpu.pulse(1, 0.1);
          }
        }, 200);
      }
    }
  ]
});

/* =========================================================
   3. CPU & memory virtualization
   ========================================================= */
const cpuMem = defineLesson({
  id: 'cpu-and-memory-virtualization',
  title: 'CPU & Memory Virtualization',
  sub: 'vCPUs, nested paging and ballooning.',
  min: 7,
  learn: [['How vCPUs are scheduled on real cores', 1], ['What steal time is', 2], ['The two levels of address translation', 3], ['How ballooning and page sharing stretch RAM', 5]],
  scene: b => {
    // ---- front-left: VMs with vCPUs, the hypervisor scheduler and the real cores
    const vmCol = [PAL.p2, PAL.p4, PAL.p5];
    const vmX = [-9.4, -6.4, -3.4], VZ = -0.6;
    const vmBoxes = vmCol.map((c, i) => b.add('vm' + i, walls(2.6, 2.2, 1.3, c, { label: `VM ${i + 1}`, opacity: 0.16 }), { at: [vmX[i], 0, VZ], name: `VM ${i + 1}`, desc: 'A virtual machine. Its OS sees two CPUs.' }));
    const vc = vmCol.map((c, i) => [0, 1].map(j => b.add(`vc${i}${j}`, M.token(`v${j}`, c, { size: 0.72, h: 0.5 }), { at: [vmX[i] - 0.55 + j * 1.1, 0.02, VZ + 0.15], name: `VM ${i + 1} · vCPU ${j}`, desc: 'A virtual CPU. To the hypervisor it is just a thread that needs a real core.' })));
    const sch = b.add('vsched', labelBlock(9.2, 0.4, 1.5, HYP, 'Hypervisor scheduler', { left: true, size: 0.3 }), { at: [-6.4, 0, 2.0], name: 'Hypervisor scheduler', desc: 'Puts vCPUs on real cores, exactly like an OS scheduling threads.' });
    const hwp = b.add('cores', labelBlock(9.2, 0.4, 2.4, HW, 'Real CPU cores', { left: true, size: 0.3 }), { at: [-6.4, 0, 4.4], name: 'Physical CPU', desc: 'Four real cores.' });
    const coreX = [-9.6, -7.5, -5.4, -3.3];
    const cores = coreX.map((x, i) => b.add('core' + i, M.cpuChip({ size: 1.15, label: `C${i}` }), { at: [x, 0.4, 4.3], name: `Core ${i}`, desc: 'A real CPU core: runs one vCPU at a time.' }));
    const steal = b.add('steal', meter(1.4, PAL.danger, { label: 'steal' }), { at: [-1.4, 0, VZ], name: 'Steal time', desc: 'Time a vCPU was ready to run but every real core was busy with someone else.' });

    // ---- back-right: the two levels of address translation
    const xL = 1.2, PITCH = 0.98;
    const rowDef: [string, number, number, string, string, string][] = [
      ['gv', 4, -9.2, 'p', 'Guest virtual', 'Addresses used by a process inside VM 1.'],
      ['gp', 6, -6.6, 'g', 'Guest physical', 'What VM 1’s OS believes is physical RAM. It is not real.'],
      ['hp', 8, -3.2, 'h', 'Host physical (RAM)', 'The real RAM chips, shared by every VM.']
    ];
    const rows = rowDef.map(([id, n, z, pre, , desc]) => {
      const r = M.cellRow(n, { w: 0.9, h: 0.4, d: 1.0, labels: Array.from({ length: n }, (_, i) => `${pre}${i}`) });
      const L = n * 0.9 + (n - 1) * 0.08;
      return b.add(id, r, { at: [xL + L / 2, 0, z], name: rowDef.find(x => x[0] === id)![4], desc });
    });
    rowDef.forEach(([, , z, , label, desc], i) => b.add('hdr' + i, labelBlock(2.9, 0.5, 1.0, [PAL.p2, PAL.paper2, HW][i], label, { left: true, size: 0.3 }), { at: [xL - 1.75, 0, z], name: label, desc }));
    const GT: V3 = [xL + 7.4, 0, -7.9], EP: V3 = [xL + 9.1, 0, -4.9];
    const pt1 = b.add('gpt', labelBlock(2.3, 0.5, 1.1, PAL.p2, 'guest table', { size: 0.3 }), { at: GT, name: 'Guest page table', desc: 'Kept by the guest OS: guest virtual → guest physical.' });
    const pt2 = b.add('ept', labelBlock(2.3, 0.5, 1.1, HYP, 'EPT / NPT', { size: 0.3 }), { at: EP, name: 'Nested page table (EPT / NPT)', desc: 'Kept by the hypervisor: guest physical → host physical. The MMU walks both tables in hardware.' });
    const vmg = b.add('vmg', walls(12.4, 4.4, 1.1, PAL.p2, { label: 'Inside VM 1', opacity: 0.1, labelSize: 0.4 }), { at: [xL + 2.95, 0, -7.9], name: 'VM 1', desc: 'Everything inside these walls belongs to the guest. The EPT and the real RAM belong to the hypervisor.' });
    const ball = b.add('balloon', balloon(PAL.danger), { at: [xL + 6.9, 0.02, -6.1], name: 'Balloon driver', desc: 'A driver inside the guest that “inflates” by grabbing guest memory, so the hypervisor can hand the real RAM behind it to another VM.' });
    const cells = (id: string) => (rows.find(r => r.id === id)!.parts as any).cells as M.Cell[];
    const pos = (id: string, i: number, dy = 0.45): V3 => { const r = rows.find(x => x.id === id)!; const p = (r.parts as any).pos(i) as V3; return [r.obj.position.x + p[0], p[1] + dy, r.obj.position.z]; };
    void PITCH;
    const owner = ['VM1', 'VM1', 'VM2', 'VM1', 'VM2', 'free', 'VM2', 'free'];
    const paintHost = () => cells('hp').forEach((c, i) => c.set(owner[i] === 'free' ? '·' : owner[i], owner[i] === 'VM1' ? PAL.p2 : owner[i] === 'VM2' ? PAL.p4 : PAL.slabTop));
    const paintGuest = () => { cells('gp').forEach((c, i) => c.set(`g${i}`, PAL.paper)); cells('gv').forEach((c, i) => c.set(`p${i}`, PAL.p2)); };
    b.onReset(() => {
      paintHost(); paintGuest();
      (ball.parts as any).setSize(0.4);
      (steal.parts as any).set(0);
    });
    paintHost(); paintGuest();
    const top = (p: V3, dy = 1.4): V3 => [p[0], dy, p[2]];
    return { vmBoxes, vc, sch, hwp, cores, steal, rows, pt1, pt2, vmg, ball, cells, pos, GT, EP, top };
  },
  steps: [
    {
      label: 'vCPUs', icon: 'cpu', title: 'Virtual CPUs',
      body: ['Each VM is given some **vCPUs** (virtual CPUs). To the hypervisor, a vCPU is just a thread that needs a real core for a while.', 'So the hypervisor **schedules** vCPUs onto real cores in time slices, exactly the way an OS schedules threads, and each guest believes its CPUs are always there.'],
      widget: [{ t: 'chips', items: [['Core 0', 'VM1 · vCPU0', '#F2C46D'], ['Core 1', 'VM2 · vCPU0', '#9DB3C9'], ['Core 2', 'VM1 · vCPU1', '#F2C46D'], ['Core 3', 'VM2 · vCPU1', '#9DB3C9']] }],
      focus: ['vm0', 'vm1', 'vc00', 'vc01', 'vc10', 'vc11', 'vsched', 'cores', 'core0', 'core1', 'core2', 'core3'],
      async play(ctx, a) {
        const order = [a.vc[0][0], a.vc[1][0], a.vc[0][1], a.vc[1][1]];
        await ctx.loop(async i => {
          const shift = i % 4;
          ctx.caption(`Time slice ${i + 1}: the hypervisor places <b>four vCPUs</b> on the four real cores`);
          await a.sch.glow(0.7, 200);
          await ctx.all(...order.map((v, j) => { const c = a.cores[(j + shift) % 4]; const p = c.obj.position; return v.hop([p.x, 0.85, p.z], 800, 1.4); }));
          await ctx.all(a.sch.glow(0, 200), ...a.cores.map(c => c.glow(0.8, 200)));
          await ctx.wait(900);
          ctx.caption('Slice over: they go back, and next time they may land on <b>different cores</b>');
          await ctx.all(...a.cores.map(c => c.glow(0, 200)));
          await ctx.all(...order.map(v => v.home(700)));
          await ctx.wait(300);
        }, 200);
      }
    },
    {
      label: 'Steal time', icon: 'clock', title: 'Too many vCPUs: steal time',
      body: ['Clouds often **overcommit**: they sell more vCPUs than there are real cores, betting that not every VM is busy at once.', 'When they all are busy, some vCPUs must wait for a core. The guest sees this as **steal time**: time its CPU was ready to run but was “stolen” by another VM. High steal time means a slow VM.'],
      widget: [{ t: 'stat', v: '6 vCPUs', c: 'sharing 4 real cores: two must always wait' }, { t: 'code', code: '$ top        # inside the guest\n%Cpu(s): 61.0 us, 3.2 sy, 35.8 st\n#                         ^ steal' }],
      focus: ['vm0', 'vm1', 'vm2', 'vc00', 'vc01', 'vc10', 'vc11', 'vc20', 'vc21', 'vsched', 'cores', 'core0', 'core1', 'core2', 'core3', 'steal'],
      async play(ctx, a) {
        const all = [a.vc[0][0], a.vc[1][0], a.vc[2][0], a.vc[0][1], a.vc[1][1], a.vc[2][1]];
        let st = 0;
        await ctx.loop(async i => {
          const start = (i * 2) % 6;
          const run = [0, 1, 2, 3].map(j => all[(start + j) % 6]);
          const wait = [4, 5].map(j => all[(start + j) % 6]);
          ctx.caption('Six vCPUs want to run, but there are only <b>four cores</b>');
          await ctx.all(...run.map((v, j) => { const p = a.cores[j].obj.position; return v.hop([p.x, 0.85, p.z], 800, 1.4); }), ...wait.map(v => v.lift(0.5, 300)));
          await ctx.all(...a.cores.map(c => c.glow(0.8, 200)));
          const tags = wait.map(v => ctx.tag('waiting', v, { cls: 'bad', dy: 1.1 }));
          ctx.caption(`${wait.map(v => v.name.replace(' · ', ' ')).join(' and ')} are ready but get nothing: <b>steal time</b> grows`);
          const s0 = st; st = Math.min(0.85, st + 0.2);
          await ctx.tween(1100, k => (a.steal.parts as any).set(s0 + (st - s0) * k));
          if (st >= 0.85) st = 0.25;
          tags.forEach(t => t.remove());
          await ctx.all(...a.cores.map(c => c.glow(0, 200)));
          await ctx.all(...all.map(v => v.home(600)));
        }, 200);
      }
    },
    {
      label: 'Two-level paging', icon: 'stack', title: 'Two levels of translation',
      body: ['Inside a VM, a process uses virtual addresses as usual, and the guest OS maps them to what it believes is physical RAM: **guest physical** addresses.', 'But that “RAM” is itself virtual. The hypervisor maps guest physical to **host physical**, the real chips. Hardware **nested paging** (Intel EPT, AMD NPT) lets the MMU walk both tables on its own.'],
      widget: [{ t: 'states', items: ['Guest virtual', 'Guest physical', 'Host physical'], cycle: true }],
      focus: ['vmg', 'gv', 'gp', 'hp', 'gpt', 'ept', 'hdr0', 'hdr1', 'hdr2'],
      async play(ctx, a) {
        const map: [number, number, number][] = [[0, 3, 1], [1, 0, 3], [2, 5, 0], [3, 2, 6]];
        await ctx.loop(async i => {
          const [v, g, h] = map[i % 4];
          const cv = a.cells('gv')[v], cg = a.cells('gp')[g], ch = a.cells('hp')[h];
          ctx.beat(0); ctx.caption(`A process in VM 1 touches <b>page p${v}</b> (a guest virtual address)`);
          cv.set(`p${v}`, PAL.accent2);
          const pk = ctx.spawn(M.token(`p${v}`, PAL.p2, { size: 0.6, h: 0.4 }), a.pos('gv', v));
          await pk.pulse(1, 0.2);
          ctx.caption(`The <b>guest page table</b> says: p${v} → g${g}`);
          await a.pt1.glow(1, 200);
          await pk.path([a.top(a.pos('gv', v)), a.top(a.GT, 1.6), [a.GT[0], 0.9, a.GT[2]]], 110);
          await a.pt1.pulse(1, 0.06);
          ctx.beat(1);
          await pk.path([a.top(a.GT, 1.6), a.top(a.pos('gp', g)), a.pos('gp', g)], 110);
          cg.set(`g${g}`, PAL.p2); pk.parts.set(`g${g}`);
          await a.pt1.glow(0, 200);
          ctx.caption(`That “physical” page is not real either. The hypervisor’s <b>EPT</b> says: g${g} → h${h}`);
          await a.pt2.glow(1, 200);
          await pk.path([a.top(a.pos('gp', g)), a.top(a.EP, 1.6), [a.EP[0], 0.9, a.EP[2]]], 110);
          await a.pt2.pulse(1, 0.06);
          ctx.beat(2);
          await pk.path([a.top(a.EP, 1.6), a.top(a.pos('hp', h)), a.pos('hp', h)], 110);
          await pk.pulse(2, 0.2); void ch;
          ctx.caption(`Real RAM frame <b>h${h}</b>. The MMU walked both tables in hardware`);
          await ctx.wait(1000);
          pk.obj.removeFromParent();
          cg.set(`g${g}`, PAL.paper); cv.set(`p${v}`, PAL.p2);
          await a.pt2.glow(0, 200);
        }, 200);
      }
    },
    {
      label: 'Ballooning', icon: 'memory', title: 'Taking memory back: the balloon',
      body: ['Hypervisors often promise VMs more RAM in total than really exists (**overcommit**). When real RAM runs short, they need a polite way to take some back.', 'A **balloon driver** inside the guest “inflates”: it asks the guest OS for memory and holds on to it. The real frames behind those pages are now unused, so the hypervisor hands them to another VM.'],
      widget: [{ t: 'mem', parts: [['VM1', 35, '#F2C46D'], ['VM2', 30, '#9DB3C9'], ['shared', 15, '#8DBF8A'], ['free', 20, 'transparent']], cap: ['0', 'host RAM', '64 GB'] }],
      focus: ['vmg', 'gp', 'hp', 'ept', 'balloon', 'hdr1', 'hdr2'],
      async play(ctx, a) {
        const hp = a.cells('hp'), gp = a.cells('gp');
        const pairs: [number, number][] = [[4, 0], [5, 3]];
        await ctx.loop(async () => {
          ctx.caption('VM 2 needs more memory, but the real RAM is <b>nearly full</b>');
          await ctx.all(...[2, 4, 6].map(f => ctx.send([a.top(a.EP, 1.8), a.pos('hp', f)], { color: PAL.p4, speed: 60, size: 0.3 })));
          await a.rows[2].pulse(1, 0.03);
          ctx.caption('The hypervisor tells VM 1’s <b>balloon driver</b> to inflate');
          await ctx.send([a.top(a.EP, 1.2), [a.EP[0] - 1.2, 2.2, -6.0], above(a.ball, 0.2)], { color: PAL.accent2, label: 'inflate', speed: 50, size: 0.6 });
          await ctx.tween(1100, k => (a.ball.parts as any).setSize(0.4 + 0.75 * k));
          ctx.caption('The balloon grabs guest pages <b>g4</b> and <b>g5</b>. VM 1’s OS just sees a driver using memory');
          for (const [g] of pairs) { gp[g].set('bal', PAL.danger); await ctx.wait(250); }
          await ctx.wait(500);
          ctx.caption('The real frames behind them, <b>h0</b> and <b>h3</b>, are now unused: the hypervisor takes them back');
          for (const [g, f] of pairs) {
            await ctx.send([a.pos('gp', g), a.top(a.EP, 1.4), a.pos('hp', f)], { color: PAL.danger, speed: 55, size: 0.3 });
            hp[f].set('·', PAL.slabTop);
          }
          ctx.caption('…and gives them to <b>VM 2</b>');
          for (const [, f] of pairs) { hp[f].set('VM2', PAL.p4); await ctx.wait(300); }
          await ctx.wait(1100);
          ctx.caption('When memory is plentiful again, the balloon <b>deflates</b> and VM 1 gets it back');
          await ctx.tween(900, k => (a.ball.parts as any).setSize(1.15 - 0.75 * k));
          for (const [g, f] of pairs) { gp[g].set(`g${g}`, PAL.paper); hp[f].set('VM1', PAL.p2); }
          await ctx.wait(900);
        }, 200);
      }
    },
    {
      label: 'Sharing pages', icon: 'copy', title: 'Sharing identical pages',
      body: ['Two VMs running the same OS hold many **identical pages**: the same kernel code, the same libraries.', 'The hypervisor can scan for pages with the same bytes and keep **one shared copy**, marked read-only (**deduplication**). If a VM later writes to it, it gets its own private copy again. Overdo overcommit, though, and every VM starts **swapping**.'],
      widget: [{ t: 'states', items: ['Find identical pages', 'Keep one copy', 'Write → private copy'], cycle: true }, { t: 'tip', text: 'This is copy-on-write again, the same trick `fork()` uses, now between whole machines.' }],
      focus: ['hp', 'hdr2', 'ept'],
      async play(ctx, a) {
        const hp = a.cells('hp');
        const arc = (f: number, t: number): V3[] => [a.pos('hp', f), lerp3(a.pos('hp', f, 1.6), a.pos('hp', t, 1.6), 0.5), a.pos('hp', t)];
        await ctx.loop(async () => {
          hp[1].set('libc', PAL.p2); hp[4].set('libc', PAL.p4);
          ctx.beat(0); ctx.caption('Frames h1 (VM 1) and h4 (VM 2) hold <b>the same bytes</b>: a copy of libc');
          const t1 = ctx.tag('same bytes', a.pos('hp', 1, 1.4), { cls: 'accent' }), t2 = ctx.tag('same bytes', a.pos('hp', 4, 1.4), { cls: 'accent' });
          await ctx.wait(1400); t1.remove(); t2.remove();
          ctx.beat(1); ctx.caption('The hypervisor keeps <b>one shared, read-only copy</b>. Frame h4 is free again');
          await ctx.send(arc(4, 1), { color: PAL.p4, speed: 60 });
          hp[1].set('libc', PAL.ok); hp[4].set('·', PAL.slabTop);
          await stamp(ctx, a.pos('hp', 1, 1.4), true, 'shared by VM 1 + VM 2', 1400);
          ctx.beat(2); ctx.caption('VM 2 <b>writes</b> to it: the hypervisor first makes VM 2 a private copy');
          await ctx.send([a.top(a.EP, 1.6), a.pos('hp', 1)], { color: PAL.danger, label: 'write', speed: 55, size: 0.6 });
          await ctx.send(arc(1, 5), { color: PAL.p4, speed: 60 });
          hp[5].set('libc', PAL.p4); hp[1].set('libc', PAL.p2);
          await ctx.wait(1300);
          hp[5].set('·', PAL.slabTop); hp[1].set('VM1', PAL.p2); hp[4].set('VM2', PAL.p4);
          await ctx.wait(300);
        }, 200);
      }
    }
  ]
});

/* =========================================================
   4. Containers
   ========================================================= */
const containers = defineLesson({
  id: 'containers',
  title: 'Containers',
  sub: 'Isolation without a second kernel.',
  min: 7,
  learn: [['What a container really is', 1], ['How namespaces limit what a process sees', 2], ['How cgroups limit what it uses', 3], ['How images package an app', 4]],
  scene: b => {
    const T = terrace(b, [0.6, 0, 0], 10.8, 5.8, [
      { id: 'hw', label: 'Hardware', color: HW, h: 0.6, desc: 'One machine: CPU, RAM, disk, network card.' },
      { id: 'kern', label: 'Host kernel (Linux)', color: KERN, h: 0.55, desc: 'The one and only kernel. Every container’s processes make system calls straight into it.' }
    ], { step: 1.4 }).tiers;
    const hw = stripTokens(b, 'hwi', T[0], ['CPU', 'RAM', 'Disk', 'NIC'], { span: 8.6 });
    const defs: [string, string, string][] = [['web', 'nginx', PAL.p1], ['db', 'postgres', PAL.p4], ['cache', 'redis', PAL.p2]];
    const X = [-2.8, 0.6, 4.0];
    const cs = defs.map(([label, app, color], i) => vmBox(b, 'c' + i, [X[i], T[1].top, T[1].z - 0.55], { label, kernel: null, color, app, w: 3.0, d: 2.7, appColor: PAL.paper }));
    // cgroup meters on the kernel's front strip
    const meters = X.map((x, i) => [
      b.add(`cpu${i}`, meter(1.3, PAL.p4, { limit: 0.6, label: 'cpu' }), { at: [x - 0.5, T[1].top, T[1].strip + 0.1], name: `${defs[i][0]}: CPU limit`, desc: 'cgroup cpu.max: this container may use at most 0.6 of a core.' }),
      b.add(`mem${i}`, meter(1.3, PAL.p2, { limit: 0.75, label: 'mem' }), { at: [x + 0.5, T[1].top, T[1].strip + 0.1], name: `${defs[i][0]}: memory limit`, desc: 'cgroup memory.max: going past the red line gets the container killed.' })
    ]);
    // image registry (left)
    b.add('reg', M.platform(3.0, 4.6, { label: 'Image' }), { at: [-9.0, 0, 0.2], name: 'Container image', desc: 'A read-only bundle of files: base OS files, libraries, the app and its settings.' });
    const layerDefs: [string, string][] = [['base files', '#9AA5A0'], ['libraries', PAL.p3], ['nginx app', PAL.p1], ['config', PAL.paper]];
    const img = layerDefs.map(([l, c], i) => b.add('img' + i, labelBlock(2.2, 0.36, 2.2, c, l, { size: 0.18 }), { at: [-9.0, 0.32 + i * 0.4, 0.2], name: `Image layer: ${l}`, desc: 'One read-only layer of the image. Containers from the same image share these layers.' }));
    b.onReset(() => meters.flat().forEach(m => (m.parts as any).set(0.2)));
    meters.flat().forEach(m => (m.parts as any).set(0.2));
    return { T, hw, cs, meters, img, kern: T[1].a };
  },
  steps: [
    {
      label: 'Shared kernel', icon: 'box', title: 'One kernel, many boxes',
      body: ['A **container** is not a little computer. It is a group of ordinary processes that the kernel **isolates**: they get their own files, network and process list, but they all share the host’s one **kernel**.', 'There is no guest OS to boot, so a container starts in milliseconds and costs almost no memory.'],
      widget: [{ t: 'layers', rows: [['Containers', ['web', 'db', 'cache']], ['Host kernel', ['namespaces', 'cgroups'], true], ['Hardware', ['CPU', 'RAM']]] }, { t: 'stat', v: '~50 ms', c: 'to start a container; there is no kernel to boot' }],
      focus: ['hw', 'kern', ...boxIds('c0', false), ...boxIds('c1', false), ...boxIds('c2', false), 'hwi0', 'hwi3'],
      async play(ctx, a) {
        await ctx.loop(async i => {
          const c = a.cs[i % 3], col = [PAL.p1, PAL.p4, PAL.p2][i % 3], dst = a.hw[i % 4];
          ctx.caption(`<b>${c.box.name}</b>: its app makes a system call straight into the <b>shared host kernel</b>`);
          await c.app.lift(0.3, 200);
          await ctx.send([above(c.app, 0.1), [c.at[0], a.T[1].top + 0.3, c.at[2] + 0.4]], { color: col, label: 'syscall', speed: 60, size: 0.6 });
          await a.kern.pulse(1, 0.03);
          await ctx.send([[c.at[0], a.T[1].top + 0.3, a.T[1].strip], above(dst, 0.2)], { color: PAL.accent2, speed: 60 });
          await dst.pulse(1, 0.12);
          await c.app.home(200);
          if (i % 3 === 2) {
            ctx.caption('No guest kernel anywhere: three boxes, <b>one kernel</b>');
            await ctx.all(a.kern.glow(1, 300), ...a.cs.map(x => x.box.pulse(1, 0.04)));
            await ctx.wait(900); await a.kern.glow(0, 300);
          }
        }, 150);
      }
    },
    {
      label: 'Namespaces', icon: 'eye', title: 'Namespaces: what you can see',
      body: ['**Namespaces** give a group of processes their own private view of the system: their own process IDs, their own file tree, their own network interfaces and hostname, their own user IDs.', 'Inside a container your app can be **PID 1** and **root**, while the host sees it as process 4182 run by an ordinary user. Things outside its namespaces simply do not exist for it.'],
      widget: [{ t: 'list', items: ['**pid**: own process tree (app is PID 1)', '**mnt**: own file tree (its image is /)', '**net**: own interfaces and IP', '**user**: root inside, nobody outside'], cycle: true }],
      focus: ['kern', ...boxIds('c0', false), ...boxIds('c1', false), ...boxIds('c2', false), 'hwi3'],
      async play(ctx, a) {
        const pids = ['4182', '4190', '4201'], ips = ['10.0.0.2', '10.0.0.3', '10.0.0.4'];
        await ctx.loop(async i => {
          const k = i % 4;
          ctx.beat(k);
          let tags: { remove: () => void }[] = [];
          if (k === 0) {
            ctx.caption('<b>pid</b>: inside, each app is process number 1…');
            tags = a.cs.map(c => ctx.tag('PID 1', c.app, { cls: 'mono', dy: 1.0 }));
            await ctx.wait(1300);
            ctx.caption('…but the host kernel knows them as ' + pids.map(p => `<b>${p}</b>`).join(', '));
            tags.forEach(t => t.remove());
            tags = a.cs.map((c, j) => ctx.tag(`host: ${pids[j]}`, c.app, { cls: 'mono', dy: 1.0 }));
            await a.kern.pulse(1, 0.03);
            await ctx.wait(1300);
            ctx.caption('web tries to look at db’s process: it is <b>not in its namespace</b>');
            await blocked(ctx, [above(a.cs[0].app, 0.2), lerp3(above(a.cs[0].app, 0.2), above(a.cs[1].app, 0.2), 0.55)], { text: '✕ no such process', speed: 60 });
          } else if (k === 1) {
            ctx.caption('<b>mnt</b>: each container sees its own image as the whole file system “/”');
            tags = a.cs.map((c, j) => ctx.tag(`/ = ${['nginx', 'postgres', 'redis'][j]} image`, c.box, { cls: 'mono', dy: 1.9 }));
            await ctx.all(...a.cs.map(c => c.app.pulse(2, 0.1)));
            await ctx.wait(1500);
          } else if (k === 2) {
            ctx.caption('<b>net</b>: each container gets its own network interface and IP address');
            tags = a.cs.map((c, j) => ctx.tag(ips[j], c.box, { cls: 'mono', dy: 1.9 }));
            await ctx.send([above(a.hw[3], 0.2), [a.hw[3].obj.position.x, 2.4, a.T[1].strip], above(a.cs[0].app, 0.2)], { color: PAL.p1, label: ':80', speed: 55, size: 0.6 });
            await a.cs[0].app.pulse(1, 0.15);
            await ctx.wait(700);
          } else {
            ctx.caption('<b>user</b>: “root” inside the container is an ordinary, powerless user outside');
            tags = a.cs.map(c => ctx.tag('root inside', c.app, { cls: 'ok', dy: 1.0 }));
            await ctx.wait(1300);
            tags.forEach(t => t.remove());
            tags = a.cs.map((c, j) => ctx.tag(`uid 10000${j} outside`, c.app, { cls: 'mono', dy: 1.0 }));
            await ctx.wait(1300);
          }
          tags.forEach(t => t.remove());
          await ctx.wait(300);
        }, 200);
      }
    },
    {
      label: 'cgroups', icon: 'gear', title: 'cgroups: how much you can use',
      body: ['Namespaces control what a container can **see**. **Control groups** (cgroups) control how much it can **use**: CPU time, memory, disk I/O, number of processes.', 'Go over the CPU limit and the container is slowed down (**throttled**). Go over the memory limit and the kernel kills it. One noisy container cannot starve the others.'],
      widget: [{ t: 'code', code: '$ docker run --cpus=0.6 --memory=512m nginx\n# → cgroup limits: cpu.max, memory.max' }],
      focus: ['kern', ...boxIds('c0', false), ...boxIds('c1', false), ...boxIds('c2', false), 'cpu0', 'mem0', 'cpu1', 'mem1', 'cpu2', 'mem2'],
      async play(ctx, a) {
        const set = (m: Actor, v: number, c?: string) => (m.parts as any).set(v, c);
        await ctx.loop(async i => {
          if (i % 2 === 0) {
            const c = a.cs[0], [cm] = a.meters[0];
            ctx.caption('<b>web</b> gets a traffic spike and wants all the CPU it can get');
            await c.app.glow(1, 200);
            await ctx.tween(1200, k => set(cm, 0.2 + 0.4 * k));
            ctx.caption('Its cgroup says <b>0.6 of a core</b>: it is throttled at the line, the others keep their share');
            const t = ctx.tag('cpu.max reached: throttled', cm, { cls: 'bad', dy: 1.9 });
            for (let j = 0; j < 3; j++) { await ctx.tween(260, k => set(cm, 0.6 - 0.05 * Math.sin(k * Math.PI))); }
            await ctx.all(a.meters[1][0].pulse(1, 0.1), a.meters[2][0].pulse(1, 0.1));
            await ctx.wait(500); t.remove();
            await ctx.tween(500, k => set(cm, 0.6 - 0.4 * k)); await c.app.glow(0, 200);
          } else {
            const c = a.cs[2], [, mm] = a.meters[2];
            ctx.caption('<b>cache</b> has a memory leak and keeps growing…');
            const ml = ctx.tag('memory.max', mm, { cls: 'mono', dy: 1.9 });
            await c.app.glow(1, 200);
            await ctx.tween(1600, k => set(mm, 0.2 + 0.6 * k, k > 0.9 ? PAL.danger : PAL.p2));
            ctx.caption('…past its <b>memory.max</b> line: the kernel kills it (out of memory). The others are untouched');
            c.app.tint(PAL.danger);
            await ctx.all(shake(ctx, c.app), stamp(ctx, c.box, false, '✕ OOM killed', 1100, 1.9));
            await ctx.tween(400, k => set(mm, 0.8 - 0.8 * k, PAL.p2)); ml.remove();
            c.app.show(false); await ctx.wait(600);
            ctx.caption('It is restarted fresh, with the same limit');
            c.app.tint(PAL.paper); await popIn(c.app, 400); set(mm, 0.2);
            await c.app.glow(0, 200);
          }
          await ctx.wait(500);
        }, 200);
      }
    },
    {
      label: 'Images', icon: 'layers', title: 'Images: shipping the app with its files',
      body: ['A container starts from an **image**: a stack of read-only layers holding the base files, libraries, the app and its settings. Docker, Podman and Kubernetes all use the same format.', '`docker run` unpacks the image as the container’s “/”, then asks the kernel for namespaces and cgroups and starts the app. Containers from one image share its layers on disk.'],
      widget: [{ t: 'states', items: ['Image layers', 'Namespaces', 'cgroups', 'Start the app'], cycle: true }, { t: 'code', code: '$ docker run -d --name web nginx\n# pulls layers, sets up namespaces + cgroups,\n# starts nginx as a normal host process' }],
      focus: ['reg', 'img0', 'img1', 'img2', 'img3', 'kern', ...boxIds('c0', false), 'cpu0', 'mem0'],
      async play(ctx, a) {
        const c = a.cs[0];
        const ids = boxIds('c0', false);
        await ctx.loop(async () => {
          ids.forEach(id => ctx.actor(id).show(false));
          ctx.beat(0); ctx.caption('<b>docker run nginx</b>: the image’s layers are stacked into the container’s file tree');
          for (let j = 0; j < 4; j++) {
            await ctx.send([above(a.img[j], 0.1), [-5.5, 3.2, -0.4], [c.at[0], c.at[1] + 0.5 + j * 0.15, c.at[2]]], { color: [ '#9AA5A0', PAL.p3, PAL.p1, PAL.paper][j], speed: 45, size: 0.45 });
          }
          await popIn(ctx.actor('c0:libs'), 300);
          ctx.beat(1); ctx.caption('The kernel creates fresh <b>namespaces</b>: the walls go up');
          await popIn(c.box, 400); await a.kern.pulse(1, 0.03);
          ctx.beat(2); ctx.caption('…and a <b>cgroup</b> with its CPU and memory limits');
          await ctx.all(a.meters[0][0].pulse(2, 0.15), a.meters[0][1].pulse(2, 0.15));
          ctx.beat(3); ctx.caption('The app starts as an ordinary host process. <b>Ready in milliseconds</b>');
          await popIn(c.app, 350);
          await stamp(ctx, c.box, true, '✓ running', 1100, 1.9);
          await ctx.wait(700);
        }, 200);
      }
    }
  ]
});

/* =========================================================
   5. VMs vs containers
   ========================================================= */
const vmsVsContainers = defineLesson({
  id: 'vms-vs-containers',
  title: 'VMs vs Containers',
  sub: 'Choosing the right kind of box.',
  min: 5,
  learn: [['VMs virtualise hardware, containers virtualise the OS', 1], ['Why containers start so much faster', 2], ['How clouds combine both', 3], ['When to choose which', 4]],
  scene: b => {
    const LX = -4.4, LZ = 3.4, RX = 4.4, RZ = -3.4;
    const L = terrace(b, [LX, 0, LZ], 7.0, 5.4, [
      { id: 'hwA', label: 'Hardware', color: HW, h: 0.6, desc: 'Machine running virtual machines.' },
      { id: 'hyp', label: 'Hypervisor', color: HYP, h: 0.5, desc: 'Splits the hardware into VMs.' }
    ], { step: 1.3 }).tiers;
    const hwA = stripTokens(b, 'ha', L[0], ['CPU', 'RAM', 'Disk'], { span: 5.4 });
    const vms = [vmBox(b, 'vA', [LX - 1.7, L[1].top, L[1].z - 0.15], { label: 'VM 1', kernel: 'Linux', color: PAL.p2, app: 'web', w: 3.1, d: 2.9 }),
                 vmBox(b, 'vB', [LX + 1.7, L[1].top, L[1].z - 0.15], { label: 'VM 2', kernel: 'Linux', color: PAL.p5, app: 'db', w: 3.1, d: 2.9 })];
    // containers that appear inside VM 2 in the "Together" step
    const inner = [0, 1].map(j => b.add('in' + j, M.token(['api', 'jobs'][j], PAL.p1, { size: 0.9, h: 0.75 }), { at: [LX + 1.7 - 0.6 + j * 1.2, L[1].top + 0.47, L[1].z - 0.0], name: ['api container', 'jobs container'][j], desc: 'A container running inside a VM: the VM walls off the customer, the container packages the app.', hidden: true }));
    const R = terrace(b, [RX, 0, RZ], 7.0, 5.4, [
      { id: 'hwB', label: 'Hardware', color: HW, h: 0.6, desc: 'Machine running containers.' },
      { id: 'kern', label: 'Host kernel', color: KERN, h: 0.5, desc: 'One kernel shared by every container.' }
    ], { step: 1.3 }).tiers;
    const hwB = stripTokens(b, 'hb', R[0], ['CPU', 'RAM', 'Disk'], { span: 5.4 });
    const cs = ['web', 'db', 'api'].map((l, i) => vmBox(b, 'k' + i, [RX - 2.2 + i * 2.2, R[1].top, R[1].z - 0.15], { label: l, kernel: null, color: [PAL.p1, PAL.p4, PAL.p2][i], app: l, w: 2.05, d: 2.6, appColor: PAL.paper }));
    b.tag('Virtual machines', [-2.2, 0, 4.3], { cls: 'title', parent: L[0].a });
    b.tag('Containers', [-2.2, 0, 4.3], { cls: 'title', parent: R[0].a });
    return { L, R, hwA, hwB, vms, cs, inner, hyp: L[1].a, kern: R[1].a };
  },
  steps: [
    {
      label: 'Compare', icon: 'swap', title: 'Side by side',
      body: ['VMs virtualise the **hardware**: every VM carries a full guest kernel on top of the hypervisor. Containers virtualise the **OS**: they are isolated processes sharing one kernel.', 'So VMs are heavier but isolate more strongly; containers are lighter and much faster to start.'],
      widget: [{ t: 'table', head: ['', 'VM', 'Container'], rows: [['Kernel', 'own', 'shared'], ['Boot', 'seconds', 'milliseconds'], ['Size', 'GBs', 'MBs'], ['Isolation', 'strong', 'good']] }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        await ctx.loop(async i => {
          const v = a.vms[i % 2], c = a.cs[i % 3];
          ctx.caption('VM: app → <b>its own kernel</b> → hypervisor → hardware. Container: app → <b>shared kernel</b> → hardware');
          await ctx.all(
            (async () => {
              await ctx.send([above(v.app, 0.1), above(v.k!, 0.1)], { color: i % 2 ? PAL.p5 : PAL.p2, speed: 60 });
              await v.k!.pulse(1, 0.05);
              await ctx.send([above(v.k!, 0.1), onStrip(a.L[1], v.at[0], 0.3), above(a.hwA[i % 3], 0.2)], { color: i % 2 ? PAL.p5 : PAL.p2, speed: 60 });
              await a.hwA[i % 3].pulse(1, 0.12);
            })(),
            (async () => {
              await ctx.send([above(c.app, 0.1), onStrip(a.R[1], c.at[0], 0.3)], { color: [PAL.p1, PAL.p4, PAL.p2][i % 3], speed: 60 });
              await a.kern.pulse(1, 0.03);
              await ctx.send([onStrip(a.R[1], c.at[0], 0.3), above(a.hwB[i % 3], 0.2)], { color: [PAL.p1, PAL.p4, PAL.p2][i % 3], speed: 60 });
              await a.hwB[i % 3].pulse(1, 0.12);
            })()
          );
          await ctx.wait(300);
        }, 200);
      }
    },
    {
      label: 'Boot race', icon: 'speed', title: 'Starting up: seconds vs milliseconds',
      body: ['Starting a VM means booting a whole operating system: firmware, kernel, drivers, services. That takes **seconds** (sometimes a minute) and gigabytes of memory.', 'Starting a container just creates namespaces and a cgroup and launches one process on a kernel that is **already running**. That takes **milliseconds**.'],
      widget: [{ t: 'compare', a: ['New VM', 'boot firmware + kernel + services: seconds'], b: ['New container', 'namespaces + cgroup + one process: ms'], hl: 'b' }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const v = a.vms[1], c = a.cs[2];
        await ctx.loop(async () => {
          parts(v).forEach(x => x.show(false)); parts(c).forEach(x => x.show(false));
          ctx.caption('<b>Go!</b> Start one VM and one container at the same moment');
          await ctx.wait(700);
          const tv = ctx.tag('0.0 s', [v.at[0], 3.4, v.at[2]], { cls: 'mono' });
          await popIn(c.libs!, 120); await popIn(c.box, 120); await popIn(c.app, 120);
          await stamp(ctx, c.box, true, '✓ ready in 0.05 s', 900, 1.7);
          ctx.caption('The container is <b>already running</b>; the VM is still booting its kernel…');
          await popIn(v.box, 300);
          const t0 = performance.now();
          const tick = ctx.every(() => tv.set(`${(((performance.now() - t0) / 1000) * 3).toFixed(1)} s`));
          await growUp(ctx, v.k!, 2600);
          ctx.caption('…then its services, and finally the app');
          await ctx.wait(700);
          await popIn(v.app, 300);
          tick();
          tv.set('≈ 9 s'); tv.cls('ok');
          await stamp(ctx, v.box, true, '✓ VM ready', 1000, 2.5);
          tv.remove();
          await ctx.wait(800);
        }, 200);
      }
    },
    {
      label: 'Together', icon: 'layers', title: 'Often used together',
      body: ['Clouds usually run **containers inside VMs**. The VM is the strong wall between different customers; the containers package and ship each customer’s apps.', 'Micro-VMs such as Firecracker blur the line: a tiny VM with a stripped-down kernel that boots in about **125 ms**, giving VM-strength isolation at nearly container speed.'],
      widget: [{ t: 'layers', rows: [['Containers', ['api', 'jobs']], ['Guest kernel', ['Linux']], ['Hypervisor', ['VM per customer'], true], ['Hardware', ['cloud server']]] }, { t: 'stat', v: '~125 ms', c: 'Firecracker micro-VM boot time' }],
      focus: ['hwA', 'hyp', ...boxIds('vA'), ...boxIds('vB'), 'in0', 'in1', 'ha0', 'ha1', 'ha2'],
      async play(ctx, a) {
        const v = a.vms[1];
        await ctx.loop(async i => {
          if (i % 3 === 0) {
            v.app.show(false); a.inner.forEach(x => x.show(false));
            ctx.caption('Customer B gets a <b>VM</b> of their own, walled off from customer A');
            await v.box.pulse(1, 0.05); await ctx.wait(500);
            ctx.caption('Inside it, their apps run as <b>containers</b>: api and jobs');
            for (const x of a.inner) await popIn(x, 350);
            await ctx.wait(600);
          }
          const x = a.inner[i % 2];
          ctx.caption(`<b>${x.name}</b> → guest kernel → hypervisor → hardware`);
          await ctx.send([above(x, 0.1), above(v.k!, 0.1), onStrip(a.L[1], v.at[0], 0.3), above(a.hwA[i % 3], 0.2)], { color: PAL.p1, speed: 60 });
          await a.hwA[i % 3].pulse(1, 0.12);
          if (i % 3 === 2) {
            ctx.caption('Customer A’s VM cannot reach into B’s, even if a container in B is hacked');
            await blocked(ctx, [above(a.vms[0].app, 0.2), lerp3(above(a.vms[0].app, 0.2), above(v.app, 0.4), 0.5)], { text: '✕ other customer', speed: 60 });
          }
          await ctx.wait(300);
        }, 200);
      }
    },
    {
      label: 'Choose', icon: 'check', title: 'Which to pick',
      body: ['Need a **different OS** (Windows on a Linux server) or hard walls between strangers? Use a **VM**. Want to ship and scale an app quickly on the same kernel? Use a **container**.', 'Both are the OS’s oldest job, sharing hardware safely, done at a bigger scale.'],
      widget: [{ t: 'compare', a: ['Choose a VM', 'Different OS, untrusted tenants'], b: ['Choose a container', 'Fast deploys, same kernel'] }, { t: 'list', items: ['Run Windows on a Linux host → **VM**', 'Ship 50 copies of a web app → **containers**', 'Host strangers’ code → **VM** (maybe with containers inside)', 'Test an app on your laptop → **container**'], cycle: true }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        await ctx.loop(async i => {
          const k = i % 4;
          ctx.beat(k);
          const vm = k === 0 || k === 2;
          const tg = vm ? a.vms[k === 0 ? 0 : 1] : a.cs[k === 1 ? 0 : 1];
          ctx.caption(['Run <b>Windows</b> on a Linux server: it needs its own kernel → <b>VM</b>', 'Ship <b>50 copies</b> of a web app: light and fast → <b>containers</b>', 'Run <b>strangers’ code</b>: strongest walls → <b>VM</b>', 'Test an app on your laptop: start in a blink → <b>container</b>'][k]);
          await ctx.all(...parts(tg).map(x => x.glow(1, 250)), (vm ? a.hyp : a.kern).glow(0.6, 250));
          if (k === 1) await ctx.all(...a.cs.map(c => c.app.pulse(2, 0.12)));
          else await ctx.all(...parts(tg).map(x => x.pulse(1, 0.05)));
          await stamp(ctx, tg.box, true, vm ? '✓ VM' : '✓ container', 1300, vm ? 2.5 : 1.8);
          await ctx.all(...parts(tg).map(x => x.glow(0, 250)), (vm ? a.hyp : a.kern).glow(0, 250));
          await ctx.wait(300);
        }, 200);
      }
    }
  ]
});

void THREE; void pcolor;

export const virtualization: Module = {
  id: 'virtualization', n: '09', name: 'Virtualization', icon: 'box',
  lessons: [whatIs, hypervisors, cpuMem, containers, vmsVsContainers]
};
