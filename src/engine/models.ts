/* =========================================================
   Procedural 3D model library. Every builder returns a Group
   (bottom resting on y = 0) plus named parts for animation.
   Axes: x → right-down on screen, z → left-down, y → up.
   ========================================================= */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PAL, mat, edgeMat, shade, textOn, TextPlane, picturePlane, type TextOpts } from './materials';

const { PI } = Math;
export type V3 = [number, number, number];

/* ---------- primitives ---------- */
export function rbox(w: number, h: number, d: number, color: string, o: { r?: number; edges?: boolean; rough?: number; metal?: number; opacity?: number; edgeOpacity?: number } = {}) {
  const r = Math.min(o.r ?? 0.06, w / 2.2, h / 2.2, d / 2.2);
  const geo = new RoundedBoxGeometry(w, h, d, 2, r);
  const m = new THREE.Mesh(geo, mat(color, { rough: o.rough, metal: o.metal, opacity: o.opacity }));
  m.castShadow = true; m.receiveShadow = true;
  if (o.edges !== false) {
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 35), edgeMat(o.edgeOpacity ?? 0.38));
    m.add(e);
  }
  return m;
}
/** rbox resting on the ground at (x, y, z) */
export function block(w: number, h: number, d: number, color: string, at: V3 = [0, 0, 0], o: Parameters<typeof rbox>[4] = {}) {
  const m = rbox(w, h, d, color, o);
  m.position.set(at[0], at[1] + h / 2, at[2]);
  return m;
}
export function cyl(rTop: number, rBot: number, h: number, color: string, o: { seg?: number; edges?: boolean; rough?: number; metal?: number; open?: boolean } = {}) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, o.seg ?? 40, 1, o.open);
  const m = new THREE.Mesh(geo, mat(color, { rough: o.rough, metal: o.metal }));
  m.castShadow = true; m.receiveShadow = true;
  if (o.edges) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 40), edgeMat(0.3)));
  return m;
}
/** text lying flat on a surface; angle = reading direction around y (0 = +x, PI/2 = -z) */
export function flatText(text: string, width: number, o: TextOpts & { angle?: number; height?: number } = {}) {
  const g = new THREE.Group();
  const t = new TextPlane(text, { width, ...o });
  t.rotation.x = -PI / 2;
  g.add(t);
  g.rotation.y = o.angle ?? PI / 2;
  (g as any).text = t;
  return g as THREE.Group & { text: TextPlane };
}
/** text on a vertical face pointing +z (reads along +x) or +x (reads along -z) */
export function faceText(text: string, width: number, face: 'z' | 'x' = 'z', o: TextOpts & { height?: number } = {}) {
  const t = new TextPlane(text, { width, ...o });
  if (face === 'x') t.rotation.y = PI / 2;
  return t;
}

/* ---------- platform (the base slab every node sits on) ---------- */
export function platform(w: number, d: number, o: { h?: number; label?: string; color?: string; labelSize?: number } = {}) {
  const g = new THREE.Group();
  const h = o.h ?? 0.32;
  const slab = block(w, h, d, o.color ?? PAL.slabTop, [0, 0, 0], { r: 0.1, edgeOpacity: 0.3 });
  slab.receiveShadow = true;
  g.add(slab);
  // inner bevel line
  const inset = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(w - 0.5, d - 0.5)),
    edgeMat(0.12)
  );
  inset.rotation.x = -PI / 2; inset.position.y = h + 0.002;
  g.add(inset);
  // focus ring (hidden until highlighted)
  const ringGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(w + 0.22, d + 0.22));
  const ringMat = new THREE.LineBasicMaterial({ color: PAL.accent2, transparent: true, opacity: 0 });
  ringMat.userData.isRing = true; ringMat.userData.baseOpacity = 0;
  const ring = new THREE.LineSegments(ringGeo, ringMat);
  ring.rotation.x = -PI / 2; ring.position.y = h + 0.01;
  g.add(ring);
  let label: TextPlane | null = null;
  if (o.label) {
    label = faceText(o.label, 1, 'z', { size: 30, weight: 600, color: PAL.dark ? '#DDE5E1' : '#2C302E', height: (o.labelSize ?? 0.24) });
    label.position.set(-w / 2 + 0.25 + (label.scale.x / 2), h / 2, d / 2 + 0.004);
    g.add(label);
  }
  return { obj: g, parts: { slab, ring, label }, top: h };
}

/* ---------- OS core: base, kernel slab, OS block ---------- */
export function osCore() {
  const g = new THREE.Group();
  const base = platform(4.4, 4.4, { h: 0.3 });
  g.add(base.obj);
  const kernel = block(3.4, 0.55, 3.4, PAL.accent2, [0, 0.3, 0], { r: 0.08 });
  g.add(kernel);
  const kt = faceText('Kernel', 1, 'z', { size: 28, weight: 600, color: '#FFFFFF', height: 0.22 });
  kt.position.set(-1.7 + 0.25 + kt.scale.x / 2, 0.3 + 0.27, 1.704);
  g.add(kt);
  const os = block(3.4, 1.05, 3.4, PAL.paper, [0, 0.85, 0], { r: 0.1 });
  g.add(os);
  const t = flatText('OS', 1.6, { size: 120, weight: 800, color: '#1D2321', height: 0.95 });
  t.position.set(0, 1.9 + 0.003, 0);
  g.add(t);
  return { obj: g, parts: { base, kernel, os, text: t } };
}

/* ---------- CPU chip ---------- */
export function cpuChip(o: { label?: string; size?: number; stem?: number } = {}) {
  const g = new THREE.Group();
  const s = o.size ?? 2.6, lift = o.stem ?? 0;
  if (lift) g.add(block(0.22, lift, 0.22, PAL.slabSide, [0, 0, 0], { r: 0.03 }));
  const sub = block(s, 0.28, s, PAL.chip, [0, lift, 0], { r: 0.05, edgeOpacity: 0.25 });
  g.add(sub);
  // pins
  const n = 11, pinGeo = new THREE.BoxGeometry(0.07, 0.05, 0.3);
  const pins = new THREE.InstancedMesh(pinGeo, mat(PAL.metal, { metal: 0.6, rough: 0.35 }), n * 4);
  const dummy = new THREE.Object3D(); let k = 0;
  for (let i = 0; i < n; i++) {
    const p = -s / 2 + (s / (n + 1)) * (i + 1);
    [[p, s / 2 + 0.12, 0], [p, -s / 2 - 0.12, 0], [s / 2 + 0.12, p, PI / 2], [-s / 2 - 0.12, p, PI / 2]].forEach(([x, z, r]) => {
      dummy.position.set(x as number, lift + 0.06, z as number); dummy.rotation.set(0, r as number, 0); dummy.updateMatrix();
      pins.setMatrixAt(k++, dummy.matrix);
    });
  }
  pins.castShadow = true;
  g.add(pins);
  const lid = block(s * 0.68, 0.14, s * 0.68, PAL.metal, [0, lift + 0.28, 0], { r: 0.05, metal: 0.55, rough: 0.32, edgeOpacity: 0.25 });
  g.add(lid);
  const t = flatText(o.label ?? 'CPU', s * 0.5, { size: 90, weight: 800, color: '#1D2321', height: s * 0.2 });
  t.position.set(0, lift + 0.42 + 0.003, 0);
  g.add(t);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.07, 20), mat(PAL.gold, { metal: 0.6 }));
  dot.rotation.x = -PI / 2; dot.position.set(-s * 0.4, lift + 0.282, s * 0.4);
  g.add(dot);
  return { obj: g, parts: { lid, label: t.text, sub } };
}

/* ---------- RAM stick ---------- */
export function ramStick(o: { chips?: number; len?: number } = {}) {
  const g = new THREE.Group();
  const L = o.len ?? 3.8, n = o.chips ?? 6;
  g.add(block(L, 0.1, 0.12, PAL.gold, [0, 0, 0], { r: 0.02, metal: 0.7, rough: 0.3, edges: false }));
  const board = block(L, 1.0, 0.1, PAL.pcb, [0, 0.1, 0], { r: 0.02, edgeOpacity: 0.3 });
  g.add(board);
  const chips: THREE.Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const c = block(L / n - 0.16, 0.56, 0.08, PAL.chip, [-L / 2 + (L / n) * (i + 0.5), 0.3, 0.09], { r: 0.02, edgeOpacity: 0.2 });
    chips.push(c); g.add(c);
  }
  const notch = block(0.08, 0.12, 0.13, PAL.dark ? '#1A1F1D' : '#F7F5F0', [L * 0.12, 0, 0], { edges: false });
  g.add(notch);
  return { obj: g, parts: { chips, board } };
}

/* ---------- Hard disk (open) ---------- */
export function hardDisk(o: { size?: number } = {}) {
  const g = new THREE.Group();
  const S = o.size ?? 1;
  const W = 3.4 * S, D = 4.2 * S, R = 1.45 * S;
  g.add(block(W, 0.3, D, PAL.dark ? '#5D6664' : '#C7CBCC', [0, 0, 0], { r: 0.12, metal: 0.4, rough: 0.5 }));
  const cx = -0.15 * S, cz = -0.35 * S;
  // platter with concentric tracks
  const platter = new THREE.Group();
  platter.position.set(cx, 0.36, cz);
  const disc = cyl(R, R, 0.06, '#DADFE2', { metal: 0.85, rough: 0.18, seg: 64 });
  platter.add(disc);
  const tracks = picturePlane(R * 2, R * 2, (c, w, h) => {
    c.strokeStyle = 'rgba(40,50,55,.28)'; c.lineWidth = 1.2;
    for (let r = 0.16; r < 0.5; r += 0.028) { c.beginPath(); c.arc(w / 2, h / 2, r * w, 0, PI * 2); c.stroke(); }
    c.fillStyle = 'rgba(62,151,140,.55)'; c.beginPath(); c.moveTo(w / 2, h / 2); c.arc(w / 2, h / 2, w * 0.49, -0.3, 0.05); c.closePath(); c.fill();
  }, 512);
  tracks.rotation.x = -PI / 2; tracks.position.y = 0.032;
  platter.add(tracks);
  const hub = cyl(0.28 * S, 0.28 * S, 0.12, PAL.metal, { metal: 0.7, rough: 0.3 });
  hub.position.y = 0.06; platter.add(hub);
  g.add(platter);
  // actuator arm, pivot near the bottom-right corner
  const pivot = new THREE.Group();
  pivot.position.set(1.15 * S, 0.42, 1.45 * S);
  const pv = cyl(0.26 * S, 0.3 * S, 0.24, PAL.metal, { metal: 0.6, rough: 0.35 }); pv.position.y = 0.02;
  pivot.add(pv);
  const armLen = Math.hypot(1.15 * S - cx, 1.45 * S - cz) * 0.98;
  const arm = block(armLen, 0.05, 0.18 * S, PAL.dark ? '#AEB6B4' : '#8B9294', [-armLen / 2, 0.06, 0], { r: 0.02, metal: 0.6, rough: 0.35, edgeOpacity: 0.25 });
  pivot.add(arm);
  const head = block(0.2 * S, 0.08, 0.22 * S, PAL.accent2, [-armLen + 0.06, 0.02, 0], { r: 0.02, edges: false });
  pivot.add(head);
  g.add(pivot);
  // angle math: rotate pivot so the head sits at radius r (0..1 of usable band)
  const base = Math.atan2(-(cz - 1.45 * S), cx - 1.15 * S); // direction from pivot to centre
  const toAngle = (r01: number) => {
    // head distance from centre: small r01 -> inner track
    const rr = (0.32 + 0.6 * r01) * R;
    // law of cosines: angle offset at pivot so head lands rr from centre
    const L = armLen, Dpc = Math.hypot(1.15 * S - cx, 1.45 * S - cz);
    const cos = (L * L + Dpc * Dpc - rr * rr) / (2 * L * Dpc);
    return base + PI - Math.acos(Math.max(-1, Math.min(1, cos)));
  };
  pivot.rotation.y = toAngle(0.5);
  return { obj: g, parts: { platter, pivot, head, toAngle } };
}

/* ---------- SSD ---------- */
export function ssd() {
  const g = new THREE.Group();
  g.add(block(3.6, 0.12, 1.4, PAL.pcb, [0, 0, 0], { r: 0.04 }));
  const chips: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) { const c = block(0.62, 0.12, 0.9, PAL.chip, [-1.2 + i * 0.7, 0.12, 0], { r: 0.03, edgeOpacity: 0.2 }); chips.push(c); g.add(c); }
  const ctrl = block(0.5, 0.12, 0.5, PAL.metal, [1.45, 0.12, 0], { r: 0.03, metal: 0.5 });
  g.add(ctrl);
  g.add(block(0.18, 0.06, 1.1, PAL.gold, [-1.86, 0.03, 0], { edges: false, metal: 0.7 }));
  return { obj: g, parts: { chips, ctrl } };
}

/* ---------- Monitor + keyboard ---------- */
export function monitor(o: { screen?: string } = {}) {
  const g = new THREE.Group();
  g.add(block(0.9, 0.06, 0.6, PAL.slabSide, [0, 0, 0], { r: 0.03 }));
  g.add(block(0.14, 0.7, 0.1, PAL.slabSide, [0, 0.06, -0.1], { r: 0.03 }));
  const body = block(2.0, 1.35, 0.12, PAL.dark ? '#3A4240' : '#E6E3DC', [0, 0.62, 0], { r: 0.05 });
  g.add(body);
  let mode = o.screen ?? 'lines';
  const draw = (m: string) => (c: CanvasRenderingContext2D, w: number, h: number) => {
    c.fillStyle = m === 'off' ? '#2A3230' : PAL.screen; c.fillRect(0, 0, w, h);
    if (m === 'lines') { c.fillStyle = 'rgba(255,255,255,.75)'; [[.08, .18, .55], [.08, .34, .75], [.08, .5, .4], [.08, .66, .62]].forEach(([x, y, l]) => c.fillRect(w * x, h * y, w * l, h * 0.07)); }
    if (m === 'boot') { c.fillStyle = '#fff'; c.font = `bold ${h * 0.22}px Inter, sans-serif`; c.textAlign = 'center'; c.fillText('●  ●  ●', w / 2, h * 0.6); }
    if (m === 'login') { c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(w / 2, h * 0.38, h * 0.14, 0, 7); c.fill(); c.fillRect(w * 0.3, h * 0.64, w * 0.4, h * 0.1); }
  };
  let screen = picturePlane(1.8, 1.15, draw(mode));
  screen.position.set(0, 0.62 + 0.675, 0.062);
  g.add(screen);
  const setScreen = (m: string) => {
    mode = m; g.remove(screen);
    screen = picturePlane(1.8, 1.15, draw(m)); screen.position.set(0, 0.62 + 0.675, 0.062); g.add(screen);
  };
  return { obj: g, parts: { body, setScreen } };
}
export function keyboard() {
  const g = new THREE.Group();
  g.add(block(2.0, 0.12, 0.75, PAL.dark ? '#3A4240' : '#E6E3DC', [0, 0, 0], { r: 0.04 }));
  const keys = picturePlane(1.9, 0.65, (c, w, h) => {
    c.fillStyle = PAL.dark ? '#59625F' : '#FFFFFF';
    for (let r = 0; r < 4; r++) for (let k = 0; k < 12; k++) c.fillRect(k * w / 12 + 2, r * h / 4 + 2, w / 12 - 4, h / 4 - 4);
  });
  keys.rotation.x = -PI / 2; keys.position.y = 0.122;
  g.add(keys);
  return { obj: g, parts: {} };
}

/* ---------- App window (standing panel facing +z) ---------- */
export type AppIcon = 'globe' | 'music' | 'doc' | 'term' | 'game' | 'mail' | 'image' | 'gear' | 'chat';
export function appWindow(icon: AppIcon = 'doc', o: { w?: number; h?: number; title?: string } = {}) {
  const g = new THREE.Group();
  const W = o.w ?? 1.5, H = o.h ?? 1.7;
  const panel = block(W, H, 0.12, PAL.paper, [0, 0, 0], { r: 0.06 });
  g.add(panel);
  const face = picturePlane(W - 0.08, H - 0.08, (c, w, h) => {
    c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#DCE6EC'; c.fillRect(0, 0, w, h * 0.13);
    ['#D98C6A', '#E9B949', '#5E9A5B'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(w * 0.08 + i * w * 0.07, h * 0.065, w * 0.025, 0, 7); c.fill(); });
    c.strokeStyle = '#4F6F94'; c.fillStyle = '#4F6F94'; c.lineWidth = w * 0.035; c.lineCap = 'round';
    const cx = w / 2, cy = h * 0.55, r = w * 0.24;
    c.beginPath();
    if (icon === 'globe') { c.arc(cx, cy, r, 0, 7); c.moveTo(cx - r, cy); c.lineTo(cx + r, cy); c.moveTo(cx, cy - r); c.bezierCurveTo(cx + r * .7, cy - r * .5, cx + r * .7, cy + r * .5, cx, cy + r); c.moveTo(cx, cy - r); c.bezierCurveTo(cx - r * .7, cy - r * .5, cx - r * .7, cy + r * .5, cx, cy + r); c.stroke(); }
    if (icon === 'music') { c.moveTo(cx - r * .3, cy + r * .7); c.lineTo(cx - r * .3, cy - r * .7); c.lineTo(cx + r * .6, cy - r * .9); c.lineTo(cx + r * .6, cy + r * .5); c.stroke(); c.beginPath(); c.arc(cx - r * .55, cy + r * .7, r * .28, 0, 7); c.arc(cx + r * .35, cy + r * .5, r * .28, 0, 7); c.fill(); }
    if (icon === 'doc') { for (let i = 0; i < 5; i++) { c.moveTo(w * .2, h * (.3 + i * .12)); c.lineTo(w * (i % 2 ? .7 : .8), h * (.3 + i * .12)); } c.stroke(); }
    if (icon === 'term') { c.fillStyle = '#1D2321'; c.fillRect(0, h * .13, w, h * .87); c.strokeStyle = '#7CC4B9'; c.moveTo(w * .15, h * .35); c.lineTo(w * .3, h * .45); c.lineTo(w * .15, h * .55); c.moveTo(w * .36, h * .58); c.lineTo(w * .6, h * .58); c.stroke(); }
    if (icon === 'game') { c.roundRect(cx - r, cy - r * .55, r * 2, r * 1.1, r * .4); c.stroke(); c.beginPath(); c.moveTo(cx - r * .55, cy); c.lineTo(cx - r * .15, cy); c.moveTo(cx - r * .35, cy - r * .2); c.lineTo(cx - r * .35, cy + r * .2); c.stroke(); c.beginPath(); c.arc(cx + r * .45, cy, r * .1, 0, 7); c.fill(); }
    if (icon === 'mail') { c.rect(cx - r, cy - r * .65, r * 2, r * 1.3); c.moveTo(cx - r, cy - r * .65); c.lineTo(cx, cy + r * .1); c.lineTo(cx + r, cy - r * .65); c.stroke(); }
    if (icon === 'image') { c.rect(cx - r, cy - r * .75, r * 2, r * 1.5); c.stroke(); c.beginPath(); c.moveTo(cx - r, cy + r * .6); c.lineTo(cx - r * .2, cy - r * .1); c.lineTo(cx + r * .3, cy + r * .3); c.lineTo(cx + r, cy - r * .3); c.stroke(); }
    if (icon === 'gear') { c.arc(cx, cy, r * .55, 0, 7); c.stroke(); for (let i = 0; i < 8; i++) { const a = i * PI / 4; c.beginPath(); c.moveTo(cx + Math.cos(a) * r * .6, cy + Math.sin(a) * r * .6); c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.stroke(); } }
    if (icon === 'chat') { c.roundRect(cx - r, cy - r * .7, r * 2, r * 1.2, r * .3); c.moveTo(cx - r * .4, cy + r * .5); c.lineTo(cx - r * .6, cy + r * .9); c.lineTo(cx, cy + r * .5); c.stroke(); }
    if (o.title) { c.fillStyle = '#4F6F94'; c.font = `600 ${h * .08}px Inter, sans-serif`; c.textAlign = 'center'; c.fillText(o.title, w / 2, h * .93); }
  }, 256);
  face.position.set(0, H / 2, 0.062);
  g.add(face);
  return { obj: g, parts: { panel } };
}

/* ---------- Token: rounded cube with a label (processes, pages, packets) ---------- */
export function token(label: string, color: string, o: { size?: number; h?: number; text?: string } = {}) {
  const g = new THREE.Group();
  const s = o.size ?? 0.9, h = o.h ?? s;
  const body = block(s, h, s, color, [0, 0, 0], { r: Math.min(0.12, s * 0.15) });
  g.add(body);
  const tc = o.text ?? textOn(color);
  const top = flatText(label, s * 0.8, { size: 60, weight: 800, color: tc, height: s * 0.36 });
  top.position.y = h + 0.003; g.add(top);
  const front = faceText(label, 1, 'z', { size: 60, weight: 800, color: tc, height: Math.min(h * 0.4, s * 0.36) });
  front.position.set(0, h / 2, s / 2 + 0.003); g.add(front);
  const set = (txt: string) => { top.text.set(txt); front.set(txt); };
  return { obj: g, parts: { body, top: top.text, front, set } };
}

/** tall card with a label (process cards) facing +z */
export function card(label: string, color: string, o: { w?: number; h?: number; t?: number } = {}) {
  const g = new THREE.Group();
  const w = o.w ?? 1.6, h = o.h ?? 2.2, t = o.t ?? 0.22;
  g.add(block(w, h, t, color, [0, 0, 0], { r: 0.08 }));
  const tx = faceText(label, 1, 'z', { size: 70, weight: 800, color: textOn(color), height: 0.42 });
  tx.position.set(-w / 2 + 0.2 + tx.scale.x / 2, h - 0.42, t / 2 + 0.003);
  g.add(tx);
  return { obj: g, parts: { label: tx } };
}

/* ---------- Clock (standing disc facing +z) ---------- */
export function clock(o: { r?: number } = {}) {
  const g = new THREE.Group();
  const r = o.r ?? 0.9;
  g.add(block(0.5, 0.18, 0.4, PAL.slabSide, [0, 0, 0], { r: 0.04 }));
  const body = cyl(r, r, 0.22, PAL.paper2, { seg: 48 });
  body.rotation.x = PI / 2; body.position.set(0, r + 0.15, 0);
  g.add(body);
  const face = picturePlane(r * 2 - 0.08, r * 2 - 0.08, (c, w, h) => {
    c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, 7); c.fill();
    c.strokeStyle = '#2B312E';
    for (let i = 0; i < 60; i++) { const a = i * PI / 30; const big = i % 5 === 0; c.lineWidth = big ? 5 : 1.5; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * w * (big ? .38 : .42), h / 2 + Math.sin(a) * h * (big ? .38 : .42)); c.lineTo(w / 2 + Math.cos(a) * w * .46, h / 2 + Math.sin(a) * h * .46); c.stroke(); }
  }, 256);
  face.position.set(0, r + 0.15, 0.112);
  g.add(face);
  // slice wedge that fills as time passes
  const wedgeMat = new THREE.MeshBasicMaterial({ color: PAL.accent2, transparent: true, opacity: 0.35, depthWrite: false });
  wedgeMat.userData.baseOpacity = 0.35;
  const wedge = new THREE.Mesh(new THREE.CircleGeometry(r * 0.82, 48, PI / 2, -0.0001), wedgeMat);
  wedge.position.set(0, r + 0.15, 0.116);
  g.add(wedge);
  const hand = new THREE.Group();
  hand.position.set(0, r + 0.15, 0.13);
  const hm = new THREE.Mesh(new THREE.BoxGeometry(0.07, r * 0.75, 0.04), mat('#1D2321'));
  hm.position.y = r * 0.33; hand.add(hm);
  const pin = new THREE.Mesh(new THREE.CircleGeometry(0.08, 20), mat(PAL.accent));
  pin.position.z = 0.03; hand.add(pin);
  g.add(hand);
  const setFill = (k: number) => {
    wedge.geometry.dispose();
    wedge.geometry = new THREE.CircleGeometry(r * 0.82, 48, PI / 2, -Math.max(0.0001, k) * PI * 2);
    hand.rotation.z = -k * PI * 2;
  };
  return { obj: g, parts: { hand, setFill } };
}

/* ---------- Queue tray with slots along +x ---------- */
export function tray(n: number, o: { slot?: number; label?: string; depth?: number } = {}) {
  const g = new THREE.Group();
  const s = o.slot ?? 1.15, D = o.depth ?? 1.4, L = n * s + 0.4;
  g.add(block(L, 0.22, D, PAL.slabTop, [0, 0, 0], { r: 0.08 }));
  for (let i = 1; i < n; i++) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.03, D - 0.3), new THREE.MeshBasicMaterial({ color: PAL.line }));
    l.rotation.x = -PI / 2; l.position.set(-L / 2 + 0.2 + i * s, 0.223, 0); g.add(l);
  }
  if (o.label) { const t = faceText(o.label, 1, 'z', { size: 28, weight: 600, color: PAL.dark ? '#DDE5E1' : '#2C302E', height: 0.17 }); t.position.set(-L / 2 + 0.2 + t.scale.x / 2, 0.11, D / 2 + 0.004); g.add(t); }
  const slotPos = (i: number): V3 => [-L / 2 + 0.2 + s * (i + 0.5), 0.22, 0];
  return { obj: g, parts: { slotPos, length: L } };
}

/* ---------- Row of memory cells / frames ---------- */
export interface Cell { obj: THREE.Mesh; label: TextPlane; set: (text: string, color?: string) => void; color: string }
export function cellRow(n: number, o: { w?: number; h?: number; d?: number; gap?: number; labels?: string[]; color?: string; index?: boolean; indexLabel?: (i: number) => string } = {}) {
  const g = new THREE.Group();
  const w = o.w ?? 0.9, h = o.h ?? 0.5, d = o.d ?? 1.0, gap = o.gap ?? 0.08;
  const cells: Cell[] = [];
  const L = n * w + (n - 1) * gap;
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + w / 2 + i * (w + gap);
    const c0 = o.color ?? PAL.slabTop;
    const m = block(w, h, d, c0, [x, 0, 0], { r: 0.05 });
    g.add(m);
    const lab = flatText(o.labels?.[i] ?? '', w * 0.8, { size: 54, weight: 700, color: textOn(c0), height: Math.min(0.32, d * 0.3) });
    lab.position.set(x, h + 0.003, 0);
    g.add(lab);
    if (o.index) {
      const it = faceText(o.indexLabel ? o.indexLabel(i) : String(i), 1, 'z', { size: 26, weight: 600, color: PAL.dark ? '#AEB8B4' : '#6B706A', height: 0.15 });
      it.position.set(x, h / 2, d / 2 + 0.004); g.add(it);
    }
    const cell: Cell = {
      obj: m, label: lab.text, color: c0,
      set(text: string, color?: string) {
        if (color) { (m.material as THREE.MeshStandardMaterial).color.set(color); cell.color = color; }
        lab.text.set(text, { color: textOn(cell.color) });
      }
    };
    cells.push(cell);
  }
  const pos = (i: number): V3 => [-L / 2 + w / 2 + i * (w + gap), h, 0];
  return { obj: g, parts: { cells, pos, length: L } };
}

/* ---------- Grid / table (page table, matrices) ---------- */
export function gridTable(rows: string[][], o: { cw?: number[]; ch?: number; header?: boolean; title?: string } = {}) {
  const g = new THREE.Group();
  const nC = rows[0].length, ch = o.ch ?? 0.55;
  const cw = o.cw ?? Array(nC).fill(1.1);
  const W = cw.reduce((a, b) => a + b, 0) + 0.3, D = rows.length * ch + 0.3;
  g.add(block(W, 0.18, D, PAL.slabTop, [0, 0, 0], { r: 0.06 }));
  const cells: TextPlane[][] = [];
  const bgs: THREE.Mesh[][] = [];
  rows.forEach((row, ri) => {
    cells.push([]); bgs.push([]);
    let x = -W / 2 + 0.15;
    row.forEach((txt, ci) => {
      const head = o.header && ri === 0;
      const bm = mat(head ? PAL.accentSoft : PAL.paper);
      const bg = new THREE.Mesh(new THREE.BoxGeometry(cw[ci] - 0.06, 0.05, ch - 0.06), bm);
      bg.position.set(x + cw[ci] / 2, 0.205, -D / 2 + 0.15 + ri * ch + ch / 2);
      g.add(bg); bgs[ri].push(bg);
      const t = flatText(txt, 1, { size: 40, weight: head ? 700 : 600, color: head ? PAL.ink : '#1D2321', height: ch * 0.42, angle: 0 });
      t.position.set(x + cw[ci] / 2, 0.235, -D / 2 + 0.15 + ri * ch + ch / 2);
      g.add(t); cells[ri].push(t.text);
      x += cw[ci];
    });
  });
  if (o.title) { const t = faceText(o.title, 1, 'z', { size: 28, weight: 600, color: PAL.dark ? '#DDE5E1' : '#2C302E', height: 0.17 }); t.position.set(-W / 2 + 0.2 + t.scale.x / 2, 0.09, D / 2 + 0.004); g.add(t); }
  const cellPos = (r: number, c: number): V3 => { let x = -W / 2 + 0.15; for (let i = 0; i < c; i++) x += cw[i]; return [x + cw[c] / 2, 0.25, -D / 2 + 0.15 + r * ch + ch / 2]; };
  const mark = (r: number, color: string | null) => bgs[r]?.forEach(b => (b.material as THREE.MeshStandardMaterial).color.set(color ?? (o.header && r === 0 ? PAL.accentSoft : PAL.paper)));
  return { obj: g, parts: { cells, cellPos, mark, W, D } };
}

/* ---------- Files & folders ---------- */
export function folder(color = PAL.p2, o: { label?: string } = {}) {
  const g = new THREE.Group();
  g.add(block(1.5, 0.18, 1.1, shade(color, -0.08), [0, 0, 0], { r: 0.05 }));
  g.add(block(0.6, 0.08, 0.5, shade(color, -0.08), [-0.42, 0.16, -0.28], { r: 0.03, edges: false }));
  const lid = block(1.5, 0.12, 1.0, color, [0, 0.18, 0.05], { r: 0.05 });
  g.add(lid);
  if (o.label) { const t = flatText(o.label, 1, { size: 40, weight: 700, color: '#1D2321', height: 0.26, angle: 0 }); t.position.set(0, 0.303, 0.05); g.add(t); }
  return { obj: g, parts: {} };
}
export function fileDoc(label = '', o: { color?: string } = {}) {
  const g = new THREE.Group();
  g.add(block(0.9, 0.08, 1.15, o.color ?? PAL.paper, [0, 0, 0], { r: 0.03 }));
  const lines = picturePlane(0.8, 1.05, (c, w, h) => { c.fillStyle = 'rgba(80,90,88,.35)'; for (let i = 0; i < 6; i++) c.fillRect(w * .12, h * (.18 + i * .12), w * (i % 2 ? .55 : .75), h * .04); });
  lines.rotation.x = -PI / 2; lines.position.y = 0.083; g.add(lines);
  if (label) { const t = faceText(label, 1, 'z', { size: 28, weight: 600, color: PAL.dark ? '#DDE5E1' : '#2C302E', height: 0.16 }); t.position.set(0, 0.25, 0.6); g.add(t); }
  return { obj: g, parts: {} };
}

/* ---------- Security ---------- */
export function shield(color = PAL.accent2) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.4); shape.lineTo(0.9, 1.1); shape.lineTo(0.9, 0.55); shape.bezierCurveTo(0.9, 0.1, 0.45, -0.1, 0, -0.3); shape.bezierCurveTo(-0.45, -0.1, -0.9, 0.1, -0.9, 0.55); shape.lineTo(-0.9, 1.1); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 });
  const m = new THREE.Mesh(geo, mat(color, { rough: 0.5 }));
  m.castShadow = true; m.position.y = 0.35;
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 35), edgeMat(0.3)));
  g.add(m);
  const lk = padlock(0.42); lk.obj.position.set(0, 0.55, 0.3); g.add(lk.obj);
  return { obj: g, parts: { lock: lk } };
}
export function padlock(s = 1) {
  const g = new THREE.Group();
  const body = block(0.9 * s, 0.7 * s, 0.35 * s, PAL.gold, [0, 0, 0], { r: 0.06 * s, metal: 0.55, rough: 0.35 });
  g.add(body);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.28 * s, 0.07 * s, 12, 32, PI), mat(PAL.metal, { metal: 0.7, rough: 0.3 }));
  shackle.position.y = 0.7 * s; shackle.castShadow = true;
  g.add(shackle);
  const open = (k: number) => { shackle.position.y = 0.7 * s + k * 0.25 * s; shackle.rotation.y = k * PI * 0.5; };
  return { obj: g, parts: { body, shackle, open } };
}

/* ---------- Worker figure (threads, philosophers, users) ---------- */
export function worker(color: string, label = '') {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.55, 6, 16), mat(color, { rough: 0.6 }));
  body.position.y = 0.62; body.castShadow = true;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), mat(PAL.paper, { rough: 0.6 }));
  head.position.y = 1.35; head.castShadow = true;
  g.add(head);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.1), mat('#1D2321'));
  visor.position.set(0.1, 1.38, 0.14); visor.rotation.y = PI / 4;
  g.add(visor);
  let tag: TextPlane | null = null;
  if (label) { tag = faceText(label, 1, 'z', { size: 50, weight: 800, color: textOn(color), height: 0.24 }); tag.position.set(0, 0.62, 0.33); g.add(tag); }
  return { obj: g, parts: { body, head, tag } };
}

/* ---------- Gate (critical section door / lock bar) ---------- */
export function gate(o: { w?: number } = {}) {
  const g = new THREE.Group();
  const w = o.w ?? 2.2;
  g.add(block(0.25, 1.8, 0.25, PAL.slabSide, [-w / 2, 0, 0], { r: 0.04 }));
  g.add(block(0.25, 1.8, 0.25, PAL.slabSide, [w / 2, 0, 0], { r: 0.04 }));
  g.add(block(w + 0.25, 0.2, 0.3, PAL.slabSide, [0, 1.8, 0], { r: 0.04 }));
  const bar = new THREE.Group(); bar.position.set(-w / 2, 0.9, 0.18);
  const bm = block(w, 0.16, 0.1, PAL.danger, [w / 2, -0.08, 0], { r: 0.03 });
  bar.add(bm); g.add(bar);
  const setOpen = (k: number) => { bar.rotation.z = k * PI * 0.45; (bm.material as THREE.MeshStandardMaterial).color.set(k > 0.5 ? PAL.ok : PAL.danger); };
  return { obj: g, parts: { bar, setOpen } };
}

/* ---------- Rings (privilege levels) ---------- */
export function rings(labels: string[], colors: string[]) {
  const g = new THREE.Group();
  const meshes: THREE.Mesh[] = [];
  labels.forEach((l, i) => {
    const R = 1 + (labels.length - 1 - i) * 0.95;
    const m = cyl(R, R, 0.25 + i * 0.25, colors[i], { seg: 64, edges: true });
    m.position.y = (0.25 + i * 0.25) / 2;
    g.add(m); meshes.push(m);
    const t = faceText(l, 1, 'z', { size: 30, weight: 700, color: textOn(colors[i]), height: 0.2 });
    t.position.set(0, 0.25 + i * 0.25 + 0.003, i === labels.length - 1 ? 0 : R - 0.48); t.rotation.x = -PI / 2;
    g.add(t);
  });
  return { obj: g, parts: { meshes } };
}

/* ---------- Dining table ---------- */
export function diningTable(n = 5) {
  const g = new THREE.Group();
  const top = cyl(2.2, 2.2, 0.16, PAL.slabTop, { seg: 64, edges: true }); top.position.y = 0.9; g.add(top);
  const leg = cyl(0.25, 0.4, 0.82, PAL.slabSide, {}); leg.position.y = 0.41; g.add(leg);
  const forks: THREE.Object3D[] = [], plates: THREE.Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2;
    const p = cyl(0.42, 0.42, 0.05, PAL.paper, { seg: 32 }); p.position.set(Math.cos(a) * 1.5, 1.0, Math.sin(a) * 1.5); g.add(p); plates.push(p);
    const fa = a + PI / n;
    const f = new THREE.Group(); f.position.set(Math.cos(fa) * 1.55, 1.0, Math.sin(fa) * 1.55); f.rotation.y = -fa;
    f.add(block(0.75, 0.05, 0.08, PAL.metal, [0, 0, 0], { metal: 0.7, rough: 0.3, edges: false }));
    g.add(f); forks.push(f);
  }
  return { obj: g, parts: { forks, plates } };
}

/* ---------- Server / hypervisor box, generic chip ---------- */
export function chip(label: string, color = PAL.chip, o: { w?: number; d?: number } = {}) {
  const g = new THREE.Group();
  const w = o.w ?? 1.6, d = o.d ?? 1.2;
  g.add(block(w, 0.22, d, color, [0, 0, 0], { r: 0.05 }));
  const t = flatText(label, w * 0.7, { size: 50, weight: 700, color: textOn(color), height: 0.26, angle: 0 });
  t.position.y = 0.223; g.add(t);
  return { obj: g, parts: { label: t.text } };
}
export function powerButton() {
  const g = new THREE.Group();
  g.add(block(1.2, 0.2, 1.2, PAL.slabSide, [0, 0, 0], { r: 0.1 }));
  const b = cyl(0.42, 0.46, 0.22, PAL.paper2, { seg: 40, edges: true }); b.position.y = 0.31; g.add(b);
  const icon = picturePlane(0.6, 0.6, (c, w, h) => { c.strokeStyle = PAL.accent; c.lineWidth = w * 0.09; c.lineCap = 'round'; c.beginPath(); c.arc(w / 2, h / 2, w * .3, -PI * 0.3, PI * 1.3); c.stroke(); c.beginPath(); c.moveTo(w / 2, h * .12); c.lineTo(w / 2, h * .48); c.stroke(); });
  icon.rotation.x = -PI / 2; icon.position.y = 0.423; g.add(icon);
  return { obj: g, parts: { button: b } };
}

/* ---------- Connections ---------- */
export function tube(points: V3[], o: { r?: number; color?: string; opacity?: number; curved?: boolean } = {}) {
  const pts = points.map(p => new THREE.Vector3(...p));
  const curve = o.curved ? new THREE.CatmullRomCurve3(pts) : (() => { const cp = new THREE.CurvePath<THREE.Vector3>(); for (let i = 0; i < pts.length - 1; i++) cp.add(new THREE.LineCurve3(pts[i], pts[i + 1])); return cp; })();
  const geo = new THREE.TubeGeometry(curve as any, Math.max(8, pts.length * 16), o.r ?? 0.045, 8, false);
  const m = new THREE.Mesh(geo, mat(o.color ?? PAL.accentSoft, { opacity: o.opacity ?? 1, rough: 0.6 }));
  m.receiveShadow = true;
  return { obj: m, curve };
}
export function arrow(points: V3[], o: { r?: number; color?: string; curved?: boolean; head?: number } = {}) {
  const g = new THREE.Group();
  const color = o.color ?? PAL.accent2;
  const t = tube(points, { r: o.r ?? 0.05, color, curved: o.curved });
  g.add(t.obj);
  const end = new THREE.Vector3(...points[points.length - 1]);
  const dir = t.curve.getTangent(1).normalize();
  const hs = o.head ?? 0.22;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(hs * 0.7, hs * 1.6, 20), mat(color));
  cone.position.copy(end);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  g.add(cone);
  return { obj: g, parts: { curve: t.curve } };
}
/** a bus / rail beam between two points on the ground */
export function rail(a: V3, b: V3, o: { w?: number } = {}) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const m = rbox(len, 0.12, o.w ?? 0.4, PAL.slabTop, { r: 0.04, edgeOpacity: 0.2 });
  m.position.copy(va.clone().add(vb).multiplyScalar(0.5)); m.position.y += 0.06;
  m.rotation.y = -Math.atan2(vb.z - va.z, vb.x - va.x);
  return { obj: m };
}

/* ---------- Stack of labelled segments (address space, layers) ---------- */
export function segmentStack(segs: { label: string; h: number; color: string }[], o: { w?: number; d?: number; gap?: number } = {}) {
  const g = new THREE.Group();
  const w = o.w ?? 2.4, d = o.d ?? 2.4, gap = o.gap ?? 0.06;
  let y = 0;
  const parts: { mesh: THREE.Mesh; label: TextPlane; y: number; h: number }[] = [];
  segs.forEach(s => {
    const m = block(w, s.h, d, s.color, [0, y, 0], { r: 0.06 });
    g.add(m);
    const t = faceText(s.label, 1, 'z', { size: 34, weight: 700, color: textOn(s.color), height: Math.min(0.24, s.h * 0.55) });
    t.position.set(-w / 2 + 0.18 + t.scale.x / 2, y + s.h / 2, d / 2 + 0.004);
    g.add(t);
    parts.push({ mesh: m, label: t, y, h: s.h });
    y += s.h + gap;
  });
  return { obj: g, parts: { segs: parts, height: y } };
}
