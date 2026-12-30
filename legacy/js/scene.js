/* =========================================================
   Isometric scene engine (pure SVG).
   World coords: x → down-right, y → down-left, z → up.
   ========================================================= */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const C = Math.cos(Math.PI / 6), S = 0.5;
  const P = (x, y, z = 0) => [(x - y) * C, (x + y) * S - z];
  const pts = arr => arr.map(p => P(...p).map(n => n.toFixed(1)).join(',')).join(' ');

  function el(tag, attrs = {}, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  /* ---------- colour helpers ---------- */
  function hex2rgb(h) { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); }
  function rgb2hex(r) { return '#' + r.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
  function shade(h, a) { const c = hex2rgb(h); return rgb2hex(c.map(v => a > 0 ? v + (255 - v) * a : v * (1 + a))); }

  /* ---------- primitives ---------- */
  // box with three visible faces. fill: base colour (right face) or {t,l,r}
  function box(g, x, y, z, w, d, h, fill, opts = {}) {
    const f = typeof fill === 'string' ? { t: shade(fill, .35), l: shade(fill, .12), r: fill } : fill;
    const grp = el('g', { class: opts.cls || null }, g);
    const sw = opts.stroke === false ? null : 'stroke';
    el('polygon', { points: pts([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]), fill: f.l, class: sw }, grp);
    el('polygon', { points: pts([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]), fill: f.r, class: sw }, grp);
    el('polygon', { points: pts([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]), fill: f.t, class: sw }, grp);
    return grp;
  }
  // slab using theme classes
  function slab(g, x, y, w, d, h, z = 0) {
    const grp = el('g', { class: 'slab' }, g);
    el('polygon', { points: pts([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]), class: 'slab-l stroke' }, grp);
    el('polygon', { points: pts([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]), class: 'slab-r stroke' }, grp);
    el('polygon', { points: pts([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]), class: 'slab-top stroke hover-hit' }, grp);
    // inner bevel line on top
    const i = 8;
    el('polygon', { points: pts([[x + i, y + i, z + h], [x + w - i, y + i, z + h], [x + w - i, y + d - i, z + h], [x + i, y + d - i, z + h]]), fill: 'none', class: 'stroke', 'stroke-opacity': .18 }, grp);
    // highlight ring
    el('polygon', { points: pts([[x - 3, y - 3, z + h], [x + w + 3, y - 3, z + h], [x + w + 3, y + d + 3, z + h], [x - 3, y + d + 3, z + h]]), class: 'ring' }, grp);
    return grp;
  }
  function shadow(g, x, y, w, d, off = 10) {
    el('polygon', { points: pts([[x + off, y + off, 0], [x + w + off, y + off, 0], [x + w + off, y + d + off, 0], [x + off, y + d + off, 0]]), fill: 'rgba(40,52,48,.10)', filter: 'url(#soft)' }, g);
  }
  // text on face planes
  function faceText(g, plane, x, y, z, text, o = {}) {
    const [sx, sy] = P(x, y, z);
    const m = {
      left: [C, S, 0, 1],      // on y=const face, reads down-right (+x)
      right: [C, -S, 0, 1],    // on x=const face, reads up-right (-y)
      top: [C, -S, C, S],      // on top face, reads up-right (-y)
      topx: [C, S, -C, S]      // on top face, reads down-right (+x)
    }[plane];
    const st = [o.size ? `font-size:${o.size}px` : '', o.weight ? `font-weight:${o.weight}` : '', o.fill ? `fill:${o.fill}` : '', o.ls ? `letter-spacing:${o.ls}` : ''].filter(Boolean).join(';');
    const t = el('text', { transform: `matrix(${m.join(' ')} ${sx.toFixed(1)} ${sy.toFixed(1)})`, class: o.cls || 'lbl', 'text-anchor': o.anchor || 'start', style: st || null }, g);
    t.textContent = text;
    return t;
  }
  // group whose local 2D coords lie on a plane
  function planeGroup(g, plane, x, y, z) {
    const [sx, sy] = P(x, y, z);
    const m = { left: [C, S, 0, 1], right: [C, -S, 0, 1], top: [C, -S, C, S] }[plane];
    return el('g', { transform: `matrix(${m.join(' ')} ${sx.toFixed(1)} ${sy.toFixed(1)})` }, g);
  }
  function cylinder(g, cx, cy, z, r, h, fill) {
    const [sx, sy] = P(cx, cy, z);
    const rx = r * Math.SQRT2 * C, ry = r * Math.SQRT2 * S;
    const grp = el('g', {}, g);
    el('path', { d: `M${sx - rx},${sy - h} L${sx - rx},${sy} A${rx},${ry} 0 0 0 ${sx + rx},${sy} L${sx + rx},${sy - h} Z`, fill: shade(fill, .05), class: 'stroke' }, grp);
    el('ellipse', { cx: sx, cy: sy - h, rx, ry, fill: shade(fill, .4), class: 'stroke' }, grp);
    return grp;
  }

  /* ---------- node builders ---------- */
  const COLORS = { p1: '#3E978C', p2: '#F2C46D', p3: '#F7F0E8', orange: '#3E978C', green: '#3F5D4C', chip: '#2D2521', blue: '#9DB3C9' };

  const NODES = {
    os: {
      name: 'Operating System', at: [0, 0], size: [170, 170], core: true,
      desc: 'The kernel: shares out the CPU, memory and devices.',
      build(g, n) {
        const [x0, y0] = [-85, -85];
        shadow(g, x0, y0, 170, 170);
        slab(g, x0, y0, 170, 170, 12);
        box(g, -66, -66, 12, 132, 132, 22, { t: '#6FB8AE', l: '#3E978C', r: '#2E7D74' }, { cls: 'kernel' });
        faceText(g, 'left', -54, 66, 17, 'Kernel', { size: 11, fill: '#fff', weight: 600 });
        box(g, -66, -66, 34, 132, 132, 40, { t: '#FFFDFB', l: '#F4ECE5', r: '#EADFD6' });
        faceText(g, 'top', -6, 34, 74, 'OS', { size: 46, weight: 800, fill: '#1D2321', anchor: 'middle', ls: '.02em' });
        n.anchorZ = 12;
      }
    },
    cpu: {
      name: 'CPU', at: [-205, -205], size: [104, 104], core: true,
      desc: 'Runs one instruction stream per core, very fast.',
      build(g) {
        const x = -257, y = -257, w = 104;
        shadow(g, x, y, w, w, 14);
        const pinZ = 30, pins = 9, step = w / (pins + 1);
        const pin = (a, b, c, d) => el('line', { x1: P(...a)[0], y1: P(...a)[1], x2: P(...b)[0], y2: P(...b)[1], stroke: '#5B4D44', 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: c }, g);
        for (let i = 1; i <= pins; i++) { pin([x + i * step, y, pinZ], [x + i * step, y - 9, pinZ - 3], .7); pin([x, y + i * step, pinZ], [x - 9, y + i * step, pinZ - 3], .7); }
        // stem to OS
        box(g, -209, -209, 0, 8, 8, pinZ, '#CDBDB1', { cls: 'stem' });
        box(g, x, y, pinZ, w, w, 12, { t: '#3A302B', l: '#2A221E', r: '#211A17' });
        for (let i = 1; i <= pins; i++) { pin([x + i * step, y + w, pinZ + 3], [x + i * step, y + w + 10, pinZ - 2], 1); pin([x + w, y + i * step, pinZ + 3], [x + w + 10, y + i * step, pinZ - 2], 1); }
        box(g, x + 16, y + 16, pinZ + 12, w - 32, w - 32, 5, { t: '#F3ECE5', l: '#DCD0C6', r: '#CFC2B7' });
        faceText(g, 'top', -205 + 0, -205 + 4, pinZ + 17, 'CPU', { size: 21, weight: 800, fill: '#1D2321', anchor: 'middle' });
      }
    },
    proc: {
      name: 'Processes', at: [-255, 150], size: [190, 170], core: true,
      desc: 'Running programs, each with its own memory and state.',
      build(g, n) {
        const x = -350, y = 65;
        shadow(g, x, y, 190, 170);
        slab(g, x, y, 190, 170, 18);
        faceText(g, 'left', x + 16, y + 170, 4, 'Processes');
        n.cards = [];
        const cols = [{ t: '#8CC9C0', l: '#3E978C', r: '#33857B' }, { t: '#F8D995', l: '#F2C46D', r: '#E6B55A' }, { t: '#FFFDFA', l: '#F7F0E8', r: '#EDE3D9' }];
        ['P1', 'P2', 'P3'].forEach((lbl, i) => {
          const cg = el('g', { class: 'card' }, g);
          const cx = x + 44 + i * 36, cy = y + 18 + i * 24;
          box(cg, cx, cy, 18, 14, 104, 100, cols[i]);
          faceText(cg, 'right', cx + 14, cy + 74, 92, lbl, { size: 17, weight: 700, fill: i === 2 ? '#2C302E' : '#173B37' });
          n.cards.push(cg);
        });
      }
    },
    sched: {
      name: 'Scheduling', at: [160, -215], size: [200, 170], core: true,
      desc: 'Decides which process gets the CPU next, and for how long.',
      build(g, n) {
        const x = 60, y = -300;
        shadow(g, x, y, 200, 170);
        slab(g, x, y, 200, 170, 18);
        faceText(g, 'left', x + 18, y + 170, 4, 'Scheduling');
        // queue of mini process cards
        n.mini = [];
        const cols = ['#F2C46D', '#3E978C', '#F7F0E8'];
        ['P2', 'P3', 'P1'].forEach((l, i) => {
          const mg = el('g', { class: 'mini' }, g);
          box(mg, x + 22 + i * 26, y + 22, 18, 20, 30, 22, cols[i]);
          faceText(mg, 'top', x + 32 + i * 26, y + 40, 40, l, { size: 9, weight: 700, fill: '#173B37', anchor: 'middle' });
          n.mini.push(mg);
        });
        // standing clock (on y=const plane)
        const cg = planeGroup(g, 'left', x + 108, y + 128, 18);
        el('rect', { x: 26, y: -10, width: 18, height: 10, fill: '#D6D2C9', class: 'stroke' }, cg);
        el('circle', { cx: 36, cy: -46, r: 36, fill: '#E3E0D9', class: 'stroke' }, cg);
        el('circle', { cx: 32, cy: -48, r: 36, fill: '#FFFDFB', class: 'stroke' }, cg);
        for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; el('line', { x1: 32 + Math.cos(a) * 29, y1: -48 + Math.sin(a) * 29, x2: 32 + Math.cos(a) * 33, y2: -48 + Math.sin(a) * 33, stroke: '#3B403D', 'stroke-width': k % 3 ? .8 : 1.6, opacity: .7 }, cg); }
        el('path', { d: 'M32,-48 L32,-18 A30,30 0 0 0 62,-48 Z', fill: '#BFE0DB', opacity: .7 }, cg);
        n.hand = el('line', { x1: 32, y1: -48, x2: 32, y2: -74, stroke: '#1D2321', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, cg);
        el('circle', { cx: 32, cy: -48, r: 3, fill: '#2E7D74' }, cg);
      }
    },
    io: {
      name: 'I/O Devices', at: [320, 25], size: [180, 160], core: true,
      desc: 'Disks, screens, keyboards, network: talked to through drivers.',
      build(g, n) {
        const x = 230, y = -55;
        shadow(g, x, y, 180, 160);
        slab(g, x, y, 180, 160, 18);
        faceText(g, 'left', x + 16, y + 160, 4, 'I/O Devices');
        // disk stack
        n.disk = el('g', {}, g);
        [0, 1, 2].forEach(i => cylinder(n.disk, x + 60, y + 95, 18 + i * 18, 26, 16, '#B9AEA6'));
        // monitor
        box(g, x + 118, y + 70, 18, 14, 10, 14, '#CFC3B9');
        box(g, x + 92, y + 66, 32, 66, 8, 62, { t: '#E9E1DA', l: '#D9CEC5', r: '#C5B8AE' });
        const sg = planeGroup(g, 'left', x + 96, y + 74.2, 90);
        n.screen = el('rect', { x: 0, y: 0, width: 58, height: 50, fill: '#8FA9C4', rx: 1 }, sg);
        el('rect', { x: 0, y: 0, width: 58, height: 50, fill: 'none', class: 'stroke' }, sg);
        el('path', { d: 'M6 12h30M6 20h40M6 28h22', stroke: '#E5EEF6', 'stroke-width': 3, opacity: .7 }, sg);
        // keyboard
        box(g, x + 140, y + 92, 18, 22, 50, 4, '#E2D7CE');
      }
    },
    mem: {
      name: 'Memory', at: [200, 300], size: [190, 150], core: true,
      desc: 'RAM: fast, temporary storage the OS divides between processes.',
      build(g, n) {
        const x = 105, y = 225;
        shadow(g, x, y, 190, 150);
        slab(g, x, y, 190, 150, 18);
        faceText(g, 'left', x + 16, y + 150, 4, 'Memory');
        // RAM stick standing on y-plane
        box(g, x + 24, y + 62, 18, 140, 10, 6, '#C9A85A');
        box(g, x + 24, y + 62, 24, 140, 10, 40, { t: '#5C7A68', l: '#3F5D4C', r: '#2F4A3B' });
        const pg = planeGroup(g, 'left', x + 24, y + 72, 64);
        n.chips = [];
        for (let i = 0; i < 5; i++) {
          n.chips.push(el('rect', { x: 8 + i * 26, y: 8, width: 20, height: 22, rx: 1.5, fill: '#1E2B24', stroke: '#83A08E', 'stroke-width': .6 }, pg));
        }
        el('path', { d: 'M6 36 H134', stroke: '#E0C27A', 'stroke-width': 2.2, 'stroke-dasharray': '2 2' }, pg);
      }
    },
    user: {
      name: 'User space', at: [80, 610], size: [270, 130], core: true,
      desc: 'Where apps live. They ask the OS for help through system calls.',
      build(g, n) {
        const x = -55, y = 545;
        shadow(g, x, y, 270, 130);
        slab(g, x, y, 270, 130, 18);
        faceText(g, 'left', x + 16, y + 130, 4, 'User space');
        n.apps = [];
        const icons = ['globe', 'music', 'doc'];
        icons.forEach((ic, i) => {
          const ag = el('g', { class: 'app' }, g);
          const ax = x + 30 + i * 74, ay = y + 50 + i * 8;
          box(ag, ax, ay, 18, 64, 6, 78, { t: '#F4F1EE', l: '#FFFFFF', r: '#DCD6D1' });
          const pg = planeGroup(ag, 'left', ax + 4, ay + 6, 92);
          el('rect', { x: 0, y: 0, width: 56, height: 9, fill: '#C9D6E4' }, pg);
          el('circle', { cx: 5, cy: 4.5, r: 1.6, fill: '#3E978C' }, pg);
          el('circle', { cx: 10, cy: 4.5, r: 1.6, fill: '#F2C46D' }, pg);
          const ig = el('g', { fill: 'none', stroke: '#5878A0', 'stroke-width': 2, 'stroke-linecap': 'round' }, pg);
          if (ic === 'globe') { el('circle', { cx: 28, cy: 36, r: 15 }, ig); el('path', { d: 'M13 36h30M28 21c7 8 7 22 0 30M28 21c-7 8-7 22 0 30' }, ig); }
          if (ic === 'music') { el('path', { d: 'M24 48V24l14-4v22' }, ig); el('circle', { cx: 20, cy: 48, r: 4, fill: '#5878A0' }, ig); el('circle', { cx: 34, cy: 43, r: 4, fill: '#5878A0' }, ig); }
          if (ic === 'doc') { el('path', { d: 'M14 22h28M14 30h24M14 38h28M14 46h18' }, ig); }
          n.apps.push(ag);
        });
      }
    },
    /* ---------- extra world nodes (shown when a lesson needs them) ---------- */
    files: {
      name: 'File System', at: [560, 330], size: [170, 150], extra: true,
      desc: 'Names, folders and blocks: how bytes on disk become files.',
      build(g) {
        const x = 475, y = 255;
        shadow(g, x, y, 170, 150);
        slab(g, x, y, 170, 150, 18);
        faceText(g, 'left', x + 16, y + 150, 4, 'File System');
        // folder
        box(g, x + 30, y + 40, 18, 70, 50, 10, { t: '#F8D995', l: '#F2C46D', r: '#E6B55A' });
        box(g, x + 30, y + 40, 28, 30, 50, 5, { t: '#F8D995', l: '#F2C46D', r: '#E6B55A' });
        // stacked sheets
        [0, 1, 2].forEach(i => box(g, x + 100, y + 60 - i * 6, 18 + i * 3, 44, 54, 3, { t: '#FFFDFB', l: '#EFE6DE', r: '#E3D8CF' }));
        faceText(g, 'top', x + 122, y + 78, 30, '/home', { size: 9, weight: 600, fill: '#7A685D', anchor: 'middle' });
      }
    },
    sec: {
      name: 'Protection', at: [-560, -130], size: [170, 150], extra: true,
      desc: 'Permissions, rings and isolation keep programs in their lane.',
      build(g) {
        const x = -645, y = -205;
        shadow(g, x, y, 170, 150);
        slab(g, x, y, 170, 150, 18);
        faceText(g, 'left', x + 16, y + 150, 4, 'Protection');
        const sg = planeGroup(g, 'left', x + 50, y + 80, 100);
        el('path', { d: 'M40 0 L76 12 V40 C76 62 60 76 40 84 C20 76 4 62 4 40 V12 Z', fill: '#D3EAE6', class: 'stroke' }, sg);
        el('path', { d: 'M40 8 L68 18 V40 C68 58 56 70 40 76 C24 70 12 58 12 40 V18 Z', fill: '#3E978C' }, sg);
        el('rect', { x: 29, y: 38, width: 22, height: 18, rx: 2, fill: '#fff' }, sg);
        el('path', { d: 'M33 38v-6a7 7 0 0 1 14 0v6', fill: 'none', stroke: '#fff', 'stroke-width': 3 }, sg);
      }
    },
    vm: {
      name: 'Virtual Machines', at: [470, -470], size: [190, 160], extra: true,
      desc: 'Whole computers simulated by a hypervisor, each with its own OS.',
      build(g) {
        const x = 375, y = -550;
        shadow(g, x, y, 190, 160);
        slab(g, x, y, 190, 160, 18);
        faceText(g, 'left', x + 16, y + 160, 4, 'Virtual Machines');
        box(g, x + 22, y + 22, 18, 146, 116, 8, { t: '#6FB8AE', l: '#3E978C', r: '#2E7D74' });
        faceText(g, 'left', x + 30, y + 138, 20, 'Hypervisor', { size: 8, fill: '#fff', weight: 600 });
        [[x + 32, y + 32], [x + 100, y + 32], [x + 32, y + 86], [x + 100, y + 86]].forEach(([bx, by], i) => {
          box(g, bx, by, 26, 48, 40, 26, { t: '#FFFDFB', l: '#F4ECE5', r: '#EADFD6' });
          faceText(g, 'top', bx + 22, by + 22, 52, 'OS', { size: 12, weight: 800, fill: i % 2 ? '#2E7D74' : '#1D2321', anchor: 'middle' });
        });
      }
    }
  };

  // wires: [a, b]
  const WIRES = [['proc', 'os'], ['sched', 'os'], ['io', 'os'], ['mem', 'os'], ['cpu', 'os'], ['user', 'os'], ['files', 'io'], ['sec', 'proc'], ['vm', 'sched']];

  /* ---------- engine ---------- */
  const Scene = {
    svg: null, canvas: null, root: null, nodes: {}, wires: [], packets: [], listeners: [],
    cam: { x: 0, y: 0, s: 1 }, target: null, step: {}, t: 0, tickN: 0, userCam: false,

    init(svg, canvas) {
      this.svg = svg; this.canvas = canvas;
      const defs = el('defs', {}, svg);
      const f = el('filter', { id: 'soft', x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs);
      el('feGaussianBlur', { stdDeviation: 8 }, f);
      const glow = el('filter', { id: 'glow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
      el('feGaussianBlur', { stdDeviation: 3 }, glow);
      this.root = el('g', {}, svg);
      this.gBeam = el('g', {}, this.root);
      this.gWires = el('g', { class: 'wires' }, this.root);
      this.gPackets = el('g', {}, this.root);
      this.gNodes = el('g', {}, this.root);
      this.buildBeam();
      // nodes sorted back-to-front
      const order = Object.keys(NODES).sort((a, b) => (NODES[a].at[0] + NODES[a].at[1]) - (NODES[b].at[0] + NODES[b].at[1]));
      order.forEach(id => {
        const def = NODES[id];
        const g = el('g', { class: 'node' + (def.extra ? ' extra' : ''), 'data-id': id }, this.gNodes);
        const n = { id, def, g };
        def.build(g, n);
        this.nodes[id] = n;
        g.addEventListener('mouseenter', e => this.emit('hover', { id, name: def.name, desc: def.desc, e }));
        g.addEventListener('mousemove', e => this.emit('hovermove', { e }));
        g.addEventListener('mouseleave', () => this.emit('hover', null));
        g.addEventListener('click', () => this.emit('nodeclick', id));
      });
      WIRES.forEach(([a, b]) => this.addWire(a, b));
      // bounds
      for (const id in this.nodes) this.nodes[id].box = this.nodes[id].g.getBBox();
      this.bindPanZoom();
      new ResizeObserver(() => this.applyCam(true)).observe(canvas);
      this.cam = this.fit(this.coreIds(), 1);
      this.applyCam(true);
      let last = performance.now();
      const loop = now => { const dt = Math.min(50, now - last); last = now; this.frame(dt); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
      setInterval(() => { this.tickN++; this.onTick(); }, 1150);
    },

    buildBeam() {
      // long system-bus beam crossing the lower-left of the scene
      const y = 455, x0 = -760, x1 = 520, w = 18, h = 8;
      const g = this.gBeam;
      el('polygon', { points: pts([[x0, y + w, 0], [x1, y + w, 0], [x1, y + w, h], [x0, y + w, h]]), class: 'beam-side stroke', 'stroke-opacity': .25 }, g);
      el('polygon', { points: pts([[x0, y, h], [x1, y, h], [x1, y + w, h], [x0, y + w, h]]), class: 'beam-top stroke', 'stroke-opacity': .3 }, g);
      el('line', { x1: P(x0, y + w / 2, h)[0], y1: P(x0, y + w / 2, h)[1], x2: P(x1, y + w / 2, h)[0], y2: P(x1, y + w / 2, h)[1], class: 'stroke', 'stroke-opacity': .12, 'stroke-dasharray': '3 5' }, g);
      this.beam = { y: y + w / 2, x0, x1, z: h };
    },

    addWire(a, b) {
      const A = NODES[a].at, B = NODES[b].at;
      const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy);
      const px = -dy / L * 4, py = dx / L * 4;
      const g = el('g', { 'data-a': a, 'data-b': b }, this.gWires);
      [1, -1].forEach(sgn => {
        const p1 = P(A[0] + px * sgn, A[1] + py * sgn, 2), p2 = P(B[0] + px * sgn, B[1] + py * sgn, 2);
        el('line', { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], class: 'wire' }, g);
      });
      this.wires.push({ a, b, g, extra: NODES[a].extra || NODES[b].extra });
    },

    coreIds() { return Object.keys(NODES).filter(k => NODES[k].core); },

    /* ---------- camera ---------- */
    fit(ids, padK = 1) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      ids.forEach(id => {
        const b = this.nodes[id] ? this.nodes[id].box : null;
        if (!b) return;
        x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height);
      });
      const W = this.canvas.clientWidth || 900, H = this.canvas.clientHeight || 600;
      const top = 96, bottom = 16, side = 30; // leave room for lesson header
      const aw = W - side * 2, ah = H - top - bottom;
      const pad = 40 * padK;
      let s = Math.min(aw / (x1 - x0 + pad * 2), ah / (y1 - y0 + pad * 2));
      s = Math.max(.32, Math.min(1.35, s));
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      // centre within the available area (shifted down by header)
      const offY = (top - bottom) / 2 / s;
      return { x: cx, y: cy - offY, s };
    },
    applyCam(immediate) {
      if (immediate && this.target && !this.userCam) this.cam = this.camFor(this.step);
      const W = this.canvas.clientWidth || 900, H = this.canvas.clientHeight || 600;
      const { x, y, s } = this.cam;
      this.svg.setAttribute('viewBox', `${(x - W / 2 / s).toFixed(2)} ${(y - H / 2 / s).toFixed(2)} ${(W / s).toFixed(2)} ${(H / s).toFixed(2)}`);
    },
    camFor(step) {
      let ids = step.cam;
      if (!ids || ids === 'core') ids = this.coreIds();
      else if (ids === 'all') ids = Object.keys(NODES);
      else if (typeof ids === 'string') ids = [ids];
      return this.fit(ids, step.pad || 1);
    },
    tweenTo(target, ms = 1000) {
      const from = { ...this.cam }, t0 = performance.now();
      this.tween = { from, to: target, t0, ms };
    },

    bindPanZoom() {
      const c = this.canvas; let drag = null;
      c.addEventListener('pointerdown', e => {
        if (e.target.closest('.canvas-tools')) return;
        drag = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y }; c.classList.add('drag'); c.setPointerCapture(e.pointerId);
      });
      c.addEventListener('pointermove', e => {
        if (!drag) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) { this.userCam = true; this.tween = null; }
        this.cam.x = drag.cx - dx / this.cam.s; this.cam.y = drag.cy - dy / this.cam.s; this.applyCam();
      });
      const end = () => { drag = null; c.classList.remove('drag'); };
      c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
      c.addEventListener('wheel', e => { e.preventDefault(); this.zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
    },
    zoomBy(f) { this.userCam = true; this.tween = null; this.cam.s = Math.max(.25, Math.min(3, this.cam.s * f)); this.applyCam(); },
    resetView() { this.userCam = false; this.tweenTo(this.camFor(this.step), 700); },

    /* ---------- steps ---------- */
    setStep(step) {
      this.step = step || {};
      this.userCam = false;
      this.target = this.camFor(this.step);
      this.tweenTo(this.target, 1100);
      const focus = new Set(step.focus || []);
      const show = new Set([...(step.show || []), ...focus]);
      const dim = step.dim ?? !(step.cam === 'core' || step.cam === 'all' || !step.cam);
      for (const id in this.nodes) {
        const n = this.nodes[id];
        const visible = !n.def.extra || show.has(id) || step.cam === 'all';
        n.g.style.display = visible ? '' : 'none';
        n.g.style.opacity = '';
        n.g.style.pointerEvents = visible ? '' : 'none';
        n.g.classList.toggle('focus', focus.has(id));
        n.g.classList.toggle('dim', visible && dim && focus.size > 0 && !focus.has(id));
      }
      this.wires.forEach(w => {
        const vis = (!NODES[w.a].extra || show.has(w.a) || step.cam === 'all') && (!NODES[w.b].extra || show.has(w.b) || step.cam === 'all');
        w.g.style.display = vis ? '' : 'none';
        w.g.style.opacity = dim && focus.size && !(focus.has(w.a) || focus.has(w.b)) ? '.25' : '1';
        w.g.querySelectorAll('line').forEach(l => l.classList.toggle('hot', focus.has(w.a) && focus.has(w.b)));
      });
      // reset per-step anim state
      this.packets.forEach(p => p.g.remove()); this.packets = [];
      this.resetAnims();
      this.spawnClock = 0;
      this.onTick(true);
    },
    replay() { this.setStep(this.step); this.emit('replay'); },

    resetAnims() {
      const pr = this.nodes.proc; pr.cards.forEach(c => { c.style.transform = ''; });
      const sc = this.nodes.sched; sc.mini.forEach(m => { m.style.transform = ''; m.style.opacity = ''; });
      this.nodes.mem.chips.forEach(c => c.setAttribute('fill', '#1E2B24'));
      this.nodes.io.screen.setAttribute('fill', '#8FA9C4');
      this.nodes.user.apps.forEach(a => { a.style.transform = ''; });
    },

    /* ---------- ticks drive discrete animation beats ---------- */
    onTick(first) {
      const st = this.step || {}, k = this.tickN;
      this.emit('tick', k);
      const anim = st.anim || 'flow';
      const proc = this.nodes.proc, sched = this.nodes.sched;
      const procColors = ['#3E978C', '#F2C46D', '#F7F0E8'];
      if (anim === 'multitask') {
        const i = k % 3;
        proc.cards.forEach((c, j) => { c.style.transition = 'transform .45s cubic-bezier(.2,.7,.2,1)'; c.style.transform = j === i ? 'translateY(-16px)' : ''; });
        sched.mini.forEach((m, j) => { m.style.transition = 'transform .45s'; m.style.transform = j === (i + 2) % 3 ? 'translateY(-8px)' : ''; });
        this.send(['proc', 'os', 'cpu'], procColors[i], 1.3);
      } else if (anim === 'syscall') {
        const ai = k % 3;
        this.nodes.user.apps.forEach((a, j) => { a.style.transition = 'transform .4s'; a.style.transform = j === ai ? 'translateY(-10px)' : ''; });
        this.send(['user', 'os'], '#3E978C', 1.1, () => this.send(['os', 'user'], '#F7F0E8', 1.1));
      } else if (anim === 'memory') {
        this.nodes.mem.chips.forEach((c, j) => c.setAttribute('fill', j === k % 5 ? '#3E978C' : '#1E2B24'));
        this.send(['os', 'mem'], procColors[k % 3], 1.1);
        if (k % 2) this.send(['proc', 'os'], procColors[k % 3], 1.1);
      } else if (anim === 'io') {
        this.nodes.io.screen.setAttribute('fill', k % 2 ? '#A9C0D6' : '#8FA9C4');
        this.send(['os', 'io'], '#3E978C', 1.1);
        if (k % 2) this.send(['io', 'os'], '#9DB3C9', 1.1);
      } else if (anim === 'interrupt') {
        this.nodes.io.screen.setAttribute('fill', k % 2 ? '#BFE0DB' : '#8FA9C4');
        this.send(['io', 'os', 'cpu'], '#D9534F', 1.6);
      } else if (anim === 'boot') {
        const seq = ['cpu', 'mem', 'io', 'os', 'user'];
        const cur = seq[k % seq.length];
        for (const id in this.nodes) this.nodes[id].g.classList.toggle('focus', id === cur);
        const prev = seq[(k + seq.length - 1) % seq.length];
        if (prev !== 'user') this.send([prev === 'cpu' ? 'cpu' : prev, cur === 'cpu' ? 'os' : cur].filter((v, i, a) => a.indexOf(v) === i), '#3E978C', 1.4);
      } else if (anim === 'files') {
        this.send(['user', 'os', 'io'], '#F2C46D', 1.0);
        if (k % 2) this.send(['io', 'files'], '#F2C46D', 1.2);
      } else if (anim === 'flow') {
        const flows = st.flows || [['user', 'os'], ['os', 'cpu'], ['proc', 'os'], ['os', 'mem'], ['os', 'io'], ['sched', 'os']];
        const f = flows[k % flows.length];
        const col = f.find(v => String(v).startsWith('#')) || procColors[k % 3];
        this.send(f.filter(v => !String(v).startsWith('#')), col, 1.15);
      }
    },

    // send a packet along a chain of node ids
    send(chain, color, speed = 1, done) {
      chain = chain.filter(id => typeof id === 'string' && NODES[id]);
      if (chain.length < 2) return;
      const pts3 = chain.map(id => [...NODES[id].at, 10]);
      let len = 0; const segs = [];
      for (let i = 0; i < pts3.length - 1; i++) { const l = Math.hypot(pts3[i + 1][0] - pts3[i][0], pts3[i + 1][1] - pts3[i][1]); segs.push(l); len += l; }
      const g = el('g', { opacity: 0 }, this.gPackets);
      const s = 9;
      box(g, -s / 2, -s / 2, 0, s, s, s, color);
      this.packets.push({ g, pts3, segs, len, d: 0, v: 0.32 * speed, done });
    },

    frame(dt) {
      // camera tween
      if (this.tween) {
        const { from, to, t0, ms } = this.tween;
        let p = Math.min(1, (performance.now() - t0) / ms);
        const e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        this.cam = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, s: from.s + (to.s - from.s) * e };
        this.applyCam();
        if (p >= 1) this.tween = null;
      }
      // clock hand
      const hand = this.nodes.sched && this.nodes.sched.hand;
      if (hand) {
        this.handA = ((this.handA || 0) + dt * (this.step.anim === 'multitask' ? .36 : .06)) % 360;
        hand.setAttribute('transform', `rotate(${this.handA.toFixed(1)} 32 -48)`);
      }
      // packets
      this.packets = this.packets.filter(p => {
        p.d += p.v * dt;
        if (p.d >= p.len) { p.g.remove(); if (p.done) p.done(); return false; }
        let d = p.d, i = 0;
        while (i < p.segs.length - 1 && d > p.segs[i]) { d -= p.segs[i]; i++; }
        const a = p.pts3[i], b = p.pts3[i + 1], t = d / p.segs[i];
        const [sx, sy] = P(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 6);
        const fade = Math.min(1, p.d / 30, (p.len - p.d) / 30);
        p.g.setAttribute('transform', `translate(${sx.toFixed(1)},${sy.toFixed(1)})`);
        p.g.setAttribute('opacity', fade.toFixed(2));
        return true;
      });
      // ambient beam traffic
      this.beamT = (this.beamT || 0) + dt;
      if (this.beamT > 900) {
        this.beamT = 0;
        const b = this.beam, g = el('g', { opacity: 0 }, this.gBeam);
        box(g, -5, -5, 0, 10, 10, 9, ['#3E978C', '#F2C46D', '#3E978C'][Math.floor(Math.random() * 3)]);
        this.packets.push({ g, pts3: [[b.x0 + 40, b.y, b.z], [b.x1 - 40, b.y, b.z]], segs: [b.x1 - b.x0 - 80], len: b.x1 - b.x0 - 80, d: 0, v: .09 });
      }
    },

    on(fn) { this.listeners.push(fn); },
    emit(type, data) { this.listeners.forEach(f => f(type, data)); },
    nodeName(id) { return NODES[id] ? NODES[id].name : id; }
  };

  window.Scene = Scene;
})();
