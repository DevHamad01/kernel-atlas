/* Ctrl/⌘ K search across lessons, steps, glossary terms, tools and quizzes of every live course. */
import type { Course } from '@/platform/types';
import { indexCourse } from '@/platform/registry';
import { $, $$, esc, isMac } from '@/core/dom';

interface Hit { k: string; t: string; s: string; h: string; x: string }
let index: Hit[] = [], results: Hit[] = [], sel = 0;

export function initSearch(courses: Course[]) {
  index = courses.filter(c => c.status === 'live').flatMap(c => {
    const idx = indexCourse(c);
    return [
      ...idx.all.map(r => ({ k: 'Lesson', t: r.lesson.title, s: `${r.module.n}. ${r.module.name} · ${r.lesson.sub}`, h: `#/${c.id}/tutorials/${r.lesson.id}`, x: [r.lesson.title, r.lesson.sub, ...r.lesson.steps.map(s => s.title + ' ' + s.body.join(' '))].join(' ').toLowerCase() })),
      ...(c.glossary ?? []).map(g => ({ k: 'Term', t: g.term, s: g.def, h: g.lesson ? `#/${c.id}/tutorials/${g.lesson}` : `#/${c.id}/reference`, x: (g.term + ' ' + g.def).toLowerCase() })),
      ...(c.tools ?? []).map(t => ({ k: 'Tool', t: t.name, s: t.desc, h: `#/${c.id}/playground/${t.id}`, x: (t.name + ' ' + t.desc).toLowerCase() })),
      ...c.modules.filter(m => c.quiz?.[m.id]).map(m => ({ k: 'Quiz', t: `${m.name} quiz`, s: `${c.quiz![m.id].length} questions`, h: `#/${c.id}/exercises/${m.id}`, x: (m.name + ' quiz exercise').toLowerCase() }))
    ];
  });
  $('#searchKbd').textContent = isMac() ? '⌘K' : 'Ctrl K';
  $('#searchBtn').onclick = open;
  $('#searchInput').oninput = run;
  $('#searchModal').onclick = e => { if ((e.target as HTMLElement).id === 'searchModal') close(); };
  $('#searchInput').onkeydown = e => {
    if (e.key === 'ArrowDown') { sel = Math.min(results.length - 1, sel + 1); draw(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); }
    if (e.key === 'Enter') pick(sel);
  };
}

export const search = { open, close, get isOpen() { return !$('#searchModal').hidden; } };

function open() { $('#searchModal').hidden = false; ($('#searchInput') as HTMLInputElement).value = ''; run(); setTimeout(() => $('#searchInput').focus(), 10); }
function close() { $('#searchModal').hidden = true; }
function run() {
  const q = ($('#searchInput') as HTMLInputElement).value.trim().toLowerCase();
  if (!q) results = index.filter(r => r.k === 'Lesson').slice(0, 8);
  else {
    const words = q.split(/\s+/);
    results = index.map(r => {
      if (!words.every(w => r.x.includes(w))) return null;
      const t = r.t.toLowerCase();
      let score = t.startsWith(q) ? 3 : t.includes(q) ? 2 : 1;
      if (r.k === 'Lesson') score += 0.5;
      return { r, score };
    }).filter((x): x is { r: Hit; score: number } => !!x).sort((a, b) => b.score - a.score).slice(0, 12).map(x => x.r);
  }
  sel = 0; draw();
}
function draw() {
  $('#searchResults').innerHTML = results.length
    ? results.map((r, i) => `<button type="button" class="sr${i === sel ? ' on' : ''}" data-i="${i}"><span class="k">${r.k}</span><span><strong>${esc(r.t)}</strong><small>${esc(r.s)}</small></span></button>`).join('')
    : '<div class="sr-empty">Nothing found. Try “paging”, “deadlock” or “fork”.</div>';
  $$<HTMLButtonElement>('#searchResults .sr').forEach(b => {
    b.onclick = () => pick(+b.dataset.i!);
    b.onmousemove = () => { if (sel !== +b.dataset.i!) { sel = +b.dataset.i!; draw(); } };
  });
}
function pick(i: number) { const r = results[i]; if (!r) return; close(); location.hash = r.h; }
