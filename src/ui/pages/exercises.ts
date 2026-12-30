/* Exercises: one quiz per module, explained answers, best score saved. */
import type { Course } from '@/platform/types';
import { esc, md } from '@/core/dom';
import { ico } from '@/core/icons';
import { store } from '@/core/store';

const answers: Record<string, Record<number, number>> = {};
let curMod = '';

export function renderExercises(el: HTMLElement, course: Course, sub?: string) {
  const quiz = course.quiz ?? {};
  const mods = course.modules.filter(m => quiz[m.id]?.length);
  if (!mods.length) { el.innerHTML = `<div class="page"><div class="empty">No exercises yet.</div></div>`; return; }
  if (sub && quiz[sub]) curMod = sub;
  if (!mods.some(m => m.id === curMod)) curMod = mods[0].id;
  const key = `${course.id}.quiz`;
  const best = store.get<Record<string, number>>(key, {});
  const mod = mods.find(m => m.id === curMod)!, qs = quiz[mod.id];
  const ans = answers[`${course.id}/${mod.id}`] ??= {};
  const answered = Object.keys(ans).length, correct = Object.entries(ans).filter(([i, a]) => qs[+i].a === a).length;
  const pct = correct / qs.length;
  el.innerHTML = `<div class="page"><div class="page-head"><div><h1>Exercises</h1><p>Check your understanding, one module at a time. Answers are explained as you go and your best score is saved.</p></div></div>
    <div class="ex-grid">
      <div class="card ex-mods">${mods.map(m => `<a href="#/${course.id}/exercises/${m.id}" class="${m.id === mod.id ? 'on' : ''}">${ico(m.icon)}${m.n}. ${esc(m.name)}<small>${best[m.id] != null ? best[m.id] + '/' + quiz[m.id].length : quiz[m.id].length + ' Q'}</small></a>`).join('')}</div>
      <div>
        <div class="card score">
          <svg class="ring" viewBox="0 0 54 54"><circle cx="27" cy="27" r="23" fill="none" stroke="var(--line)" stroke-width="5"/><circle cx="27" cy="27" r="23" fill="none" stroke="var(--accent-2)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(pct * 144.5).toFixed(1)} 200" transform="rotate(-90 27 27)"/><text x="27" y="31" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text)">${correct}/${qs.length}</text></svg>
          <div><h3>${mod.n}. ${esc(mod.name)}</h3><p>${answered < qs.length ? `${answered} of ${qs.length} answered` : correct === qs.length ? 'Perfect score. Nicely done!' : 'Finished. Review the explanations, then try again.'}${best[mod.id] != null ? ` · best ${best[mod.id]}/${qs.length}` : ''}</p></div>
          <a class="btn ghost sm" href="#/${course.id}/tutorials/${mod.lessons[0].id}" style="margin-left:auto">Review lessons</a>
          <button type="button" class="btn soft sm" id="exReset">Reset</button>
        </div>
        ${qs.map((q, i) => {
          const a = ans[i];
          return `<div class="card q"><div class="q-top"><span>Question ${i + 1} of ${qs.length}</span>${a != null ? `<span class="verdict ${a === q.a ? 'ok' : 'no'}">${a === q.a ? 'Correct' : 'Not quite'}</span>` : ''}</div>
            <h3>${md(q.q)}</h3>
            <div class="opts">${q.o.map((o, j) => `<button type="button" class="opt ${a != null && j === q.a ? 'right' : ''} ${a === j && j !== q.a ? 'wrong' : ''}" data-q="${i}" data-o="${j}" ${a != null ? 'disabled' : ''}><b>${'ABCD'[j]}</b><span>${md(o)}</span></button>`).join('')}</div>
            ${a != null ? `<div class="why"><b>Why:</b> ${md(q.w)}</div>` : ''}</div>`;
        }).join('')}
      </div></div></div>`;
  el.querySelectorAll<HTMLButtonElement>('.opt').forEach(b => b.onclick = () => {
    ans[+b.dataset.q!] = +b.dataset.o!;
    if (Object.keys(ans).length === qs.length) {
      const c = Object.entries(ans).filter(([i, a]) => qs[+i].a === a).length;
      const bst = store.get<Record<string, number>>(key, {}); bst[mod.id] = Math.max(bst[mod.id] || 0, c); store.set(key, bst);
    }
    const y = el.scrollTop; renderExercises(el, course); el.scrollTop = y;
  });
  (el.querySelector('#exReset') as HTMLButtonElement).onclick = () => { answers[`${course.id}/${mod.id}`] = {}; renderExercises(el, course); };
}
