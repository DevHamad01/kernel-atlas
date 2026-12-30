/* =========================================================
   Stage: renderer, isometric orthographic camera, lights,
   shadows, orbit controls, label layer, picking, camera fit.
   One Stage lives for the whole app; lessons swap its world.
   ========================================================= */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { Animator, ease } from './anim';
import { PAL } from './materials';

export interface Insets { top: number; right: number; bottom: number; left: number }
const VIEW_H = 16; // world units visible vertically at zoom 1
const ISO_AZ = Math.PI / 4;
const ISO_POLAR = 0.98; // radians from the up axis (≈ 34° elevation)

export class Stage {
  renderer: THREE.WebGLRenderer;
  labels: CSS2DRenderer;
  scene = new THREE.Scene();
  world = new THREE.Group();
  camera: THREE.OrthographicCamera;
  controls: OrbitControls;
  anim = new Animator();
  insets: Insets = { top: 104, right: 24, bottom: 96, left: 24 };
  private ray = new THREE.Raycaster();
  private ptr = new THREE.Vector2(-9, -9);
  private hovered: THREE.Object3D | null = null;
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private ground: THREE.Mesh;
  private frameHooks = new Set<(dt: number) => void>();
  private camTween = 0;
  private last = performance.now();
  private needsPick = false;
  onHover: (obj: THREE.Object3D | null, e: PointerEvent | null) => void = () => {};
  onClick: (obj: THREE.Object3D | null) => void = () => {};
  onUserMove: () => void = () => {};

  constructor(public host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.className = 'stage-gl';
    host.appendChild(this.renderer.domElement);

    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = 'stage-labels';
    host.appendChild(this.labels.domElement);

    this.camera = new THREE.OrthographicCamera(-10, 10, 8, -8, -200, 400);
    this.controls = new OrbitControls(this.camera, this.labels.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minPolarAngle = 0.35;
    this.controls.maxPolarAngle = 1.35;
    this.controls.minZoom = 0.25;
    this.controls.maxZoom = 4;
    this.controls.zoomSpeed = 0.9;
    this.controls.screenSpacePanning = true;
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    this.controls.addEventListener('start', () => { this.camTween++; this.onUserMove(); });
    this.setView(ISO_AZ, ISO_POLAR, new THREE.Vector3(0, 0, 0));

    // lights
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xd9d2c4, 1.25);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.55);
    this.sun.position.set(-14, 26, 10);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 80;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = 5;
    this.scene.add(this.sun, this.sun.target);
    const fill = new THREE.DirectionalLight(0xffffff, 0.35);
    fill.position.set(12, 8, 14);
    this.scene.add(fill);

    // shadow catcher
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.12 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
    this.scene.add(this.world);

    // events
    const el = this.labels.domElement;
    el.addEventListener('pointermove', e => { this.setPtr(e); this.needsPick = true; this.lastEvt = e; });
    el.addEventListener('pointerleave', () => { this.ptr.set(-9, -9); this.needsPick = true; });
    let down = { x: 0, y: 0 };
    el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointerup', e => { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4) { this.setPtr(e); this.onClick(this.pick()); } });

    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
    this.applyTheme();
    this.renderer.setAnimationLoop(() => this.frame());
  }
  private lastEvt: PointerEvent | null = null;

  private setPtr(e: PointerEvent) {
    const r = this.host.getBoundingClientRect();
    this.ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  applyTheme() {
    const dark = PAL.dark;
    this.hemi.color.set(dark ? 0xdfe8e4 : 0xffffff);
    this.hemi.groundColor.set(dark ? 0x1b201e : 0xd9d2c4);
    this.hemi.intensity = dark ? 0.9 : 1.25;
    this.sun.intensity = dark ? 1.25 : 1.55;
    (this.ground.material as THREE.ShadowMaterial).opacity = dark ? 0.35 : 0.12;
  }

  resize() {
    const w = this.host.clientWidth || 800, h = this.host.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    this.labels.setSize(w, h);
    const aspect = w / h;
    this.camera.left = (-VIEW_H * aspect) / 2; this.camera.right = (VIEW_H * aspect) / 2;
    this.camera.top = VIEW_H / 2; this.camera.bottom = -VIEW_H / 2;
    this.camera.updateProjectionMatrix();
  }

  /** place the camera by azimuth/polar around a target */
  setView(az: number, polar: number, target: THREE.Vector3) {
    const r = 60;
    this.controls.target.copy(target);
    this.camera.position.set(
      target.x + r * Math.sin(polar) * Math.sin(az),
      target.y + r * Math.cos(polar),
      target.z + r * Math.sin(polar) * Math.cos(az)
    );
    this.camera.lookAt(target);
    this.controls.update();
  }

  /** compute target + zoom that frames a box inside the free area (insets) */
  frame3(box: THREE.Box3, pad = 1.12, az = ISO_AZ, polar = ISO_POLAR) {
    const w = this.host.clientWidth || 800, h = this.host.clientHeight || 600;
    // camera basis for the desired orientation
    const dir = new THREE.Vector3(Math.sin(polar) * Math.sin(az), Math.cos(polar), Math.sin(polar) * Math.cos(az));
    const fwd = dir.clone().negate();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
    const c = box.getCenter(new THREE.Vector3());
    let ex = 0.01, ey = 0.01;
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c);
      ex = Math.max(ex, Math.abs(p.dot(right))); ey = Math.max(ey, Math.abs(p.dot(up)));
    }
    const I = this.insets;
    const aw = Math.max(80, w - I.left - I.right), ah = Math.max(80, h - I.top - I.bottom);
    let zoom = Math.min((aw * VIEW_H) / (h * ex * 2 * pad), (ah * VIEW_H) / (h * ey * 2 * pad));
    zoom = Math.max(0.3, Math.min(2.6, zoom));
    const ppu = (h * zoom) / VIEW_H;
    const dx = (I.left - I.right) / 2, dy = (I.top - I.bottom) / 2;
    const target = c.clone().addScaledVector(right, -dx / ppu).addScaledVector(up, dy / ppu);
    return { target, zoom, az, polar };
  }

  /** smoothly move the camera to frame a box */
  flyTo(box: THREE.Box3, o: { ms?: number; pad?: number; az?: number; polar?: number; keepAngle?: boolean } = {}) {
    const sph = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
    const az = o.keepAngle ? sph.theta : (o.az ?? ISO_AZ), polar = o.keepAngle ? sph.phi : (o.polar ?? ISO_POLAR);
    const f = this.frame3(box, o.pad, az, polar);
    const ms = o.ms ?? 1100;
    const id = ++this.camTween;
    const t0 = this.controls.target.clone(), z0 = this.camera.zoom;
    const a0 = sph.theta, p0 = sph.phi;
    // shortest azimuth path
    let da = f.az - a0; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    if (ms <= 0) { this.camera.zoom = f.zoom; this.camera.updateProjectionMatrix(); this.setView(f.az, f.polar, f.target); return; }
    const start = performance.now();
    const step = () => {
      if (id !== this.camTween) return;
      const k = Math.min(1, (performance.now() - start) / ms), e = ease.inOut(k);
      this.camera.zoom = z0 + (f.zoom - z0) * e; this.camera.updateProjectionMatrix();
      this.setView(a0 + da * e, p0 + (f.polar - p0) * e, t0.clone().lerp(f.target, e));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  zoomBy(f: number) { this.camTween++; this.camera.zoom = Math.max(0.25, Math.min(4, this.camera.zoom * f)); this.camera.updateProjectionMatrix(); }

  onFrame(fn: (dt: number) => void) { this.frameHooks.add(fn); return () => this.frameHooks.delete(fn); }

  /** stop rendering while the 3D view is hidden (saves battery) */
  setRunning(on: boolean) {
    this.last = performance.now();
    this.renderer.setAnimationLoop(on ? () => this.frame() : null);
    if (on) this.resize();
  }

  private pick(): THREE.Object3D | null {
    this.ray.setFromCamera(this.ptr, this.camera);
    const hits = this.ray.intersectObjects(this.world.children, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.actor) o = o.parent;
      if (o && o.visible) return o;
    }
    return null;
  }

  private frame() {
    const now = performance.now();
    const dt = Math.min(64, now - this.last); this.last = now;
    this.anim.update(dt);
    this.frameHooks.forEach(f => f(dt));
    this.controls.update();
    if (this.needsPick) {
      this.needsPick = false;
      const o = this.pick();
      if (o !== this.hovered) { this.hovered = o; this.onHover(o, this.lastEvt); }
      else if (o) this.onHover(o, this.lastEvt);
    }
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  }

  clearWorld() {
    this.world.traverse(o => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      mats.forEach((mm: any) => { mm.map?.dispose?.(); mm.dispose?.(); });
      if ((o as any).isCSS2DObject) (o as any).element?.remove();
    });
    this.world.clear();
    this.hovered = null;
  }
}
