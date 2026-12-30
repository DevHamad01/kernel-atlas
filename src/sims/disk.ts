/* Disk arm scheduling (FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK). */
export type DiskAlgo = 'FCFS' | 'SSTF' | 'SCAN' | 'C-SCAN' | 'LOOK' | 'C-LOOK';
export const DISK_ALGOS: DiskAlgo[] = ['FCFS', 'SSTF', 'SCAN', 'C-SCAN', 'LOOK', 'C-LOOK'];

export function disk(reqs: number[], head: number, max: number, algo: DiskAlgo, dir: 'up' | 'down') {
  let order: number[] = [], pos = head;
  const rest = [...reqs];
  const up = rest.filter(r => r >= head).sort((a, b) => a - b);
  const down = rest.filter(r => r < head).sort((a, b) => b - a);
  if (algo === 'FCFS') order = rest;
  else if (algo === 'SSTF') { while (rest.length) { rest.sort((a, b) => Math.abs(a - pos) - Math.abs(b - pos)); pos = rest.shift()!; order.push(pos); } }
  else if (algo === 'SCAN') order = dir === 'up' ? [...up, ...(down.length ? [max] : []), ...down] : [...down, ...(up.length ? [0] : []), ...up];
  else if (algo === 'LOOK') order = dir === 'up' ? [...up, ...down] : [...down, ...up];
  else if (algo === 'C-SCAN') order = dir === 'up' ? [...up, ...(down.length ? [max, 0] : []), ...[...down].reverse()] : [...down, ...(up.length ? [0, max] : []), ...[...up].reverse()];
  else if (algo === 'C-LOOK') order = dir === 'up' ? [...up, ...[...down].reverse()] : [...down, ...[...up].reverse()];
  let total = 0, p = head;
  order.forEach(o => { total += Math.abs(o - p); p = o; });
  return { order, total };
}
