/* Page replacement simulator (FIFO, LRU, Optimal, Clock). */
export type PageAlgo = 'FIFO' | 'LRU' | 'OPT' | 'CLOCK';
export interface PageCol { pg: number; frames: number[]; hit: boolean; victim: number | null; slot: number }
export interface PageResult { cols: PageCol[]; faults: number; hits: number }

export const PAGE_NAMES: Record<PageAlgo, string> = { FIFO: 'First-In, First-Out', LRU: 'Least Recently Used', OPT: 'Optimal', CLOCK: 'Clock (second chance)' };

export function replace(refs: number[], nf: number, algo: PageAlgo): PageResult {
  const frames: number[] = [], cols: PageCol[] = [], fifo: number[] = [], last: Record<number, number> = {}, ref: number[] = [];
  let faults = 0, hand = 0;
  refs.forEach((pg, t) => {
    const hit = frames.includes(pg);
    let victim: number | null = null, slot = frames.indexOf(pg);
    if (algo === 'CLOCK') {
      if (hit) ref[slot] = 1;
      else {
        faults++;
        if (frames.length < nf) { frames.push(pg); ref.push(1); slot = frames.length - 1; }
        else {
          while (ref[hand]) { ref[hand] = 0; hand = (hand + 1) % nf; }
          victim = frames[hand]; frames[hand] = pg; ref[hand] = 1; slot = hand; hand = (hand + 1) % nf;
        }
      }
    } else if (!hit) {
      faults++;
      if (frames.length < nf) { frames.push(pg); fifo.push(pg); slot = frames.length - 1; }
      else {
        if (algo === 'FIFO') { victim = fifo.shift()!; fifo.push(pg); }
        else if (algo === 'LRU') victim = frames.reduce((a, b) => ((last[a] ?? -1) <= (last[b] ?? -1) ? a : b));
        else {
          const nextUse = (f: number) => { const k = refs.indexOf(f, t + 1); return k < 0 ? 1e9 : k; };
          victim = frames.reduce((a, b) => (nextUse(a) >= nextUse(b) ? a : b));
        }
        slot = frames.indexOf(victim);
        frames[slot] = pg;
      }
    }
    last[pg] = t;
    cols.push({ pg, frames: [...frames], hit, victim, slot });
  });
  return { cols, faults, hits: refs.length - faults };
}
