/* =========================================================
   Playground, Exercises and Reference pages.
   ========================================================= */
(function () {
  const { esc, md } = Widgets;
  const PAL = ['#8CC9C0', '#F2C46D', '#9DB3C9', '#8DBF8A', '#D9B8E0', '#C9D49A', '#C9E3DF', '#A9C9C6'];
  const ico = n => `<svg viewBox="0 0 24 24" class="mico"><path d="${ICONS[n]}"/></svg>`;
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('osv.' + k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('osv.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  window.Store = store;

  /* =====================================================
     CPU SCHEDULING
     ===================================================== */
  function schedule(procs, algo, q) {
    const ps = procs.map((p, i) => ({ ...p, i, rem: p.burst, start: null, done: null }));
    const segs = []; let t = 0, guard = 0;
    const push = (pid, s, e) => { const last = segs[segs.length - 1]; if (last && last.pid === pid && last.end === s) last.end = e; else segs.push({ pid, start: s, end: e }); };
    const left = () => ps.some(p => p.rem > 0);
    const ready = () => ps.filter(p => p.arrival <= t && p.rem > 0);
    const nextArr = () => Math.min(...ps.filter(p => p.rem > 0).map(p => p.arrival));
    const by = f => (a, b) => f(a) - f(b) || a.arrival - b.arrival || a.i - b.i;

    if (algo === 'RR') {
      const queue = []; const seen = new Set();
      const admit = () => ps.filter(p => p.arrival <= t && !seen.has(p.i)).sort(by(p => p.arrival)).forEach(p => { seen.add(p.i); queue.push(p); });
      admit();
      while (left() && guard++ < 10000) {
        if (!queue.length) { const na = nextArr(); push('idle', t, na); t = na; admit(); continue; }
        const p = queue.shift();
        if (p.start === null) p.start = t;
        const run = Math.min(q, p.rem);
        push(p.pid, t, t + run); t += run; p.rem -= run;
        admit();
        if (p.rem > 0) queue.push(p); else p.done = t;
      }
    } else if (algo === 'SRTF' || algo === 'PRIO-P') {
      const key = algo === 'SRTF' ? (p => p.rem) : (p => p.prio);
      while (left() && guard++ < 100000) {
        const r = ready();
        if (!r.length) { const na = nextArr(); push('idle', t, na); t = na; continue; }
        const p = r.sort(by(key))[0];
        if (p.start === null) p.start = t;
        push(p.pid, t, t + 1); t += 1; p.rem -= 1;
        if (p.rem === 0) p.done = t;
      }
    } else {
      const key = { FCFS: p => p.arrival, SJF: p => p.burst, PRIO: p => p.prio }[algo];
      while (left() && guard++ < 10000) {
        const r = ready();
        if (!r.length) { const na = nextArr(); push('idle', t, na); t = na; continue; }
        const p = r.sort(by(key))[0];
        p.start = t; push(p.pid, t, t + p.rem); t += p.rem; p.rem = 0; p.done = t;
      }
    }
    const rows = ps.map(p => ({ pid: p.pid, arrival: p.arrival, burst: p.burst, prio: p.prio, done: p.done, tat: p.done - p.arrival, wait: p.done - p.arrival - p.burst, resp: p.start - p.arrival }));
    const n = rows.length || 1, end = segs.length ? segs[segs.length - 1].end : 0;
    const busy = segs.filter(s => s.pid !== 'idle').reduce((a, s) => a + s.end - s.start, 0);
    const switches = segs.filter(s => s.pid !== 'idle').length - 1;
    return { segs, rows, end, avg: { tat: rows.reduce((a, r) => a + r.tat, 0) / n, wait: rows.reduce((a, r) => a + r.wait, 0) / n, resp: rows.reduce((a, r) => a + r.resp, 0) / n }, util: end ? busy / end : 0, switches: Math.max(0, switches) };
  }

  /* =====================================================
     PAGE REPLACEMENT
     ===================================================== */
  function replace(refs, nf, algo) {
    let frames = [], cols = [], faults = 0, fifo = [], last = {}, ref = [], hand = 0;
    refs.forEach((pg, t) => {
      let hit = frames.includes(pg), victim = null;
      if (algo === 'CLOCK') {
        if (hit) ref[frames.indexOf(pg)] = 1;
        else {
          faults++;
          if (frames.length < nf) { frames.push(pg); ref.push(1); }
          else {
            while (ref[hand]) { ref[hand] = 0; hand = (hand + 1) % nf; }
            victim = frames[hand]; frames[hand] = pg; ref[hand] = 1; hand = (hand + 1) % nf;
          }
        }
      } else if (!hit) {
        faults++;
        if (frames.length < nf) { frames.push(pg); fifo.push(pg); }
        else {
          let idx;
          if (algo === 'FIFO') { victim = fifo.shift(); idx = frames.indexOf(victim); fifo.push(pg); }
          else if (algo === 'LRU') { victim = frames.reduce((a, b) => (last[a] ?? -1) <= (last[b] ?? -1) ? a : b); idx = frames.indexOf(victim); }
          else { // OPT
            const nextUse = f => { const k = refs.indexOf(f, t + 1); return k < 0 ? 1e9 : k; };
            victim = frames.reduce((a, b) => nextUse(a) >= nextUse(b) ? a : b); idx = frames.indexOf(victim);
          }
          frames[idx] = pg;
        }
      }
      last[pg] = t;
      cols.push({ pg, frames: [...frames], hit, victim });
    });
    return { cols, faults, hits: refs.length - faults };
  }

  /* =====================================================
     DISK SCHEDULING
     ===================================================== */
  function disk(reqs, head, max, algo, dir) {
    let order = [], pos = head, rest = [...reqs];
    const up = rest.filter(r => r >= head).sort((a, b) => a - b), down = rest.filter(r => r < head).sort((a, b) => b - a);
    if (algo === 'FCFS') order = rest;
    else if (algo === 'SSTF') { while (rest.length) { rest.sort((a, b) => Math.abs(a - pos) - Math.abs(b - pos)); pos = rest.shift(); order.push(pos); } }
    else if (algo === 'SCAN') order = dir === 'up' ? [...up, ...(down.length ? [max] : []), ...down] : [...down, ...(up.length ? [0] : []), ...up];
    else if (algo === 'LOOK') order = dir === 'up' ? [...up, ...down] : [...down, ...up];
    else if (algo === 'C-SCAN') order = dir === 'up' ? [...up, ...(down.length ? [max, 0] : []), ...[...down].reverse()] : [...down, ...(up.length ? [0, max] : []), ...[...up].reverse()];
    else if (algo === 'C-LOOK') order = dir === 'up' ? [...up, ...[...down].reverse()] : [...down, ...[...up].reverse()];
    let total = 0, p = head; order.forEach(o => { total += Math.abs(o - p); p = o; });
    return { order, total };
  }

  /* =====================================================
     PLAYGROUND PAGE
     ===================================================== */
  const PG = {
    tool: 'cpu',
    cpu: { algo: 'RR', q: 2, procs: [{ pid: 'P1', arrival: 0, burst: 5, prio: 3 }, { pid: 'P2', arrival: 1, burst: 3, prio: 1 }, { pid: 'P3', arrival: 2, burst: 8, prio: 4 }, { pid: 'P4', arrival: 3, burst: 6, prio: 2 }] },
    page: { refs: '7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1', frames: 3, algo: 'LRU' },
    disk: { reqs: '98 183 37 122 14 124 65 67', head: 53, max: 199, algo: 'SCAN', dir: 'down' }
  };

  function renderPlayground(el, sub) {
    if (sub && ['cpu', 'memory', 'disk'].includes(sub)) PG.tool = sub === 'memory' ? 'page' : sub;
    el.innerHTML = `<div class="page">
      <div class="page-head"><div><h1>Playground</h1><p>Change the inputs and watch the algorithms work. Every simulator here matches a lesson in the course.</p></div>
      <div class="seg" id="pgTools">
        <button data-t="cpu" class="${PG.tool === 'cpu' ? 'on' : ''}">CPU Scheduler</button>
        <button data-t="page" class="${PG.tool === 'page' ? 'on' : ''}">Page Replacement</button>
        <button data-t="disk" class="${PG.tool === 'disk' ? 'on' : ''}">Disk Scheduling</button>
      </div></div>
      <div id="pgBody"></div></div>`;
    el.querySelectorAll('#pgTools button').forEach(b => b.onclick = () => { PG.tool = b.dataset.t; location.hash = '#/playground/' + (PG.tool === 'page' ? 'memory' : PG.tool); });
    const body = el.querySelector('#pgBody');
    ({ cpu: cpuTool, page: pageTool, disk: diskTool })[PG.tool](body);
  }

  function cpuTool(body) {
    const S = PG.cpu;
    const algos = [['FCFS', 'FCFS'], ['SJF', 'SJF'], ['SRTF', 'SRTF'], ['PRIO', 'Priority'], ['PRIO-P', 'Priority (pre.)'], ['RR', 'Round Robin']];
    body.innerHTML = `<div class="pg-grid">
      <div class="card pg-side">
        <h3>Processes <span class="legend" style="font-weight:500">lower priority number = higher</span></h3>
        <table class="ptable"><thead><tr><th>PID</th><th>Arrival</th><th>Burst</th><th>Prio</th><th></th></tr></thead><tbody id="ptb"></tbody></table>
        <div class="row-btns"><button class="btn soft sm" id="addP">+ Add process</button><button class="btn ghost sm" id="randP">Randomise</button></div>
        <div style="height:14px"></div>
        <div class="field"><label>Algorithm</label><div class="seg" id="algoSeg">${algos.map(a => `<button data-a="${a[0]}" class="${S.algo === a[0] ? 'on' : ''}">${a[1]}</button>`).join('')}</div></div>
        <div class="field" id="qField" ${S.algo === 'RR' ? '' : 'hidden'}><label>Time quantum: <b id="qv">${S.q}</b></label><input type="range" min="1" max="8" value="${S.q}" id="qIn" style="accent-color:var(--accent)"></div>
        <button class="btn primary" id="runP" style="width:100%">Run simulation</button>
        <p class="note">Ties are broken by arrival time, then by order in the table.</p>
      </div>
      <div class="card pg-main" id="cpuOut"></div>
    </div>`;
    const tb = body.querySelector('#ptb');
    const drawRows = () => {
      tb.innerHTML = S.procs.map((p, i) => `<tr><td><span class="pid" style="background:${PAL[i % PAL.length]}">${esc(p.pid)}</span></td>
        <td><input class="input" type="number" min="0" max="99" value="${p.arrival}" data-i="${i}" data-k="arrival"></td>
        <td><input class="input" type="number" min="1" max="99" value="${p.burst}" data-i="${i}" data-k="burst"></td>
        <td><input class="input" type="number" min="0" max="99" value="${p.prio}" data-i="${i}" data-k="prio"></td>
        <td><button class="rm" data-rm="${i}" title="Remove">×</button></td></tr>`).join('');
      tb.querySelectorAll('input').forEach(inp => inp.oninput = () => { const v = Math.max(+inp.min, Math.min(99, parseInt(inp.value) || 0)); S.procs[inp.dataset.i][inp.dataset.k] = v; run(); });
      tb.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { if (S.procs.length > 1) { S.procs.splice(+b.dataset.rm, 1); renum(); drawRows(); run(); } });
    };
    const renum = () => S.procs.forEach((p, i) => p.pid = 'P' + (i + 1));
    body.querySelector('#addP').onclick = () => { if (S.procs.length >= 8) return; S.procs.push({ pid: '', arrival: Math.floor(Math.random() * 8), burst: 1 + Math.floor(Math.random() * 8), prio: 1 + Math.floor(Math.random() * 5) }); renum(); drawRows(); run(); };
    body.querySelector('#randP').onclick = () => { S.procs = Array.from({ length: 3 + Math.floor(Math.random() * 3) }, () => ({ arrival: Math.floor(Math.random() * 7), burst: 1 + Math.floor(Math.random() * 9), prio: 1 + Math.floor(Math.random() * 5) })); renum(); drawRows(); run(); };
    body.querySelectorAll('#algoSeg button').forEach(b => b.onclick = () => { S.algo = b.dataset.a; body.querySelectorAll('#algoSeg button').forEach(x => x.classList.toggle('on', x === b)); body.querySelector('#qField').hidden = S.algo !== 'RR'; run(); });
    body.querySelector('#qIn').oninput = e => { S.q = +e.target.value; body.querySelector('#qv').textContent = S.q; run(); };
    body.querySelector('#runP').onclick = () => run(true);
    const out = body.querySelector('#cpuOut');
    function run(animate = true) {
      const r = schedule(S.procs, S.algo, S.q);
      const colOf = pid => PAL[S.procs.findIndex(p => p.pid === pid) % PAL.length];
      const name = { FCFS: 'First-Come, First-Served', SJF: 'Shortest Job First', SRTF: 'Shortest Remaining Time First', PRIO: 'Priority (non-preemptive)', 'PRIO-P': 'Priority (preemptive)', RR: `Round Robin · q = ${S.q}` }[S.algo];
      const ticks = []; const stepT = r.end > 30 ? 5 : r.end > 15 ? 2 : 1;
      for (let t = 0; t <= r.end; t += stepT) ticks.push(t);
      out.innerHTML = `<h3>${name}<span class="legend">${r.segs.filter(s => s.pid !== 'idle').length} slices · ${r.switches} switches</span></h3>
        <div class="gantt"><div class="gantt-row">${r.segs.map(s => `<div class="${s.pid === 'idle' ? 'idle' : ''}" style="flex:${s.end - s.start};${s.pid === 'idle' ? '' : `background:${colOf(s.pid)}`}" title="${s.pid} ${s.start}–${s.end}">${s.end - s.start >= 1 && r.end < 60 ? (s.pid === 'idle' ? 'idle' : s.pid) : ''}</div>`).join('')}</div>
        <div class="gantt-axis">${ticks.map(t => `<span style="left:${t / r.end * 100}%">${t}</span>`).join('')}</div></div>
        <div class="stats">
          <div class="stat"><small>Avg waiting</small><b>${r.avg.wait.toFixed(2)}<span> units</span></b></div>
          <div class="stat"><small>Avg turnaround</small><b>${r.avg.tat.toFixed(2)}<span> units</span></b></div>
          <div class="stat"><small>Avg response</small><b>${r.avg.resp.toFixed(2)}<span> units</span></b></div>
          <div class="stat"><small>CPU utilisation</small><b>${(r.util * 100).toFixed(0)}<span>%</span></b></div>
        </div>
        <table class="rtable"><thead><tr><th>Process</th><th>Arrival</th><th>Burst</th><th>Priority</th><th>Completion</th><th>Turnaround</th><th>Waiting</th><th>Response</th></tr></thead>
        <tbody>${r.rows.map(x => `<tr><td><span class="pid" style="display:inline-grid;place-items:center;width:28px;height:20px;border-radius:5px;font-size:11px;font-weight:700;color:#1E3532;background:${colOf(x.pid)}">${x.pid}</span></td><td>${x.arrival}</td><td>${x.burst}</td><td>${x.prio}</td><td>${x.done}</td><td>${x.tat}</td><td>${x.wait}</td><td>${x.resp}</td></tr>`).join('')}</tbody></table>
        <p class="note">Turnaround = completion − arrival · Waiting = turnaround − burst · Response = first run − arrival.</p>`;
      const cells = out.querySelectorAll('.gantt-row div');
      if (animate) cells.forEach((c, i) => setTimeout(() => c.classList.add('in'), 40 + i * 70));
      else cells.forEach(c => c.classList.add('in'));
    }
    drawRows(); run();
  }

  function pageTool(body) {
    const S = PG.page;
    const algos = [['FIFO', 'FIFO'], ['LRU', 'LRU'], ['OPT', 'Optimal'], ['CLOCK', 'Clock']];
    body.innerHTML = `<div class="pg-grid">
      <div class="card pg-side">
        <h3>Inputs</h3>
        <div class="field"><label>Reference string (page numbers)</label><input class="input" id="refs" value="${esc(S.refs)}"></div>
        <div class="field"><label>Frames: <b id="fv">${S.frames}</b></label><input type="range" min="1" max="7" value="${S.frames}" id="fIn" style="accent-color:var(--accent)"></div>
        <div class="field"><label>Algorithm</label><div class="seg" id="paSeg">${algos.map(a => `<button data-a="${a[0]}" class="${S.algo === a[0] ? 'on' : ''}">${a[1]}</button>`).join('')}</div></div>
        <div class="row-btns"><button class="btn ghost sm" id="rndRefs">Random string</button><button class="btn ghost sm" id="belady">Belady example</button></div>
        <h3 style="margin-top:18px">All algorithms</h3>
        <table class="rtable" id="cmp"></table>
      </div>
      <div class="card pg-main" id="pgOut"></div></div>`;
    const out = body.querySelector('#pgOut');
    const run = () => {
      const refs = S.refs.split(/[\s,]+/).filter(Boolean).map(Number).filter(n => !isNaN(n)).slice(0, 40);
      if (!refs.length) { out.innerHTML = '<div class="empty">Enter some page numbers.</div>'; return; }
      const r = replace(refs, S.frames, S.algo);
      const name = { FIFO: 'First-In, First-Out', LRU: 'Least Recently Used', OPT: 'Optimal (Bélády)', CLOCK: 'Clock (second chance)' }[S.algo];
      out.innerHTML = `<h3>${name}<span class="legend"><span><i style="background:var(--accent-soft)"></i>page fault</span><span><i style="background:#E3EEDF"></i>hit</span></span></h3>
        <div class="frames"><div class="frames-grid">${r.cols.map(c => `<div class="fcol"><div class="fcell ref">${c.pg}</div>${Array.from({ length: S.frames }, (_, k) => { const v = c.frames[k]; const cls = v === undefined ? '' : v === c.pg ? (c.hit ? 'hit' : 'new') : ''; return `<div class="fcell ${cls}">${v ?? ''}</div>`; }).join('')}<div class="fcell res ${c.hit ? '' : 'f'}">${c.hit ? 'hit' : 'F'}</div></div>`).join('')}</div></div>
        <div class="stats">
          <div class="stat"><small>Page faults</small><b>${r.faults}</b></div>
          <div class="stat"><small>Hits</small><b>${r.hits}</b></div>
          <div class="stat"><small>Fault rate</small><b>${(r.faults / refs.length * 100).toFixed(0)}<span>%</span></b></div>
          <div class="stat"><small>References</small><b>${refs.length}</b></div>
        </div>
        <p class="note">Each column is one memory reference. Highlighted cells show where the referenced page sits after the access.</p>`;
      body.querySelector('#cmp').innerHTML = `<thead><tr><th>Algorithm</th>${[S.frames - 1, S.frames, S.frames + 1].filter(f => f > 0).map(f => `<th>${f} frames</th>`).join('')}</tr></thead><tbody>${algos.map(a => `<tr><td>${a[1]}</td>${[S.frames - 1, S.frames, S.frames + 1].filter(f => f > 0).map(f => `<td>${replace(refs, f, a[0]).faults}</td>`).join('')}</tr>`).join('')}</tbody>`;
    };
    body.querySelector('#refs').oninput = e => { S.refs = e.target.value; run(); };
    body.querySelector('#fIn').oninput = e => { S.frames = +e.target.value; body.querySelector('#fv').textContent = S.frames; run(); };
    body.querySelectorAll('#paSeg button').forEach(b => b.onclick = () => { S.algo = b.dataset.a; body.querySelectorAll('#paSeg button').forEach(x => x.classList.toggle('on', x === b)); run(); });
    body.querySelector('#rndRefs').onclick = () => { S.refs = Array.from({ length: 18 }, () => Math.floor(Math.random() * 8)).join(' '); body.querySelector('#refs').value = S.refs; run(); };
    body.querySelector('#belady').onclick = () => { S.refs = '1 2 3 4 1 2 5 1 2 3 4 5'; S.algo = 'FIFO'; S.frames = 3; renderPlayground(document.getElementById('view-playground'), 'memory'); };
    run();
  }

  function diskTool(body) {
    const S = PG.disk;
    const algos = ['FCFS', 'SSTF', 'SCAN', 'C-SCAN', 'LOOK', 'C-LOOK'];
    body.innerHTML = `<div class="pg-grid">
      <div class="card pg-side">
        <h3>Inputs</h3>
        <div class="field"><label>Request queue (cylinders)</label><input class="input" id="dReq" value="${esc(S.reqs)}"></div>
        <div class="field"><label>Head starts at</label><input class="input" type="number" id="dHead" min="0" max="${S.max}" value="${S.head}"></div>
        <div class="field"><label>Direction (SCAN / LOOK)</label><div class="seg" id="dDir"><button data-d="down" class="${S.dir === 'down' ? 'on' : ''}">Toward 0</button><button data-d="up" class="${S.dir === 'up' ? 'on' : ''}">Toward ${S.max}</button></div></div>
        <div class="field"><label>Algorithm</label><div class="seg" id="dAlgo">${algos.map(a => `<button data-a="${a}" class="${S.algo === a ? 'on' : ''}">${a}</button>`).join('')}</div></div>
        <h3 style="margin-top:18px">Total head movement</h3>
        <table class="rtable" id="dCmp"></table>
      </div>
      <div class="card pg-main" id="dOut"></div></div>`;
    const out = body.querySelector('#dOut');
    const run = () => {
      const reqs = S.reqs.split(/[\s,]+/).filter(Boolean).map(Number).filter(n => !isNaN(n) && n >= 0 && n <= S.max).slice(0, 30);
      const r = disk(reqs, S.head, S.max, S.algo, S.dir);
      const pts = [S.head, ...r.order];
      const W = 760, H = Math.max(240, pts.length * 26 + 40), padX = 30, padY = 30;
      const X = c => padX + c / S.max * (W - padX * 2), Y = i => padY + i * ((H - padY * 2) / Math.max(1, pts.length - 1));
      const grid = [0, 50, 100, 150, S.max].map(c => `<line x1="${X(c)}" y1="${padY - 14}" x2="${X(c)}" y2="${H - 10}" stroke="var(--line)"/><text x="${X(c)}" y="${padY - 18}" text-anchor="middle" font-size="10" fill="var(--muted)">${c}</text>`).join('');
      const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)},${Y(i).toFixed(1)}`).join(' ');
      out.innerHTML = `<h3>${S.algo}<span class="legend">order: ${pts.join(' → ')}</span></h3>
        <svg class="disk-svg" viewBox="0 0 ${W} ${H}">${grid}
          <path d="${path}" fill="none" stroke="var(--accent-2)" stroke-width="2.2" stroke-linejoin="round" stroke-dasharray="4000" stroke-dashoffset="4000"><animate attributeName="stroke-dashoffset" from="4000" to="0" dur="1.6s" fill="freeze"/></path>
          ${pts.map((p, i) => `<circle cx="${X(p)}" cy="${Y(i)}" r="${i ? 4.5 : 6}" fill="${i ? 'var(--surface)' : 'var(--accent)'}" stroke="var(--accent)" stroke-width="2"/><text x="${X(p) + 9}" y="${Y(i) + 4}" font-size="11" fill="var(--text-2)" font-weight="600">${p}</text>`).join('')}
        </svg>
        <div class="stats"><div class="stat"><small>Total movement</small><b>${r.total}<span> cylinders</span></b></div><div class="stat"><small>Requests</small><b>${reqs.length}</b></div><div class="stat"><small>Avg seek</small><b>${reqs.length ? (r.total / reqs.length).toFixed(1) : 0}</b></div><div class="stat"><small>Disk size</small><b>0–${S.max}</b></div></div>`;
      body.querySelector('#dCmp').innerHTML = `<tbody>${algos.map(a => `<tr><td>${a}</td><td>${disk(reqs, S.head, S.max, a, S.dir).total}</td></tr>`).join('')}</tbody>`;
    };
    body.querySelector('#dReq').oninput = e => { S.reqs = e.target.value; run(); };
    body.querySelector('#dHead').oninput = e => { S.head = Math.max(0, Math.min(S.max, +e.target.value || 0)); run(); };
    body.querySelectorAll('#dDir button').forEach(b => b.onclick = () => { S.dir = b.dataset.d; body.querySelectorAll('#dDir button').forEach(x => x.classList.toggle('on', x === b)); run(); });
    body.querySelectorAll('#dAlgo button').forEach(b => b.onclick = () => { S.algo = b.dataset.a; body.querySelectorAll('#dAlgo button').forEach(x => x.classList.toggle('on', x === b)); run(); });
    run();
  }

  /* =====================================================
     EXERCISES PAGE
     ===================================================== */
  const EX = { mod: 'foundations', answers: {} };
  function renderExercises(el, sub) {
    if (sub && QUIZ[sub]) EX.mod = sub;
    const best = store.get('quiz', {});
    const qs = QUIZ[EX.mod]; const mod = COURSE.modules.find(m => m.id === EX.mod);
    const ans = EX.answers[EX.mod] || (EX.answers[EX.mod] = {});
    const answered = Object.keys(ans).length, correct = Object.entries(ans).filter(([i, a]) => qs[i].a === a).length;
    const pct = answered ? correct / qs.length : 0;
    el.innerHTML = `<div class="page"><div class="page-head"><div><h1>Exercises</h1><p>Check your understanding, one module at a time. Answers are explained as you go and your best score is saved.</p></div></div>
      <div class="ex-grid">
        <div class="card ex-mods">${COURSE.modules.map(m => `<button data-m="${m.id}" class="${m.id === EX.mod ? 'on' : ''}">${ico(m.icon)}${m.n}. ${esc(m.name)}<small>${best[m.id] != null ? best[m.id] + '/' + QUIZ[m.id].length : QUIZ[m.id].length + ' Q'}</small></button>`).join('')}</div>
        <div>
          <div class="card score">
            <svg class="ring" viewBox="0 0 54 54"><circle cx="27" cy="27" r="23" fill="none" stroke="var(--line)" stroke-width="5"/><circle cx="27" cy="27" r="23" fill="none" stroke="var(--accent-2)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(pct * 144.5).toFixed(1)} 200" transform="rotate(-90 27 27)"/><text x="27" y="31" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text)">${correct}/${qs.length}</text></svg>
            <div><h3>${mod.n}. ${esc(mod.name)}</h3><p>${answered < qs.length ? `${answered} of ${qs.length} answered` : correct === qs.length ? 'Perfect score. Nicely done!' : 'Finished. Review the explanations, then try again.'}${best[mod.id] != null ? ` · best ${best[mod.id]}/${qs.length}` : ''}</p></div>
            <a class="btn ghost sm" href="#/tutorials/${mod.lessons[0].id}" style="margin-left:auto">Review lessons</a>
            <button class="btn soft sm" id="exReset">Reset</button>
          </div>
          ${qs.map((q, i) => {
            const a = ans[i];
            return `<div class="card q"><div class="q-top"><span>Question ${i + 1} of ${qs.length}</span>${a != null ? `<span style="color:${a === q.a ? '#5E9A5B' : 'var(--accent-ink)'};font-weight:600">${a === q.a ? 'Correct' : 'Not quite'}</span>` : ''}</div>
              <h3>${md(q.q)}</h3>
              <div class="opts">${q.o.map((o, j) => `<button class="opt ${a != null && j === q.a ? 'right' : ''} ${a === j && j !== q.a ? 'wrong' : ''}" data-q="${i}" data-o="${j}" ${a != null ? 'disabled' : ''}><b>${'ABCD'[j]}</b><span>${md(o)}</span></button>`).join('')}</div>
              ${a != null ? `<div class="why"><b>Why:</b> ${md(q.w)}</div>` : ''}</div>`;
          }).join('')}
        </div></div></div>`;
    el.querySelectorAll('.ex-mods button').forEach(b => b.onclick = () => { location.hash = '#/exercises/' + b.dataset.m; });
    el.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      ans[+b.dataset.q] = +b.dataset.o;
      if (Object.keys(ans).length === qs.length) {
        const c = Object.entries(ans).filter(([i, a]) => qs[i].a === a).length;
        const bst = store.get('quiz', {}); bst[EX.mod] = Math.max(bst[EX.mod] || 0, c); store.set('quiz', bst);
      }
      const y = el.scrollTop; renderExercises(el); el.scrollTop = y;
    });
    el.querySelector('#exReset').onclick = () => { EX.answers[EX.mod] = {}; renderExercises(el); };
  }

  /* =====================================================
     REFERENCE PAGE
     ===================================================== */
  const RF = { q: '', mod: 'all' };
  function renderReference(el) {
    el.innerHTML = `<div class="page"><div class="page-head"><div><h1>Reference</h1><p>Every key term from the course, plus the system calls and formulas you will reach for most.</p></div></div>
      <div class="ref-tools"><input class="input" id="rfQ" placeholder="Filter terms..." value="${esc(RF.q)}">
        <div class="seg" id="rfMods"><button data-m="all" class="${RF.mod === 'all' ? 'on' : ''}">All</button>${COURSE.modules.map(m => `<button data-m="${m.id}" class="${RF.mod === m.id ? 'on' : ''}">${m.n}</button>`).join('')}</div></div>
      <div class="ref-grid" id="rfGrid"></div>
      <div class="ref-section"><h2>System calls cheat sheet</h2><div class="card"><table class="cheat"><thead><tr><th>Call</th><th>What it does</th><th>Area</th></tr></thead><tbody>${SYSCALLS.map(s => `<tr><td>${esc(s[0])}</td><td>${esc(s[1])}</td><td>${esc(s[2])}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="ref-section"><h2>Formulas</h2><div class="card"><table class="cheat"><thead><tr><th>Quantity</th><th>Formula</th></tr></thead><tbody>${FORMULAS.map(f => `<tr><td style="font-family:var(--font);color:var(--text);font-weight:600">${esc(f[0])}</td><td style="font-family:var(--mono)">${esc(f[1])}</td></tr>`).join('')}</tbody></table></div></div>
    </div>`;
    const grid = el.querySelector('#rfGrid');
    const draw = () => {
      const q = RF.q.toLowerCase();
      const items = GLOSSARY.filter(g => (RF.mod === 'all' || g[1] === RF.mod) && (!q || (g[0] + ' ' + g[2]).toLowerCase().includes(q)));
      grid.innerHTML = items.length ? items.map(g => { const m = COURSE.modules.find(x => x.id === g[1]); const l = COURSE.byId[g[3]]; return `<div class="card term" id="term-${g[0].replace(/\W+/g, '-').toLowerCase()}"><h4>${esc(g[0])}<small>${esc(m.name)}</small></h4><p>${esc(g[2])}</p>${l ? `<a href="#/tutorials/${l.id}">Open lesson: ${esc(l.title)} →</a>` : ''}</div>`; }).join('') : '<div class="empty">No terms match.</div>';
    };
    el.querySelector('#rfQ').oninput = e => { RF.q = e.target.value; draw(); };
    el.querySelectorAll('#rfMods button').forEach(b => b.onclick = () => { RF.mod = b.dataset.m; el.querySelectorAll('#rfMods button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
    draw();
  }

  window.Pages = { renderPlayground, renderExercises, renderReference, schedule, replace, disk };
})();
