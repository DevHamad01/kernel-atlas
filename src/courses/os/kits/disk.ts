/* =========================================================
   Disk kit: an open hard disk whose arm really swings to the
   requested track, a cylinder ruler (0…max) with request
   tokens, and a 3D seek trail. serve() replays any algorithm.
   ========================================================= */
import * as THREE from 'three';
import type { SceneBuilder, StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL, mat } from '@/engine/materials';
import { disk as diskSim, type DiskAlgo } from '@/sims/disk';

export function diskKit(b: SceneBuilder, reqs: number[], o: { head?: number; max?: number } = {}) {
  const max = o.max ?? 199, head0 = o.head ?? 53;
  const hdd = b.add('hdd', M.hardDisk({ size: 1.25 }), { at: [-1, 0, -4.2], name: 'Hard disk', desc: 'Spinning platter; the arm must move to the right track (seek).' });
  const RL = 16; // ruler length
  const rx = (c: number) => -RL / 2 + (c / max) * RL;
  const ruler = b.add('ruler', { obj: M.block(RL + 0.8, 0.2, 1.6, PAL.slabTop, [0, 0, 0], { r: 0.06 }) }, { at: [0, 0, 2.2], name: 'Cylinders', desc: `Track numbers from 0 (outside) to ${max} (inside).` });
  [0, 50, 100, 150, max].forEach(c => {
    const t = M.faceText(String(c), 1, 'z', { size: 28, weight: 600, color: PAL.dark ? '#AEB8B4' : '#6B706A', height: 0.18 });
    t.position.set(rx(c), 0.1, 0.804); ruler.obj.add(t);
    const tick = M.block(0.04, 0.03, 0.5, PAL.line, [rx(c), 0.2, 0.45], { edges: false }); ruler.obj.add(tick);
  });
  // request tokens
  const toks = reqs.map((r, i) => b.add(`r${i}`, M.token(String(r), PAL.p2, { size: 0.62, h: 0.32 }), { at: [rx(r), 0.2, 2.0 - (i % 2) * 0.55], name: `Request ${r}`, desc: `Read a block on cylinder ${r}.` }));
  // head marker on the ruler
  const marker = b.add('head', { obj: (() => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 24), mat(PAL.accent)); c.rotation.x = Math.PI; c.position.y = 0.6; c.castShadow = true; g.add(c); return g; })() }, { at: [rx(head0), 0.2, 2.9], name: 'Disk head', desc: 'Where the read/write head is now.' });
  const trail = new THREE.Group(); b.deco(trail);
  const setArm = (c: number) => { hdd.parts.pivot.rotation.y = hdd.parts.toAngle(1 - c / max); };
  let pos = head0;
  const reset = () => { trail.clear(); pos = head0; setArm(head0); marker.obj.position.x = rx(head0); };
  b.onReset(reset); reset();

  const kit = {
    hdd, ruler, marker, toks, rx,
    spin(ctx: StepCtx) { return ctx.every(dt => { hdd.parts.platter.rotation.y += dt * 0.006; }); },
    async seek(ctx: StepCtx, c: number, msPerCyl = 9, row = 0) {
      const from = pos;
      const ms = Math.max(250, Math.abs(c - from) * msPerCyl);
      // trail segment rising row by row (a 3D seek chart)
      const y = 1.4 + row * 0.32;
      const seg = M.tube([[rx(from), y, 3.6], [rx(c), y, 3.6]], { r: 0.05, color: PAL.accent2 });
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), mat(PAL.accent)); dot.position.set(rx(c), y, 3.6);
      trail.add(seg.obj); seg.obj.scale.set(1, 1, 1);
      seg.obj.visible = false;
      await ctx.tween(ms, k => {
        const v = from + (c - from) * k;
        setArm(v); marker.obj.position.x = rx(v);
      });
      seg.obj.visible = true; trail.add(dot);
      pos = c;
    },
    async serve(ctx: StepCtx, algo: DiskAlgo, dir: 'up' | 'down' = 'down') {
      const { order, total } = diskSim(reqs, head0, max, algo, dir);
      const stop = kit.spin(ctx);
      const tag = ctx.tag('moved 0', [RL / 2 + 1.4, 1.6, 2.2], { cls: 'big' });
      let moved = 0, p = head0;
      for (let i = 0; i < order.length; i++) {
        const c = order[i];
        ctx.caption(`${algo}: move head ${p} → <b>${c}</b> (${Math.abs(c - p)} cylinders)`);
        ctx.beat(i);
        await kit.seek(ctx, c, 9, i);
        moved += Math.abs(c - p); p = c;
        tag.set(`moved ${moved}`);
        const ti = reqs.indexOf(c);
        if (ti >= 0) { const t = toks[ti]; await t.glow(1, 150); await t.fade(0.15, 250); }
        await ctx.wait(160);
      }
      ctx.caption(`${algo} finished: total head movement <b>${total}</b> cylinders`);
      void stop;
      return { order, total };
    },
    point: (c: number): V3 => [rx(c), 0.6, 2.2]
  };
  return kit;
}
