/* CPU scheduling simulator. Pure functions: used by 3D lessons, the Playground and tests. */
export type SchedAlgo = 'FCFS' | 'SJF' | 'SRTF' | 'PRIO' | 'PRIO-P' | 'RR';
export interface Proc { pid: string; arrival: number; burst: number; prio: number }
export interface Segment { pid: string; start: number; end: number }
export interface ProcStats { pid: string; arrival: number; burst: number; prio: number; done: number; tat: number; wait: number; resp: number }
export interface SchedResult { segs: Segment[]; rows: ProcStats[]; end: number; avg: { tat: number; wait: number; resp: number }; util: number; switches: number }

export const ALGO_NAMES: Record<SchedAlgo, string> = {
  FCFS: 'First-Come, First-Served', SJF: 'Shortest Job First', SRTF: 'Shortest Remaining Time First',
  PRIO: 'Priority (non-preemptive)', 'PRIO-P': 'Priority (preemptive)', RR: 'Round Robin'
};

export function schedule(procs: Proc[], algo: SchedAlgo, q = 2): SchedResult {
  const ps = procs.map((p, i) => ({ ...p, i, rem: p.burst, start: null as number | null, done: null as number | null }));
  const segs: Segment[] = [];
  let t = 0, guard = 0;
  const push = (pid: string, s: number, e: number) => {
    const last = segs[segs.length - 1];
    if (last && last.pid === pid && last.end === s) last.end = e; else segs.push({ pid, start: s, end: e });
  };
  const left = () => ps.some(p => p.rem > 0);
  const ready = () => ps.filter(p => p.arrival <= t && p.rem > 0);
  const nextArr = () => Math.min(...ps.filter(p => p.rem > 0).map(p => p.arrival));
  const by = (f: (p: typeof ps[number]) => number) => (a: typeof ps[number], b: typeof ps[number]) => f(a) - f(b) || a.arrival - b.arrival || a.i - b.i;

  if (algo === 'RR') {
    const queue: typeof ps = [];
    const seen = new Set<number>();
    const admit = () => ps.filter(p => p.arrival <= t && !seen.has(p.i)).sort(by(p => p.arrival)).forEach(p => { seen.add(p.i); queue.push(p); });
    admit();
    while (left() && guard++ < 10000) {
      if (!queue.length) { const na = nextArr(); push('idle', t, na); t = na; admit(); continue; }
      const p = queue.shift()!;
      if (p.start === null) p.start = t;
      const run = Math.min(q, p.rem);
      push(p.pid, t, t + run); t += run; p.rem -= run;
      admit();
      if (p.rem > 0) queue.push(p); else p.done = t;
    }
  } else if (algo === 'SRTF' || algo === 'PRIO-P') {
    const key = algo === 'SRTF' ? (p: typeof ps[number]) => p.rem : (p: typeof ps[number]) => p.prio;
    while (left() && guard++ < 100000) {
      const r = ready();
      if (!r.length) { const na = nextArr(); push('idle', t, na); t = na; continue; }
      const p = r.sort(by(key))[0];
      if (p.start === null) p.start = t;
      push(p.pid, t, t + 1); t += 1; p.rem -= 1;
      if (p.rem === 0) p.done = t;
    }
  } else {
    const key = ({ FCFS: (p: typeof ps[number]) => p.arrival, SJF: (p: typeof ps[number]) => p.burst, PRIO: (p: typeof ps[number]) => p.prio } as const)[algo];
    while (left() && guard++ < 10000) {
      const r = ready();
      if (!r.length) { const na = nextArr(); push('idle', t, na); t = na; continue; }
      const p = r.sort(by(key))[0];
      p.start = t; push(p.pid, t, t + p.rem); t += p.rem; p.rem = 0; p.done = t;
    }
  }
  const rows: ProcStats[] = ps.map(p => ({ pid: p.pid, arrival: p.arrival, burst: p.burst, prio: p.prio, done: p.done!, tat: p.done! - p.arrival, wait: p.done! - p.arrival - p.burst, resp: p.start! - p.arrival }));
  const n = rows.length || 1, end = segs.length ? segs[segs.length - 1].end : 0;
  const busy = segs.filter(s => s.pid !== 'idle').reduce((a, s) => a + s.end - s.start, 0);
  const switches = Math.max(0, segs.filter(s => s.pid !== 'idle').length - 1);
  return {
    segs, rows, end,
    avg: { tat: rows.reduce((a, r) => a + r.tat, 0) / n, wait: rows.reduce((a, r) => a + r.wait, 0) / n, resp: rows.reduce((a, r) => a + r.resp, 0) / n },
    util: end ? busy / end : 0, switches
  };
}
