/* =========================================================
   Right-panel widgets + tiny markdown.
   ========================================================= */
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const md = s => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');

  const PCOL = { P1: '#8CC9C0', P2: '#F2C46D', P3: '#EDE3D9', P4: '#9DB3C9', P5: '#8DBF8A', P6: '#D9B8E0', P7: '#C9D49A', T1: '#8CC9C0', T2: '#F2C46D', T3: '#9DB3C9', CPU: '#8CC9C0', 'I/O': '#9DB3C9', item: '#F2C46D', '·': 'transparent' };
  const colFor = k => PCOL[k] || ['#8CC9C0', '#F2C46D', '#9DB3C9', '#8DBF8A', '#EDE3D9'][Math.abs([...String(k)].reduce((a, c) => a + c.charCodeAt(0), 0)) % 5];

  function hl(code) {
    // minimal highlighter: comments, strings, numbers, keywords
    return esc(code).split('\n').map(line => {
      let m = line.match(/^(.*?)((?:\/\*|\/\/|#|;).*)$/);
      let body = line, cmt = '';
      if (m && !/^\s*\$/.test(line) && !/["']/.test(m[2].slice(0, 1))) { body = m[1]; cmt = m[2]; }
      body = body
        .replace(/(&quot;.*?&quot;)/g, '<span class="s">$1</span>')
        .replace(/\b(if|else|return|void|char|int|bool|pid_t|sem_t|true|false|NULL|mov|lea|syscall|menuentry|linux|initrd)\b/g, '<span class="k">$1</span>')
        .replace(/\b(0x[0-9a-fA-F]+|\d+)\b/g, '<span class="n">$1</span>');
      return body + (cmt ? '<span class="c">' + cmt + '</span>' : '');
    }).join('\n');
  }

  const R = {
    timeline(w) {
      const blocks = w.items.map((k, i) => `<div class="blk" data-i="${i}" style="background:${colFor(k)}">${esc(k)}</div>`).join('');
      return `<div class="w-timeline" data-cycle="${w.items.length}">${w.head ? `<div class="head"><span>${esc(w.head[0])}</span><span>${esc(w.head[1])}</span></div>` : ''}<div class="track">${blocks}</div>${w.cap ? `<div class="w-cap"><span>${esc(w.cap[0])}</span><span>${esc(w.cap[1])}</span></div>` : ''}</div>`;
    },
    stat: w => `<div class="w-stat"><b>${esc(w.v)}</b><span>${esc(w.c)}</span></div>`,
    layers(w) {
      return `<div class="w-layers">${w.rows.map((r, i) => `${i ? '<div class="arrow"></div>' : ''}<div class="row${r[2] ? ' hl' : ''}">${esc(r[0])}<em>${(r[1] || []).map(c => `<i>${esc(c)}</i>`).join('')}</em></div>`).join('')}</div>`;
    },
    calls: w => `<div class="w-calls" data-cycle="${w.items.length}">${w.items.map((c, i) => `<div class="c" data-i="${i}"><span>${esc(c[0])}</span><span>→ ${esc(c[1])}</span></div>`).join('')}</div>`,
    mem(w) {
      return `<div class="w-mem"><div class="bar">${w.parts.map(p => `<i style="width:${p[1]}%;background:${p[2] === 'transparent' ? 'var(--surface-2)' : p[2]};${p[2] === 'transparent' ? 'color:var(--muted);font-weight:500' : ''}">${esc(p[0])}</i>`).join('')}</div>${w.cap ? `<div class="w-cap"><span>${esc(w.cap[0])}</span><span>${esc(w.cap[1])}</span><span>${esc(w.cap[2] || '')}</span></div>` : ''}</div>`;
    },
    chips: w => `${w.title ? `<div class="w-cap" style="margin:0 0 7px">${esc(w.title)}</div>` : ''}<div class="w-chips">${w.items.map(c => `<div class="ch"><i style="background:${c[2]}"></i><span>${esc(c[0])}<small>${esc(c[1])}</small></span></div>`).join('')}</div>`,
    code: w => `<div class="w-code">${hl(w.code)}</div>`,
    list: w => `<ol class="w-list"${w.cycle ? ` data-cycle="${w.items.length}"` : ''}>${w.items.map((t, i) => `<li data-i="${i}">${md(t)}</li>`).join('')}</ol>`,
    compare: w => `<div class="w-compare"><div class="${w.hl === 'a' ? 'hl' : ''}"><h4>${esc(w.a[0])}</h4><p>${esc(w.a[1])}</p></div><div class="${w.hl === 'b' ? 'hl' : ''}"><h4>${esc(w.b[0])}</h4><p>${esc(w.b[1])}</p></div></div>`,
    states: w => `<div class="w-states"${w.cycle ? ` data-cycle="${w.items.length}"` : ''}>${w.items.map((s, i) => `${i ? '<i>→</i>' : ''}<span data-i="${i}">${esc(s)}</span>`).join('')}</div>`,
    table: w => `<table class="rtable" style="border:1px solid var(--line);border-radius:9px;overflow:hidden;background:var(--surface-2)"><thead><tr>${w.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${w.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`,
    map(w, ctx) {
      const cur = ctx && ctx.lesson ? ctx.lesson.module.id : '';
      return `<div class="w-map">${COURSE.modules.map(m => `<a href="#/tutorials/${m.lessons[0].id}" class="${m.id === cur ? 'on' : ''}"><b>${m.n}</b>${esc(m.name)}</a>`).join('')}</div>`;
    }
  };

  const Widgets = {
    md, esc,
    render(list, ctx) {
      return (list || []).map(w => {
        const f = R[w.t];
        return f ? `<div class="wbox" style="margin-top:12px">${f(w, ctx)}</div>` : '';
      }).join('');
    },
    // called on scene ticks: advance any cycling widgets
    tick(root, k) {
      root.querySelectorAll('[data-cycle]').forEach(box => {
        const n = +box.dataset.cycle, i = k % n;
        box.querySelectorAll('[data-i]').forEach(e => {
          const j = +e.dataset.i;
          e.classList.toggle('on', box.classList.contains('w-timeline') ? j <= i : j === i);
          e.classList.toggle('cur', j === i);
        });
      });
    }
  };
  window.Widgets = Widgets;
})();
