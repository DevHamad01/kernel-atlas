/* localStorage wrapper. Keys are namespaced so several courses can share one browser. */
const NS = 'katlas.';

export const store = {
  get<T>(k: string, d: T): T {
    try { const v = localStorage.getItem(NS + k); return v == null ? d : (JSON.parse(v) as T); } catch { return d; }
  },
  set(k: string, v: unknown) {
    try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch { /* private mode */ }
  }
};

/** per-course progress (completed lesson ids) */
export const progress = {
  done(course: string): Set<string> { return new Set(store.get<string[]>(`${course}.done`, [])); },
  mark(course: string, lesson: string) {
    const s = progress.done(course);
    if (s.has(lesson)) return false;
    s.add(lesson); store.set(`${course}.done`, [...s]);
    return true;
  },
  last(course: string) { return store.get<string | null>(`${course}.last`, null); },
  setLast(course: string, lesson: string) { store.set(`${course}.last`, lesson); }
};
