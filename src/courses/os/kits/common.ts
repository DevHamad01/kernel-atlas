/* =========================================================
   Shared OS scene kits: the whole computer, 3D flowcharts,
   and stacked layers. Lessons compose these.
   ========================================================= */
import * as THREE from 'three';
import type { SceneBuilder, Actor, StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL } from '@/engine/materials';

export const pcolor = (i: number) => [PAL.p1, PAL.p2, PAL.p3, PAL.p4, PAL.p5, PAL.p6][i % 6];

/* =====================================================
   COMPUTER: OS in the middle, CPU, processes, scheduler,
   memory, devices and user space around it.
   ===================================================== */
export function computer(b: SceneBuilder, o: { extras?: boolean } = {}) {
  const P = (w: number, d: number, label: string) => M.platform(w, d, { label });
  const os = b.add('os', M.osCore(), { at: [0, 0, 0], name: 'Operating System', desc: 'The kernel: shares out the CPU, memory and devices.' });
  const cpu = b.add('cpu', M.cpuChip({ stem: 1.1 }), { at: [-4.7, 0, -4.7], name: 'CPU', desc: 'Runs one instruction stream per core, billions of times a second.' });

  const proc = b.add('proc', P(4.8, 4.2, 'Processes'), { at: [-6.4, 0, 3.0], name: 'Processes', desc: 'Running programs, each with its own memory and state.' });
  const cards = ['P1', 'P2', 'P3'].map((l, i) => b.add(`card${i + 1}`, M.card(l, pcolor(i), { w: 2.3, h: 2.5 }), { at: [-7.3 + i * 0.8, 0.32, 1.8 + i * 0.9], name: `Process ${l}`, desc: 'One running program.' }));

  const sched = b.add('sched', P(4.8, 4.0, 'Scheduling'), { at: [4.2, 0, -5.0], name: 'Scheduler', desc: 'Decides which process runs next and for how long.' });
  const queue = ['P2', 'P3', 'P1'].map((l, i) => b.add(`q${i}`, M.token(l, pcolor([1, 2, 0][i]), { size: 0.62 }), { at: [2.6 + i * 0.8, 0.32, -6.2], name: `${l} waiting`, desc: 'Waiting in the ready queue.' }));
  const clk = b.add('clock', M.clock({ r: 0.95 }), { at: [5.2, 0.32, -4.4], name: 'Timer', desc: 'Interrupts the CPU at a fixed rate so the OS regains control.' });

  const io = b.add('io', P(4.6, 4.2, 'I/O Devices'), { at: [8.0, 0, 0.8], name: 'I/O devices', desc: 'Disks, screens, keyboards, network cards.' });
  const dstack = b.add('diskstack', diskStack(), { at: [7.0, 0.32, 1.6], name: 'Disk', desc: 'Permanent storage: data survives power-off.' });
  const mon = b.add('monitor', M.monitor(), { at: [8.6, 0.32, 0.2], name: 'Display', desc: 'Output device drawn through the graphics driver.' });
  b.add('keyboard', M.keyboard(), { at: [8.9, 0.32, 2.0], name: 'Keyboard', desc: 'Input device: each key press is an interrupt.' });

  const mem = b.add('mem', P(4.8, 3.6, 'Memory'), { at: [4.6, 0, 7.2], name: 'Memory (RAM)', desc: 'Fast, temporary storage the OS divides between processes.' });
  const ram = b.add('ram', M.ramStick(), { at: [4.6, 0.32, 7.0], name: 'RAM stick', desc: 'Each chip holds billions of bits.' });

  const user = b.add('user', P(7.0, 3.4, 'User space'), { at: [-1.6, 0, 11.6], name: 'User space', desc: 'Where apps live. They ask the OS for help through system calls.' });
  const apps = (['globe', 'music', 'doc'] as M.AppIcon[]).map((ic, i) => b.add(`app${i + 1}`, M.appWindow(ic), { at: [-3.8 + i * 2.2, 0.32, 11.4], name: ['Browser', 'Music player', 'Text editor'][i], desc: 'An app: a process running in user mode.' }));

  // wires on the ground
  const W = (a: V3, c: V3) => b.wire([[a[0], 0.08, a[2]], [c[0], 0.08, c[2]]], { r: 0.05, color: PAL.accentSoft });
  W([0, 0, 0], [-6.4, 0, 3.0]); W([0, 0, 0], [4.2, 0, -5.0]); W([0, 0, 0], [8.0, 0, 0.8]); W([0, 0, 0], [4.6, 0, 7.2]); W([0, 0, 0], [-1.6, 0, 11.6]);
  b.deco(M.rail([-16, 0, 9.4], [13, 0, 9.4], { w: 0.5 }).obj);

  let extras: { files: Actor; sec: Actor; vm: Actor } | null = null;
  if (o.extras) {
    const H = { hidden: true };
    const files = b.add('files', P(4.2, 3.8, 'File System'), { at: [11.6, 0, 7.6], name: 'File system', desc: 'Names, folders and blocks.', ...H });
    b.add('folderX', M.folder(PAL.p2, { label: '/home' }), { at: [11.0, 0.32, 7.4], ...H });
    b.add('docX', M.fileDoc(), { at: [12.6, 0.32, 7.9], ...H });
    const sec = b.add('sec', P(4.2, 3.8, 'Protection'), { at: [-12.4, 0, -2.2], name: 'Protection', desc: 'Permissions and isolation.', ...H });
    b.add('shieldX', M.shield(), { at: [-12.4, 0.32, -2.4], ...H });
    const vm = b.add('vm', P(4.6, 4.0, 'Virtual Machines'), { at: [9.6, 0, -9.6], name: 'Virtualization', desc: 'Whole computers simulated by a hypervisor.', ...H });
    [[-0.9, -0.8], [0.9, -0.8], [-0.9, 0.9], [0.9, 0.9]].forEach(([dx, dz], i) => b.add(`vmb${i}`, M.token('OS', i % 2 ? PAL.accent2 : PAL.paper, { size: 1.2, h: 0.8 }), { at: [9.6 + dx, 0.32, -9.6 + dz], ...H }));
    extras = { files, sec, vm };
  }

  b.onReset(() => { clk.parts.setFill(0); mon.parts.setScreen('lines'); });

  const showExtras = () => ['files', 'folderX', 'docX', 'sec', 'shieldX', 'vm', 'vmb0', 'vmb1', 'vmb2', 'vmb3'].forEach(id => b.get(id)?.show(true));
  return { showExtras, os, cpu, proc, cards, sched, queue, clock: clk, io, disk: dstack, monitor: mon, mem, ram, user, apps, extras };
}
export type Computer = ReturnType<typeof computer>;

function diskStack() {
  const group = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const c = M.cyl(0.85, 0.85, 0.4, PAL.dark ? '#7E8886' : '#C2C6C6', { edges: true, metal: 0.35, rough: 0.45 });
    c.position.y = 0.2 + i * 0.46;
    group.add(c);
  }
  return { obj: group, parts: {} };
}

/** classic multitasking beat: lift a card, send it to the CPU, advance the clock */
export async function multitaskBeat(ctx: StepCtx, c: Computer, i: number) {
  const k = i % 3;
  const card = c.cards[k];
  ctx.beat(i);
  ctx.caption(`<b>P${k + 1}</b> gets the CPU for one time slice`);
  await ctx.all(card.lift(0.8, 350), c.queue[(k + 2) % 3].lift(0.4, 300));
  await ctx.send([card, c.os, c.cpu], { color: pcolor(k), speed: 70 });
  await ctx.tween(700, t => c.clock.parts.setFill(t));
  await ctx.all(card.home(300), c.queue[(k + 2) % 3].home(300));
  c.clock.parts.setFill(0);
}

/* =====================================================
   FLOW: platforms connected by arrows (a 3D flowchart)
   ===================================================== */
export interface FlowNode { id: string; label: string; at: [number, number]; w?: number; d?: number; desc?: string; model?: () => { obj: any; parts?: any }; color?: string }
export function flow(b: SceneBuilder, nodes: FlowNode[], edges: [string, string, { curve?: number; color?: string }?][] = []) {
  const map = new Map<string, Actor>();
  nodes.forEach(n => {
    const a = b.add(n.id, M.platform(n.w ?? 3.0, n.d ?? 2.4, { label: n.label, color: n.color }), { at: [n.at[0], 0, n.at[1]], name: n.label, desc: n.desc ?? '' });
    if (n.model) { const m = n.model(); b.add(n.id + ':m', m, { at: [n.at[0], 0.32, n.at[1]], name: n.label, desc: n.desc ?? '' }); }
    map.set(n.id, a);
  });
  edges.forEach(([from, to, o]) => {
    const A = nodes.find(n => n.id === from)!, B = nodes.find(n => n.id === to)!;
    const ax = A.at[0], az = A.at[1], bx = B.at[0], bz = B.at[1];
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    const ux = dx / L, uz = dz / L;
    const ra = Math.min(A.w ?? 3, A.d ?? 2.4) / 2 + 0.25, rb = Math.min(B.w ?? 3, B.d ?? 2.4) / 2 + 0.35;
    const s: V3 = [ax + ux * ra, 0.35, az + uz * ra], e: V3 = [bx - ux * rb, 0.35, bz - uz * rb];
    const bend = o?.curve ?? 0;
    const mid: V3 = [(s[0] + e[0]) / 2 - uz * bend, 0.35 + Math.abs(bend) * 0.3, (s[2] + e[2]) / 2 + ux * bend];
    b.arrow(bend ? [s, mid, e] : [s, e], { color: o?.color ?? PAL.accent2, curved: !!bend, r: 0.05 });
  });
  const top = (id: string): V3 => { const n = nodes.find(x => x.id === id)!; return [n.at[0], 0.32, n.at[1]]; };
  return { nodes: map, top };
}

/** move a token actor to a flow node with a hop */
export async function hopTo(ctx: StepCtx, tok: Actor, p: V3, ms = 650) {
  await tok.hop(p, ms, 1.1);
  void ctx;
}

/* =====================================================
   LAYERS: stacked slabs (apps / kernel / hardware ...)
   ===================================================== */
export interface LayerDef { id: string; label: string; color?: string; items?: string[]; desc?: string }
export function layers(b: SceneBuilder, defs: LayerDef[], o: { w?: number; d?: number; gap?: number; h?: number; at?: V3 } = {}) {
  const w = o.w ?? 9, d = o.d ?? 5, gap = o.gap ?? 1.5, h = o.h ?? 0.55;
  const base = o.at ?? [0, 0, 0];
  const n = defs.length;
  const out = new Map<string, Actor>();
  defs.forEach((L, i) => {
    const y = base[1] + (n - 1 - i) * (h + gap);
    const color = L.color ?? PAL.slabTop;
    const slab = M.block(w, h, d, color, [0, 0, 0], { r: 0.1 });
    const g = new THREE.Group();
    g.add(slab);
    const t = M.faceText(L.label, 1, 'z', { size: 34, weight: 700, color: isLight(color) ? '#1D2321' : '#FFFFFF', height: 0.3 });
    t.position.set(-w / 2 + 0.3 + t.scale.x / 2, h / 2, d / 2 + 0.004);
    g.add(t);
    const a = b.add(L.id, { obj: g }, { at: [base[0], y, base[2]], name: L.label, desc: L.desc ?? '' });
    (L.items ?? []).forEach((it, j) => {
      const cnt = L.items!.length;
      const x = -w / 2 + (w / (cnt + 1)) * (j + 1);
      b.add(`${L.id}:${j}`, M.token(it, PAL.paper, { size: Math.min(1.3, w / (cnt + 1) - 0.25), h: 0.45 }), { at: [base[0] + x, y + h, base[2]], name: it, desc: L.desc ?? '' });
    });
    out.set(L.id, a);
  });
  const levelY = (id: string) => { const i = defs.findIndex(x => x.id === id); return base[1] + (n - 1 - i) * (h + gap) + h; };
  return { layers: out, levelY, w, d };
}

export function isLight(hex: string) {
  const c = hex.replace('#', '');
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), bl = parseInt(c.slice(4, 6), 16);
  return (0.2126 * r + 0.7152 * g + 0.0722 * bl) / 255 > 0.55;
}
