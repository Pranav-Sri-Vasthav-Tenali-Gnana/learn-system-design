// Guided projects: long (40–60 step) end-to-end HLD and LLD builds. Each project opens with a problem,
// then walks phase by phase from zero knowledge to a complete design. Teaching steps explain and animate;
// task steps ask the learner to try first (auto-checked: choice, numbers, ordering, design board, Python tests;
// or self-checked: write it, then compare), point to lessons anywhere in the learning hub, then unlock a
// hint after a failed try and the answer after the hint. Solving a task draws its solution on the diagram.
import { PROJECTS } from './projects/index.js';
import { Scene } from './scene.js';
import { byId } from './course.js';
import { HUB } from './hub.js';
import { RES } from './resources.js';
import { startProjectTask, registerChallenge, sceneToBoard } from './board.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let md = esc, hl = esc;

/* ---------- content + progress ---------- */
const cache = {};
export async function loadProject(id) {
  const meta = PROJECTS.find(p => p.id === id); if (!meta) return null;
  if (!(id in cache)) { try { cache[id] = (await import(`./projects/${id}.js`)).default; } catch (e) { console.warn('project missing', id, e); cache[id] = null; } }
  return cache[id] ? { ...meta, ...cache[id] } : { ...meta, stub: true };
}
const pkey = id => 'fanout:proj:' + id;
const prog = id => { try { return JSON.parse(localStorage.getItem(pkey(id))) || { at: 0, t: {} }; } catch { return { at: 0, t: {} }; } };
const saveProg = (id, p) => localStorage.setItem(pkey(id), JSON.stringify(p));
const tstate = (p, i) => (p.t[i] = p.t[i] || { tries: 0 });
const passed = (P, p, i) => { const s = p.t[i]; return !!(s && (s.ok || s.ans)); };
export function projectStats(P) {
  const p = prog(P.id), tasks = (P.steps || []).map((s, i) => s.task ? i : -1).filter(i => i >= 0);
  return { tasks: tasks.length, solved: tasks.filter(i => p.t[i]?.ok).length, revealed: tasks.filter(i => p.t[i]?.ans && !p.t[i]?.ok).length, at: p.at, done: !!p.done };
}

/* ---------- diagram state: base changes, plus each task's solution once solved (always for past steps) ---------- */
function apply(st, s) {
  if (s.show) st.show = s.show;
  if (s.add) st.show = [...new Set([...st.show, ...s.add])];
  if (s.hide) st.show = st.show.filter(x => !s.hide.includes(x));
  if (s.o) { st.n = { ...st.n }; for (const k in s.o) st.n[k] = s.o[k] === null ? {} : { ...(st.n[k] || {}), ...s.o[k] }; }
  if (s.f) st.f = s.f;
  if (s.fa) st.f = [...st.f, ...s.fa];
  if (s.m) st.m = s.m;
}
function stateAt(P, idx, p, withSol = true) {
  const st = { show: Object.keys(P.nodes || {}), n: {}, f: [], m: [] };
  for (let i = 0; i <= idx; i++) {
    const s = P.steps[i];
    apply(st, s);
    if (s.task?.sol && (i < idx || (withSol && passed(P, p, i)))) apply(st, s.task.sol);
  }
  return st;
}

/* ---------- learning links: hub courses first, then this course, then outside resources ---------- */
const RESN = Object.fromEntries(RES.map(r => [r[0], r]));
function linkHTML(l) {
  const [k] = l;
  if (k === 'h') { const c = HUB[l[1]], t = c?.ls[l[2]]; return c && t ? `<li><a href="${c.url}#/${l[2]}/1" target="_blank" rel="noopener"><b>${esc(t)}</b><small>${esc(c.name)} ↗</small></a></li>` : ''; }
  if (k === 'f') { const L = byId[l[1]]; return L ? `<li><a href="#/${l[1]}/1" target="_blank"><b>${esc(L.t)}</b><small>Fanout · ${esc(L.m.t)}</small></a></li>` : ''; }
  if (k === 'r') { const r = RESN[l[1]]; return r ? `<li><a href="${esc(r[4])}" target="_blank" rel="noopener"><b>${esc(r[3])}</b><small>Article · ${esc(r[1])} ↗</small></a></li><li><a href="${esc(r[6])}" target="_blank" rel="noopener"><b>${esc(r[5])}</b><small>Video · ${esc(r[1])} ↗</small></a></li>` : ''; }
  if (k === 'x') return `<li><a href="${esc(l[2])}" target="_blank" rel="noopener"><b>${esc(l[1])}</b><small>${esc(l[3] || 'Outside resource')} ↗</small></a></li>`;
  return '';
}
const ORDER = { h: 0, f: 1, r: 2, x: 3 };
const learnHTML = list => list?.length ? `<div class="pj-learn"><small>📚 LEARN THIS FIRST</small><ul>${[...list].sort((a, b) => ORDER[a[0]] - ORDER[b[0]]).map(linkHTML).join('')}</ul></div>` : '';

/* ---------- task checking ---------- */
const evalCalc = c => Function(`"use strict";return (${c})`)();
const near = (v, want, tol) => want === 0 ? Math.abs(v) <= tol : Math.abs(v - want) / Math.abs(want) <= tol;
function seeded(n, seed) { const a = [...Array(n).keys()]; let x = seed || 1; for (let i = n - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; const j = Math.floor(x / 233280 * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } if (a.every((v, i) => v === i) && n > 1) [a[0], a[1]] = [a[1], a[0]]; return a; }
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/* ---------- catalogue ---------- */
function renderCatalogue(view) {
  const card = P => {
    const s = cache[P.id] ? projectStats({ ...P, ...cache[P.id] }) : null;
    return `<a class="card pj-card" href="#/projects/${P.id}/1" style="--pc:${P.c}">
      <div class="hd"><span class="pj-kind ${P.kind}">${P.kind}</span><span class="badge">${P.ready && cache[P.id] ? `${cache[P.id].steps.length} steps · ${cache[P.id].steps.filter(x => x.task).length} tasks` : 'coming soon'}</span></div>
      <h3>${esc(P.t)}</h3><p>${esc(P.d)}</p><p class="pj-covers">${esc(P.covers || '')}</p>
      ${s ? `<div class="bar"><i style="width:${s.tasks ? (s.solved + s.revealed) / s.tasks * 100 : 0}%"></i></div>` : ''}</a>`;
  };
  view.innerHTML = `<div class="page">
    <div class="crumb">GUIDED PROJECTS · ${PROJECTS.filter(p => p.kind === 'HLD').length} HLD · ${PROJECTS.filter(p => p.kind === 'LLD').length} LLD</div>
    <h1 style="font-size:32px;margin:6px 0">Build it end to end, one decision at a time.</h1>
    <p class="note" style="max-width:820px">Each project starts from a real problem and assumes you know nothing yet. It moves phase by phase (requirements, estimates, API, data model, architecture, deep dives, failures, wrap-up for HLD; requirements, entities, classes, patterns, code, concurrency, tests and extensions for LLD), and at every decision it is <b>your turn first</b>: read the linked lessons (from this learning hub first, outside resources when the hub has none), try, get checked, take a hint if you are stuck, and only then see the answer. The diagram grows with your design.</p>
    ${['HLD', 'LLD'].map(k => `<div class="section-title">${k === 'HLD' ? 'HIGH-LEVEL DESIGN · SYSTEMS' : 'LOW-LEVEL DESIGN · OBJECT MODELS & CODE'}</div>
      <div class="grid">${PROJECTS.filter(p => p.kind === k).map(card).join('')}</div>`).join('')}</div>`;
}

function renderProjSide(side, cur) {
  side.innerHTML = `<div class="side-head">Guided projects <small>${PROJECTS.length}</small></div>` +
    ['HLD', 'LLD'].map(k => `<div class="grp">${k}</div><div class="mod open"><ul>${PROJECTS.filter(p => p.kind === k).map(p => {
      const st = prog(p.id);
      return `<li><a href="#/projects/${p.id}/${(st.at || 0) + 1}" class="${p.id === cur ? 'on' : ''}"><span class="ck ${st.done ? 'done' : ''}"></span>${esc(p.t)}${p.ready ? '' : ' <small class="soon">soon</small>'}</a></li>`;
    }).join('')}</ul></div>`).join('') +
    `<div class="progress-card"><div class="row"><span>LESSONS</span><a href="#/" style="color:var(--acc)">Course →</a></div></div>`;
}

/* ---------- player ---------- */
let P = null, idx = 0, scene = null, active = false;

function shell() {
  const phases = []; P.steps.forEach((s, i) => { if (!phases.length || phases[phases.length - 1].ph !== s.ph) phases.push({ ph: s.ph, from: i, to: i }); else phases[phases.length - 1].to = i; });
  return `<div class="lesson pj">
    <div class="lesson-main">
      <div class="lhead"><div><div class="crumb">GUIDED PROJECT · ${P.kind} · ${esc(P.lv || '')}</div><h1>${esc(P.t)}</h1><p>${esc(P.d)}</p></div>
        <div class="lhr"><div class="badges"><span class="badge">⏱ ${P.min || 180} min</span><span class="badge lv">${P.kind}</span><span class="badge st">${P.steps.length} steps · ${P.steps.filter(s => s.task).length} tasks</span></div>${P.ref ? `<div class="ref">📖 ${esc(P.ref)}</div>` : ''}</div></div>
      <details class="card pj-brief" ${idx < 3 ? 'open' : ''}><summary>THE PROBLEM</summary>${md(P.brief)}</details>
      <div class="card stage" id="stage">
        <div class="stage-top"><div class="metrics" id="metrics"></div>
          <div class="stage-ctl"><button class="btn" id="boardBtn" title="Copy the design so far onto the Design Board">⧉ Open on board</button><button class="btn" id="replayBtn">↻ Replay</button></div></div>
        <div class="svgwrap"><svg id="svg"></svg></div>
        <div class="legend"><span><i style="background:var(--acc)"></i>sync request / data</span><span><i style="background:var(--acc2)"></i>async / event</span><span><i style="background:var(--warn)"></i>hot path / busy</span><span><i style="background:var(--bad)"></i>failure</span><span><i style="background:var(--line2)"></i>dependency / UML</span></div>
      </div>
      <div class="card timeline"><div class="tl-head"><span>PHASES</span><span id="tlCount"></span></div>
        <div class="pj-phases">${phases.map(ph => `<div class="pj-ph"><div class="pj-ph-t">${esc(ph.ph)}</div><div class="tl">${P.steps.slice(ph.from, ph.to + 1).map((s, k) => `<button data-i="${ph.from + k}" title="${esc(s.n)}"><span class="n">${ph.from + k + 1}</span><span class="t">${s.task ? '✎ ' : ''}${esc(s.n)}</span></button>`).join('')}</div></div>`).join('')}</div></div>
    </div>
    <div class="rcol"><div class="card step" id="stepPanel"></div><div id="taskPanel"></div></div></div>`;
}

function renderStep(instantPrev = false) {
  const p = prog(P.id), s = P.steps[idx], st = stateAt(P, idx, p);
  p.at = idx; if (idx === P.steps.length - 1) p.done = true; saveProg(P.id, p);
  const sc = scene;
  if (instantPrev && idx > 0) sc.render(P.nodes, stateAt(P, idx - 1, p), true);
  requestAnimationFrame(() => { if (sc === scene) sc.render(P.nodes, st); });
  $('#metrics').innerHTML = (P.met || []).map((lab, k) => { let v = st.m[k] ?? '–', cls = ''; if (String(v)[0] === '!') { cls = 'bad'; v = v.slice(1); } else if (String(v)[0] === '+') { cls = 'good'; v = v.slice(1); } return `<div class="metric ${cls}"><small>${esc(lab)}</small><b>${esc(v)}</b></div>`; }).join('');
  document.querySelectorAll('.pj-phases .tl button').forEach(b => { const k = +b.dataset.i; const t = P.steps[k]?.task; b.className = (k < idx ? 'past' : k === idx ? 'cur' : '') + (t ? (p.t[k]?.ok ? ' solved' : p.t[k]?.ans ? ' revealed' : ' task') : ''); });
  $('#tlCount').textContent = `Step ${idx + 1} of ${P.steps.length}`;
  const callIco = { key: '✦', warn: '!', tip: '✓' }, callName = { key: 'KEY IDEA', warn: 'WATCH OUT', tip: 'GOOD TO KNOW' };
  const next = P.steps[idx + 1], ni = PROJECTS.findIndex(x => x.id === P.id), nextP = PROJECTS.slice(ni + 1).find(x => x.ready);
  $('#stepPanel').innerHTML = `
    <div class="step-top"><span>STEP ${idx + 1} / ${P.steps.length} · ${esc(s.ph)}</span><span class="tag ${s.task ? 'TASK' : s.tag || 'CONCEPT'}">${s.task ? 'YOUR TURN' : s.tag || 'CONCEPT'}</span></div>
    <h2>${md(s.h)}</h2>
    ${(s.p || []).filter(Boolean).map(x => `<p>${md(x)}</p>`).join('')}
    ${s.table ? `<table class="rtable"><tr>${s.table[0].map(h => `<th>${md(h)}</th>`).join('')}</tr>${s.table.slice(1).map(r => `<tr>${r.map(c => `<td>${md(c)}</td>`).join('')}</tr>`).join('')}</table>` : ''}
    ${s.code ? `<div class="codeview pj-code"><h4>${esc(s.code.title || 'PYTHON')}</h4><pre>${hl(s.code.src, s.code.title || 'PYTHON')}</pre></div>` : ''}
    ${s.c ? `<div class="callout ${s.c[0]}"><span class="ci">${callIco[s.c[0]]}</span><div><small>${callName[s.c[0]]}</small>${md(s.c[1])}</div></div>` : ''}
    ${!s.task && s.learn ? learnHTML(s.learn) : ''}
    <div class="step-nav"><button class="btn" id="backBtn" ${idx === 0 ? 'disabled' : ''}>← Back</button>
      <button class="btn primary" id="nextBtn">${next ? `Next: ${esc(next.n)}` : nextP ? `Next project: ${esc(nextP.t)}` : 'All projects'} <span>→</span></button></div>
    <div class="hint">← → step${s.task ? ' · tasks: try, then 💡 hint, then 🔑 answer' : ''}</div>`;
  $('#backBtn').onclick = () => go(idx - 1);
  $('#nextBtn').onclick = () => next ? go(idx + 1) : (location.hash = nextP ? `#/projects/${nextP.id}/1` : '#/projects');
  renderTask();
}

function setOk(ok, msg) {
  const p = prog(P.id), t = tstate(p, idx);
  if (ok) t.ok = true; else t.tries++;
  saveProg(P.id, p);
  renderStep(); const f = $('#pjFeedback'); if (f && msg) { f.innerHTML = msg; f.className = 'pj-fb ' + (ok ? 'good' : 'bad'); }
}

function renderTask() {
  const tp = $('#taskPanel'), s = P.steps[idx], T = s.task;
  if (!T) { tp.innerHTML = ''; return; }
  const p = prog(P.id), t = tstate(p, idx);
  const attempted = t.tries > 0 || (T.k === 'text' && (t.notes || '').trim().length >= 15);
  const canHint = attempted || t.ok, canAns = (t.hint && (t.tries >= 2 || T.k === 'text' || T.k === 'board')) || t.ok;
  let body = '';
  if (T.k === 'mcq' || T.k === 'multi') {
    const ord = seeded(T.opts.length, hash(P.id + idx));
    const ansSet = new Set([].concat(T.ans)), show = t.ok || t.ans;
    body = `<div class="pj-opts ${T.k}">${ord.map(o => `<label class="pj-opt ${show ? (ansSet.has(o) ? 'right' : '') : ''}"><input type="${T.k === 'mcq' ? 'radio' : 'checkbox'}" name="pjo" value="${o}" ${(t.val || []).includes(o) ? 'checked' : ''}><span>${md(T.opts[o])}</span></label>`).join('')}</div>
      <button class="btn primary" id="pjCheck">Check</button>`;
  } else if (T.k === 'num') {
    body = `<div class="pj-num"><input type="number" step="any" id="pjNum" value="${t.val ?? ''}" placeholder="your estimate"><span>${esc(T.unit || '')}</span><button class="btn primary" id="pjCheck">Check</button></div>`;
  } else if (T.k === 'order') {
    const cur = t.val || seeded(T.items.length, hash(P.id + idx));
    body = `<ol class="pj-order" id="pjOrder">${cur.map((o, k) => `<li data-o="${o}"><span>${md(T.items[o])}</span><span class="pj-mv"><button class="btn" data-mv="-1" ${k === 0 ? 'disabled' : ''}>↑</button><button class="btn" data-mv="1" ${k === cur.length - 1 ? 'disabled' : ''}>↓</button></span></li>`).join('')}</ol>
      <button class="btn primary" id="pjCheck">Check order</button>`;
  } else if (T.k === 'board') {
    const ok = localStorage.getItem('fanout:projpass:' + P.id + ':' + idx) === '1';
    if (ok && !t.ok) { t.ok = true; saveProg(P.id, p); }
    body = `<ul class="pj-checks">${T.board.checks.map(([d]) => `<li>${esc(d)}</li>`).join('')}</ul>
      <div class="bd-btns"><button class="btn primary" id="pjBoard">✎ ${t.tries || ok ? 'Continue on' : 'Build it on'} the Design Board</button><button class="btn" id="pjCheck">I’m back: check my board</button></div>
      <p class="note">The board ticks each requirement live while you draw. ${T.board.start === 'blank' ? 'You start from a blank board.' : 'Your board starts from the design so far.'}</p>`;
  } else if (T.k === 'code') {
    body = `<textarea class="pj-editor" id="pjCode" spellcheck="false">${esc(t.code ?? T.code.starter)}</textarea>
      <div class="bd-btns"><button class="btn primary" id="pjRun">▶ Run tests</button><button class="btn" id="pjReset">Reset code</button><span class="note" id="pyStatus"></span></div>
      <pre class="pj-out" id="pjOut" hidden></pre>`;
  } else if (T.k === 'text') {
    body = `<p class="note">Write your answer, then compare it with the model answer. You grade yourself.</p>`;
  }
  const notes = `<details class="pj-notes" ${T.k === 'text' ? 'open' : ''}><summary>${T.k === 'text' ? 'Your answer' : 'Your working (saved, self-check)'}</summary><textarea id="pjNotes" rows="${T.k === 'text' ? 7 : 3}" placeholder="${T.k === 'text' ? 'Write your answer here before looking at the hint…' : 'Optional: jot your reasoning'}">${esc(t.notes || '')}</textarea></details>`;
  tp.innerHTML = `<div class="card pj-task ${t.ok ? 'solved' : t.ans ? 'revealed' : ''}">
    <div class="pj-task-h"><span>✎ YOUR TURN</span><span>${t.ok ? '✓ solved' : t.ans ? 'answer shown' : t.tries ? `${t.tries} ${t.tries > 1 ? 'tries' : 'try'}` : 'try first'}</span></div>
    <p class="pj-q">${md(T.q)}</p>
    ${learnHTML(T.learn)}
    ${body}
    ${notes}
    <div id="pjFeedback" class="pj-fb"></div>
    <div class="pj-help">
      <button class="btn" id="pjHint" ${canHint ? '' : 'disabled'} title="${canHint ? '' : 'Try once first'}">💡 ${t.hint ? 'Hint' : canHint ? 'Show hint' : 'Hint (after one try)'}</button>
      <button class="btn" id="pjAns" ${canAns ? '' : 'disabled'} title="${canAns ? '' : 'Look at the hint and try again first'}">🔑 ${t.ans || t.ok ? 'Answer' : canAns ? 'Show answer' : 'Answer (after the hint)'}</button>
      ${T.k === 'text' && t.ans && !t.ok ? '<button class="btn" id="pjSelfOk">✓ I got it</button>' : ''}
    </div>
    ${t.hint ? `<div class="callout tip pj-hint"><span class="ci">💡</span><div><small>HINT</small>${md(T.hint)}</div></div>` : ''}
    ${t.ans || t.ok ? `<div class="pj-answer"><small>ANSWER</small>${md(T.answer)}${T.k === 'code' ? `<pre>${hl(T.code.solution, 'PYTHON')}</pre><button class="btn" id="pjLoadSol">Load into the editor</button>` : ''}${T.k === 'board' && T.sol ? '<button class="btn" id="pjRef">Open the reference design on the board</button>' : ''}</div>` : ''}
  </div>`;
  // wiring
  const save = () => saveProg(P.id, p);
  $('#pjNotes').oninput = e => { t.notes = e.target.value; save(); if (T.k === 'text') { const en = t.notes.trim().length >= 15; const hb = $('#pjHint'); if (hb && en && hb.disabled) renderTask(); } };
  $('#pjHint').onclick = () => { t.hint = true; save(); renderTask(); };
  $('#pjAns').onclick = () => { t.ans = true; save(); renderStep(); };
  const so = $('#pjSelfOk'); if (so) so.onclick = () => { t.ok = true; save(); renderStep(); };
  const ck = $('#pjCheck');
  if (T.k === 'mcq' || T.k === 'multi') ck.onclick = () => {
    const v = [...document.querySelectorAll('input[name=pjo]:checked')].map(x => +x.value); t.val = v;
    const want = [].concat(T.ans).sort().join(), ok = v.sort().join() === want;
    const wrongWhy = !ok && T.why && v.length === 1 ? T.why[v[0]] : '';
    setOk(ok, ok ? `✓ Correct. ${md(T.ok || '')}` : `✗ Not quite. ${wrongWhy ? md(wrongWhy) : T.k === 'multi' ? 'Check every option that applies.' : 'Re-read the options, or open a linked lesson.'}`);
  };
  if (T.k === 'num') ck.onclick = () => {
    const v = parseFloat($('#pjNum').value); if (!isFinite(v)) return; t.val = v;
    const want = T.calc ? evalCalc(T.calc) : T.ans, ok = near(v, want, T.tol ?? 0.25);
    setOk(ok, ok ? `✓ Close enough: ${md(T.ok || 'the working is in the answer.')}` : `✗ ${v > want ? 'Too high' : 'Too low'}. Check your units and each factor.`);
  };
  if (T.k === 'order') {
    $('#pjOrder').onclick = e => { const b = e.target.closest('[data-mv]'); if (!b) return; const li = b.closest('li'), lis = [...$('#pjOrder').children]; const cur = lis.map(x => +x.dataset.o), k = lis.indexOf(li), d = +b.dataset.mv; [cur[k], cur[k + d]] = [cur[k + d], cur[k]]; t.val = cur; save(); renderTask(); };
    ck.onclick = () => { const cur = [...$('#pjOrder').children].map(x => +x.dataset.o); t.val = cur; const ok = cur.every((o, k) => o === k); const firstBad = cur.findIndex((o, k) => o !== k); setOk(ok, ok ? '✓ Right order.' : `✗ Position ${firstBad + 1} is not right yet.`); };
  }
  if (T.k === 'board') {
    $('#pjBoard').onclick = () => openBoardTask(idx);
    ck.onclick = () => { const ok = localStorage.getItem('fanout:projpass:' + P.id + ':' + idx) === '1'; setOk(ok, ok ? '✓ Every requirement is met on your board.' : '✗ Your board does not meet every requirement yet. Open it and look at the unticked items.'); };
  }
  if (T.k === 'code') {
    const ed = $('#pjCode');
    ed.oninput = () => { t.code = ed.value; save(); };
    ed.onkeydown = e => { if (e.key === 'Tab') { e.preventDefault(); const a = ed.selectionStart; ed.setRangeText('    ', a, ed.selectionEnd, 'end'); t.code = ed.value; save(); } };
    $('#pjReset').onclick = () => { if (confirm('Reset to the starter code?')) { t.code = T.code.starter; save(); renderTask(); } };
    $('#pjRun').onclick = async () => {
      const out = $('#pjOut'), btn = $('#pjRun'); btn.disabled = true; out.hidden = false; out.textContent = 'Running…';
      const py = await import('./pyrun.js'); py.onStatus(m => { const el = $('#pyStatus'); if (el) el.textContent = m; });
      const r = await py.run(ed.value, T.code.tests);
      btn.disabled = false;
      const text = (r.out ? r.out + '\n' : '') + (r.ok ? (r.test?.passed ? '✓ All tests passed.' : '✗ ' + (r.test?.error || 'Tests failed.')) : '✗ ' + r.error);
      t.code = ed.value;
      setOk(!!(r.ok && r.test?.passed), r.ok && r.test?.passed ? '✓ All tests passed.' : '✗ Some tests failed: see the output.');
      const o2 = $('#pjOut'); if (o2) { o2.hidden = false; o2.textContent = text; }
    };
    const ls = $('#pjLoadSol'); if (ls) ls.onclick = () => { t.code = T.code.solution; save(); renderTask(); };
  }
  const rf = $('#pjRef'); if (rf) rf.onclick = () => { const st = stateAt(P, idx, { t: { [idx]: { ok: true } } }); const { nodes, edges } = sceneToBoard(P.nodes, st); startProjectTask({ ...taskSpec(idx), id: 'proj:' + P.id + ':' + idx + ':ref', title: 'Reference: ' + P.t + ' · ' + P.steps[idx].n, nodes, edges }); location.hash = '#/board'; };
}

function taskSpec(i, Pj = P) {
  const s = Pj.steps[i], T = s.task;
  return { id: `proj:${Pj.id}:${i}`, title: `${Pj.t} · ${s.n}`, brief: T.q.replace(/\*\*|`/g, ''), checks: T.board.checks, qps: T.board.qps ?? 1000, back: `#/projects/${Pj.id}/${i + 1}` };
}
function openBoardTask(i) {
  const p = prog(P.id), T = P.steps[i].task;
  let nodes = [], edges = [];
  if (T.board.start !== 'blank') ({ nodes, edges } = sceneToBoard(P.nodes, stateAt(P, i, p, false)));
  for (const n of nodes) if (n.type === 'users' || n.type === 'client' || n.type === 'mobile') n.props = { qps: T.board.qps || 1000 };
  if (!nodes.some(n => ['users', 'client', 'mobile'].includes(n.type)) && T.board.qps) nodes.push({ id: 'u0', type: 'users', x: -300, y: 0, label: 'Users', sub: '', props: { qps: T.board.qps } });
  startProjectTask({ ...taskSpec(i), nodes, edges });
  tstate(p, i).tries ||= 0; saveProg(P.id, p);
  location.hash = '#/board';
}
// Called by the board after a reload, when it holds a project task whose checks are not registered yet.
export async function registerTask(cid) {
  const [, pid, i] = cid.split(':');
  const Pj = await loadProject(pid); if (!Pj || Pj.stub) return;
  const s = Pj.steps[+i]; if (!s?.task?.board) return;
  registerChallenge({ ...taskSpec(+i, Pj), id: cid });
}

function go(i) {
  if (!P || i < 0 || i >= P.steps.length) return;
  history.replaceState(null, '', `#/projects/${P.id}/${i + 1}`);
  idx = i; renderStep(); $('#stepPanel')?.scrollIntoView({ block: 'nearest' });
}

document.addEventListener('keydown', e => {
  if (!active || !P || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || !document.getElementById('stepPanel')) return;
  if (e.key === 'ArrowRight') go(idx + 1); else if (e.key === 'ArrowLeft') go(idx - 1);
});

let navT = 0;
export async function renderProjects(view, parts, ctx) {
  md = ctx.md; hl = ctx.hl; active = true;
  const tok = ++navT;
  await Promise.all(PROJECTS.filter(p => p.ready).map(p => loadProject(p.id)));
  if (tok !== navT) return;
  const side = document.getElementById('side');
  const id = parts[1];
  renderProjSide(side, id);
  if (!id) { P = null; renderCatalogue(view); return; }
  const Pj = await loadProject(id);
  if (tok !== navT) return;
  if (!Pj || Pj.stub) { P = null; view.innerHTML = `<div class="page"><h1>${esc(Pj?.t || 'Project')}</h1><div class="card" style="padding:18px"><b>Coming soon.</b> This guided project is being written. <a href="#/projects" style="color:var(--acc)">All projects →</a></div></div>`; return; }
  const want = Math.min(Math.max(0, (+parts[2] || 1) - 1), Pj.steps.length - 1);
  if (P && P.id === Pj.id && document.getElementById('stepPanel')) { if (want !== idx) { idx = want; renderStep(); } else renderTask(); return; }
  P = Pj; idx = want;
  view.innerHTML = shell(); view.scrollTop = 0;
  scene = new Scene($('#svg'), { arrows: true });
  scene.render(P.nodes, stateAt(P, Math.max(0, idx - 1), prog(P.id)), true);
  renderStep();
  view.querySelector('.pj-phases').onclick = e => { const b = e.target.closest('button[data-i]'); if (b) go(+b.dataset.i); };
  $('#replayBtn').onclick = () => renderStep(true);
  $('#boardBtn').onclick = () => { const { nodes, edges } = sceneToBoard(P.nodes, stateAt(P, idx, prog(P.id))); startProjectTask({ id: 'proj:' + P.id + ':' + idx + ':copy', title: P.t + ' (design so far)', brief: P.t, checks: [], qps: 1000, back: `#/projects/${P.id}/${idx + 1}`, nodes, edges }); location.hash = '#/board'; };
}
export function leaveProjects() { active = false; }
