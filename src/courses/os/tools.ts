/* =========================================================
   OS Playground tools. Each tool renders into an element and
   uses the same pure simulators as the 3D lessons and tests.
   ========================================================= */
import { esc } from '@/core/dom';
import { schedule, type Proc, type SchedAlgo } from '@/sims/scheduling';
import { replace, PAGE_NAMES, type PageAlgo } from '@/sims/paging';
import { disk, DISK_ALGOS, type DiskAlgo } from '@/sims/disk';

const COL = ['#8CC9C0', '#F2C46D', '#9DB3C9', '#8DBF8A', '#D9B8E0', '#C9D49A', '#E8B4A0', '#A9C9C6'];
const q = <T extends HTMLElement = HTMLElement>(root: ParentNode, s: string) => root.querySelector(s) as T;
const seg = (id: string, items: [string, string][], on: string) =>
  `<div class="seg" id="${id}">${items.map(([v, l]) => `<button type="button" data-v="${v}" class="${v === on ? 'on' : ''}">${l}</button>`).join('')}</div>`;
function bindSeg(root: ParentNode, id: string, fn: (v: string) => void) {
  root.querySelectorAll<HTMLButtonElement>(`#${id} button`).forEach(b => b.onclick = () => {
    root.querySelectorAll(`#${id} button`).forEach(x => x.classList.toggle('on', x === b));
    fn(b.dataset.v!);
  });
}
const nums = (s: string) => s.split(/[\s,]+/).filter(Boolean).map(Number).filter(n => Number.isFinite(n));

/* ---------------- CPU scheduler ---------------- */
const CPU = {
  algo: 'RR' as SchedAlgo, q: 2,
  procs: [{ pid: 'P1', arrival: 0, burst: 5, prio: 3 }, { pid: 'P2', arrival: 1, burst: 3, prio: 1 }, { pid: 'P3', arrival: 2, burst: 8, prio: 4 }, { pid: 'P4', arrival: 3, burst: 6, prio: 2 }] as Proc[]
};
export function cpuTool(body: HTMLElement) {
  const S = CPU;
  const algos: [SchedAlgo, string][] = [['FCFS', 'FCFS'], ['SJF', 'SJF'], ['SRTF', 'SRTF'], ['PRIO', 'Priority'], ['PRIO-P', 'Priority (pre.)'], ['RR', 'Round Robin']];
  body.innerHTML = `<div class="pg-grid">
    <div class="card pg-side">
      <h3>Processes <span class="legend">lower priority number = higher</span></h3>
      <table class="ptable"><thead><tr><th>PID</th><th>Arrival</th><th>Burst</th><th>Prio</th><th></th></tr></thead><tbody id="ptb"></tbody></table>
      <div class="row-btns"><button type="button" class="btn soft sm" id="addP">+ Add process</button><button type="button" class="btn ghost sm" id="randP">Randomise</button></div>
      <div style="height:14px"></div>
      <div class="field"><label>Algorithm</label>${seg('algoSeg', algos, S.algo)}</div>
      <div class="field" id="qField" ${S.algo === 'RR' ? '' : 'hidden'}><label>Time quantum: <b id="qv">${S.q}</b></label><input type="range" min="1" max="8" value="${S.q}" id="qIn"></div>
      <button type="button" class="btn primary" id="runP" style="width:100%">Run simulation</button>
      <p class="note">Ties are broken by arrival time, then by order in the table.</p>
    </div>
    <div class="card pg-main" id="cpuOut"></div>
  </div>`;
  const tb = q(body, '#ptb'), out = q(body, '#cpuOut');
  const renum = () => S.procs.forEach((p, i) => p.pid = 'P' + (i + 1));
  const drawRows = () => {
    tb.innerHTML = S.procs.map((p, i) => `<tr><td><span class="pid" style="background:${COL[i % COL.length]}">${esc(p.pid)}</span></td>
      ${(['arrival', 'burst', 'prio'] as const).map(k => `<td><input class="input" type="number" min="${k === 'burst' ? 1 : 0}" max="99" value="${p[k]}" data-i="${i}" data-k="${k}"></td>`).join('')}
      <td><button type="button" class="rm" data-rm="${i}" title="Remove">×</button></td></tr>`).join('');
    tb.querySelectorAll<HTMLInputElement>('input').forEach(inp => inp.oninput = () => {
      const v = Math.max(+inp.min, Math.min(99, parseInt(inp.value) || 0));
      (S.procs[+inp.dataset.i!] as any)[inp.dataset.k!] = v; run();
    });
    tb.querySelectorAll<HTMLButtonElement>('[data-rm]').forEach(b => b.onclick = () => { if (S.procs.length > 1) { S.procs.splice(+b.dataset.rm!, 1); renum(); drawRows(); run(); } });
  };
  q(body, '#addP').onclick = () => { if (S.procs.length >= 8) return; S.procs.push({ pid: '', arrival: Math.floor(Math.random() * 8), burst: 1 + Math.floor(Math.random() * 8), prio: 1 + Math.floor(Math.random() * 5) }); renum(); drawRows(); run(); };
  q(body, '#randP').onclick = () => { S.procs = Array.from({ length: 3 + Math.floor(Math.random() * 3) }, () => ({ pid: '', arrival: Math.floor(Math.random() * 7), burst: 1 + Math.floor(Math.random() * 9), prio: 1 + Math.floor(Math.random() * 5) })); renum(); drawRows(); run(); };
  bindSeg(body, 'algoSeg', v => { S.algo = v as SchedAlgo; q(body, '#qField').hidden = S.algo !== 'RR'; run(); });
  q<HTMLInputElement>(body, '#qIn').oninput = e => { S.q = +(e.target as HTMLInputElement).value; q(body, '#qv').textContent = String(S.q); run(); };
  q(body, '#runP').onclick = () => run();

  function run() {
    const r = schedule(S.procs, S.algo, S.q);
    const colOf = (pid: string) => COL[S.procs.findIndex(p => p.pid === pid) % COL.length];
    const name = { FCFS: 'First-Come, First-Served', SJF: 'Shortest Job First', SRTF: 'Shortest Remaining Time First', PRIO: 'Priority (non-preemptive)', 'PRIO-P': 'Priority (preemptive)', RR: `Round Robin · q = ${S.q}` }[S.algo];
    const ticks: number[] = []; const st = r.end > 30 ? 5 : r.end > 15 ? 2 : 1;
    for (let t = 0; t <= r.end; t += st) ticks.push(t);
    out.innerHTML = `<h3>${name}<span class="legend">${r.segs.filter(s => s.pid !== 'idle').length} slices · ${r.switches} switches</span></h3>
      <div class="gantt"><div class="gantt-row">${r.segs.map(s => `<div class="${s.pid === 'idle' ? 'idle' : ''}" style="flex:${s.end - s.start};${s.pid === 'idle' ? '' : `background:${colOf(s.pid)}`}" title="${s.pid} ${s.start}–${s.end}">${r.end < 60 ? (s.pid === 'idle' ? 'idle' : s.pid) : ''}</div>`).join('')}</div>
      <div class="gantt-axis">${ticks.map(t => `<span style="left:${t / (r.end || 1) * 100}%">${t}</span>`).join('')}</div></div>
      <div class="stats">
        <div class="stat"><small>Avg waiting</small><b>${r.avg.wait.toFixed(2)}<span> units</span></b></div>
        <div class="stat"><small>Avg turnaround</small><b>${r.avg.tat.toFixed(2)}<span> units</span></b></div>
        <div class="stat"><small>Avg response</small><b>${r.avg.resp.toFixed(2)}<span> units</span></b></div>
        <div class="stat"><small>CPU utilisation</small><b>${(r.util * 100).toFixed(0)}<span>%</span></b></div>
      </div>
      <table class="rtable"><thead><tr><th>Process</th><th>Arrival</th><th>Burst</th><th>Priority</th><th>Completion</th><th>Turnaround</th><th>Waiting</th><th>Response</th></tr></thead>
      <tbody>${r.rows.map(x => `<tr><td><span class="pid sm" style="background:${colOf(x.pid)}">${x.pid}</span></td><td>${x.arrival}</td><td>${x.burst}</td><td>${x.prio}</td><td>${x.done}</td><td>${x.tat}</td><td>${x.wait}</td><td>${x.resp}</td></tr>`).join('')}</tbody></table>
      <p class="note">Turnaround = completion − arrival · Waiting = turnaround − burst · Response = first run − arrival.</p>`;
    out.querySelectorAll('.gantt-row div').forEach((c, i) => setTimeout(() => c.classList.add('in'), 40 + i * 60));
  }
  drawRows(); run();
}

/* ---------------- Page replacement ---------------- */
const PG = { refs: '7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1', frames: 3, algo: 'LRU' as PageAlgo };
export function pageTool(body: HTMLElement) {
  const S = PG;
  const algos: [PageAlgo, string][] = [['FIFO', 'FIFO'], ['LRU', 'LRU'], ['OPT', 'Optimal'], ['CLOCK', 'Clock']];
  body.innerHTML = `<div class="pg-grid">
    <div class="card pg-side">
      <h3>Inputs</h3>
      <div class="field"><label>Reference string (page numbers)</label><input class="input" id="refs" value="${esc(S.refs)}"></div>
      <div class="field"><label>Frames: <b id="fv">${S.frames}</b></label><input type="range" min="1" max="7" value="${S.frames}" id="fIn"></div>
      <div class="field"><label>Algorithm</label>${seg('paSeg', algos, S.algo)}</div>
      <div class="row-btns"><button type="button" class="btn ghost sm" id="rndRefs">Random string</button><button type="button" class="btn ghost sm" id="belady">Belady example</button></div>
      <h3 style="margin-top:18px">All algorithms</h3>
      <table class="rtable" id="cmp"></table>
    </div>
    <div class="card pg-main" id="pgOut"></div></div>`;
  const out = q(body, '#pgOut');
  const run = () => {
    const refs = nums(S.refs).slice(0, 40);
    if (!refs.length) { out.innerHTML = '<div class="empty">Enter some page numbers.</div>'; return; }
    const r = replace(refs, S.frames, S.algo);
    out.innerHTML = `<h3>${PAGE_NAMES[S.algo]}<span class="legend"><span><i style="background:var(--accent-soft)"></i>page fault</span><span><i style="background:var(--ok-soft)"></i>hit</span></span></h3>
      <div class="frames"><div class="frames-grid">${r.cols.map(c => `<div class="fcol"><div class="fcell ref">${c.pg}</div>${Array.from({ length: S.frames }, (_, k) => { const v = c.frames[k]; const cls = v === undefined ? '' : v === c.pg ? (c.hit ? 'hit' : 'new') : ''; return `<div class="fcell ${cls}">${v ?? ''}</div>`; }).join('')}<div class="fcell res ${c.hit ? '' : 'f'}">${c.hit ? 'hit' : 'F'}</div></div>`).join('')}</div></div>
      <div class="stats">
        <div class="stat"><small>Page faults</small><b>${r.faults}</b></div>
        <div class="stat"><small>Hits</small><b>${r.hits}</b></div>
        <div class="stat"><small>Fault rate</small><b>${(r.faults / refs.length * 100).toFixed(0)}<span>%</span></b></div>
        <div class="stat"><small>References</small><b>${refs.length}</b></div>
      </div>
      <p class="note">Each column is one memory reference. Highlighted cells show where the referenced page sits after the access.</p>`;
    const fs = [S.frames - 1, S.frames, S.frames + 1].filter(f => f > 0);
    q(body, '#cmp').innerHTML = `<thead><tr><th>Algorithm</th>${fs.map(f => `<th>${f} frames</th>`).join('')}</tr></thead><tbody>${algos.map(a => `<tr><td>${a[1]}</td>${fs.map(f => `<td>${replace(refs, f, a[0]).faults}</td>`).join('')}</tr>`).join('')}</tbody>`;
  };
  q<HTMLInputElement>(body, '#refs').oninput = e => { S.refs = (e.target as HTMLInputElement).value; run(); };
  q<HTMLInputElement>(body, '#fIn').oninput = e => { S.frames = +(e.target as HTMLInputElement).value; q(body, '#fv').textContent = String(S.frames); run(); };
  bindSeg(body, 'paSeg', v => { S.algo = v as PageAlgo; run(); });
  q(body, '#rndRefs').onclick = () => { S.refs = Array.from({ length: 18 }, () => Math.floor(Math.random() * 8)).join(' '); q<HTMLInputElement>(body, '#refs').value = S.refs; run(); };
  q(body, '#belady').onclick = () => { S.refs = '1 2 3 4 1 2 5 1 2 3 4 5'; S.algo = 'FIFO'; S.frames = 3; pageTool(body); };
  run();
}

/* ---------------- Disk scheduling ---------------- */
const DK = { reqs: '98 183 37 122 14 124 65 67', head: 53, max: 199, algo: 'SCAN' as DiskAlgo, dir: 'down' as 'up' | 'down' };
export function diskTool(body: HTMLElement) {
  const S = DK;
  body.innerHTML = `<div class="pg-grid">
    <div class="card pg-side">
      <h3>Inputs</h3>
      <div class="field"><label>Request queue (cylinders)</label><input class="input" id="dReq" value="${esc(S.reqs)}"></div>
      <div class="field"><label>Head starts at</label><input class="input" type="number" id="dHead" min="0" max="${S.max}" value="${S.head}"></div>
      <div class="field"><label>Direction (SCAN / LOOK)</label>${seg('dDir', [['down', 'Toward 0'], ['up', `Toward ${S.max}`]], S.dir)}</div>
      <div class="field"><label>Algorithm</label>${seg('dAlgo', DISK_ALGOS.map(a => [a, a]), S.algo)}</div>
      <h3 style="margin-top:18px">Total head movement</h3>
      <table class="rtable" id="dCmp"></table>
    </div>
    <div class="card pg-main" id="dOut"></div></div>`;
  const out = q(body, '#dOut');
  const run = () => {
    const reqs = nums(S.reqs).filter(n => n >= 0 && n <= S.max).slice(0, 30);
    const r = disk(reqs, S.head, S.max, S.algo, S.dir);
    const pts = [S.head, ...r.order];
    const W = 760, H = Math.max(240, pts.length * 26 + 40), padX = 30, padY = 30;
    const X = (c: number) => padX + c / S.max * (W - padX * 2), Y = (i: number) => padY + i * ((H - padY * 2) / Math.max(1, pts.length - 1));
    const grid = [0, 50, 100, 150, S.max].map(c => `<line x1="${X(c)}" y1="${padY - 14}" x2="${X(c)}" y2="${H - 10}" stroke="var(--line)"/><text x="${X(c)}" y="${padY - 18}" text-anchor="middle" font-size="10" fill="var(--muted)">${c}</text>`).join('');
    const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)},${Y(i).toFixed(1)}`).join(' ');
    out.innerHTML = `<h3>${S.algo}<span class="legend">order: ${pts.join(' → ')}</span></h3>
      <svg class="disk-svg" viewBox="0 0 ${W} ${H}">${grid}
        <path d="${path}" fill="none" stroke="var(--accent-2)" stroke-width="2.2" stroke-linejoin="round" stroke-dasharray="4000" stroke-dashoffset="4000"><animate attributeName="stroke-dashoffset" from="4000" to="0" dur="1.6s" fill="freeze"/></path>
        ${pts.map((p, i) => `<circle cx="${X(p)}" cy="${Y(i)}" r="${i ? 4.5 : 6}" fill="${i ? 'var(--surface)' : 'var(--accent)'}" stroke="var(--accent)" stroke-width="2"/><text x="${X(p) + 9}" y="${Y(i) + 4}" font-size="11" fill="var(--text-2)" font-weight="600">${p}</text>`).join('')}
      </svg>
      <div class="stats"><div class="stat"><small>Total movement</small><b>${r.total}<span> cylinders</span></b></div><div class="stat"><small>Requests</small><b>${reqs.length}</b></div><div class="stat"><small>Avg seek</small><b>${reqs.length ? (r.total / reqs.length).toFixed(1) : 0}</b></div><div class="stat"><small>Disk size</small><b>0–${S.max}</b></div></div>`;
    q(body, '#dCmp').innerHTML = `<tbody>${DISK_ALGOS.map(a => `<tr class="${a === S.algo ? 'hl' : ''}"><td>${a}</td><td>${disk(reqs, S.head, S.max, a, S.dir).total}</td></tr>`).join('')}</tbody>`;
  };
  q<HTMLInputElement>(body, '#dReq').oninput = e => { S.reqs = (e.target as HTMLInputElement).value; run(); };
  q<HTMLInputElement>(body, '#dHead').oninput = e => { S.head = Math.max(0, Math.min(S.max, +(e.target as HTMLInputElement).value || 0)); run(); };
  bindSeg(body, 'dDir', v => { S.dir = v as 'up' | 'down'; run(); });
  bindSeg(body, 'dAlgo', v => { S.algo = v as DiskAlgo; run(); });
  run();
}
