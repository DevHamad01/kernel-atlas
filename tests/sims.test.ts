/* The simulators drive both the 3D lessons and the Playground, so their numbers must match textbook results. */
import { describe, it, expect } from 'vitest';
import { schedule, type Proc } from '@/sims/scheduling';
import { replace } from '@/sims/paging';
import { disk } from '@/sims/disk';

const procs: Proc[] = [
  { pid: 'P1', arrival: 0, burst: 5, prio: 3 },
  { pid: 'P2', arrival: 1, burst: 3, prio: 1 },
  { pid: 'P3', arrival: 2, burst: 8, prio: 4 },
  { pid: 'P4', arrival: 3, burst: 6, prio: 2 }
];
const done = (algo: Parameters<typeof schedule>[1], q?: number) =>
  Object.fromEntries(schedule(procs, algo, q).rows.map(r => [r.pid, r.done]));

describe('CPU scheduling', () => {
  it('FCFS runs in arrival order', () => {
    expect(done('FCFS')).toEqual({ P1: 5, P2: 8, P3: 16, P4: 22 });
    expect(schedule(procs, 'FCFS').avg.wait).toBeCloseTo(5.75);
  });
  it('SJF picks the shortest ready job when the CPU frees up', () => {
    expect(done('SJF')).toEqual({ P1: 5, P2: 8, P3: 22, P4: 14 });
  });
  it('SRTF preempts for a shorter remaining time', () => {
    expect(done('SRTF')).toEqual({ P1: 8, P2: 4, P3: 22, P4: 14 });
  });
  it('Round Robin with q = 2', () => {
    expect(done('RR', 2)).toEqual({ P1: 14, P2: 11, P3: 22, P4: 20 });
  });
  it('keeps the CPU busy when work is waiting', () => {
    const r = schedule(procs, 'RR', 2);
    expect(r.end).toBe(22);
    expect(r.util).toBe(1);
  });
  it('inserts idle time when nothing has arrived', () => {
    const r = schedule([{ pid: 'P1', arrival: 3, burst: 2, prio: 1 }], 'FCFS');
    expect(r.segs[0]).toEqual({ pid: 'idle', start: 0, end: 3 });
    expect(r.rows[0].done).toBe(5);
  });
});

describe('Page replacement', () => {
  const refs = '7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1'.split(' ').map(Number);
  it('classic reference string with 3 frames', () => {
    expect(replace(refs, 3, 'FIFO').faults).toBe(15);
    expect(replace(refs, 3, 'LRU').faults).toBe(12);
    expect(replace(refs, 3, 'OPT').faults).toBe(9);
  });
  it('shows Belady’s anomaly for FIFO', () => {
    const b = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
    expect(replace(b, 3, 'FIFO').faults).toBe(9);
    expect(replace(b, 4, 'FIFO').faults).toBe(10);
  });
  it('optimal is never worse than the others', () => {
    for (const n of [2, 3, 4, 5]) {
      const opt = replace(refs, n, 'OPT').faults;
      for (const a of ['FIFO', 'LRU', 'CLOCK'] as const) expect(opt).toBeLessThanOrEqual(replace(refs, n, a).faults);
    }
  });
});

describe('Disk scheduling', () => {
  const q = [98, 183, 37, 122, 14, 124, 65, 67];
  const total = (a: Parameters<typeof disk>[3]) => disk(q, 53, 199, a, 'down').total;
  it('matches the textbook totals (head 53, moving toward 0)', () => {
    expect(total('FCFS')).toBe(640);
    expect(total('SSTF')).toBe(236);
    expect(total('SCAN')).toBe(236);
    expect(total('C-SCAN')).toBe(386);
    expect(total('LOOK')).toBe(208);
    expect(total('C-LOOK')).toBe(326);
  });
  it('serves every request exactly once', () => {
    for (const a of ['FCFS', 'SSTF', 'SCAN', 'C-SCAN', 'LOOK', 'C-LOOK'] as const) {
      const o = disk(q, 53, 199, a, 'up').order.filter(c => q.includes(c));
      expect([...o].sort((x, y) => x - y)).toEqual([...q].sort((x, y) => x - y));
    }
  });
});
