/* =========================================================
   Lesson player: sidebar, 3D stage, step card, step bar.
   ========================================================= */
import { Stage } from '@/engine/stage';
import { Director, type Actor } from '@/engine/director';
import type { LessonRef, Course } from '@/platform/types';
import { indexCourse } from '@/platform/registry';
import { $, $$, esc, md } from '@/core/dom';
import { ico } from '@/core/icons';
import { store, progress } from '@/core/store';
import { BRAND } from '@/core/brand';
import { renderWidgets, tickWidgets } from './widgets';
import { tooltip } from './tooltip';

let stage: Stage | null = null;
let director: Director | null = null;
let cur: { ref: LessonRef; step: number } | null = null;
const openMods = new Set<string>();
let lastBeat = 0, autoBeat = 0;

function ensureStage() {
  if (stage) return;
  stage = new Stage($('#canvas'));
  director = new Director(stage);
  director.on((type, k) => {
    if (type === 'beat') { lastBeat = performance.now(); tickWidgets($('#stepWidget'), k); }
  });
  // fallback beat for steps whose animation does not emit beats
  setInterval(() => {
    if (!cur || stage!.anim.paused || $('#view-tutorials').hidden) return;
    if (performance.now() - lastBeat > 2200) tickWidgets($('#stepWidget'), autoBeat++);
  }, 1500);

  stage.onHover = (obj, e) => {
    const a = obj?.userData.actor as Actor | undefined;
    if (!a || !a.name || !e) { tooltip.hide(); $('#canvas').style.cursor = ''; return; }
    $('#canvas').style.cursor = 'help';
    tooltip.at({ x: e.clientX, y: e.clientY }, a.name, a.desc);
  };
  stage.onUserMove = () => $('#canvasHint').classList.add('gone');
  setTimeout(() => $('#canvasHint').classList.add('gone'), 9000);

  $('#zoomIn').onclick = () => stage!.zoomBy(1.2);
  $('#zoomOut').onclick = () => stage!.zoomBy(1 / 1.2);
  $('#zoomReset').onclick = () => { if (cur) director!.frame(cur.ref.lesson.steps[cur.step].focus ?? 'all', 700); };
  $('#replayBtn').onclick = () => cur && playStep();
  $('#playBtn').onclick = () => setPaused(!stage!.anim.paused);
  $$<HTMLButtonElement>('#speedSeg button').forEach(b => b.onclick = () => setSpeed(+b.dataset.s!));
  setSpeed(store.get('speed', 1));
  setPaused(false);
}

function setPaused(p: boolean) {
  stage!.anim.paused = p;
  $('#playBtn').innerHTML = ico(p ? 'play' : 'pause', '');
  $('#playBtn').setAttribute('aria-label', p ? 'Play' : 'Pause');
  $('#canvas').classList.toggle('paused', p);
}
function setSpeed(s: number) {
  stage!.anim.speed = s; store.set('speed', s);
  $$<HTMLButtonElement>('#speedSeg button').forEach(b => b.classList.toggle('on', +b.dataset.s! === s));
}

export const player = {
  get stage() { return stage; },
  show(ref: LessonRef, step: number) {
    ensureStage();
    stage!.setRunning(true);
    const changed = cur?.ref.lesson !== ref.lesson;
    const l = ref.lesson, idx = indexCourse(ref.course);
    cur = { ref, step: Math.max(0, Math.min(step, l.steps.length - 1)) };
    openMods.add(ref.module.id);
    progress.setLast(ref.course.id, l.id);
    if (changed) {
      $('#lessonTitle').textContent = l.title;
      $('#lessonSub').textContent = l.sub;
      $('#crumb').innerHTML = ico('book', '') + esc(ref.course.short);
      $('#moduleTag').innerHTML = ico(ref.module.icon, '') + `<b>${esc(ref.module.name)}</b>`;
      $('#lessonOf').textContent = `Lesson ${ref.gi + 1} of ${idx.all.length}`;
      $('#lessonMin').textContent = `${l.min} min`;
      $('#lessonChipTitle').textContent = l.title;
      document.title = `${l.title} · ${BRAND.name}`;
      director!.load(l.id, l.scene);
    }
    renderStep();
    renderSidebar(ref.course);
    if (changed) $('#course .les.on')?.scrollIntoView({ block: 'nearest' });
  },
  hide() { stage?.setRunning(false); director?.stop(); },
  /** rebuild the scene (after a theme change) */
  refresh() { if (cur && director) { director.load(cur.ref.lesson.id, cur.ref.lesson.scene); playStep(); } },
  next, prev,
  togglePause() { if (stage) setPaused(!stage.anim.paused); }
};

function playStep() {
  const st = cur!.ref.lesson.steps[cur!.step];
  autoBeat = 0; lastBeat = performance.now();
  tickWidgets($('#stepWidget'), 0);
  void director!.step({ focus: st.focus, dim: st.dim }, st.play);
}

function renderStep() {
  const { ref, step: i } = cur!;
  const l = ref.lesson, st = l.steps[i], n = l.steps.length, idx = indexCourse(ref.course);
  $('#stepOf').textContent = `Step ${i + 1} of ${n}`;
  $('#stepTitle').textContent = st.title;
  $('#stepBody').innerHTML = st.body.map(p => `<p>${md(p)}</p>`).join('');
  $('#stepWidget').innerHTML = renderWidgets(st.widget, { ref });
  bindTerms($('#stepBody'), ref.course);
  const card = $('#stepCard'); card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter'); card.scrollTop = 0;

  // learning goals
  const learn = l.learn ?? l.steps.map((s, k) => [s.title, k + 1] as [string, number]);
  const now = i + 1; let nowSet = false;
  const reached = (at: number) => now > at || (now === n && at <= n);
  $('#learnList').innerHTML = learn.map(([t, at]) => {
    let cls = reached(at) ? 'ok' : '';
    if (!cls && !nowSet) { cls = 'now'; nowSet = true; } else if (!cls) cls = 'dim';
    return `<li class="${cls}"><i></i><span>${esc(t)}</span></li>`;
  }).join('');
  $('#learnCount').textContent = `${learn.filter(([, at]) => reached(at)).length}/${learn.length}`;

  // step pills
  $('#pills').innerHTML = l.steps.map((s, k) => `<button type="button" class="pill${k < i ? ' done' : ''}${k === i ? ' on' : ''}" data-k="${k}" data-tip="${esc(s.label)}" aria-label="Step ${k + 1}: ${esc(s.label)}">${k === i ? ico(s.icon, 'pico') + esc(s.label) : k + 1}</button>`).join('');
  $$<HTMLButtonElement>('#pills .pill').forEach(p => {
    p.onclick = () => go(ref, +p.dataset.k!);
    p.onmouseenter = () => { if (!p.classList.contains('on')) tooltip.over(p, p.dataset.tip!); };
    p.onmouseleave = () => tooltip.hide();
  });

  const first = ref.gi === 0 && i === 0, last = i === n - 1;
  ($('#prevBtn') as HTMLButtonElement).disabled = first;
  const nextL = idx.all[ref.gi + 1];
  $('#nextBtn').innerHTML = (last ? (nextL ? 'Next lesson' : 'Finish') : 'Next') + '<svg viewBox="0 0 24 24"><path d="m10 6 6 6-6 6"/></svg>';
  if (last && progress.mark(ref.course.id, l.id)) renderSidebar(ref.course);
  playStep();
}

function renderSidebar(course: Course) {
  const idx = indexCourse(course), done = progress.done(course.id);
  $('#lessonCount').textContent = `${idx.all.length} lessons`;
  $('#course').innerHTML = course.modules.map(m => {
    const d = m.lessons.filter(l => done.has(l.id)).length;
    return `<div class="mod${openMods.has(m.id) ? ' open' : ''}">
      <button class="mod-row" type="button" data-toggle="${m.id}" aria-expanded="${openMods.has(m.id)}">
        <svg viewBox="0 0 24 24" class="chev"><path d="m9 6 6 6-6 6"/></svg>${ico(m.icon)}
        <span class="mname">${m.n}. ${esc(m.name)}</span><span class="mcount${d ? ' some' : ''}">${d}/${m.lessons.length}</span>
      </button>
      <div class="mod-lessons">${m.lessons.map(l => `<a class="les${cur?.ref.lesson.id === l.id ? ' on' : ''}${done.has(l.id) ? ' done' : ''}" href="#/${course.id}/tutorials/${l.id}"><span class="dot"></span><span>${esc(l.title)}</span></a>`).join('')}</div>
    </div>`;
  }).join('');
  $$<HTMLButtonElement>('#course [data-toggle]').forEach(b => b.onclick = () => {
    const id = b.dataset.toggle!;
    if (openMods.has(id)) openMods.delete(id); else openMods.add(id);
    b.parentElement!.classList.toggle('open');
    b.setAttribute('aria-expanded', String(openMods.has(id)));
  });
  $('#progressFill').style.width = (done.size / Math.max(1, idx.all.length) * 100) + '%';
  $('#progressText').textContent = `${done.size} / ${idx.all.length}`;
}

/** glossary tooltips on bold words */
function bindTerms(root: HTMLElement, course: Course) {
  const g = course.glossary ?? [];
  $$('strong[data-term]', root).forEach(el => {
    const k = el.dataset.term!;
    const hit = g.find(t => t.term.toLowerCase() === k) ?? g.find(t => k.length > 3 && (t.term.toLowerCase().startsWith(k) || k.startsWith(t.term.toLowerCase())));
    if (!hit) return;
    el.classList.add("gl-term");
    el.onmouseenter = () => tooltip.over(el, hit.term, hit.def);
    el.onmouseleave = () => tooltip.hide();
  });
}

function go(ref: LessonRef, k: number) {
  if (cur && ref.lesson === cur.ref.lesson && k === cur.step) return;
  location.hash = `#/${ref.course.id}/tutorials/${ref.lesson.id}/${k + 1}`;
}
function next() {
  if (!cur) return;
  const { ref, step } = cur;
  if (step < ref.lesson.steps.length - 1) return go(ref, step + 1);
  const nl = indexCourse(ref.course).all[ref.gi + 1];
  if (nl) go(nl, 0); else location.hash = `#/${ref.course.id}/exercises`;
}
function prev() {
  if (!cur) return;
  const { ref, step } = cur;
  if (step > 0) return go(ref, step - 1);
  const pl = indexCourse(ref.course).all[ref.gi - 1];
  if (pl) go(pl, pl.lesson.steps.length - 1);
}
$('#nextBtn').onclick = next;
$('#prevBtn').onclick = prev;
