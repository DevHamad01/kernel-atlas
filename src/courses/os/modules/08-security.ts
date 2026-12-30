/* =========================================================
   Module 08 · Protection & Security
   ========================================================= */
import * as THREE from 'three';
import { defineLesson, type Module } from '@/platform/types';
import type { Actor } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL, textOn } from '@/engine/materials';
import { pcolor } from '../kits/common';
import { labelBlock, walls, cameraModel, pinModel, printerModel, dbModel, above, blocked, stamp, shake, popIn, swing, resetGate, fitText, lerp3 } from '../kits/security';

const { PI } = Math;
const SQ = Math.SQRT1_2;

/* ---------------- helpers local to this module ---------------- */
function ringModel(R: number, h: number, color: string, label: string, labelR: number) {
  const g = new THREE.Group();
  const c = M.cyl(R, R, h, color, { seg: 72, edges: true });
  c.position.y = h / 2; g.add(c);
  const t = M.flatText(label, 1, { size: 40, weight: 700, color: textOn(color), height: 0.3, angle: PI / 4 });
  t.position.set(labelR * SQ, h + 0.004, labelR * SQ);
  g.add(t);
  return { obj: g, parts: {} };
}
function diskModel() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const c = M.cyl(0.6, 0.6, 0.3, PAL.dark ? '#7E8886' : '#C2C6C6', { edges: true, metal: 0.35, rough: 0.45 }); c.position.y = 0.15 + i * 0.34; g.add(c); }
  return { obj: g, parts: {} };
}
/** a flat card lying on a surface with its label on top */
const plaque = (w: number, d: number, color: string, label: string) => labelBlock(w, 0.14, d, color, label, { top: true, face: false, size: 0.2 });

/* =========================================================
   1. Protection rings
   ========================================================= */
const protectionRings = defineLesson({
  id: 'protection-rings',
  title: 'Protection Rings & Isolation',
  sub: 'Hardware-enforced walls between programs.',
  min: 6,
  learn: [['What privilege rings are', 1], ['Why apps cannot touch hardware directly', 2], ['The four kinds of isolation', 3], ['The principle of least privilege', 4]],
  scene: b => {
    const C: V3 = [-2.6, 0, 0];
    const at = (y: number): V3 => [C[0], y, C[2]];
    const rM1 = b.add('ringM1', ringModel(4.7, 0.22, '#5E6B67', 'Ring −1 · hypervisor', 4.42), { at: at(0), name: 'Ring −1 (hypervisor)', desc: 'Optional level below the kernel, used when the machine runs virtual machines.' });
    const r3 = b.add('ring3', ringModel(4.1, 0.35, PAL.p3, 'Ring 3 · apps', 3.68), { at: at(0.22), name: 'Ring 3 (user mode)', desc: 'Where every app runs. Ordinary instructions only, own memory only.' });
    const r2 = b.add('ring2', ringModel(3.25, 0.65, PAL.paper2, 'Ring 2', 2.85), { at: at(0.22), name: 'Ring 2', desc: 'Exists on x86 but most operating systems leave it unused.' });
    const r1 = b.add('ring1', ringModel(2.45, 0.95, '#B4BEBA', 'Ring 1', 2.05), { at: at(0.22), name: 'Ring 1', desc: 'Exists on x86 but most operating systems leave it unused.' });
    const r0 = b.add('ring0', ringModel(1.65, 1.3, PAL.accent2, 'Ring 0', 1.2), { at: at(0.22), name: 'Ring 0 (kernel mode)', desc: 'The kernel: every instruction, all memory, all devices.' });
    const kernel = b.add('kernel', M.token('kernel', PAL.accent, { size: 1.15, h: 0.5 }), { at: [C[0] - 0.3, 1.52, C[2] - 0.3], name: 'Kernel', desc: 'The only code that may touch the hardware directly.' });
    const appDefs: [string, string, number][] = [['Web', 'Browser tab', 105], ['Game', 'A game', 135], ['Viewer', 'Image viewer', 165]];
    const apps = appDefs.map(([l, n, deg], i) => {
      const a = deg * PI / 180, r = 3.68;
      return b.add('app' + i, M.token(l, pcolor(i === 2 ? 3 : i), { size: 0.95, h: 0.6 }), { at: [C[0] + Math.cos(a) * r, 0.57, C[2] + Math.sin(a) * r], name: n, desc: 'An app running in ring 3.' });
    });
    const gate = b.add('gate', M.gate({ w: 1.3 }), { at: [C[0], 1.17, C[2] + 2.05], scale: 0.55, name: 'System call gate', desc: 'The only door inward: a fixed, trusted entry point into the kernel.' });
    resetGate(b, gate);
    // hardware
    const hw = b.add('hw', M.platform(4.4, 3.8, { label: 'Hardware' }), { at: [5.6, 0, -2.6], name: 'Hardware', desc: 'Only ring 0 may touch it.' });
    const disk = b.add('disk', diskModel(), { at: [4.5, 0.32, -3.4], name: 'Disk', desc: 'A device. Apps must ask the kernel to use it.' });
    const ram = b.add('ram', M.ramStick({ len: 2.6, chips: 6 }), { at: [5.9, 0.32, -1.5], name: 'RAM', desc: 'Each app gets its own part; the MMU blocks the rest.' });
    const clk = b.add('clock', M.clock({ r: 0.6 }), { at: [6.7, 0.32, -3.7], name: 'Timer', desc: 'Interrupts the CPU regularly so the kernel always gets control back.' });
    // files
    const files = b.add('files', M.platform(4.4, 3.4, { label: 'Your files' }), { at: [5.6, 0, 2.6], name: 'Your files', desc: 'Stored on disk, guarded by permissions.' });
    const photo = b.add('photo', M.fileDoc('photo.jpg', { color: PAL.p4 }), { at: [4.6, 0.32, 2.3], name: 'photo.jpg', desc: 'What the image viewer actually needs.' });
    const pw = b.add('pw', M.fileDoc('passwords'), { at: [6.6, 0.32, 2.3], name: 'passwords', desc: 'Must never be readable by an image viewer.' });
    b.add('pwlock', M.padlock(0.5), { at: [6.6, 0.42, 2.3], name: 'Protected', desc: 'Only its owner may read it.' });
    b.wire([[0.5, 0.08, -1.2], [3.4, 0.08, -2.2]], { r: 0.05, color: PAL.accentSoft });
    b.wire([[0.6, 0.08, 1.0], [3.4, 0.08, 2.2]], { r: 0.05, color: PAL.accentSoft });
    const chips = ram.parts.chips as THREE.Mesh[];
    const colorRam = () => chips.forEach((c, j) => (c.material as THREE.MeshStandardMaterial).color.set(pcolor([0, 1, 3][Math.floor(j / 2)])));
    b.onReset(() => { colorRam(); clk.parts.setFill(0); apps.forEach((a, i) => a.tint(pcolor(i === 2 ? 3 : i))); });
    /** point on the ring-0 wall between an app and the centre */
    const wallPt = (a: Actor): V3 => { const p = a.obj.position; const dx = p.x - C[0], dz = p.z - C[2], L = Math.hypot(dx, dz); return [C[0] + dx / L * 1.75, 1.15, C[2] + dz / L * 1.75]; };
    const gateTop: V3 = [C[0], 2.3, C[2] + 2.05];
    return { C, rM1, r3, r2, r1, r0, kernel, apps, gate, hw, disk, ram, chips, clk, files, photo, pw, wallPt, gateTop };
  },
  steps: [
    {
      label: 'Rings', icon: 'layers', title: 'Privilege rings',
      body: ['The CPU itself enforces levels of trust called **rings**. On x86 there are rings 0 to 3: the kernel runs in **ring 0**, apps run in **ring 3**. A hypervisor can add a level below, often called ring −1.', 'The inner the ring, the more the code may do. Code in an outer ring can only reach inward through controlled **gates**.'],
      widget: [{ t: 'layers', rows: [['Ring 3', ['apps']], ['Ring 0', ['kernel'], true], ['Ring −1', ['hypervisor']]] }],
      focus: ['ringM1', 'ring3', 'ring0', 'kernel', 'app0', 'app1', 'app2', 'gate'], dim: false,
      async play(ctx, a) {
        const seq: [Actor[], string][] = [
          [[a.r3, ...a.apps], '<b>Ring 3</b>: apps. The least trusted code, with the fewest powers'],
          [[a.r2, a.r1], '<b>Rings 2 and 1</b>: exist in the chip, but most systems leave them empty'],
          [[a.r0, a.kernel], '<b>Ring 0</b>: the kernel. Every instruction, all memory, every device'],
          [[a.rM1], '<b>Ring −1</b>: a hypervisor can sit even lower, below the kernel']
        ];
        await ctx.loop(async i => {
          const [acts, cap] = seq[i % 4];
          ctx.caption(cap);
          await ctx.all(...acts.map(x => x.glow(1, 300)), ...acts.filter(x => a.apps.includes(x) || x === a.kernel).map(x => x.lift(0.35, 300)));
          if (i % 4 === 0) {
            await ctx.wait(400);
            ctx.caption('An app reaches inward only through the <b>gate</b>');
            await swing(ctx, a.gate, 1);
            await ctx.send([a.apps[1], a.gateTop, a.kernel], { color: PAL.p2, speed: 70 });
            await swing(ctx, a.gate, 0);
          } else await ctx.wait(1500);
          await ctx.all(...acts.map(x => x.glow(0, 300)), ...acts.filter(x => a.apps.includes(x) || x === a.kernel).map(x => x.home(300)));
        }, 200);
      }
    },
    {
      label: 'Blocked', icon: 'warn', title: 'Stopped at the boundary',
      body: ['Suppose an app tries to talk to the disk **directly**. The CPU checks the current ring on every privileged instruction: ring 3 is not allowed, so it raises a **fault** and the kernel takes over.', 'The legal route is a **system call**: the app passes through the gate, and the kernel (ring 0) does the work on its behalf.'],
      widget: [{ t: 'list', items: ['App asks the disk directly', 'CPU checks: ring 3, not ring 0', 'Fault: the kernel stops the app', 'Right way: system call through the gate', 'Kernel does the work and returns'], cycle: true }],
      focus: ['ring3', 'ring0', 'kernel', 'app0', 'app1', 'app2', 'gate', 'hw', 'disk'],
      async play(ctx, a) {
        await ctx.loop(async i => {
          const app = a.apps[i % 3];
          ctx.beat(0); ctx.caption(`<b>${app.name}</b> tries to read the disk <b>directly</b>`);
          await app.lift(0.4, 250);
          ctx.beat(1); ctx.caption('The CPU checks the ring: <b>3</b>, but this needs <b>0</b>');
          await blocked(ctx, [above(app, 0.2), a.wallPt(app)], { label: 'IN', size: 0.5, text: '✕ ring 3', speed: 80 });
          ctx.beat(2); ctx.caption('<b>Fault!</b> The kernel takes over and stops the app');
          app.tint(PAL.danger);
          await ctx.all(a.kernel.pulse(2, 0.08), shake(ctx, app));
          app.tint(pcolor(i % 3 === 2 ? 3 : i % 3));
          ctx.beat(3); ctx.caption('The right way: a <b>system call</b> through the gate');
          await swing(ctx, a.gate, 1);
          await ctx.send([above(app, 0.2), a.gateTop, a.kernel], { color: PAL.p2, label: 'read', speed: 70, size: 0.6 });
          await swing(ctx, a.gate, 0);
          ctx.beat(4); ctx.caption('The kernel (ring 0) reads the disk and hands back the data');
          await ctx.send([a.kernel, a.disk], { color: PAL.accent2, speed: 60 });
          await a.disk.pulse(1);
          await ctx.send([a.disk, a.kernel, above(app, 0.2)], { color: PAL.paper, label: 'data', speed: 60, size: 0.6 });
          await app.home(250);
        }, 300);
      }
    },
    {
      label: 'Isolation', icon: 'shield', title: 'Isolation everywhere',
      body: ['Rings are one wall. The OS builds others: separate **address spaces** keep programs out of each other’s memory, the **timer** stops any program from keeping the CPU forever, and **permissions** guard files.', 'Together these walls are the foundation every other security feature builds on.'],
      widget: [{ t: 'list', items: ['**Memory**: own address space only', '**CPU**: the timer takes it back', '**Devices**: kernel mode only', '**Files**: permissions checked'], cycle: true }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const ramChip = (j: number): V3 => { const p = a.ram.obj.position; return [p.x - 1.3 + (2.6 / 6) * (j + 0.5), 1.4, p.z + 0.1]; };
        await ctx.loop(async i => {
          const k = i % 4;
          ctx.beat(k);
          if (k === 0) {
            ctx.caption('<b>Memory</b>: Web reaches for Game’s memory…');
            await a.apps[0].lift(0.4, 250);
            await blocked(ctx, [above(a.apps[0], 0.2), [2.2, 2.4, -1.0], lerp3(ramChip(2), [2.2, 2.4, -1.0], 0.35)], { text: '✕ not your memory', speed: 60 });
            ctx.caption('…but its own memory is fine');
            await ctx.send([above(a.apps[0], 0.2), [2.2, 2.4, -1.0], ramChip(0)], { color: pcolor(0), speed: 60 });
            await a.apps[0].home(250);
          } else if (k === 1) {
            ctx.caption('<b>CPU</b>: Game loops forever and never gives up the CPU…');
            await ctx.all(a.apps[1].glow(1), a.apps[1].lift(0.4, 250));
            await ctx.tween(1400, t => a.clk.parts.setFill(t));
            ctx.caption('…but the <b>timer</b> fires and the kernel takes the CPU back');
            await ctx.send([a.clk, a.kernel], { color: PAL.accent2, label: 'tick', speed: 60, size: 0.55 });
            a.clk.parts.setFill(0);
            await ctx.all(a.apps[1].glow(0), a.apps[1].home(250), a.kernel.pulse(1, 0.08));
          } else if (k === 2) {
            ctx.caption('<b>Devices</b>: only ring 0 may talk to the disk');
            await blocked(ctx, [above(a.apps[2], 0.2), a.wallPt(a.apps[2])], { text: '✕ ring 3', speed: 70 });
          } else {
            ctx.caption('<b>Files</b>: the kernel checks permissions on every open');
            await swing(ctx, a.gate, 1);
            await ctx.send([above(a.apps[2], 0.2), a.gateTop, a.kernel], { color: PAL.p2, label: 'open', speed: 70, size: 0.6 });
            await swing(ctx, a.gate, 0);
            await blocked(ctx, [a.kernel, [5.4, 1.8, 1.6], above(a.pw, 0.5)], { text: '✕ no permission', speed: 60 });
          }
        }, 300);
      }
    },
    {
      label: 'Least privilege', icon: 'key', title: 'Least privilege',
      body: ['Give each program **only the access it needs**, nothing more. An image viewer needs your photos, not your passwords.', 'Then, if the viewer is ever hacked, the attacker inherits only its tiny set of rights. This principle runs through every modern security design.'],
      widget: [{ t: 'compare', a: ['Too much power', 'Hacked viewer can read every file you own'], b: ['Least privilege', 'Hacked viewer can still only open photos'], hl: 'b' }],
      focus: ['ring3', 'ring0', 'kernel', 'app2', 'gate', 'files', 'photo', 'pw'],
      async play(ctx, a) {
        const v = a.apps[2];
        const key = (txt: string, color: string) => ctx.spawn(M.token(txt, color, { size: 0.5, h: 0.22 }), [0, 0, 0], { parent: v.obj });
        await ctx.loop(async i => {
          const least = i % 2 === 1;
          const k = key(least ? 'photos' : 'ALL', least ? PAL.ok : PAL.p2);
          k.obj.position.set(0, 0.75, 0); k.obj.scale.set(1.6, 1.6, 1.6);
          ctx.caption(least ? 'Least privilege: the viewer gets the <b>photos</b> key only' : 'The viewer runs with <b>all</b> your rights');
          await k.pulse(2, 0.2);
          await ctx.wait(700);
          ctx.caption('An attacker hacks the viewer through a bad image file…');
          v.tint(PAL.danger);
          const t = ctx.tag('hacked', v, { cls: 'bad', dy: 1.6 });
          await shake(ctx, v);
          await swing(ctx, a.gate, 1);
          await ctx.send([above(v, 0.4), a.gateTop, a.kernel], { color: PAL.danger, label: 'open', speed: 70, size: 0.6 });
          await swing(ctx, a.gate, 0);
          if (!least) {
            ctx.caption('…and reads your <b>passwords</b>. Too much power was handed out');
            await ctx.send([a.kernel, [5.4, 2.0, 1.6], above(a.pw, 0.4)], { color: PAL.danger, speed: 60 });
            await a.pw.pulse(2, 0.1);
            await stamp(ctx, a.pw, false, 'stolen!', 1000, 1.2);
          } else {
            ctx.caption('…but passwords are <b>not</b> on its key: the kernel says no');
            await blocked(ctx, [a.kernel, [5.4, 2.0, 1.6], above(a.pw, 0.6)], { text: '✕ not allowed' });
            ctx.caption('All the attacker can touch is <b>photos</b>');
            await ctx.send([a.kernel, [4.8, 2.0, 1.6], above(a.photo, 0.4)], { color: PAL.ok, speed: 60 });
            await ctx.wait(500);
          }
          t.remove(); k.obj.removeFromParent();
          v.tint(pcolor(3));
          await ctx.wait(400);
        }, 300);
      }
    }
  ]
});

/* =========================================================
   2. Users & permissions
   ========================================================= */
const usersPerms = defineLesson({
  id: 'users-and-permissions',
  title: 'Users & Permissions',
  sub: 'Owners, groups and rwx bits.',
  min: 7,
  learn: [['Users, groups and the root account', 1], ['Reading rwx permission bits', 2], ['How the kernel decides on every open', 3], ['How sudo and setuid raise privileges', 4]],
  scene: b => {
    b.add('users', M.platform(4.4, 8.6, { label: 'Users' }), { at: [-7.7, 0, 0], name: 'User accounts', desc: 'Every person (and many services) has an account with a numeric user ID.' });
    const U: [string, string, string, string, number][] = [
      ['you', PAL.p1, 'uid 1000 · staff', 'You: user ID 1000, member of group staff.', 1000],
      ['ana', PAL.p2, 'uid 1001 · staff', 'Ana: user ID 1001, also in group staff.', 1001],
      ['bob', PAL.p4, 'uid 1002', 'Bob: user ID 1002, not in staff.', 1002],
      ['root', PAL.p5, 'uid 0 · root', 'root: user ID 0, the superuser. Bypasses most checks.', 0]
    ];
    const zs = [-3.0, -1.0, 1.0, 3.0];
    const users = U.map(([n, c, , d], i) => b.add('u:' + n, M.worker(c, n), { at: [-8.7, 0.32, zs[i]], scale: 0.85, name: n, desc: d }));
    const ids = U.map(([n, , id], i) => b.add('id:' + n, labelBlock(2.4, 0.14, 0.8, PAL.paper, id, { top: true, face: false, size: 0.27 }), { at: [-6.85, 0.32, zs[i]], name: `${n}’s IDs`, desc: 'The kernel tags every process with these numbers.' }));
    const kernel = b.add('kernel', M.osCore(), { at: [-1.0, 0, 0], scale: 0.62, name: 'Kernel', desc: 'Checks the process’s IDs against the file’s bits on every open.' });
    // notes.txt
    b.add('filepad', M.platform(5.6, 5.4, { label: 'notes.txt' }), { at: [5.4, 0, 0], name: 'notes.txt', desc: 'A file plus its metadata: owner, group and permission bits.' });
    const doc = b.add('doc', M.fileDoc('', { color: PAL.paper }), { at: [3.9, 0.32, -1.3], scale: 1.4, name: 'notes.txt', desc: 'The file’s contents.' });
    const owner = b.add('owner', plaque(2.4, 0.62, PAL.p1, 'owner: you'), { at: [6.5, 0.32, -1.9], name: 'Owner', desc: 'The user who owns the file.' });
    const group = b.add('group', plaque(2.4, 0.62, PAL.p2, 'group: staff'), { at: [6.5, 0.32, -1.1], name: 'Group', desc: 'Members of this group get the group bits.' });
    const BITS = ['r', 'w', '-', 'r', '-', '-', '-', '-', '-'];
    const TRI = ['#D3EAE6', '#F6E3B0', '#DCE5F0'];
    const strip = M.cellRow(9, { w: 0.5, h: 0.28, d: 0.8, gap: 0.05, labels: BITS });
    b.add('bits', strip, { at: [5.4, 0.32, 0.9], name: 'Permission bits', desc: 'rwx for owner, group and others: 9 bits in total.' });
    const cells = strip.parts.cells as M.Cell[];
    const cellPos = (i: number): V3 => { const p = strip.parts.pos(i) as V3; return [5.4 + p[0], 0.32 + p[1], 0.9]; };
    ['owner', 'group', 'others'].forEach((t, k) => b.tag(t, [cellPos(k * 3 + 1)[0], 0.5, 1.75], { cls: 'soft' }));
    // system files (for sudo / setuid)
    b.add('syspad', M.platform(5.6, 2.8, { label: 'System files' }), { at: [5.4, 0, -5.6], name: 'System files', desc: 'Owned by root. Ordinary users may not change them.' });
    const shadow = b.add('shadow', M.fileDoc('/etc/shadow'), { at: [4.0, 0.32, -5.9], name: '/etc/shadow', desc: 'Password hashes. Only root may write it.' });
    const passwd = b.add('passwd', plaque(2.4, 0.8, PAL.p5, 'passwd  rwsr-xr-x'), { at: [6.7, 0.32, -5.8], name: '/usr/bin/passwd', desc: 'A setuid program: the s bit makes it run as its owner, root.' });
    const resetBits = () => cells.forEach((c, i) => c.set(BITS[i], TRI[Math.floor(i / 3)]));
    b.onReset(resetBits);
    resetBits();
    return { users, ids, zs, kernel, doc, owner, group, cells, cellPos, BITS, TRI, shadow, passwd, resetBits, U };
  },
  steps: [
    {
      label: 'Identity', icon: 'user', title: 'Users and groups',
      body: ['Every process runs **as some user** and carries that user’s ID (uid) plus a list of **groups**. The kernel checks these numbers on every access.', 'The special user **root** (uid 0; Administrator on Windows) can bypass most checks, which is why you rarely log in as root.'],
      widget: [{ t: 'code', code: '$ id\nuid=1000(you) gid=1000(you) groups=1000(you),50(staff)' }],
      focus: ['users', 'u:you', 'u:ana', 'u:bob', 'u:root', 'id:you', 'id:ana', 'id:bob', 'id:root', 'kernel'],
      async play(ctx, a) {
        await ctx.loop(async () => {
          const toks: Actor[] = [];
          for (let i = 0; i < 4; i++) {
            const [n, c, id] = a.U[i];
            ctx.caption(i < 3 ? `<b>${n}</b> starts a program: the process carries <b>${id}</b>` : '<b>root</b> (uid 0) starts one too: it can bypass most checks');
            await ctx.all(a.users[i].lift(0.3, 250), a.ids[i].glow(1));
            const t = ctx.spawn(M.token('P', c, { size: 0.7 }), [-8.7, 1.6, a.zs[i]]);
            toks.push(t);
            await t.hop([-4.6, 0, a.zs[i]], 600, 1.2);
            const tg = ctx.tag(id, t, { cls: 'mono', dy: 1.1 });
            await ctx.all(a.users[i].home(250), a.ids[i].glow(0));
            if (i === 3) { await ctx.send([t, a.kernel], { color: PAL.p5, speed: 70 }); await a.kernel.pulse(1, 0.06); }
            await ctx.wait(300); tg.remove();
          }
          await ctx.wait(800);
          toks.forEach(t => t.obj.removeFromParent());
        }, 200);
      }
    },
    {
      label: 'rwx', icon: 'lock', title: 'Read, write, execute',
      body: ['A Unix file has three permission sets: for its **owner**, its **group**, and **everyone else**. Each set has three bits: **r** (read), **w** (write), **x** (execute).', '`chmod 640` writes them as digits: 6 = r+w for the owner, 4 = r for the group, 0 = nothing for others.'],
      widget: [{ t: 'table', head: ['', 'r', 'w', 'x'], rows: [['owner', '✓', '✓', '–'], ['group', '✓', '–', '–'], ['others', '–', '–', '–']] }],
      focus: ['filepad', 'doc', 'owner', 'group', 'bits'],
      async play(ctx, a) {
        const sets: [string, string, string][] = [['owner (you)', 'r w – : read and write', '6'], ['group staff', 'r – – : read only', '4'], ['others', '– – – : nothing at all', '0']];
        await ctx.loop(async () => {
          const digits: Actor[] = [];
          for (let k = 0; k < 3; k++) {
            ctx.caption(`<b>${sets[k][0]}</b>: ${sets[k][1]}`);
            if (k < 2) await (k === 0 ? a.owner : a.group).glow(1);
            for (let j = 0; j < 3; j++) { const i = k * 3 + j; a.cells[i].set(a.BITS[i], a.BITS[i] === '-' ? PAL.slabSide : PAL.ok); }
            await ctx.wait(1300);
            if (k < 2) await (k === 0 ? a.owner : a.group).glow(0);
          }
          ctx.caption('<b>chmod 640</b>: each digit is one set (r = 4, w = 2, x = 1)');
          for (let k = 0; k < 3; k++) {
            const p = a.cellPos(k * 3 + 1);
            const d = ctx.spawn(M.token(sets[k][2], PAL.p2, { size: 0.7 }), [p[0], 2.6, p[2]]);
            digits.push(d);
            await d.hop([p[0], 0.75, p[2] - 0.05], 450, 0.4);
          }
          await ctx.wait(1800);
          digits.forEach(d => d.obj.removeFromParent());
          a.resetBits();
        }, 300);
      }
    },
    {
      label: 'The check', icon: 'search', title: 'What the kernel checks on open',
      body: ['When a process opens a file, the kernel picks **one** set of bits: the owner’s if the process’s uid owns the file, else the group’s if it is in the file’s group, else the others’.', 'Then it looks at the bit for the request (r or w). Set means allowed; clear means **permission denied**. Root skips the check.'],
      widget: [{ t: 'list', items: ['Who is asking? (uid + groups)', 'Owner? → use the owner bits', 'In the file’s group? → group bits', 'Otherwise → the others bits', 'Bit set → allow, clear → deny'], cycle: true }],
      focus: ['users', 'u:you', 'u:ana', 'u:bob', 'u:root', 'kernel', 'filepad', 'owner', 'group', 'bits', 'doc'],
      async play(ctx, a) {
        const reqs: [number, 'read' | 'write'][] = [[1, 'write'], [1, 'read'], [2, 'read'], [0, 'write'], [3, 'write']];
        await ctx.loop(async i => {
          const [u, op] = reqs[i % reqs.length];
          const [n, c, id] = a.U[u];
          a.resetBits();
          ctx.beat(0); ctx.caption(`<b>${n}</b> opens notes.txt to <b>${op}</b>`);
          await a.users[u].lift(0.3, 250);
          await ctx.send([a.users[u], a.kernel], { color: c, label: op === 'read' ? 'r' : 'w', speed: 70, size: 0.6 });
          const kt = ctx.tag(id, a.kernel, { cls: 'mono', dy: 2.2 });
          await ctx.wait(500);
          if (u === 3) {
            ctx.beat(4); ctx.caption('uid 0 is <b>root</b>: the kernel skips the bit check');
            await ctx.send([a.kernel, a.doc], { color: PAL.p5, speed: 60 });
            await stamp(ctx, a.doc, true, '✓ root', 900, 1.2);
          } else {
            const tri = u === 0 ? 0 : u === 1 ? 1 : 2;
            ctx.beat(1);
            ctx.caption(u === 0 ? 'Is it the <b>owner</b>? Yes: use the owner bits' : 'Is it the owner? <b>No</b>');
            await a.owner.glow(1); await ctx.wait(600); await a.owner.glow(0);
            if (u !== 0) {
              ctx.beat(tri === 1 ? 2 : 3);
              ctx.caption(tri === 1 ? 'In group <b>staff</b>? Yes: use the group bits' : 'In group staff? <b>No</b>: use the others bits');
              await a.group.glow(1); await ctx.wait(600); await a.group.glow(0);
            }
            for (let j = 0; j < 3; j++) a.cells[tri * 3 + j].set(a.BITS[tri * 3 + j], PAL.p2);
            await ctx.wait(500);
            const bi = tri * 3 + (op === 'read' ? 0 : 1), ok = a.BITS[bi] !== '-';
            ctx.beat(4);
            a.cells[bi].set(a.BITS[bi], ok ? PAL.ok : PAL.danger);
            ctx.caption(ok ? `The <b>${op === 'read' ? 'r' : 'w'}</b> bit is set: <b>allowed</b>` : `The <b>${op === 'read' ? 'r' : 'w'}</b> bit is clear: <b>permission denied</b>`);
            if (ok) { await ctx.send([a.kernel, a.doc], { color: c, speed: 60 }); await stamp(ctx, a.doc, true, undefined, 900, 1.2); }
            else await blocked(ctx, [a.kernel, lerp3(a.kernel.at(1.6), above(a.doc), 0.6)], { text: '✕ EACCES' });
          }
          kt.remove();
          await a.users[u].home(250);
        }, 400);
      }
    },
    {
      label: 'Escalation', icon: 'warn', title: 'Raising privileges safely',
      body: ['Some jobs need root for a moment, like installing software. `sudo` asks for **your** password and runs **one** command as root. A **setuid** program (the `s` bit) always runs as its owner: `passwd` runs as root so you can change your own password.', 'Each of these is a door attackers look for, so they are kept tiny and carefully audited.'],
      widget: [{ t: 'code', code: '$ sudo apt update\n[sudo] password for you:\n$ ls -l /usr/bin/passwd\n-rwsr-xr-x 1 root root /usr/bin/passwd' }],
      focus: ['u:you', 'id:you', 'kernel', 'syspad', 'shadow', 'passwd'],
      async play(ctx, a) {
        const you = a.users[0];
        await ctx.loop(async i => {
          if (i % 2 === 0) {
            ctx.caption('<b>sudo apt update</b>: you ask to run one command as root');
            await you.lift(0.3, 250);
            await ctx.send([you, a.kernel], { color: PAL.p1, label: 'sudo', speed: 70, size: 0.7 });
            const q = ctx.tag('[sudo] password for you:', you, { cls: 'mono', dy: 2.4 });
            await ctx.wait(900);
            await ctx.send([you, a.kernel], { color: PAL.p1, label: '••••', speed: 70, size: 0.7 });
            q.remove();
            await stamp(ctx, a.kernel, true, '✓ password ok', 700, 2.2);
            ctx.caption('A <b>root</b> process does that one job…');
            const r = ctx.spawn(M.token('root', PAL.p5, { size: 0.8 }), a.kernel.at(1.9));
            await ctx.send([r, a.passwd, a.shadow], { color: PAL.p5, speed: 60 });
            await a.shadow.pulse(1);
            ctx.caption('…then exits. You are back to being plain uid 1000');
            await r.fade(0, 500); r.obj.removeFromParent();
            await you.home(250);
          } else {
            ctx.caption('You run <b>passwd</b>: its <b>s</b> bit makes the process run as root');
            await a.passwd.glow(1);
            const p = ctx.spawn(M.token('P', PAL.p1, { size: 0.75 }), a.passwd.at(0.3));
            p.obj.position.y += 0.2;
            await p.pulse(1, 0.2);
            p.tint(PAL.p5);
            const t = ctx.tag('euid 0', p, { cls: 'mono', dy: 1.2 });
            ctx.caption('It may now write <b>/etc/shadow</b>, but it only changes <b>your</b> password');
            await ctx.send([p, a.shadow], { color: PAL.p5, label: 'hash', speed: 60, size: 0.6 });
            await a.shadow.pulse(1);
            t.remove(); await p.fade(0, 400); p.obj.removeFromParent();
            await a.passwd.glow(0);
          }
          await ctx.wait(500);
        }, 300);
      }
    }
  ]
});

/* =========================================================
   3. Access control
   ========================================================= */
const accessControl = defineLesson({
  id: 'access-control',
  title: 'Access Control',
  sub: 'ACLs, capabilities and mandatory policies.',
  min: 7,
  learn: [['The access matrix: subjects × objects', 1], ['Access control lists', 2], ['Capabilities', 3], ['Discretionary vs mandatory control', 4]],
  scene: b => {
    const MX: V3 = [-3.2, 0, 0.6];
    const rows = [['', 'notes.txt', 'printer', 'payroll'], ['alice', 'rw', 'print', '–'], ['bob', 'r', '–', '–'], ['backup', 'r', '–', 'r']];
    const tbl = M.gridTable(rows, { header: true, cw: [1.5, 1.7, 1.5, 1.5], ch: 1.0, title: 'Access matrix' });
    const matrix = b.add('matrix', tbl, { at: MX, name: 'Access matrix', desc: 'Rows are subjects, columns are objects, each cell lists the rights.' });
    const cellW = (r: number, c: number): V3 => { const p = tbl.parts.cellPos(r, c) as V3; return [MX[0] + p[0], MX[1] + p[1], MX[2] + p[2]]; };
    const W = tbl.parts.W as number, D = tbl.parts.D as number;
    const subjX = MX[0] - W / 2 - 0.9;
    const subjDefs: [string, string, string][] = [['alice', PAL.p1, 'A'], ['bob', PAL.p4, 'B'], ['backup', PAL.p6, 'K']];
    const subs = subjDefs.map(([n, c, l], i) => b.add('s:' + n, M.worker(c, l), { at: [subjX, 0, cellW(i + 1, 0)[2]], scale: 0.72, name: n === 'backup' ? 'backup service' : n, desc: 'A subject: a user or a process acting for one.' }));
    const objZ = MX[2] - D / 2 - 1.25;
    const objs = [
      b.add('o:notes', M.fileDoc('', { color: PAL.paper }), { at: [cellW(0, 1)[0], 0, objZ], name: 'notes.txt', desc: 'An object: a file.' }),
      b.add('o:printer', printerModel(), { at: [cellW(0, 2)[0], 0, objZ], name: 'printer', desc: 'An object: a device.' }),
      b.add('o:payroll', dbModel(PAL.p2), { at: [cellW(0, 3)[0], 0, objZ], name: 'payroll database', desc: 'An object: a database file.' })
    ];
    // invisible markers so the camera frames the ACL list (behind notes.txt) and alice's keys
    const dot = () => ({ obj: M.block(0.01, 0.01, 0.01, PAL.slabTop, [0, 0, 0], { edges: false }) });
    b.add('aclArea', dot(), { at: [cellW(0, 1)[0], 0.3, objZ - 2.7] });
    b.add('capArea', dot(), { at: [subjX - 2.8, 0.3, cellW(1, 0)[2]] });
    const colhl = b.add('colhl', { obj: M.block(1.45, 0.04, D - 0.25, PAL.p2, [0, 0, 0], { r: 0.02, opacity: 0.55, edges: false }) }, { at: [0, 0.24, MX[2]], hidden: true });
    // MAC lane
    const LZ = 0.6;
    b.add('lane', M.platform(9.4, 4.4, { label: 'Mandatory access control' }), { at: [6.6, 0, LZ], name: 'Mandatory access control', desc: 'A system-wide policy checked after the normal permissions.' });
    const httpd = b.add('httpd', M.token('httpd', PAL.p5, { size: 1.0 }), { at: [2.9, 0.32, LZ], name: 'Web server process', desc: 'Runs as root. If hacked, it could read anything… unless a policy stops it.' });
    const dac = b.add('dac', M.gate({ w: 2.4 }), { at: [5.0, 0.32, LZ], rot: PI / 2, name: 'DAC check', desc: 'Discretionary: the owner’s rwx bits. Root passes.' });
    const mac = b.add('mac', M.gate({ w: 2.4 }), { at: [7.6, 0.32, LZ], rot: PI / 2, name: 'MAC check (SELinux)', desc: 'Mandatory: a system policy that even root must obey.' });
    b.add('macShield', M.shield(), { at: [7.6, 0.32, LZ - 1.6], scale: 0.5, name: 'Security policy', desc: 'Written by the administrator, not by file owners.' });
    b.tag('DAC: rwx bits', [5.0, 2.6, LZ], { cls: 'soft' });
    b.tag('MAC: policy', [7.6, 2.6, LZ], { cls: 'soft' });
    const web = b.add('webfile', M.fileDoc('index.html', { color: PAL.p4 }), { at: [10.2, 0.32, LZ - 1.0], name: 'index.html', desc: 'Labelled web content: the web server may read it.' });
    const pay2 = b.add('pay2', dbModel(PAL.p2), { at: [10.2, 0.32, LZ + 1.2], name: 'payroll database', desc: 'Not web content: the policy forbids the web server.' });
    resetGate(b, dac); resetGate(b, mac);
    b.onReset(() => { for (let r = 0; r < 4; r++) tbl.parts.mark(r, null); });
    return { MX, tbl, matrix, cellW, rows, subs, objs, colhl, httpd, dac, mac, web, pay2, LZ };
  },
  steps: [
    {
      label: 'The matrix', icon: 'grid', title: 'The access matrix',
      body: ['Picture one big table. Rows are **subjects** (users, or processes acting for them), columns are **objects** (files, devices), and each cell lists the **rights** that subject has on that object.', 'Every access is a lookup: find the row, find the column, read the cell.'],
      widget: [{ t: 'table', head: ['', 'notes.txt', 'printer', 'payroll'], rows: [['alice', 'rw', 'print', '–'], ['bob', 'r', '–', '–'], ['backup', 'r', '–', 'r']] }],
      focus: ['matrix', 's:alice', 's:bob', 's:backup', 'o:notes', 'o:printer', 'o:payroll'],
      async play(ctx, a) {
        const reqs: [number, number, string, string][] = [[1, 2, 'print', 'print'], [2, 1, 'w', 'write'], [3, 3, 'r', 'read'], [2, 2, 'print', 'print'], [1, 1, 'w', 'write']];
        await ctx.loop(async i => {
          const [r, c, need, verb] = reqs[i % reqs.length];
          const sub = a.subs[r - 1], obj = a.objs[c - 1];
          const cell = a.rows[r][c], ok = need === 'print' ? cell === 'print' : cell.includes(need);
          ctx.caption(`<b>${a.rows[r][0]}</b> wants to <b>${verb}</b> ${a.rows[0][c]}`);
          await sub.lift(0.3, 250);
          a.tbl.parts.mark(r, '#F6E3B0');
          a.colhl.obj.position.x = a.cellW(0, c)[0]; a.colhl.show(true);
          await ctx.wait(700);
          const p = a.cellW(r, c);
          const hl = ctx.spawn({ obj: M.block(1.3, 0.08, 0.8, ok ? PAL.ok : PAL.danger, [0, 0, 0], { r: 0.02, edges: false, opacity: 0.7 }) }, [p[0], 0.18, p[2]]);
          ctx.caption(`Cell says <b>${cell}</b>: ${ok ? '<b>allowed</b>' : '<b>denied</b>'}`);
          await ctx.wait(500);
          if (ok) { await ctx.send([sub, [p[0], 1.2, p[2]], obj], { color: PAL.ok, speed: 60 }); await obj.pulse(1); }
          else await blocked(ctx, [sub, [p[0], 1.2, p[2]]], { text: '✕ no right' });
          await ctx.wait(400);
          hl.obj.removeFromParent(); a.tbl.parts.mark(r, null); a.colhl.show(false);
          await sub.home(250);
        }, 300);
      }
    },
    {
      label: 'ACLs', icon: 'list', title: 'Access control lists',
      body: ['The full matrix is huge and mostly empty, so real systems split it up. Cut it **by column** and each object keeps its own list of who may do what: an **access control list (ACL)**.', 'On each access the OS walks the object’s list. Windows and NTFS use ACLs everywhere, and Unix rwx bits are a tiny fixed-size ACL.'],
      widget: [{ t: 'compare', a: ['ACL', 'Kept on the object: “alice: rw, bob: r”'], b: ['Capability', 'Held by the subject, like a key'], hl: 'a' }],
      focus: ['matrix', 's:alice', 's:bob', 's:backup', 'o:notes', 'aclArea'],
      async play(ctx, a) {
        const notes = a.objs[0];
        await ctx.loop(async () => {
          ctx.caption('Cut the matrix <b>by column</b>: notes.txt keeps its own list');
          a.colhl.obj.position.x = a.cellW(0, 1)[0]; a.colhl.show(true);
          const items: Actor[] = [];
          for (let r = 1; r <= 3; r++) {
            const p = a.cellW(r, 1);
            const it = ctx.spawn(labelBlock(2.0, 0.22, 0.6, PAL.paper, `${a.rows[r][0]}: ${a.rows[r][1]}`, { top: true, face: false, size: 0.22 }), [p[0], 0.3, p[2]]);
            items.push(it);
          }
          const np = notes.obj.position;
          // the list lies flat behind the file, one entry per line
          for (let r = 0; r < 3; r++) await items[r].hop([np.x, 0.02, np.z - 1.15 - r * 0.7], 520, 1.4);
          a.colhl.show(false);
          ctx.caption('That list travels with the file: its <b>ACL</b>');
          await ctx.wait(900);
          const ask = async (si: number, verb: string, need: string) => {
            const sub = a.subs[si];
            ctx.caption(`<b>${a.rows[si + 1][0]}</b> wants to <b>${verb}</b>: walk the list…`);
            await sub.lift(0.3, 250);
            await ctx.send([sub, notes], { color: pcolor(si === 0 ? 0 : 3), speed: 70 });
            for (let r = 0; r <= si; r++) { await items[r].glow(1, 150); await ctx.wait(350); if (r < si) await items[r].glow(0, 150); }
            const ok = a.rows[si + 1][1].includes(need);
            ctx.caption(`Entry “${a.rows[si + 1][0]}: ${a.rows[si + 1][1]}” → ${ok ? '<b>allowed</b>' : '<b>denied</b>'}`);
            await stamp(ctx, notes, ok, undefined, 1000, 1.4);
            await items[si].glow(0, 150);
            await sub.home(250);
          };
          await ask(1, 'write', 'w');
          await ask(0, 'write', 'w');
          items.forEach(x => x.obj.removeFromParent());
          await ctx.wait(300);
        }, 300);
      }
    },
    {
      label: 'Capabilities', icon: 'key', title: 'Capabilities: keys held by the subject',
      body: ['Cut the matrix **by row** instead and each subject holds a set of unforgeable tokens, **capabilities**, one per thing it may use. Show the right key and you are in; no list is searched.', 'You already use them: after `open()` succeeds, the **file descriptor** you get back works like a capability for that file.'],
      widget: [{ t: 'compare', a: ['ACL', 'Kept on the object: “alice: rw, bob: r”'], b: ['Capability', 'Held by the subject, like a key'], hl: 'b' }],
      focus: ['matrix', 's:alice', 's:bob', 'o:notes', 'o:printer', 'capArea'],
      async play(ctx, a) {
        const alice = a.subs[0], bob = a.subs[1];
        await ctx.loop(async () => {
          ctx.caption('Cut the matrix <b>by row</b>: alice holds her own keys');
          a.tbl.parts.mark(1, '#F6E3B0');
          const keys: Actor[] = [];
          const ap = alice.obj.position;
          for (const [c, label] of [[1, 'notes · rw'], [2, 'printer']] as [number, string][]) {
            const p = a.cellW(1, c);
            const k = ctx.spawn(labelBlock(1.8, 0.22, 0.6, PAL.p2, label, { top: true, face: false, size: 0.22 }), [p[0], 0.3, p[2]]);
            keys.push(k);
            // keys lie side by side next to alice
            await k.hop([ap.x - 1.7, 0.02, ap.z - 0.4 + (keys.length - 1) * 0.75], 560, 1.4);
          }
          a.tbl.parts.mark(1, null);
          await ctx.wait(500);
          ctx.caption('alice shows the <b>notes · rw</b> key: no list to search');
          await alice.lift(0.3, 250);
          await ctx.send([keys[0], a.objs[0]], { color: PAL.p2, label: 'key', speed: 60, size: 0.55 });
          await stamp(ctx, a.objs[0], true, '✓ key accepted', 800, 1.4);
          ctx.caption('She gets back <b>fd 3</b>: a capability for the open file');
          await ctx.send([a.objs[0], alice], { color: PAL.paper, label: 'fd 3', speed: 60, size: 0.6 });
          await alice.home(250);
          ctx.caption('bob holds no printer key: he cannot even ask');
          await bob.lift(0.3, 250);
          await blocked(ctx, [bob, lerp3(bob.at(1.4), above(a.objs[1]), 0.7)], { text: '✕ no key' });
          await bob.home(250);
          keys.forEach(k => k.obj.removeFromParent());
          await ctx.wait(300);
        }, 300);
      }
    },
    {
      label: 'Mandatory', icon: 'shield', title: 'Mandatory access control',
      body: ['So far owners decide who may use their files: **discretionary** access control (DAC). With **mandatory** access control (MAC), like SELinux or AppArmor, a system-wide policy decides, and even root must obey.', 'Here a web server runs as root. DAC lets it read anything, but the MAC policy says a web server may only read web content. Phones use the same idea to keep apps apart.'],
      widget: [{ t: 'compare', a: ['DAC', 'File owners set the permissions'], b: ['MAC', 'A system policy overrides owners, even root'], hl: 'b' }],
      focus: ['lane', 'httpd', 'dac', 'mac', 'macShield', 'webfile', 'pay2'],
      async play(ctx, a) {
        const LZ = a.LZ;
        await ctx.loop(async i => {
          const bad = i % 2 === 0;
          const target = bad ? a.pay2 : a.web;
          ctx.caption(bad ? 'A hacked web server (running as <b>root</b>) reaches for <b>payroll</b>' : 'The web server asks for <b>index.html</b>');
          await a.httpd.lift(0.3, 250);
          await ctx.send([a.httpd, [4.2, 1.0, LZ]], { color: PAL.p5, speed: 60, size: 0.45 });
          await swing(ctx, a.dac, 1);
          ctx.caption('DAC: root may read anything → <b>pass</b>');
          await ctx.send([[4.2, 1.0, LZ], [6.6, 1.0, LZ]], { color: PAL.p5, speed: 60, size: 0.45 });
          if (bad) {
            ctx.caption('MAC policy: a web server may read web files only → <b>blocked</b>');
            await blocked(ctx, [[6.6, 1.0, LZ], [7.3, 1.0, LZ]], { text: '✕ policy', size: 0.45 });
            await ctx.actor('macShield').pulse(2, 0.08);
          } else {
            await swing(ctx, a.mac, 1);
            ctx.caption('MAC policy: web content is allowed → <b>pass</b>');
            await ctx.send([[6.6, 1.0, LZ], [8.8, 1.0, LZ], target], { color: PAL.ok, speed: 60, size: 0.45 });
            await stamp(ctx, target, true, undefined, 800, 1.2);
          }
          await ctx.all(swing(ctx, a.dac, 0), swing(ctx, a.mac, 0), a.httpd.home(250));
          await ctx.wait(400);
        }, 300);
      }
    }
  ]
});

/* =========================================================
   4. Memory attacks & defences
   ========================================================= */
type Slot = { id: string; name: string; color: string; addr: number; desc: string };
const SLOTS: Slot[] = [
  { id: 'b0', name: 'buf[0–15]', get color() { return PAL.paper; }, addr: 0x00, desc: 'The first 16 bytes of the 64-byte buffer.' },
  { id: 'b1', name: 'buf[16–31]', get color() { return PAL.paper; }, addr: 0x10, desc: 'Buffer bytes 16 to 31.' },
  { id: 'b2', name: 'buf[32–47]', get color() { return PAL.paper; }, addr: 0x20, desc: 'Buffer bytes 32 to 47.' },
  { id: 'b3', name: 'buf[48–63]', get color() { return PAL.paper; }, addr: 0x30, desc: 'The last 16 bytes of the buffer.' },
  { id: 'can', name: 'canary 7f3a', get color() { return PAL.gold; }, addr: 0x40, desc: 'A secret random value placed by the compiler. Checked before returning.' },
  { id: 'sfp', name: 'saved frame ptr', get color() { return PAL.paper2; }, addr: 0x48, desc: 'Where the caller’s frame starts.' },
  { id: 'ret', name: 'return address', get color() { return PAL.accent2; }, addr: 0x50, desc: 'Where the CPU jumps when greet() returns.' },
  { id: 'main', name: 'main’s frame', color: '#9AA5A0', addr: 0x58, desc: 'The caller’s data, higher up the stack.' }
];
function slotModel(s: Slot) {
  const m = labelBlock(3.0, 0.6, 1.8, s.color, s.name, { left: true, size: 0.36 });
  const addr = M.faceText('', 1, 'x', { size: 34, weight: 600, color: textOn(s.color), height: 0.25, mono: true });
  addr.position.set(1.504, 0.3, 0);
  m.obj.add(addr);
  return { obj: m.obj, parts: { ...m.parts, addr } };
}
const memoryAttacks = defineLesson({
  id: 'memory-attacks',
  title: 'Memory Attacks & Defences',
  sub: 'Buffer overflows, and how the OS fights back.',
  min: 8,
  learn: [['How a function’s stack frame is laid out', 1], ['How a buffer overflow hijacks a program', 2], ['Stack canaries', 3], ['Non-executable memory (NX)', 4], ['Address space layout randomisation', 5]],
  scene: b => {
    const SH = 0.6, GAP = 0.05;
    const plat = b.add('stackpad', M.platform(3.8, 2.6, { label: 'Stack' }), { at: [0, 0, 0], name: 'The stack', desc: 'Each function call pushes a frame. Addresses grow upward here.' });
    const slots = SLOTS.map(s => b.add(s.id, slotModel(s), { at: [0, 0.32, 0], name: s.name.replace(' 7f3a', ''), desc: s.desc }));
    const by: Record<string, Actor> = {}; SLOTS.forEach((s, i) => (by[s.id] = slots[i]));
    let shift = 0, canary = false;
    const yOf = (i: number, withCan: boolean) => { const k = !withCan && i > 4 ? i - 1 : i; return 0.32 + k * (SH + GAP); };
    const off = (d: number): [number, number] => [d * SQ, -d * SQ];
    const hexBase = [0xe1, 0x9b, 0x4c, 0xd7];
    const setAddrs = (run: number) => SLOTS.forEach((s, i) => (slots[i].parts.addr as any).set(`0x7ffd${hexBase[run % 4].toString(16)}${(0x00 + s.addr).toString(16).padStart(2, '0')}`));
    const layout = (withCan: boolean, d = 0) => {
      canary = withCan; shift = d;
      const [ox, oz] = off(d);
      SLOTS.forEach((s, i) => { slots[i].obj.position.set(ox, yOf(i, withCan), oz); slots[i].base.p.copy(slots[i].obj.position); });
      by.can.show(withCan);
      plat.obj.position.set(ox, 0, oz); plat.base.p.copy(plat.obj.position);
    };
    const restore = () => SLOTS.forEach((s, i) => slots[i].parts.set(s.name, s.color));
    // input terminal
    const term = b.add('term', M.appWindow('term', { title: 'name?', w: 1.8, h: 1.9 }), { at: [-6.2, 0, 1.4], name: 'Input', desc: 'Whatever the user (or attacker) types is copied into buf.' });
    // code + cpu
    const code = b.add('code', M.segmentStack([{ label: 'greet()', h: 0.6, color: PAL.p4 }, { label: 'main()', h: 0.6, color: PAL.p1 }], { w: 2.4, d: 1.6 }), { at: [5.6, 0.32, -1.6], name: 'Program code', desc: 'The program’s real instructions (the text segment).' });
    b.add('codepad', M.platform(3.2, 2.4, { label: 'Code' }), { at: [5.6, 0, -1.6], name: 'Code segment', desc: 'Read-only, executable instructions.' });
    const cpu = b.add('cpu', M.cpuChip({ size: 1.8 }), { at: [5.4, 0, 2.6], name: 'CPU', desc: 'On return it jumps to whatever address is in the return slot.' });
    const ghost = b.add('ghost', { obj: M.block(3.0, 7 * (SH + GAP), 1.8, PAL.danger, [0, 0, 0], { r: 0.04, opacity: 0.12, edgeOpacity: 0.6 }) }, { at: [0, 0.32, 0], name: 'Old address', desc: 'Where the stack was on the attacker’s copy of the program. Empty now.', hidden: true });
    b.onReset(() => { layout(false, 0); restore(); setAddrs(0); });
    layout(false, 0); setAddrs(0);
    const mainTop: V3 = [5.6, 1.9, -1.6];
    const pt = (id: string): V3 => { const p = by[id].obj.position; return [p.x - 0.2, p.y + 0.62, p.z + 0.2]; };
    const side = (id: string): V3 => { const p = by[id].obj.position; return [p.x + 1.8, p.y + 0.3, p.z]; };
    return { slots, by, plat, term, code, cpu, ghost, layout, restore, setAddrs, mainTop, pt, side, yOf, get shift() { return shift; }, get canary() { return canary; } };
  },
  steps: [
    {
      label: 'The stack', icon: 'stack', title: 'A function’s stack frame',
      body: ['When `main` calls `greet(name)`, the CPU pushes a **return address** onto the stack: where to continue afterwards. Then `greet` makes room for its local variables, here a 64-byte array `buf`.', 'The stack grows **down**, but copying into `buf` fills it **upward**, toward the return address. Remember that.'],
      widget: [{ t: 'code', code: 'void greet(char *name) {\n  char buf[64];\n  strcpy(buf, name);   /* no length check! */\n  printf("Hi %s\\n", buf);\n}' }, { t: 'list', items: ['main calls greet: push return address', 'Make room for buf[64]', 'Copy the name into buf', 'Return: jump to the saved address'], cycle: true }],
      focus: ['stackpad', 'b0', 'b1', 'b2', 'b3', 'sfp', 'ret', 'main', 'term', 'code', 'cpu'],
      async play(ctx, a) {
        const order = ['ret', 'sfp', 'b3', 'b2', 'b1', 'b0'];
        await ctx.loop(async () => {
          a.restore();
          order.forEach(id => a.by[id].show(false));
          ctx.beat(0); ctx.caption('<b>main</b> calls greet(): the <b>return address</b> is pushed');
          await ctx.send([a.mainTop, a.pt('ret')], { color: PAL.accent2, speed: 60, size: 0.4 });
          await popIn(a.by.ret); await popIn(a.by.sfp, 300);
          ctx.beat(1); ctx.caption('greet() makes room for <b>buf[64]</b> (the stack grows down)');
          for (const id of order.slice(2)) await popIn(a.by[id], 260);
          ctx.beat(2); ctx.caption('<b>strcpy</b> copies the name “Alice” into buf');
          await ctx.send([a.term, a.pt('b0')], { color: PAL.p2, label: 'Alice', speed: 60, size: 0.7 });
          a.by.b0.parts.set('"Alice"', PAL.p2);
          await ctx.wait(600);
          ctx.beat(3); ctx.caption('greet() returns: the CPU jumps to the saved <b>return address</b>, back into main');
          await a.by.ret.glow(1);
          await ctx.send([a.side('ret'), a.cpu], { color: PAL.accent2, label: 'ret', speed: 60, size: 0.6 });
          await ctx.send([a.cpu, a.mainTop], { color: PAL.ok, speed: 60 });
          await stamp(ctx, a.code, true, '✓ back in main', 900, 1.8);
          await a.by.ret.glow(0);
        }, 300);
      }
    },
    {
      label: 'Overflow', icon: 'warn', title: 'The buffer overflow',
      body: ['`strcpy` copies until the end of the input, without checking the size. Feed it 100 bytes and the extra bytes **spill past the buffer**, overwriting whatever lies above, including the **return address**.', 'An attacker crafts the input: code of their own at the start, and the address of that code where the return address used to be. When `greet` returns, the CPU jumps straight into the attacker’s code.'],
      widget: [{ t: 'list', items: ['Input is 100 bytes, buf holds 64', 'Bytes spill past the buffer', 'The return address is overwritten', 'Return jumps into the attacker’s code'], cycle: true }],
      focus: ['stackpad', 'b0', 'b1', 'b2', 'b3', 'sfp', 'ret', 'main', 'term', 'cpu'],
      async play(ctx, a) {
        const fill: [string, string, string][] = [['b0', 'evil code', PAL.p5], ['b1', 'AAAA…', PAL.p2], ['b2', 'AAAA…', PAL.p2], ['b3', 'AAAA…', PAL.p2], ['sfp', 'AAAA…', PAL.danger], ['ret', '→ buf[0]', PAL.danger]];
        await ctx.loop(async () => {
          a.restore();
          ctx.beat(0); ctx.caption('The attacker types <b>100 bytes</b> into a 64-byte buffer');
          const t = ctx.tag('100 bytes!', a.term, { cls: 'bad', dy: 2.4 });
          await ctx.wait(700);
          for (let i = 0; i < fill.length; i++) {
            const [id, txt, col] = fill[i];
            if (i === 4) { ctx.beat(1); ctx.caption('Bytes 64 and up <b>spill past the buffer</b>…'); }
            if (i === 5) { ctx.beat(2); ctx.caption('…and overwrite the <b>return address</b> with the address of buf'); }
            await ctx.send([a.term, a.pt(id)], { color: col, label: i ? 'A' : '☠', speed: 40, size: 0.5 });
            a.by[id].parts.set(txt, col);
            if (i >= 4) await a.by[id].pulse(1, 0.06);
          }
          t.remove();
          ctx.beat(3); ctx.caption('greet() returns… to the <b>attacker’s code</b>');
          await ctx.send([a.side('ret'), a.cpu], { color: PAL.danger, label: 'ret', speed: 60, size: 0.6 });
          await ctx.send([a.cpu, a.side('b0')], { color: PAL.danger, speed: 50 });
          await ctx.all(a.by.b0.glow(1), a.by.b0.pulse(3, 0.06));
          ctx.caption('It now runs with all the program’s rights: <b>hijacked</b>');
          await stamp(ctx, a.cpu, false, 'hijacked!', 1400, 1.6);
          await a.by.b0.glow(0);
        }, 400);
      }
    },
    {
      label: 'Canary', icon: 'shield', title: 'Stack canaries',
      body: ['The compiler places a secret random value, the **canary**, between the buffer and the return address, and checks it just before returning.', 'An overflow has to trample the canary to reach the return address. If the canary changed, the program **aborts** (“stack smashing detected”) before the bad jump can happen.'],
      widget: [{ t: 'states', items: ['Insert canary', 'Overflow tramples it', 'Check before return', 'Abort'], cycle: true }],
      focus: ['stackpad', 'b0', 'b1', 'b2', 'b3', 'can', 'sfp', 'ret', 'main', 'term', 'cpu'],
      async play(ctx, a) {
        const fill: [string, string, string][] = [['b0', 'evil code', PAL.p5], ['b1', 'AAAA…', PAL.p2], ['b2', 'AAAA…', PAL.p2], ['b3', 'AAAA…', PAL.p2], ['can', 'AAAA…', PAL.danger], ['sfp', 'AAAA…', PAL.danger], ['ret', '→ buf[0]', PAL.danger]];
        const up = ['sfp', 'ret', 'main'];
        await ctx.loop(async () => {
          a.restore(); a.layout(false); a.slots.forEach(s => s.setFade(1));
          ctx.beat(0); ctx.caption('The compiler inserts a secret <b>canary</b> below the return address');
          await ctx.all(...up.map(id => a.by[id].moveTo([0, a.yOf(SLOTS.findIndex(s => s.id === id), true), 0], 500)));
          a.layout(true);
          await popIn(a.by.can, 400);
          await a.by.can.pulse(1, 0.08);
          ctx.beat(1); ctx.caption('The same 100-byte attack…');
          for (const [id, txt, col] of fill) {
            await ctx.send([a.term, a.pt(id)], { color: col, label: id === 'b0' ? '☠' : 'A', speed: 34, size: 0.5 });
            a.by[id].parts.set(txt, col);
            if (id === 'can') { ctx.caption('…has to trample the <b>canary</b> on the way up'); await a.by.can.pulse(2, 0.08); }
          }
          ctx.beat(2); ctx.caption('Before returning: is the canary still <b>7f3a</b>?');
          await ctx.send([a.side('can'), a.cpu], { color: PAL.gold, label: '?', speed: 60, size: 0.5 });
          ctx.beat(3); ctx.caption('<b>No!</b> “stack smashing detected”: the program aborts, the jump never happens');
          await stamp(ctx, a.cpu, false, '✕ abort', 600, 1.6);
          await ctx.all(...a.slots.map(s => s.fade(0.3, 500)));
          await ctx.wait(1400);
        }, 300);
      }
    },
    {
      label: 'NX', icon: 'lock', title: 'Non-executable memory',
      body: ['Another defence lives in the page tables: **NX** (no-execute, called DEP on Windows) marks the stack and heap as data only. The CPU will fetch instructions only from pages marked executable, like the code segment.', 'So even if the return address points into the buffer, the CPU **refuses** to run what is there. The attack becomes a crash instead of a takeover. Real systems layer several defences.'],
      widget: [{ t: 'chips', items: [['NX / DEP', 'data is not code', '#3E978C'], ['Canary', 'detect overwrite', '#E9B949'], ['ASLR', 'random layout', '#7FA3C9'], ['CFI', 'only valid jumps', '#5E9A5B']] }],
      focus: ['stackpad', 'b0', 'b1', 'b2', 'b3', 'sfp', 'ret', 'main', 'term', 'cpu', 'code'],
      async play(ctx, a) {
        const fill: [string, string, string][] = [['b0', 'evil code', PAL.p5], ['b1', 'AAAA…', PAL.p2], ['b2', 'AAAA…', PAL.p2], ['b3', 'AAAA…', PAL.p2], ['sfp', 'AAAA…', PAL.danger], ['ret', '→ buf[0]', PAL.danger]];
        const nx = ctx.tag('NX: stack = data only', [0, 5.6, 0], { cls: 'accent' });
        void nx;
        const cx = ctx.tag('executable', [5.6, 2.4, -1.6], { cls: 'ok' });
        void cx;
        await ctx.loop(async () => {
          a.restore(); a.slots.forEach(s => s.setFade(1));
          ctx.caption('Pages are marked: <b>code</b> may run, the <b>stack</b> may not');
          await ctx.wait(1200);
          ctx.caption('The overflow writes evil code and a new return address…');
          for (const [id, txt, col] of fill) {
            await ctx.send([a.term, a.pt(id)], { color: col, label: id === 'b0' ? '☠' : 'A', speed: 30, size: 0.5 });
            a.by[id].parts.set(txt, col);
          }
          ctx.caption('greet() returns into the buffer…');
          await ctx.send([a.side('ret'), a.cpu], { color: PAL.danger, label: 'ret', speed: 60, size: 0.6 });
          ctx.caption('…but the CPU will not fetch instructions from an <b>NX</b> page: fault');
          await blocked(ctx, [a.cpu, lerp3(a.cpu.at(1.2), a.side('b0'), 0.75)], { text: '✕ not executable' });
          ctx.caption('The program crashes instead of being <b>taken over</b>');
          await ctx.all(...a.slots.map(s => s.fade(0.3, 500)));
          await ctx.wait(1200);
        }, 300);
      }
    },
    {
      label: 'ASLR', icon: 'swap', title: 'Address space layout randomisation',
      body: ['An attack needs exact addresses: where the buffer is, where useful library code is. **ASLR** loads the stack, heap and libraries at **random** addresses on every run.', 'The attacker’s carefully built input now points at an address that held the buffer on *their* copy, but holds nothing here. Combined defences make exploitation far harder, though never impossible.'],
      widget: [{ t: 'code', code: '$ grep stack /proc/self/maps\n7ffde1a2000-7ffde1c3000 [stack]\n$ grep stack /proc/self/maps\n7ffd9b0c5000-7ffd9b0e6000 [stack]' }],
      focus: ['stackpad', 'b0', 'b1', 'b2', 'b3', 'sfp', 'ret', 'main', 'term', 'cpu', 'ghost'],
      async play(ctx, a) {
        const shifts = [2.0, -1.8, 1.4, -2.2];
        a.ghost.show(true);
        await ctx.loop(async i => {
          a.restore();
          const d = shifts[i % 4];
          ctx.caption(`Run ${i + 2}: the stack lands at a <b>new random address</b>`);
          const [ox, oz] = [d * SQ, -d * SQ];
          await ctx.all(a.plat.moveTo([ox, 0, oz], 700), ...a.slots.map(s => s.moveTo([ox, s.obj.position.y, oz], 700)));
          a.layout(false, d);
          a.setAddrs((i % 3) + 1);
          await ctx.all(...a.slots.map(s => s.pulse(1, 0.04)));
          await ctx.wait(500);
          ctx.caption('The attack hard-codes the buffer address from the attacker’s own run');
          for (const id of ['b0', 'b3', 'ret']) {
            await ctx.send([a.term, a.pt(id)], { color: id === 'ret' ? PAL.danger : PAL.p5, label: id === 'ret' ? '0x…e100' : 'A', speed: 40, size: id === 'ret' ? 0.9 : 0.5 });
            a.by[id].parts.set(id === 'ret' ? '→ 0x7ffde100' : id === 'b0' ? 'evil code' : 'AAAA…', id === 'ret' ? PAL.danger : PAL.p5);
          }
          ctx.caption('Return jumps to the <b>old</b> address… where nothing lives now');
          await ctx.send([a.side('ret'), a.cpu], { color: PAL.danger, label: 'ret', speed: 60, size: 0.6 });
          await blocked(ctx, [a.cpu, [1.5, 0.8, 0]], { text: '✕ segfault' });
          await a.ghost.pulse(2, 0.03);
          ctx.caption('Wrong guess: a <b>crash</b>, not a takeover');
          await ctx.wait(900);
          a.restore();
        }, 300);
      }
    }
  ]
});

/* =========================================================
   5. Sandboxing
   ========================================================= */
function dialogModel() {
  const g = new THREE.Group();
  const panel = labelBlock(2.6, 1.5, 0.14, PAL.paper, 'Allow camera?', { size: 0.26 });
  panel.parts.front.position.y = 1.05;
  g.add(panel.obj);
  const allow = M.block(1.0, 0.36, 0.12, PAL.ok, [-0.6, 0.2, 0.1], { r: 0.05 });
  const deny = M.block(1.0, 0.36, 0.12, PAL.danger, [0.6, 0.2, 0.1], { r: 0.05 });
  g.add(allow, deny);
  const ta = M.faceText('Allow', 1, 'z', { size: 34, weight: 700, color: '#FFFFFF', height: 0.18 }); ta.position.set(-0.6, 0.38, 0.165); g.add(ta);
  const td = M.faceText('Deny', 1, 'z', { size: 34, weight: 700, color: '#FFFFFF', height: 0.18 }); td.position.set(0.6, 0.38, 0.165); g.add(td);
  const setQ = (q: string) => { panel.parts.front.set(q); fitText(panel.parts.front, 2.4); panel.parts.front.position.set(0, 1.05, 0.074); };
  setQ('Allow camera?');
  return { obj: g, parts: { setQ, allow, deny } };
}
const sandboxing = defineLesson({
  id: 'sandboxing',
  title: 'Sandboxing',
  sub: 'Running untrusted code in a box.',
  min: 6,
  learn: [['Why we assume code will be hacked', 1], ['Filtering system calls with seccomp', 2], ['One sandbox per tab or app', 3], ['Runtime permission prompts', 4]],
  scene: b => {
    b.add('tabpad', M.platform(3.6, 10.2, { label: 'Browser tabs' }), { at: [-7.2, 0, 0], name: 'Browser', desc: 'Each tab runs in its own sandboxed process.' });
    const T: [string, string, number][] = [['news.com', PAL.p4, -3.4], ['mail.app', PAL.p1, 0], ['evil.site', PAL.p5, 3.4]];
    const boxes = T.map(([l, c, z], i) => b.add('box' + i, walls(2.6, 2.6, 1.5, c, { label: l, opacity: 0.18, labelSize: 0.32 }), { at: [-7.2, 0.32, z], name: `Sandbox: ${l}`, desc: 'Walls built by the OS: the process inside has almost no rights.' }));
    const tabs = T.map(([l, c, z], i) => b.add('tab' + i, M.token('tab', c, { size: 0.95, h: 0.7 }), { at: [-7.2, 0.32, z], name: `Tab process: ${l}`, desc: 'Renders one website. Treated as if it might already be hacked.' }));
    const filter = b.add('filter', M.gate({ w: 2.0 }), { at: [-3.6, 0, 0], rot: PI / 2, name: 'seccomp filter', desc: 'A list of allowed system calls. Anything else kills the process.' });
    b.tag('seccomp filter', [-3.6, 2.4, 0], { cls: 'soft' });
    resetGate(b, filter);
    const kernel = b.add('kernel', M.osCore(), { at: [0, 0, 0], scale: 0.62, name: 'Kernel', desc: 'Enforces the sandbox walls and the filter.' });
    b.add('stuff', M.platform(3.4, 8.2, { label: 'Your stuff' }), { at: [5.4, 0, 0], name: 'Your stuff', desc: 'What an attacker would love to reach.' });
    const res = [
      b.add('r:files', M.folder(PAL.p2, { label: 'files' }), { at: [5.4, 0.32, -2.8], name: 'Your files', desc: 'Documents and photos.' }),
      b.add('r:camera', cameraModel(), { at: [5.4, 0.32, -0.9], name: 'Camera', desc: 'Apps must ask before using it.' }),
      b.add('r:contacts', plaque(1.5, 1.0, PAL.p4, 'contacts'), { at: [5.4, 0.32, 1.0], name: 'Contacts', desc: 'Your address book.' }),
      b.add('r:location', pinModel(), { at: [5.4, 0.32, 2.8], name: 'Location', desc: 'Where you are right now.' })
    ];
    const user = b.add('user', M.worker(PAL.p2, 'you'), { at: [3.2, 0, 5.6], name: 'You', desc: 'Only you can answer the prompt; the app cannot fake it.' });
    const dialog = b.add('dialog', dialogModel(), { at: [0.2, 0, 4.4], name: 'Permission prompt', desc: 'Drawn by the OS, not the app.', hidden: true });
    b.onReset(() => { tabs.forEach((t, i) => t.tint(T[i][1])); (res[1].parts as any).led.material.emissiveIntensity = 0.2; });
    const wallPt = (i: number): V3 => [-7.2 + 1.3, 1.0, T[i][2]];
    return { boxes, tabs, filter, kernel, res, user, dialog, wallPt, T };
  },
  steps: [
    {
      label: 'The idea', icon: 'box', title: 'Assume it will be hacked',
      body: ['Programs that handle untrusted input (web pages, documents, images) will have bugs. A **sandbox** accepts that: it runs the program with almost **no rights**, so even if an attacker takes it over, they are stuck in a box.', 'Browsers sandbox every tab and phones sandbox every app.'],
      widget: [{ t: 'compare', a: ['Without a sandbox', 'One bug → the attacker gets your files'], b: ['With a sandbox', 'One bug → the attacker is stuck in a box'], hl: 'b' }],
      focus: ['tabpad', 'box2', 'tab2', 'kernel', 'stuff', 'r:files', 'r:camera', 'r:contacts', 'r:location'],
      async play(ctx, a) {
        const box = a.boxes[2], tab = a.tabs[2];
        await ctx.loop(async () => {
          box.obj.scale.y = 0.02;
          ctx.caption('<b>No sandbox</b>: evil.site exploits a bug in the tab…');
          tab.tint(PAL.danger);
          await shake(ctx, tab);
          ctx.caption('…and the tab has all your rights: it reads your <b>files</b>');
          await ctx.send([tab, a.kernel, a.res[0]], { color: PAL.danger, speed: 60 });
          await stamp(ctx, a.res[0], false, 'stolen!', 700, 1.4);
          await ctx.send([tab, a.kernel, a.res[1]], { color: PAL.danger, speed: 60 });
          await stamp(ctx, a.res[1], false, 'spying!', 700, 1.4);
          ctx.caption('Now with a <b>sandbox</b>: the OS walls the tab in');
          await box.scaleTo([1, 1, 1], 700, (k: number) => 1 - Math.pow(1 - k, 3));
          ctx.caption('The same exploit runs… and hits the <b>wall</b>');
          await shake(ctx, tab);
          await blocked(ctx, [tab, a.wallPt(2)], { text: '✕ no rights' });
          await blocked(ctx, [tab, [-7.2, 1.0, 2.25]], { text: '✕ sandboxed' });
          tab.tint(PAL.p5);
          await ctx.wait(600);
        }, 300);
      }
    },
    {
      label: 'Syscall filters', icon: 'phone', title: 'Filtering system calls',
      body: ['Everything a process does to the outside world goes through **system calls**. On Linux, **seccomp** lets a process lock itself down to a short list of allowed calls; any other call kills it on the spot.', 'Namespaces (what it can see) and cgroups (how much it can use) add more walls. Containers are built from these same pieces.'],
      widget: [{ t: 'calls', items: [['read()', 'allowed'], ['write()', 'allowed'], ['open("/home/you")', 'killed'], ['execve("/bin/sh")', 'killed']] }],
      focus: ['tabpad', 'box1', 'tab1', 'filter', 'kernel'],
      async play(ctx, a) {
        const calls: [string, boolean][] = [['read', true], ['write', true], ['open', false], ['execve', false]];
        const tab = a.tabs[1];
        await ctx.loop(async i => {
          const [c, ok] = calls[i % 4];
          ctx.beat(i % 4);
          ctx.caption(`The mail tab calls <b>${c}()</b>…`);
          await tab.lift(0.3, 250);
          await ctx.send([tab, [-4.4, 1.0, 0]], { color: PAL.p1, label: c, speed: 60, size: 0.7 });
          if (ok) {
            await swing(ctx, a.filter, 1);
            ctx.caption(`<b>${c}</b> is on the allow-list: through to the kernel`);
            await ctx.send([[-4.4, 1.0, 0], a.kernel], { color: PAL.ok, label: c, speed: 60, size: 0.7 });
            await swing(ctx, a.filter, 0);
            await tab.home(250);
          } else {
            ctx.caption(`<b>${c}</b> is not on the list: the kernel <b>kills</b> the process`);
            await blocked(ctx, [[-4.4, 1.0, 0], [-3.9, 1.0, 0]], { label: c, size: 0.7, text: '✕ SIGSYS' });
            tab.tint(PAL.danger);
            await tab.fade(0.1, 500);
            await ctx.wait(500);
            ctx.caption('The browser simply starts a fresh tab process');
            tab.tint(PAL.p1); await tab.home(10);
            await tab.fade(1, 500);
          }
          await ctx.wait(300);
        }, 200);
      }
    },
    {
      label: 'One box each', icon: 'copy', title: 'One sandbox per tab',
      body: ['A browser gives **every site its own process** in its own sandbox. If evil.site takes over its tab, it still cannot read your mail tab’s memory or your files, and if it crashes, only that tab dies.', 'The same idea protects phone apps, PDF readers and video decoders: split the program and box each piece.'],
      widget: [{ t: 'chips', title: 'Sandboxed every day', items: [['Browser tabs', 'one per site', '#3E978C'], ['Phone apps', 'one per app', '#E9B949'], ['PDF readers', 'document parser', '#7FA3C9'], ['Media decoders', 'video & images', '#5E9A5B']] }],
      focus: ['tabpad', 'box0', 'box1', 'box2', 'tab0', 'tab1', 'tab2', 'kernel'],
      async play(ctx, a) {
        const [news, mail, evil] = a.tabs;
        await ctx.loop(async () => {
          ctx.caption('All three tabs work normally, each in its own box');
          await ctx.all(news.pulse(1, 0.1), mail.pulse(1, 0.1), evil.pulse(1, 0.1));
          ctx.caption('evil.site takes over <b>its own</b> tab…');
          evil.tint(PAL.danger);
          await shake(ctx, evil);
          ctx.caption('…and reaches for the <b>mail</b> tab’s memory: blocked by the walls');
          await blocked(ctx, [evil, [-7.2, 1.2, 2.25]], { text: '✕ other process' });
          ctx.caption('It crashes. Only <b>that tab</b> dies, the others keep running');
          await ctx.all(evil.fade(0.1, 600), evil.moveTo([-7.2, 0.32, 3.4], 600));
          await ctx.all(news.pulse(2, 0.1), mail.pulse(2, 0.1));
          await ctx.wait(500);
          evil.tint(PAL.p5);
          await evil.fade(1, 500);
          await ctx.wait(500);
        }, 300);
      }
    },
    {
      label: 'Ask the user', icon: 'key', title: 'Runtime permissions',
      body: ['Phones and modern desktops add **runtime permissions**: an app must ask before it uses the camera, microphone, location or contacts.', 'The prompt is drawn by the **OS**, not the app, so the app cannot fake your answer. You can usually allow once, allow while in use, or deny.'],
      widget: [{ t: 'chips', items: [['Camera', 'ask every time', '#7FA3C9'], ['Location', 'while using', '#E9B949'], ['Contacts', 'denied', '#D98C6A'], ['Files', 'selected only', '#5E9A5B']] }],
      focus: ['tab1', 'box1', 'kernel', 'stuff', 'r:camera', 'r:contacts', 'user', 'dialog'],
      async play(ctx, a) {
        const mail = a.tabs[1];
        const led = (a.res[1].parts as any).led.material as THREE.MeshStandardMaterial;
        await ctx.loop(async i => {
          const cam = i % 2 === 0;
          const what = cam ? 'camera' : 'contacts';
          ctx.caption(`The mail app asks the kernel for the <b>${what}</b>`);
          await mail.lift(0.3, 250);
          await ctx.send([mail, a.kernel], { color: PAL.p1, label: what === 'camera' ? 'cam' : 'cts', speed: 60, size: 0.6 });
          (a.dialog.parts as any).setQ(`Allow ${what}?`);
          ctx.caption('The <b>OS</b> draws the prompt: the app cannot answer it');
          await popIn(a.dialog, 400);
          await a.user.lift(0.3, 250);
          await ctx.wait(600);
          if (cam) {
            ctx.caption('You tap <b>Allow</b>');
            await ctx.send([a.user, [-0.4, 0.9, 4.6]], { color: PAL.ok, speed: 60, size: 0.3 });
            await a.dialog.pulse(1, 0.05);
            await a.dialog.scaleTo(0.01, 300); a.dialog.show(false);
            await ctx.send([a.kernel, a.res[1]], { color: PAL.ok, speed: 60 });
            led.emissiveIntensity = 1.5;
            ctx.caption('The camera turns on, and its light tells you so');
            await ctx.send([a.res[1], a.kernel, mail], { color: PAL.p4, label: 'img', speed: 60, size: 0.6 });
            await ctx.wait(500); led.emissiveIntensity = 0.2;
          } else {
            ctx.caption('You tap <b>Deny</b>');
            await ctx.send([a.user, [0.8, 0.9, 4.6]], { color: PAL.danger, speed: 60, size: 0.3 });
            await a.dialog.pulse(1, 0.05);
            await a.dialog.scaleTo(0.01, 300); a.dialog.show(false);
            await blocked(ctx, [a.kernel, lerp3(a.kernel.at(1.4), above(a.res[2]), 0.6)], { text: '✕ denied' });
          }
          await ctx.all(mail.home(250), a.user.home(250));
          await ctx.wait(400);
        }, 300);
      }
    }
  ]
});

export const security: Module = {
  id: 'security', n: '08', name: 'Protection & Security', icon: 'shield',
  lessons: [protectionRings, usersPerms, accessControl, memoryAttacks, sandboxing]
};
