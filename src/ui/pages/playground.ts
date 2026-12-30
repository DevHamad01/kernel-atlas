/* Playground: the course's interactive tools. */
import type { Course } from '@/platform/types';
import { esc } from '@/core/dom';

export function renderPlayground(el: HTMLElement, course: Course, sub?: string) {
  const tools = course.tools ?? [];
  if (!tools.length) { el.innerHTML = `<div class="page"><div class="empty">No playground tools for this course yet.</div></div>`; return; }
  const tool = tools.find(t => t.id === sub) ?? tools[0];
  el.innerHTML = `<div class="page">
    <div class="page-head"><div><h1>Playground</h1><p>Change the inputs and watch the algorithms work. Every simulator here matches a lesson in the course.</p></div>
    <div class="seg" id="pgTools">${tools.map(t => `<a href="#/${course.id}/playground/${t.id}" class="${t === tool ? 'on' : ''}" title="${esc(t.desc)}">${esc(t.name)}</a>`).join('')}</div></div>
    <div id="pgBody"></div></div>`;
  tool.render(el.querySelector('#pgBody') as HTMLElement);
}
