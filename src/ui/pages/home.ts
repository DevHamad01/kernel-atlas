/* Course catalog: the landing page of the platform. */
import type { Course } from '@/platform/types';
import { indexCourse } from '@/platform/registry';
import { esc } from '@/core/dom';
import { ico } from '@/core/icons';
import { progress } from '@/core/store';
import { BRAND } from '@/core/brand';

export function renderHome(el: HTMLElement, courses: Course[]) {
  const live = courses.filter(c => c.status === 'live');
  el.innerHTML = `<div class="page home">
    <section class="hero">
      <div>
        <span class="eyebrow">${esc(BRAND.name)}</span>
        <h1>See how computers really work.</h1>
        <p>Every lesson is an interactive 3D scene. Step through it, pause it, turn it around and hover any part to learn what it does. Made for students meeting these ideas for the first time.</p>
        <div class="hero-cta">${live.map(c => {
          const idx = indexCourse(c), last = progress.last(c.id);
          const ref = (last && idx.byId.get(last)) || idx.all[0];
          return `<a class="btn primary" href="#/${c.id}/tutorials/${ref.lesson.id}">${last ? 'Continue' : 'Start'} ${esc(c.short)}<svg viewBox="0 0 24 24"><path d="m10 6 6 6-6 6"/></svg></a>`;
        }).join('')}<a class="btn ghost" href="#/os/playground">Open the playground</a></div>
      </div>
      <ul class="hero-points">
        <li>${ico('cursor')}<span><b>Hands-on 3D</b>Orbit, zoom and hover every part of the scene.</span></li>
        <li>${ico('play')}<span><b>Step by step</b>Short steps, each with one idea and a live animation.</span></li>
        <li>${ico('target')}<span><b>Practice</b>Simulators and quizzes for every module.</span></li>
      </ul>
    </section>
    <h2 class="home-h">Courses</h2>
    <div class="course-grid">${courses.map(c => card(c)).join('')}</div>
  </div>`;
}

function card(c: Course) {
  if (c.status !== 'live') return `<div class="card course-card soon">
    <div class="cc-top"><span class="cc-ico">${ico(c.icon)}</span><span class="badge">Coming soon</span></div>
    <h3>${esc(c.title)}</h3><p>${esc(c.tagline)}</p></div>`;
  const idx = indexCourse(c), done = progress.done(c.id).size, n = idx.all.length;
  const steps = idx.all.reduce((a, r) => a + r.lesson.steps.length, 0);
  return `<a class="card course-card" href="#/${c.id}/tutorials">
    <div class="cc-top"><span class="cc-ico">${ico(c.icon)}</span><span class="badge live">Available</span></div>
    <h3>${esc(c.title)}</h3><p>${esc(c.tagline)}</p>
    <div class="cc-meta"><span>${c.modules.length} modules</span><span>${n} lessons</span><span>${steps} animated steps</span></div>
    <div class="cc-prog"><div class="bar"><i style="width:${(done / Math.max(1, n)) * 100}%"></i></div><small>${done} / ${n} done</small></div>
  </a>`;
}
