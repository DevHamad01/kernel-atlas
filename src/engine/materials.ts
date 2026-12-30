/* =========================================================
   Palette, materials and crisp canvas text for 3D surfaces.
   Colours follow the CSS theme (light / dark).
   ========================================================= */
import * as THREE from 'three';

export interface Palette {
  dark: boolean;
  accent: string; accent2: string; accentSoft: string; ink: string;
  slabTop: string; slabSide: string; slabEdge: string;
  paper: string; paper2: string; line: string; text: string; muted: string;
  p1: string; p2: string; p3: string; p4: string; p5: string; p6: string;
  green: string; pcb: string; chip: string; metal: string; gold: string; screen: string;
  danger: string; ok: string; warn: string;
}

export function readPalette(): Palette {
  const dark = document.documentElement.dataset.theme === 'dark';
  const css = getComputedStyle(document.documentElement);
  const v = (n: string, d: string) => (css.getPropertyValue(n).trim() || d);
  return {
    dark,
    accent: v('--accent', '#2E7D74'),
    accent2: v('--accent-2', '#3E978C'),
    accentSoft: v('--accent-soft', '#D3EAE6'),
    ink: v('--accent-ink', '#1F5C55'),
    slabTop: dark ? '#2A2F2D' : '#FBFAF7',
    slabSide: dark ? '#202523' : '#E7E3DB',
    slabEdge: dark ? '#56605B' : '#8E918A',
    paper: dark ? '#E9EEEC' : '#FFFFFF',
    paper2: dark ? '#C9D2CF' : '#F1EEE8',
    line: dark ? '#3A423F' : '#D9D4C9',
    text: dark ? '#EEF2F0' : '#1D2321',
    muted: dark ? '#9AA5A0' : '#7B7F79',
    p1: '#3E978C', p2: '#E9B949', p3: '#EDE7DD', p4: '#7FA3C9', p5: '#D98C6A', p6: '#A58CC9',
    green: '#3C5E4D', pcb: '#2F5544', chip: '#1C2420', metal: '#B9BEC0', gold: '#D7B45A', screen: '#7FA3C9',
    danger: '#D2694E', ok: '#5E9A5B', warn: '#E0A23A'
  };
}

export let PAL: Palette = {} as Palette;
export function refreshPalette() { PAL = readPalette(); return PAL; }

/* ---------- materials ---------- */
export function mat(color: string, o: { rough?: number; metal?: number; opacity?: number; emissive?: string; ei?: number } = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: o.rough ?? 0.78,
    metalness: o.metal ?? 0.02,
    transparent: (o.opacity ?? 1) < 1,
    opacity: o.opacity ?? 1
  });
  if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.ei ?? 1; }
  m.userData.baseOpacity = m.opacity;
  m.userData.baseEmissive = m.emissive.clone();
  m.userData.baseEI = m.emissiveIntensity;
  return m;
}

export function edgeMat(opacity = 0.42) {
  const m = new THREE.LineBasicMaterial({ color: new THREE.Color(PAL.dark ? '#B8C4BF' : '#2B312E'), transparent: true, opacity });
  m.userData.baseOpacity = opacity;
  m.userData.isEdge = true;
  return m;
}

/* ---------- colour helpers ---------- */
export function shade(hex: string, amt: number) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amt)));
  return '#' + c.getHexString();
}
export function textOn(hex: string) {
  const c = new THREE.Color(hex);
  const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return lum > 0.55 ? '#1D2321' : '#FFFFFF';
}

/* ---------- canvas text ---------- */
export interface TextOpts {
  size?: number;          // px font size on the canvas (before 2x)
  weight?: number;
  color?: string;
  bg?: string | null;
  font?: string;
  align?: CanvasTextAlign;
  pad?: number;
  radius?: number;
  w?: number;             // canvas width px (default: fit)
  h?: number;
  mono?: boolean;
}

const FONT = "'Inter', ui-sans-serif, system-ui, 'Segoe UI', Roboto, Arial, sans-serif";
const MONO = "'JetBrains Mono', ui-monospace, Consolas, monospace";

export function drawText(canvas: HTMLCanvasElement, text: string, o: TextOpts = {}) {
  const S = 2;
  const size = o.size ?? 40, pad = o.pad ?? 0;
  const font = `${o.weight ?? 700} ${size * S}px ${o.mono ? MONO : (o.font ?? FONT)}`;
  const ctx = canvas.getContext('2d')!;
  ctx.font = font;
  const lines = String(text).split('\n');
  const tw = Math.max(...lines.map(l => ctx.measureText(l).width)) / S;
  const w = o.w ?? Math.ceil(tw + pad * 2 + 4);
  const h = o.h ?? Math.ceil(lines.length * size * 1.18 + pad * 2);
  canvas.width = w * S; canvas.height = h * S;
  ctx.font = font;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (o.bg) {
    ctx.fillStyle = o.bg;
    const r = (o.radius ?? 0) * S;
    ctx.beginPath(); ctx.roundRect(0, 0, canvas.width, canvas.height, r); ctx.fill();
  }
  ctx.fillStyle = o.color ?? '#1D2321';
  ctx.textBaseline = 'middle';
  ctx.textAlign = o.align ?? 'center';
  const x = (o.align === 'left' ? pad : o.align === 'right' ? w - pad : w / 2) * S;
  const lh = size * 1.18 * S;
  const y0 = canvas.height / 2 - ((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => ctx.fillText(l, x, y0 + i * lh + size * 0.06 * S));
  return { w, h };
}

/**
 * A flat text label that lies on a surface. Width is given in world units;
 * height follows the text aspect ratio. Call .set() to change the text.
 */
export class TextPlane extends THREE.Mesh {
  private canvas = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  constructor(public text: string, public opts: TextOpts & { width?: number; height?: number } = {}) {
    super(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.tex = this.makeTex();
    (this.material as THREE.MeshBasicMaterial).map = this.tex;
    (this.material as THREE.Material).userData.baseOpacity = 1;
    this.renderOrder = 2;
    this.set(text);
  }
  private makeTex() {
    const t = new THREE.CanvasTexture(this.canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  set(text: string, patch: Partial<TextOpts> = {}) {
    this.text = text;
    Object.assign(this.opts, patch);
    const pw = this.canvas.width, ph = this.canvas.height;
    const { w, h } = drawText(this.canvas, text, this.opts);
    if (this.tex && (pw !== this.canvas.width || ph !== this.canvas.height)) {
      // a GPU texture cannot change size in place: replace it
      this.tex.dispose();
      this.tex = this.makeTex();
      (this.material as THREE.MeshBasicMaterial).map = this.tex;
    }
    if (this.tex) this.tex.needsUpdate = true;
    if (this.opts.height) this.scale.set((this.opts.height * w) / h, this.opts.height, 1);
    else { const W = this.opts.width ?? 1; this.scale.set(W, (W * h) / w, 1); }
    return this;
  }
}

/** Canvas-drawn picture on a plane (icons, screens, charts). */
export function picturePlane(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, W: number, H: number) => void, px = 256) {
  const c = document.createElement('canvas');
  c.width = px; c.height = Math.round((px * h) / w);
  draw(c.getContext('2d')!, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.userData.baseOpacity = 1;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.renderOrder = 2;
  return mesh;
}
