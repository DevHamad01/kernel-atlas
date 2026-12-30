/* =========================================================
   App shell: routing, sidebar, lesson player, search, theme.
   ========================================================= */
(function () {
  const $ = s => document.querySelector(s);
  const { esc, md } = Widgets;
  const ico = (n, cls = 'mico') => `<svg viewBox="0 0 24 24" class="${cls}"><path d="${ICONS[n] || ICONS.flag}"/></svg>`;
  const total = COURSE.all.length;

  const state = {
    lesson: null, step: 0,
    done: new Set(Store.get('done', [])),
    open: new Set(),
    last: Store.get('last', null)
  };

  /* ---------- brand ---------- */
  $('#brandName').textContent = BRAND.name;
  $('#brandTag').textContent = BRAND.tagline;
  $('#creatorHandle').textContent = BRAND.handle;
  $('#creatorLink').href = BRAND.link;
  $('#lessonCount').textContent = total + ' lessons';

  /* ---------- sidebar ---------- */
  function renderCourse() {
    const cur = state.lesson;
    $('#course').innerHTML = COURSE.modules.map(m => {
      const d = m.lessons.filter(l => state.done.has(l.id)).length;
      const open = state.open.has(m.id);
      return `<div class="mod${open ? ' open' : ''}" data-m="${m.id}">
        <button class="mod-row" type="button" data-toggle="${m.id}">
          <svg viewBox="0 0 24 24" class="chev"><path d="m9 6 6 6-6 6"/></svg>${ico(m.icon)}
          <span class="mname">${m.n}. ${esc(m.name)}</span><span class="mcount${d ? ' some' : ''}">${d}/${m.lessons.length}</span>
        </button>
        <div class="mod-lessons">${m.lessons.map(l => `<a class="les${cur && cur.id === l.id ? ' on' : ''}${state.done.has(l.id) ? ' done' : ''}" href="#/tutorials/${l.id}"><span class="dot"></span><span>${esc(l.title)}</span></a>`).join('')}</div>
      </div>`;
    }).join('');
    $('#course').querySelectorAll('[data-toggle]').forEach(b => b.onclick = () => {
      const id = b.dataset.toggle; state.open.has(id) ? state.open.delete(id) : state.open.add(id);
      b.parentElement.classList.toggle('open');
    });
    const n = state.done.size;
    $('#progressFill').style.width = (n / total * 100) + '%';
    $('#progressText').textContent = `${n} / ${total}`;
  }

  /* ---------- lesson player ---------- */
  function openLesson(l, step = 0) {
    const changed = state.lesson !== l;
    state.lesson = l; state.step = Math.max(0, Math.min(step, l.steps.length - 1));
    state.open.add(l.module.id);
    Store.set('last', l.id);
    if (changed) {
      $('#lessonTitle').textContent = l.title;
      $('#lessonSub').textContent = l.sub;
      $('#moduleTag').innerHTML = ico(l.module.icon, '') + `<b>${esc(l.module.name)}</b>`;
      $('#lessonOf').textContent = `Lesson ${l.gi + 1} of ${total}`;
      $('#lessonMin').textContent = `${l.min} min`;
      $('#lessonChipTitle').textContent = l.title;
      document.title = `${l.title} · ${BRAND.name}`;
    }
    renderStep();
    renderCourse();
    const on = $('#course .les.on'); if (on && changed) on.scrollIntoView({ block: 'nearest' });
  }

  function camFor(st) {
    if (st.cam) return st.cam;
    const f = [...new Set(st.focus || [])];
    return f.length ? f : 'core';
  }

  function renderStep() {
    const l = state.lesson, i = state.step, st = l.steps[i], n = l.steps.length;
    // scene
    Scene.setStep(Object.assign({}, st, { cam: camFor(st) }));
    // card
    $('#stepOf').textContent = `Step ${i + 1} of ${n}`;
    $('#stepTitle').textContent = st.title;
    $('#stepBody').innerHTML = st.body.map(p => `<p>${md(p)}</p>`).join('');
    $('#stepWidget').innerHTML = Widgets.render(st.widget, { lesson: l });
    Widgets.tick($('#stepWidget'), Scene.tickN);
    const card = $('#stepCard'); card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter'); card.scrollTop = 0;
    // learn list
    const learn = l.learn || l.steps.map((s, k) => [s.title, k + 1]);
    const cur = i + 1; let nowSet = false;
    $('#learnList').innerHTML = learn.map(([t, at]) => {
      const ok = cur > at || (cur === n && at <= n);
      let cls = ok ? 'ok' : '';
      if (!ok && !nowSet) { cls = 'now'; nowSet = true; } else if (!ok) cls = 'dim';
      return `<li class="${cls}"><i></i><span>${esc(t)}</span></li>`;
    }).join('');
    $('#learnCount').textContent = `${learn.filter(([, at]) => cur > at || (cur === n && at <= n)).length}/${learn.length}`;
    // pills
    $('#pills').innerHTML = l.steps.map((s, k) => `<button type="button" class="pill${k < i ? ' done' : ''}${k === i ? ' on' : ''}" data-k="${k}" data-tip="${esc(s.label)}">${k === i ? ico(s.icon, 'pico') + esc(s.label) : k + 1}</button>`).join('');
    $('#pills').querySelectorAll('.pill').forEach(p => {
      p.onclick = () => go(l, +p.dataset.k);
      p.onmouseenter = () => { if (!p.classList.contains('on')) showTip(p, p.dataset.tip); };
      p.onmouseleave = hideTip;
    });
    // buttons
    const first = l.gi === 0 && i === 0, last = i === n - 1;
    $('#prevBtn').disabled = first;
    const nextL = COURSE.all[l.gi + 1];
    $('#nextBtn').innerHTML = (last ? (nextL ? 'Next lesson' : 'Finish') : 'Next') + '<svg viewBox="0 0 24 24"><path d="m10 6 6 6-6 6"/></svg>';
    // progress: reaching the last step completes the lesson
    if (last && !state.done.has(l.id)) { state.done.add(l.id); Store.set('done', [...state.done]); }
  }

  function go(l, k) {
    if (l === state.lesson && k === state.step) return;
    location.hash = `#/tutorials/${l.id}/${k + 1}`;
  }
  function next() {
    const l = state.lesson; if (!l) return;
    if (state.step < l.steps.length - 1) return go(l, state.step + 1);
    const nl = COURSE.all[l.gi + 1];
    if (nl) go(nl, 0); else { location.hash = '#/exercises'; }
  }
  function prev() {
    const l = state.lesson; if (!l) return;
    if (state.step > 0) return go(l, state.step - 1);
    const pl = COURSE.all[l.gi - 1];
    if (pl) go(pl, pl.steps.length - 1);
  }
  $('#nextBtn').onclick = next;
  $('#prevBtn').onclick = prev;
  $('#replayBtn').onclick = () => Scene.replay();
  $('#zoomIn').onclick = () => Scene.zoomBy(1.2);
  $('#zoomOut').onclick = () => Scene.zoomBy(1 / 1.2);
  $('#zoomReset').onclick = () => Scene.resetView();

  /* ---------- tooltip ---------- */
  const tip = $('#tooltip');
  function showTip(elOrXY, text, sub) {
    tip.innerHTML = sub ? `${esc(text)}<div style="font-weight:400;opacity:.75;max-width:220px;white-space:normal;margin-top:2px">${esc(sub)}</div>` : esc(text);
    tip.hidden = false;
    if (elOrXY.getBoundingClientRect) { const r = elOrXY.getBoundingClientRect(); tip.style.left = (r.left + r.width / 2) + 'px'; tip.style.top = (r.top - 9) + 'px'; }
    else { tip.style.left = elOrXY.x + 'px'; tip.style.top = (elOrXY.y - 16) + 'px'; }
  }
  function hideTip() { tip.hidden = true; }

  /* ---------- scene ---------- */
  Scene.init($('#scene'), $('#canvas'));
  Scene.on((type, d) => {
    if (type === 'tick') Widgets.tick($('#stepWidget'), d);
    if (type === 'hover') { if (d) showTip({ x: d.e.clientX, y: d.e.clientY }, d.name, d.desc); else hideTip(); }
    if (type === 'hovermove' && !tip.hidden) { tip.style.left = d.e.clientX + 'px'; tip.style.top = (d.e.clientY - 16) + 'px'; }
    if (type === 'nodeclick') {
      const term = { os: 'Kernel', cpu: 'Multitasking', proc: 'Process', sched: 'Round Robin', mem: 'Virtual memory', io: 'Device driver', user: 'System call', files: 'Inode', sec: 'Sandbox', vm: 'Hypervisor' }[d];
      const g = GLOSSARY.find(x => x[0] === term);
      if (g) showTip(document.querySelector(`#scene [data-id="${d}"]`), g[0], g[2]);
    }
  });

  /* ---------- routing ---------- */
  const views = ['tutorials', 'playground', 'exercises', 'reference'];
  function route() {
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    const view = views.includes(parts[0]) ? parts[0] : 'tutorials';
    views.forEach(v => { $('#view-' + v).hidden = v !== view; });
    document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === view));
    hideTip();
    if (view === 'tutorials') {
      const l = COURSE.byId[parts[1]] || COURSE.byId[state.last] || COURSE.all[0];
      const s = parseInt(parts[2]) || 1;
      openLesson(l, s - 1);
      requestAnimationFrame(() => Scene.applyCam());
    } else {
      document.title = `${view[0].toUpperCase() + view.slice(1)} · ${BRAND.name}`;
      const el = $('#view-' + view);
      if (view === 'playground') Pages.renderPlayground(el, parts[1]);
      if (view === 'exercises') Pages.renderExercises(el, parts[1]);
      if (view === 'reference') Pages.renderReference(el, parts[1]);
      el.scrollTop = 0;
    }
  }
  window.addEventListener('hashchange', route);

  /* ---------- theme & language ---------- */
  $('#themeBtn').onclick = () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    if (dark) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
    try { localStorage.setItem('osv.theme', dark ? 'dark' : 'light'); } catch (e) {}
  };
  $('#langBtn').onclick = e => { e.stopPropagation(); $('#langMenu').hidden = !$('#langMenu').hidden; };
  document.addEventListener('click', () => { $('#langMenu').hidden = true; });

  /* ---------- search ---------- */
  const index = [
    ...COURSE.all.map(l => ({ k: 'Lesson', t: l.title, s: `${l.module.n}. ${l.module.name} · ${l.sub}`, h: `#/tutorials/${l.id}`, x: (l.title + ' ' + l.sub + ' ' + l.steps.map(s => s.title + ' ' + s.body.join(' ')).join(' ')).toLowerCase() })),
    ...GLOSSARY.map(g => ({ k: 'Term', t: g[0], s: g[2], h: `#/tutorials/${g[3]}`, x: (g[0] + ' ' + g[2]).toLowerCase() })),
    { k: 'Tool', t: 'CPU Scheduler', s: 'FCFS, SJF, SRTF, Priority, Round Robin with Gantt chart', h: '#/playground/cpu', x: 'cpu scheduler fcfs sjf srtf round robin priority gantt' },
    { k: 'Tool', t: 'Page Replacement', s: 'FIFO, LRU, Optimal, Clock', h: '#/playground/memory', x: 'page replacement fifo lru optimal clock frames belady' },
    { k: 'Tool', t: 'Disk Scheduling', s: 'FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK', h: '#/playground/disk', x: 'disk scheduling sstf scan c-scan look elevator' },
    ...COURSE.modules.map(m => ({ k: 'Quiz', t: `${m.name} quiz`, s: `${QUIZ[m.id].length} questions`, h: `#/exercises/${m.id}`, x: (m.name + ' quiz exercise').toLowerCase() }))
  ];
  let sel = 0, results = [];
  function openSearch() { $('#searchModal').hidden = false; $('#searchInput').value = ''; doSearch(); setTimeout(() => $('#searchInput').focus(), 10); }
  function closeSearch() { $('#searchModal').hidden = true; }
  function doSearch() {
    const q = $('#searchInput').value.trim().toLowerCase();
    if (!q) results = index.filter(r => r.k === 'Lesson').slice(0, 8);
    else {
      const words = q.split(/\s+/);
      results = index.map(r => {
        if (!words.every(w => r.x.includes(w))) return null;
        let score = r.t.toLowerCase().startsWith(q) ? 3 : r.t.toLowerCase().includes(q) ? 2 : 1;
        if (r.k === 'Lesson') score += .5;
        return { r, score };
      }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 12).map(x => x.r);
    }
    sel = 0; drawResults();
  }
  function drawResults() {
    $('#searchResults').innerHTML = results.length ? results.map((r, i) => `<button class="sr${i === sel ? ' on' : ''}" data-i="${i}"><span class="k">${r.k}</span><span><strong>${esc(r.t)}</strong><small>${esc(r.s)}</small></span></button>`).join('') : '<div class="sr-empty">Nothing found. Try “paging”, “deadlock” or “fork”.</div>';
    $('#searchResults').querySelectorAll('.sr').forEach(b => { b.onclick = () => pick(+b.dataset.i); b.onmousemove = () => { if (sel !== +b.dataset.i) { sel = +b.dataset.i; drawResults(); } }; });
  }
  function pick(i) { const r = results[i]; if (!r) return; closeSearch(); location.hash = r.h; }
  $('#searchBtn').onclick = openSearch;
  $('#searchInput').oninput = doSearch;
  $('#searchModal').onclick = e => { if (e.target.id === 'searchModal') closeSearch(); };
  $('#searchInput').onkeydown = e => {
    if (e.key === 'ArrowDown') { sel = Math.min(results.length - 1, sel + 1); drawResults(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); drawResults(); e.preventDefault(); }
    if (e.key === 'Enter') pick(sel);
  };
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) document.querySelector('.search kbd').textContent = 'Ctrl K';

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#searchModal').hidden ? openSearch() : closeSearch(); return; }
    if (e.key === 'Escape') { closeSearch(); $('#langMenu').hidden = true; hideTip(); return; }
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || !$('#searchModal').hidden) return;
    if ($('#view-tutorials').hidden) return;
    if (e.key === 'ArrowRight') next();
    if (e.key === 'ArrowLeft') prev();
  });

  route();
})();
