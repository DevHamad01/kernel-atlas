/* =========================================================
   Animation clock: tweens, waits and per-frame hooks that all
   run on one scalable clock (pause / 0.5x / 2x). Every tween
   belongs to a Run; killing the run cancels everything in it.
   ========================================================= */

export const ease = {
  linear: (k: number) => k,
  in: (k: number) => k * k * k,
  out: (k: number) => 1 - Math.pow(1 - k, 3),
  inOut: (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  back: (k: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); },
  sine: (k: number) => -(Math.cos(Math.PI * k) - 1) / 2
};
export type Ease = (k: number) => number;

/** Thrown into awaiting code when its run is cancelled. Caught by the director. */
export const ABORT = Symbol('abort');
export const isAbort = (e: unknown) => e === ABORT;

export class Run {
  alive = true;
  readonly cleanups: (() => void)[] = [];
  constructor(readonly id: number) {}
  onKill(fn: () => void) { this.cleanups.push(fn); }
}

interface Task {
  run: Run | null;
  t0: number;
  dur: number;
  ease: Ease;
  update?: (k: number) => void;
  resolve: () => void;
  reject: (e: unknown) => void;
}

export class Animator {
  /** scaled animation time in ms */
  t = 0;
  speed = 1;
  paused = false;
  private tasks: Task[] = [];
  private hooks = new Set<{ fn: (dt: number, t: number) => void; run: Run | null }>();
  private nextRun = 1;

  newRun() { return new Run(this.nextRun++); }

  kill(run: Run | null) {
    if (!run || !run.alive) return;
    run.alive = false;
    this.tasks = this.tasks.filter(task => {
      if (task.run === run) { task.reject(ABORT); return false; }
      return true;
    });
    for (const h of [...this.hooks]) if (h.run === run) this.hooks.delete(h);
    run.cleanups.splice(0).reverse().forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  }

  /** wall-clock ms since last frame */
  update(dtMs: number) {
    if (this.paused) return;
    const dt = dtMs * this.speed;
    this.t += dt;
    const done: Task[] = [];
    for (const task of this.tasks) {
      const k = task.dur <= 0 ? 1 : Math.min(1, (this.t - task.t0) / task.dur);
      task.update?.(task.ease(k));
      if (k >= 1) done.push(task);
    }
    if (done.length) {
      this.tasks = this.tasks.filter(t => !done.includes(t));
      done.forEach(t => t.resolve());
    }
    for (const h of this.hooks) h.fn(dt, this.t);
  }

  tween(dur: number, update: (k: number) => void, e: Ease = ease.inOut, run: Run | null = null): Promise<void> {
    if (run && !run.alive) return Promise.reject(ABORT);
    return new Promise((resolve, reject) => {
      this.tasks.push({ run, t0: this.t, dur, ease: e, update, resolve, reject });
    });
  }

  wait(ms: number, run: Run | null = null) { return this.tween(ms, () => {}, ease.linear, run); }

  /** per-frame hook (dt in scaled ms). Returns a remover. */
  every(fn: (dt: number, t: number) => void, run: Run | null = null) {
    const h = { fn, run };
    this.hooks.add(h);
    return () => { this.hooks.delete(h); };
  }
}

/** interpolate helpers */
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
