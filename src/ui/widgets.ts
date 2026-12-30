/* =========================================================
   Right-panel widgets. Each widget type is a small HTML
   renderer; cycling widgets follow the scene's "beat" events.
   ========================================================= */
import type { Widget, LessonRef } from '@/platform/types';
import { esc, md } from '@/core/dom';

const PCOL: Record<string, string> = { P1: '#8CC9C0', P2: '#F2C46D', P3: '#EDE3D9', P4: '#9DB3C9', P5: '#8DBF8A', P6: '#D9B8E0', P7: '#C9D49A', T1: '#8CC9C0', T2: '#F2C46D', T3: '#9DB3C9', CPU: '#8CC9C0', 'I/O': '#9DB3C9', item: '#F2C46D', '·': 'transparent' };
const colFor = (k: string) => PCOL[k] || ['#8CC9C0', '#F2C46D', '#9DB3C9', '#8DBF8A', '#EDE3D9'][[...k].reduce((a, c) => a + c.charCodeAt(0), 0) % 5];

const KW = /\b(if|else|while|for|return|void|char|int|bool|pid_t|sem_t|true|false|NULL|mov|lea|syscall|menuentry|linux|initrd|wait|signal|lock|unlock|struct)\b/g;
function hl(code: string) {
  // split off the comment on the raw text first, then escape each part
  return code.split('\n').map(line => {
    const m = line.match(/^(.*?)((?:\/\*|\/\/|#|;).*)$/);
    let body = line, cmt = '';
    if (m && !/^\s*\$/.test(line)) { body = m[1]; cmt = m[2]; }
    const out = esc(body)
      .replace(/(&quot;.*?&quot;)/g, '<span class="s">$1</span>')
      .replace(KW, '<span class="k">$1</span>')
      .replace(/(^|[^&#\w])(0x[0-9a-fA-F]+|\d+)\b/g, '$1<span class="n">$2</span>');
    return out + (cmt ? `<span class="c">${esc(cmt)}</span>` : '');
  }).join('\n');
}

type R<T extends Widget['t']> = (w: Extract<Widget, { t: T }>, ctx: WidgetCtx) => string;
export interface WidgetCtx { ref: LessonRef }

const RENDER: { [K in Widget['t']]: R<K> } = {
  timeline: w => `<div class="w-timeline" data-cycle="${w.items.length}">${w.head ? `<div class="head"><span>${esc(w.head[0])}</span><span>${esc(w.head[1])}</span></div>` : ''}<div class="track">${w.items.map((k, i) => `<div class="blk" data-i="${i}" style="background:${colFor(k)}">${esc(k)}</div>`).join('')}</div>${w.cap ? `<div class="w-cap"><span>${esc(w.cap[0])}</span><span>${esc(w.cap[1])}</span></div>` : ''}</div>`,
  stat: w => `<div class="w-stat"><b>${esc(w.v)}</b><span>${esc(w.c)}</span></div>`,
  layers: w => `<div class="w-layers">${w.rows.map((r, i) => `${i ? '<div class="arrow"></div>' : ''}<div class="row${r[2] ? ' hl' : ''}">${esc(r[0])}<em>${(r[1] || []).map(c => `<i>${esc(c)}</i>`).join('')}</em></div>`).join('')}</div>`,
  calls: w => `<div class="w-calls" data-cycle="${w.items.length}">${w.items.map((c, i) => `<div class="c" data-i="${i}"><span>${esc(c[0])}</span><span>→ ${esc(c[1])}</span></div>`).join('')}</div>`,
  mem: w => `<div class="w-mem"><div class="bar">${w.parts.map(p => `<i style="width:${p[1]}%;background:${p[2] === 'transparent' ? 'var(--surface-2)' : p[2]};${p[2] === 'transparent' ? 'color:var(--muted);font-weight:500' : ''}">${esc(p[0])}</i>`).join('')}</div>${w.cap ? `<div class="w-cap"><span>${esc(w.cap[0])}</span><span>${esc(w.cap[1])}</span><span>${esc(w.cap[2] || '')}</span></div>` : ''}</div>`,
  chips: w => `${w.title ? `<div class="w-cap" style="margin:0 0 7px">${esc(w.title)}</div>` : ''}<div class="w-chips">${w.items.map(c => `<div class="ch"><i style="background:${c[2]}"></i><span>${esc(c[0])}<small>${esc(c[1])}</small></span></div>`).join('')}</div>`,
  code: w => `<div class="w-code">${hl(w.code)}</div>`,
  list: w => `<ol class="w-list"${w.cycle ? ` data-cycle="${w.items.length}"` : ''}>${w.items.map((t, i) => `<li data-i="${i}">${md(t)}</li>`).join('')}</ol>`,
  compare: w => `<div class="w-compare"><div class="${w.hl === 'a' ? 'hl' : ''}"><h4>${esc(w.a[0])}</h4><p>${esc(w.a[1])}</p></div><div class="${w.hl === 'b' ? 'hl' : ''}"><h4>${esc(w.b[0])}</h4><p>${esc(w.b[1])}</p></div></div>`,
  states: w => `<div class="w-states"${w.cycle ? ` data-cycle="${w.items.length}"` : ''}>${w.items.map((s, i) => `${i ? '<i>→</i>' : ''}<span data-i="${i}">${esc(s)}</span>`).join('')}</div>`,
  table: w => `<table class="rtable w-table"><thead><tr>${w.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${w.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`,
  map: (_w, ctx) => {
    const { course, module } = ctx.ref;
    return `<div class="w-map">${course.modules.map(m => `<a href="#/${course.id}/tutorials/${m.lessons[0]?.id ?? ''}" class="${m.id === module.id ? 'on' : ''}"><b>${m.n}</b>${esc(m.name)}</a>`).join('')}</div>`;
  },
  tip: w => `<div class="w-tip">${md(w.text)}</div>`
};

export function renderWidgets(list: Widget[] | undefined, ctx: WidgetCtx) {
  return (list || []).map(w => {
    const f = RENDER[w.t] as (w: Widget, c: WidgetCtx) => string;
    return f ? `<div class="wbox">${f(w, ctx)}</div>` : '';
  }).join('');
}

/** advance cycling widgets to beat k */
export function tickWidgets(root: HTMLElement, k: number) {
  root.querySelectorAll<HTMLElement>('[data-cycle]').forEach(box => {
    const n = +box.dataset.cycle!, i = ((k % n) + n) % n;
    box.querySelectorAll<HTMLElement>('[data-i]').forEach(e => {
      const j = +e.dataset.i!;
      e.classList.toggle('on', box.classList.contains('w-timeline') ? j <= i : j === i);
      e.classList.toggle('cur', j === i);
    });
  });
}
