/* Reference: glossary with filters, plus the course's cheat-sheet tables. */
import type { Course } from '@/platform/types';
import { indexCourse } from '@/platform/registry';
import { esc } from '@/core/dom';

const F = { q: '', mod: 'all' };

export function renderReference(el: HTMLElement, course: Course) {
  const idx = indexCourse(course), g = course.glossary ?? [];
  el.innerHTML = `<div class="page"><div class="page-head"><div><h1>Reference</h1><p>Every key term from the course, plus the tables you will reach for most.</p></div></div>
    <div class="ref-tools"><input class="input" id="rfQ" placeholder="Filter terms..." value="${esc(F.q)}">
      <div class="seg" id="rfMods"><button type="button" data-m="all" class="${F.mod === 'all' ? 'on' : ''}">All</button>${course.modules.map(m => `<button type="button" data-m="${m.id}" class="${F.mod === m.id ? 'on' : ''}" title="${esc(m.name)}">${m.n}</button>`).join('')}</div></div>
    <div class="ref-grid" id="rfGrid"></div>
    ${(course.reference ?? []).map(t => `<div class="ref-section"><h2>${esc(t.title)}</h2><div class="card"><table class="cheat"><thead><tr>${t.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map((c, i) => `<td class="${t.mono?.includes(i) ? 'mono' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`).join('')}
  </div>`;
  const grid = el.querySelector('#rfGrid') as HTMLElement;
  const draw = () => {
    const q = F.q.toLowerCase();
    const items = g.filter(t => (F.mod === 'all' || t.module === F.mod) && (!q || (t.term + ' ' + t.def).toLowerCase().includes(q)));
    grid.innerHTML = items.length ? items.map(t => {
      const m = idx.module(t.module), l = t.lesson ? idx.byId.get(t.lesson) : undefined;
      return `<div class="card term" id="term-${t.term.replace(/\W+/g, '-').toLowerCase()}"><h4>${esc(t.term)}<small>${esc(m?.name ?? '')}</small></h4><p>${esc(t.def)}</p>${l ? `<a href="#/${course.id}/tutorials/${l.lesson.id}">Open lesson: ${esc(l.lesson.title)} →</a>` : ''}</div>`;
    }).join('') : '<div class="empty">No terms match.</div>';
  };
  (el.querySelector('#rfQ') as HTMLInputElement).oninput = e => { F.q = (e.target as HTMLInputElement).value; draw(); };
  el.querySelectorAll<HTMLButtonElement>('#rfMods button').forEach(b => b.onclick = () => {
    F.mod = b.dataset.m!; el.querySelectorAll('#rfMods button').forEach(x => x.classList.toggle('on', x === b)); draw();
  });
  draw();
}
