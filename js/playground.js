// Simulators: interactive models of the ideas in the lessons. Everything runs in this tab.
//   estimator · lb · cache · ring · limiter · quorum · queue · tail
import { storage } from './sim-storage.js';
import { raft } from './sim-raft.js';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtN = v => !isFinite(v) ? '∞' : v >= 1e12 ? (v / 1e12).toFixed(1) + 'T' : v >= 1e9 ? (v / 1e9).toFixed(1) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e4 ? (v / 1e3).toFixed(0) + 'k' : v >= 1e3 ? (v / 1e3).toFixed(1) + 'k' : v >= 10 ? Math.round(v) + '' : (+v.toFixed(2)) + '';
const fmtB = b => { const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB']; let i = 0; while (b >= 1000 && i < u.length - 1) { b /= 1000; i++; } return (b >= 100 ? Math.round(b) : +b.toFixed(1)) + ' ' + u[i]; };
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const COLS = ['#2dd4bf', '#a78bfa', '#fbbf24', '#60a5fa', '#f472b6', '#4ade80', '#fb923c', '#f87171', '#22d3ee', '#e879f9', '#a3e635', '#94a3b8'];

export const TOOLS = [
  ['estimator', 'Back-of-envelope', 'QPS, storage, bandwidth, servers and cache size from a few assumptions.', 'napkin-math'],
  ['lb', 'Load balancer', 'Six algorithms, mixed server sizes, health checks and killing servers.', 'lb-algorithms'],
  ['cache', 'Cache & eviction', 'LRU vs LFU vs FIFO under skewed traffic, scans and popularity shifts.', 'eviction-policies'],
  ['ring', 'Consistent hashing', 'The ring, virtual nodes, and how many keys move when nodes change.', 'consistent-hashing'],
  ['limiter', 'Rate limiter', 'Token bucket, leaky bucket, fixed and sliding windows against real traffic shapes.', 'rate-limiting'],
  ['quorum', 'Quorum replication', 'N, W, R, failed replicas, stale reads and read repair.', 'leaderless-quorums'],
  ['queue', 'Queue & backpressure', 'Producers, consumers, bursts, overflow policies and Little’s law.', 'backpressure'],
  ['storage', 'Storage engines', 'Bitcask log vs LSM-tree: memtables, SSTables, compaction, Bloom filters and amplification.', 'lsm-trees'],
  ['raft', 'Raft consensus', 'Elections, terms, log replication, commits, crashes and partitions on a 5-node cluster.', 'consensus-raft'],
  ['tail', 'Tail latency & fan-out', 'Why p99 explodes when one request calls many servers, and how hedging helps.', 'latency-percentiles'],
];

const slider = (id, label, min, max, step, val, unit = '') => `<div><label for="${id}">${label}<b id="${id}V">${val}${unit}</b></label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
const select = (id, label, opts, val) => `<div><label for="${id}">${label}</label><select id="${id}">${opts.map(([v, t]) => `<option value="${v}" ${v === val ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
const tiles = list => `<div class="scores">${list.map(([k, v, cls = '']) => `<div class="score ${cls}"><small>${k}</small><b>${v}</b></div>`).join('')}</div>`;
function canvas(el, h = 220) {
  const c = document.createElement('canvas'); c.className = 'pg-canvas'; c.style.height = h + 'px'; el.appendChild(c);
  return c;
}
function ctx2d(c) {
  const r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  if (c.width !== Math.round(r.width * dpr) || c.height !== Math.round(r.height * dpr)) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); }
  const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [x, r.width, r.height];
}
// series: [{ data: [...], color, label, fill? }]
function lineChart(c, series, { ymax, ymin = 0, yfmt = fmtN, hline, hlabel, xlabel = '' } = {}) {
  const [x, W, H] = ctx2d(c), pad = { l: 46, r: 10, t: 12, b: 22 };
  x.clearRect(0, 0, W, H);
  const n = Math.max(2, ...series.map(s => s.data.length));
  const mx = ymax ?? Math.max(1e-9, ...series.flatMap(s => s.data), hline || 0) * 1.1;
  const X = i => pad.l + (W - pad.l - pad.r) * i / (n - 1), Y = v => pad.t + (H - pad.t - pad.b) * (1 - (v - ymin) / (mx - ymin));
  x.strokeStyle = css('--line'); x.fillStyle = css('--muted'); x.font = '11px IBM Plex Mono'; x.lineWidth = 1;
  for (let k = 0; k <= 4; k++) { const v = ymin + (mx - ymin) * k / 4, y = Y(v); x.beginPath(); x.moveTo(pad.l, y); x.lineTo(W - pad.r, y); x.stroke(); x.fillText(yfmt(v), 4, y + 4); }
  if (xlabel) x.fillText(xlabel, W - pad.r - x.measureText(xlabel).width, H - 6);
  if (hline !== undefined) { x.strokeStyle = css('--bad'); x.setLineDash([5, 4]); x.beginPath(); x.moveTo(pad.l, Y(hline)); x.lineTo(W - pad.r, Y(hline)); x.stroke(); x.setLineDash([]); if (hlabel) { x.fillStyle = css('--bad'); x.fillText(hlabel, pad.l + 4, Y(hline) - 4); } }
  for (const s of series) {
    if (!s.data.length) continue;
    x.strokeStyle = s.color; x.lineWidth = 2; x.beginPath();
    s.data.forEach((v, i) => { const px = X(i), py = Y(clamp(v, ymin, mx)); i ? x.lineTo(px, py) : x.moveTo(px, py); });
    x.stroke();
    if (s.fill) { x.lineTo(X(s.data.length - 1), Y(ymin)); x.lineTo(X(0), Y(ymin)); x.closePath(); x.fillStyle = s.color + '22'; x.fill(); }
  }
  let lx = pad.l + 6;
  for (const s of series) if (s.label) { x.fillStyle = s.color; x.fillRect(lx, pad.t + 2, 10, 3); x.fillStyle = css('--muted'); x.fillText(s.label, lx + 14, pad.t + 7); lx += x.measureText(s.label).width + 30; }
}
function bars(c, groups, { ymax, colors, labels, yfmt = fmtN, hline, hlabel } = {}) {
  const [x, W, H] = ctx2d(c), pad = { l: 46, r: 10, t: 12, b: 22 };
  x.clearRect(0, 0, W, H);
  const mx = ymax ?? Math.max(1, ...groups.map(g => g.reduce((a, b) => a + b, 0)), hline || 0) * 1.1;
  const bw = (W - pad.l - pad.r) / groups.length, Y = v => pad.t + (H - pad.t - pad.b) * (1 - v / mx);
  x.strokeStyle = css('--line'); x.fillStyle = css('--muted'); x.font = '11px IBM Plex Mono';
  for (let k = 0; k <= 4; k++) { const v = mx * k / 4, y = Y(v); x.beginPath(); x.moveTo(pad.l, y); x.lineTo(W - pad.r, y); x.stroke(); x.fillText(yfmt(v), 4, y + 4); }
  groups.forEach((g, i) => { let base = 0; g.forEach((v, j) => { x.fillStyle = colors[j]; const y0 = Y(base), y1 = Y(base + v); x.fillRect(pad.l + i * bw + 1, y1, Math.max(1, bw - 2), y0 - y1); base += v; }); if (labels && groups.length <= 24) { x.fillStyle = css('--muted'); x.fillText(labels[i], pad.l + i * bw + bw / 2 - x.measureText(labels[i]).width / 2, H - 6); } });
  if (hline !== undefined) { x.strokeStyle = css('--bad'); x.setLineDash([5, 4]); x.beginPath(); x.moveTo(pad.l, Y(hline)); x.lineTo(W - pad.r, Y(hline)); x.stroke(); x.setLineDash([]); if (hlabel) { x.fillStyle = css('--bad'); x.fillText(hlabel, pad.l + 4, Y(hline) - 4); } }
}
function hash32(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return h >>> 0; }
const expo = mean => -Math.log(1 - Math.random()) * mean;
function pct(arr, p) { if (!arr.length) return 0; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }
function loop(root, fn) { let last = performance.now(), id; const tick = t => { if (!document.body.contains(root)) return; const dt = Math.min(100, t - last); last = t; fn(dt); id = requestAnimationFrame(tick); }; id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id); }
function bindSliders(root, ids, units = {}, on) {
  for (const id of ids) { const el = $('#' + id, root); if (!el) continue; const show = () => { const v = $('#' + id + 'V', root); if (v) v.textContent = (units[id] ? units[id](+el.value) : el.value); }; show(); el.addEventListener('input', () => { show(); on?.(id); }); el.addEventListener('change', () => on?.(id)); }
}

export function renderPlayground(view, tool) {
  if (!TOOLS.some(t => t[0] === tool)) tool = 'estimator';
  const T = TOOLS.find(t => t[0] === tool);
  view.innerHTML = `<div class="page wide"><h1 style="font-size:30px">Simulators</h1>
    <p class="note">Small, honest models of the ideas in the lessons. Change one thing at a time, predict what will happen, then watch. Nothing here talks to a server.</p>
    <div class="chips pg-tabs">${TOOLS.map(([id, t]) => `<a href="#/playground/${id}" class="${id === tool ? 'on' : ''}">${t}</a>`).join('')}<span class="sep"></span><a class="guide" href="#/cheatsheets/guide-sims">How to use the simulators</a></div>
    <div class="pg-head"><div><h2>${esc(T[1])}</h2><p class="note">${esc(T[2])} <a href="#/${T[3]}/1" style="color:var(--acc)">Related lesson →</a></p></div></div>
    <div id="pg"></div></div>`;
  const root = $('#pg', view);
  ({ estimator, lb, cache, ring, limiter, quorum, queue, tail, storage: r => storage(r, { $, slider, select, tiles }), raft: r => raft(r, { $, slider, tiles, loop }) })[tool](root);
}

/* ======================= 1. Back-of-envelope estimator ======================= */
const PRESETS = {
  url: { name: 'URL shortener', dau: 100, reads: 10, writes: 1, peak: 2, wsize: 500, rsize: 0.5, years: 5, rf: 3, cap: 2000, hot: 20 },
  social: { name: 'Social feed', dau: 300, reads: 50, writes: 2, peak: 3, wsize: 1000, rsize: 20, years: 5, rf: 3, cap: 1000, hot: 20 },
  chat: { name: 'Chat app', dau: 500, reads: 40, writes: 40, peak: 3, wsize: 200, rsize: 0.2, years: 3, rf: 3, cap: 5000, hot: 10 },
  video: { name: 'Video uploads', dau: 50, reads: 5, writes: 0.02, peak: 2, wsize: 300000000, rsize: 2000, years: 10, rf: 3, cap: 500, hot: 5 },
  metrics: { name: 'Metrics pipeline', dau: 1, reads: 100, writes: 86400, peak: 1.5, wsize: 50, rsize: 50, years: 1, rf: 2, cap: 20000, hot: 5 },
};
const LATENCY = [
  ['L1 cache reference', 1], ['Branch mispredict', 3], ['L2 cache reference', 4], ['Mutex lock/unlock', 17], ['Main memory reference', 100],
  ['Compress 1 KB (fast codec)', 2000], ['Send 1 KB over 10 Gbps', 1000], ['Read 4 KB randomly from NVMe SSD', 20000], ['Read 1 MB sequentially from memory', 3000],
  ['Round trip within a data centre', 500000], ['Read 1 MB sequentially from SSD', 50000], ['Disk seek (HDD)', 10000000], ['Read 1 MB sequentially from HDD', 1000000], ['Round trip California ↔ Netherlands', 150000000],
];
function estimator(root) {
  const F = [['dau', 'Daily active users (millions)', 0.001], ['reads', 'Reads per user per day', 0], ['writes', 'Writes per user per day', 0], ['peak', 'Peak ÷ average', 1], ['wsize', 'Bytes stored per write', 1], ['rsize', 'KB returned per read', 0], ['years', 'Retention (years)', 0], ['rf', 'Replication factor', 1], ['cap', 'Requests/s one server handles', 1], ['hot', 'Hot data cached (%)', 0]];
  root.innerHTML = `<div class="tool"><div class="card ctl">
      <div><label>PRESET</label><div class="pg-presets">${Object.entries(PRESETS).map(([k, p]) => `<button class="btn" data-pre="${k}">${p.name}</button>`).join('')}</div></div>
      ${F.map(([id, l, min]) => `<div><label for="e_${id}">${l}</label><input class="pg-num" type="number" id="e_${id}" min="${min}" step="any"></div>`).join('')}
    </div><div class="card out" id="eOut"></div></div>
    <div class="card out" style="margin-top:16px"><h3 style="font-size:16px">Latency numbers to reason with</h3><p class="note">Order-of-magnitude figures (they vary by hardware; the ratios are what matter). Bars are on a log scale: each step right is 10× slower.</p><div id="lat"></div></div>`;
  const set = p => { for (const [id] of F) $('#e_' + id, root).value = p[id]; calc(); };
  const v = id => Math.max(0, +$('#e_' + id, root).value || 0);
  function calc() {
    const dau = v('dau') * 1e6, rd = dau * v('reads'), wr = dau * v('writes'), peak = Math.max(1, v('peak'));
    const rq = rd / 86400, wq = wr / 86400, pr = rq * peak, pw = wq * peak, total = pr + pw;
    const perDay = wr * v('wsize'), stored = perDay * 365 * v('years') * Math.max(1, v('rf'));
    const egress = pr * v('rsize') * 1000, ingress = pw * v('wsize');
    const servers = Math.ceil(total / Math.max(1, v('cap')));
    const cacheMem = rd * v('rsize') * 1000 * v('hot') / 100;
    $('#eOut', root).innerHTML = tiles([['READ QPS (avg)', fmtN(rq)], ['WRITE QPS (avg)', fmtN(wq)], ['PEAK QPS (total)', fmtN(total)], ['READ : WRITE', wq ? (rq / wq).toFixed(rq / wq >= 10 ? 0 : 1) + ' : 1' : '∞'],
      ['NEW DATA / DAY', fmtB(perDay)], ['STORAGE (× replicas)', fmtB(stored)], ['EGRESS AT PEAK', fmtB(egress) + '/s'], ['INGRESS AT PEAK', fmtB(ingress) + '/s'],
      ['APP SERVERS AT PEAK', servers + ' (+2 spare)'], ['CACHE MEMORY', fmtB(cacheMem)]]) +
      `<div class="pg-work"><b>The arithmetic</b>
      <code>reads/day   = ${fmtN(dau)} users × ${v('reads')} = ${fmtN(rd)}  →  ÷ 86,400 s = ${fmtN(rq)}/s (≈ ${fmtN(rd / 1e5)}/s using the 10⁵ s/day shortcut)</code>
      <code>writes/day  = ${fmtN(dau)} × ${v('writes')} = ${fmtN(wr)}  →  ${fmtN(wq)}/s</code>
      <code>peak        = (${fmtN(rq)} + ${fmtN(wq)}) × ${peak} = ${fmtN(total)}/s</code>
      <code>storage     = ${fmtN(wr)} writes × ${fmtB(v('wsize'))} × 365 × ${v('years')} y × ${v('rf')} copies = ${fmtB(stored)}</code>
      <code>egress      = ${fmtN(pr)} reads/s × ${v('rsize')} KB = ${fmtB(egress)}/s (${fmtN(egress * 8 / 1e9)} Gbps)</code>
      <code>servers     = ⌈${fmtN(total)} ÷ ${fmtN(v('cap'))}⌉ = ${servers}, plus headroom to lose a zone</code>
      <code>cache       = ${v('hot')}% of a day of reads × ${v('rsize')} KB = ${fmtB(cacheMem)} (the 80/20 rule)</code></div>
      <p class="note">Round aggressively: interviewers want the order of magnitude and your reasoning, not the fourth digit. 1 day ≈ 10⁵ s, 1 year ≈ 3×10⁷ s, 1 million req/day ≈ 12 req/s.</p>`;
  }
  root.querySelectorAll('.pg-num').forEach(i => i.oninput = calc);
  root.querySelector('.pg-presets').onclick = e => { const b = e.target.closest('[data-pre]'); if (b) set(PRESETS[b.dataset.pre]); };
  set(PRESETS.url);
  const mx = Math.log10(LATENCY.reduce((a, l) => Math.max(a, l[1]), 1));
  $('#lat', root).innerHTML = [...LATENCY].sort((a, b) => a[1] - b[1]).map(([t, ns]) => `<div class="pg-lat"><span>${t}</span><i style="width:${Math.max(1, Math.log10(ns) / mx * 100)}%"></i><b>${ns >= 1e6 ? +(ns / 1e6).toFixed(1) + ' ms' : ns >= 1e3 ? +(ns / 1e3).toFixed(1) + ' µs' : ns + ' ns'}</b></div>`).join('');
}

/* ======================= 2. Load balancer ======================= */
function lb(root) {
  root.innerHTML = `<div class="tool"><div class="card ctl">
    ${select('lAlg', 'ALGORITHM', [['rr', 'Round robin'], ['wrr', 'Weighted round robin'], ['rand', 'Random'], ['lc', 'Least connections'], ['p2c', 'Power of two choices'], ['hash', 'IP hash (sticky)']], 'rr')}
    ${slider('lRate', 'ARRIVALS (req/s)', 50, 2000, 10, 500)}
    ${slider('lN', 'SERVERS', 2, 8, 1, 4)}
    <div><label><span><input type="checkbox" id="lMix" checked> Mixed server sizes</span></label><p class="note" style="margin:4px 0 0">Server 1 is twice as fast, the last one half speed.</p></div>
    <div><label><span><input type="checkbox" id="lHc" checked> Health checks (detect a dead server in ~2 s)</span></label></div>
    ${slider('lSpeed', 'SIMULATION SPEED', 1, 10, 1, 3, '×')}
    <div class="pg-btns"><button class="btn" id="lReset">↻ Reset stats</button></div>
    <p class="note">Click a server to kill or revive it. Each server runs 8 requests at a time (base service time 40 ms) and queues up to 60 more; beyond that it returns 503.</p>
  </div><div class="card out"><div id="lTiles"></div><canvas class="pg-canvas" id="lCv" style="height:300px;cursor:pointer"></canvas><canvas class="pg-canvas" id="lCh" style="height:170px"></canvas><p class="note" id="lNote"></p></div></div>`;
  const NOTES = { rr: 'Round robin ignores how busy or how fast a server is: the slow server gets the same share and its queue grows first.', wrr: 'Weights proportional to capacity fix uneven hardware, but not uneven request costs or a sudden slowdown.', rand: 'Random is simple and stateless; with many requests it averages out, but short-term clumps create queues.', lc: 'Least connections adapts to slow servers automatically: busy servers hold more connections, so they get fewer new ones.', p2c: 'Pick two servers at random and send to the less busy one: nearly as good as least connections, with no global state. Used by Envoy, NGINX, HAProxy.', hash: 'Hashing the client keeps each client on one server (cache locality, sessions) but heavy clients create hot spots, and a dead server remaps its clients.' };
  let S;
  const reset = () => {
    const n = +$('#lN', root).value, mix = $('#lMix', root).checked;
    S = { t: 0, rr: 0, wrrc: [], servers: Array.from({ length: n }, (_, i) => ({ speed: mix ? (i === 0 ? 2 : i === n - 1 ? .5 : 1) : 1, active: [], queue: [], up: true, downAt: 0, done: 0 })), lat: [], ok: 0, err: 0, hist: [], dots: [], acc: 0, winOk: 0, winErr: 0, winT: 0 };
  };
  reset();
  const clients = Array.from({ length: 30 }, (_, i) => ({ id: 'c' + i, w: i < 3 ? 8 : 1 }));
  const cw = clients.reduce((a, c) => a + c.w, 0);
  const pickClient = () => { let r = Math.random() * cw; for (const c of clients) { r -= c.w; if (r <= 0) return c; } return clients[0]; };
  const visible = s => s.up || !($('#lHc', root).checked) || S.t - s.downAt < 2000;
  function choose(client) {
    const alg = $('#lAlg', root).value, cand = S.servers.map((s, i) => i).filter(i => visible(S.servers[i]));
    if (!cand.length) return -1;
    const load = i => S.servers[i].active.length + S.servers[i].queue.length;
    if (alg === 'rr') return cand[(S.rr++) % cand.length];
    if (alg === 'rand') return cand[Math.floor(Math.random() * cand.length)];
    if (alg === 'lc') return cand.reduce((b, i) => load(i) < load(b) ? i : b, cand[0]);
    if (alg === 'p2c') { const a = cand[Math.floor(Math.random() * cand.length)], b = cand[Math.floor(Math.random() * cand.length)]; return load(a) <= load(b) ? a : b; }
    if (alg === 'hash') return cand[hash32(client.id) % cand.length];
    // smooth weighted round robin (nginx)
    let best = -1, tot = 0;
    for (const i of cand) { S.wrrc[i] = (S.wrrc[i] || 0) + S.servers[i].speed; tot += S.servers[i].speed; if (best < 0 || S.wrrc[i] > S.wrrc[best]) best = i; }
    S.wrrc[best] -= tot; return best;
  }
  const CONC = 8, QMAX = 60, BASE = 40;
  function step(ms) {
    S.t += ms;
    const rate = +$('#lRate', root).value;
    S.acc += rate * ms / 1000;
    while (S.acc >= 1) {
      S.acc -= 1;
      const c = pickClient(), i = choose(c);
      const s = S.servers[i];
      if (i < 0 || !s.up) { S.err++; S.winErr++; if (i >= 0 && Math.random() < .3) S.dots.push({ i, p: 0, bad: true }); continue; }
      const req = { start: S.t - S.acc * 1000 / rate };
      if (s.active.length < CONC) { req.end = S.t + expo(BASE / s.speed); s.active.push(req); }
      else if (s.queue.length < QMAX) s.queue.push(req);
      else { S.err++; S.winErr++; continue; }
      if (Math.random() < Math.min(1, 40 / rate)) S.dots.push({ i, p: 0 });
    }
    for (const s of S.servers) {
      if (!s.up) { s.active = []; s.queue = []; continue; }
      // event-exact: a slot freed at time e starts the next queued request at e, not at the end of the step
      for (;;) {
        let k = -1; for (let j = 0; j < s.active.length; j++) if (s.active[j].end <= S.t && (k < 0 || s.active[j].end < s.active[k].end)) k = j;
        if (k < 0) break;
        const r = s.active[k]; S.lat.push(r.end - r.start); S.ok++; S.winOk++; s.done++;
        if (s.queue.length) { const nx = s.queue.shift(); nx.end = Math.max(r.end, nx.start) + expo(BASE / s.speed); s.active[k] = nx; } else s.active.splice(k, 1);
      }
      while (s.active.length < CONC && s.queue.length) { const r = s.queue.shift(); r.end = S.t + expo(BASE / s.speed); s.active.push(r); }
    }
    if (S.lat.length > 4000) S.lat = S.lat.slice(-3000);
    S.winT += ms;
    if (S.winT >= 500) { S.hist.push([S.winOk * 2, S.winErr * 2, pct(S.lat.slice(-600), .99)]); if (S.hist.length > 120) S.hist.shift(); S.winT = 0; S.winOk = 0; S.winErr = 0; }
  }
  const cv = $('#lCv', root), ch = $('#lCh', root);
  cv.onclick = e => {
    const r = cv.getBoundingClientRect(), n = S.servers.length, x = e.clientX - r.left, y = e.clientY - r.top;
    const W = r.width, H = r.height, sx = W * .62;
    S.servers.forEach((s, i) => { const sy = H * (i + .5) / n; if (x > sx - 10 && y > sy - 22 && y < sy + 22) { s.up = !s.up; s.downAt = S.t; } });
  };
  function render() {
    const [x, W, H] = ctx2d(cv), n = S.servers.length, lx = W * .16, ly = H / 2, sx = W * .62;
    x.clearRect(0, 0, W, H);
    x.font = '12px Inter, sans-serif';
    // clients → LB
    x.fillStyle = css('--acc2'); for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(30 + k * 14, ly - 10, 6, 0, 7); x.fill(); }
    x.fillStyle = css('--muted'); x.fillText('clients', 20, ly + 14);
    x.strokeStyle = css('--line2'); x.lineWidth = 1.5;
    S.servers.forEach((s, i) => { const sy = H * (i + .5) / n; x.beginPath(); x.moveTo(lx + 30, ly); x.bezierCurveTo(lx + 120, ly, sx - 120, sy, sx - 12, sy); x.stroke(); });
    x.fillStyle = css('--node'); x.strokeStyle = css('--acc'); x.lineWidth = 2; x.beginPath(); x.roundRect(lx - 38, ly - 26, 76, 52, 10); x.fill(); x.stroke();
    x.fillStyle = css('--text'); x.textAlign = 'center'; x.fillText('LB', lx, ly + 4); x.textAlign = 'left';
    // dots
    S.dots = S.dots.filter(d => { d.p += .045 * +$('#lSpeed', root).value / 3 + .02; if (d.p >= 1) return false; const sy = H * (d.i + .5) / n, t = d.p; const px = (1 - t) ** 3 * (lx + 30) + 3 * (1 - t) ** 2 * t * (lx + 120) + 3 * (1 - t) * t * t * (sx - 120) + t ** 3 * (sx - 12); const py = (1 - t) ** 3 * ly + 3 * (1 - t) ** 2 * t * ly + 3 * (1 - t) * t * t * sy + t ** 3 * sy; x.fillStyle = d.bad ? css('--bad') : css('--acc'); x.beginPath(); x.arc(px, py, 3.2, 0, 7); x.fill(); return true; });
    // servers
    S.servers.forEach((s, i) => {
      const sy = H * (i + .5) / n, util = s.active.length / CONC, ql = s.queue.length;
      x.fillStyle = css('--node'); x.strokeStyle = !s.up ? css('--bad') : ql > 30 ? css('--bad') : ql > 5 ? css('--warn') : css('--line2'); x.lineWidth = 1.8;
      x.beginPath(); x.roundRect(sx - 10, sy - 20, 130, 40, 8); x.fill(); x.stroke();
      x.fillStyle = s.up ? css('--text') : css('--bad'); x.fillText(`S${i + 1}${s.speed !== 1 ? ` (${s.speed}× speed)` : ''}${s.up ? '' : ' DOWN'}`, sx, sy - 4);
      x.fillStyle = css('--chip'); x.fillRect(sx, sy + 5, 108, 6); x.fillStyle = util > .9 ? css('--warn') : css('--good'); x.fillRect(sx, sy + 5, 108 * util, 6);
      // queue blocks
      for (let k = 0; k < Math.min(ql, 60); k++) { x.fillStyle = ql > 30 ? css('--bad') : css('--warn'); x.fillRect(sx + 130 + (k % 30) * 6, sy - 10 + Math.floor(k / 30) * 10, 4, 8); }
      x.fillStyle = css('--muted'); x.fillText(`${s.done} done · queue ${ql}`, sx + 130, sy + 18);
    });
    const recent = S.lat.slice(-800), tot = S.ok + S.err;
    $('#lTiles', root).innerHTML = tiles([['THROUGHPUT', fmtN(S.hist.at(-1)?.[0] || 0) + '/s'], ['P50 LATENCY', Math.round(pct(recent, .5)) + ' ms'], ['P99 LATENCY', Math.round(pct(recent, .99)) + ' ms', pct(recent, .99) > 400 ? 'bad' : ''], ['ERRORS', (tot ? (S.err / tot * 100).toFixed(1) : '0.0') + '%', S.err / Math.max(1, tot) > .01 ? 'bad' : ''], ['CAPACITY', fmtN(S.servers.filter(s => s.up).reduce((a, s) => a + s.speed * CONC * 1000 / BASE, 0)) + '/s']]);
    lineChart(ch, [{ data: S.hist.map(h => h[2]), color: css('--warn'), label: 'p99 latency (ms)' }, { data: S.hist.map(h => h[1] / 10), color: css('--bad'), label: 'errors/s ÷ 10' }], { xlabel: 'last 60 s' });
    $('#lNote', root).textContent = NOTES[$('#lAlg', root).value];
  }
  bindSliders(root, ['lRate', 'lN', 'lSpeed'], { lSpeed: v => v + '×' }, id => { if (id === 'lN') reset(); });
  $('#lMix', root).onchange = reset; $('#lReset', root).onclick = reset;
  $('#lAlg', root).onchange = () => { S.lat = []; S.ok = 0; S.err = 0; };
  loop(root, dt => { const sp = +$('#lSpeed', root).value; for (let k = 0; k < sp * 2; k++) step(dt / 2); render(); });
}

/* ======================= 3. Cache & eviction ======================= */
function cache(root) {
  root.innerHTML = `<div class="tool"><div class="card ctl">
    ${select('cPol', 'EVICTION POLICY', [['lru', 'LRU (least recently used)'], ['lfu', 'LFU (least frequently used)'], ['fifo', 'FIFO'], ['rand', 'Random']], 'lru')}
    ${slider('cSize', 'CACHE SIZE (items)', 10, 500, 10, 100)}
    ${slider('cKeys', 'DISTINCT KEYS', 200, 5000, 100, 2000)}
    ${slider('cSkew', 'POPULARITY SKEW (Zipf s)', 0, 1.6, .05, 1)}
    ${slider('cSpeed', 'REQUESTS PER FRAME', 5, 200, 5, 40)}
    <div class="pg-btns"><button class="btn" id="cScan">Run a full table scan</button><button class="btn" id="cShift">Shift popularity</button><button class="btn" id="cReset">↻ Reset</button></div>
    <p class="note">Hit: 1 ms. Miss: 50 ms (go to the database) and the item is cached. Skew 0 = every key equally popular; 1+ = a few keys get most traffic (typical of real workloads).</p>
    <p class="note"><b>Try:</b> (1) compare LRU and LFU at skew 1.0; (2) press <i>Run a full table scan</i> and watch LRU’s hit ratio collapse while LFU barely moves; (3) <i>Shift popularity</i> and watch LFU stay stuck on yesterday’s hot keys.</p>
  </div><div class="card out"><div id="cTiles"></div><canvas class="pg-canvas" id="cCh" style="height:200px"></canvas><div class="pg-sub">CACHE CONTENTS: brighter = more popular key right now</div><canvas class="pg-canvas" id="cGrid" style="height:150px"></canvas></div></div>`;
  let S, cdf, perm;
  const build = () => {
    const K = +$('#cKeys', root).value, s = +$('#cSkew', root).value;
    let sum = 0; cdf = new Float64Array(K); for (let k = 1; k <= K; k++) { sum += 1 / Math.pow(k, s); cdf[k - 1] = sum; } for (let k = 0; k < K; k++) cdf[k] /= sum;
    perm = Array.from({ length: K }, (_, i) => i);
  };
  const sample = () => { const r = Math.random(); let lo = 0, hi = cdf.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; cdf[m] < r ? lo = m + 1 : hi = m; } return perm[lo]; };
  const reset = () => { build(); S = { map: new Map(), cnt: new Map(), fifo: [], hits: 0, miss: 0, win: [], hist: [], scan: 0, n: 0 }; };
  reset();
  function access(key) {
    const pol = $('#cPol', root).value, cap = +$('#cSize', root).value;
    S.cnt.set(key, (S.cnt.get(key) || 0) + 1);
    if (S.map.has(key)) { S.hits++; S.win.push(1); if (pol === 'lru') { S.map.delete(key); S.map.set(key, 1); } return; }
    S.miss++; S.win.push(0);
    while (S.map.size >= cap) {
      let victim;
      if (pol === 'lru') victim = S.map.keys().next().value;
      else if (pol === 'fifo') { victim = S.fifo.shift(); if (!S.map.has(victim)) continue; }
      else if (pol === 'rand') { const ks = [...S.map.keys()]; victim = ks[Math.floor(Math.random() * ks.length)]; }
      else { let mn = Infinity; for (const k of S.map.keys()) { const c = S.cnt.get(k) || 0; if (c < mn) { mn = c; victim = k; } } }
      S.map.delete(victim);
    }
    S.map.set(key, 1); if (pol === 'fifo') S.fifo.push(key);
  }
  const ch = $('#cCh', root), grid = $('#cGrid', root);
  bindSliders(root, ['cSize', 'cKeys', 'cSkew', 'cSpeed'], {}, id => { if (id === 'cKeys' || id === 'cSkew') reset(); });
  $('#cPol', root).onchange = reset; $('#cReset', root).onclick = reset;
  $('#cScan', root).onclick = () => { S.scan = +$('#cKeys', root).value; S.scanKey = 0; };
  $('#cShift', root).onclick = () => { for (let i = perm.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; } };
  loop(root, () => {
    const n = +$('#cSpeed', root).value;
    for (let k = 0; k < n; k++) {
      if (S.scan > 0) { access(S.scanKey++ % +$('#cKeys', root).value); S.scan--; } else access(sample());
      S.n++;
      if (S.win.length >= 200) { const h = S.win.reduce((a, b) => a + b, 0) / S.win.length; S.hist.push(h * 100); if (S.hist.length > 150) S.hist.shift(); S.win = []; }
    }
    const tot = S.hits + S.miss, hr = tot ? S.hits / tot : 0, recent = S.hist.at(-1) ?? 0;
    $('#cTiles', root).innerHTML = tiles([['HIT RATIO (recent)', recent.toFixed(1) + '%', recent > 80 ? 'good' : recent < 40 ? 'bad' : ''], ['HIT RATIO (all)', (hr * 100).toFixed(1) + '%'], ['AVG LATENCY', (1 + (1 - recent / 100) * 49).toFixed(1) + ' ms'], ['DB LOAD', ((1 - recent / 100) * 100).toFixed(0) + '% of requests'], ['CACHED / KEYS', `${S.map.size} / ${$('#cKeys', root).value}`]]);
    lineChart(ch, [{ data: S.hist, color: css('--acc'), label: 'hit ratio % (per 200 requests)', fill: true }], { ymax: 100, xlabel: 'time →' });
    const [x, W, H] = ctx2d(grid), cap = +$('#cSize', root).value, cols = Math.ceil(Math.sqrt(cap * W / H)), rows = Math.ceil(cap / cols), cw = W / cols, chh = H / rows;
    x.clearRect(0, 0, W, H);
    const rank = new Map(perm.map((k, i) => [k, i])), K = perm.length;
    [...S.map.keys()].forEach((k, i) => { const r = rank.get(k) ?? K, heat = 1 - Math.min(1, Math.log1p(r) / Math.log1p(K)); x.fillStyle = `hsla(${170 - heat * 130}, 80%, ${25 + heat * 40}%, 1)`; x.fillRect((i % cols) * cw + 1, Math.floor(i / cols) * chh + 1, cw - 2, chh - 2); });
  });
}

/* ======================= 4. Consistent hashing ======================= */
function ring(root) {
  root.innerHTML = `<div class="tool"><div class="card ctl">
    ${slider('rN', 'NODES', 1, 12, 1, 4)}
    ${slider('rV', 'VIRTUAL NODES PER NODE', 1, 200, 1, 1)}
    ${slider('rK', 'KEYS', 500, 20000, 500, 5000)}
    <div class="pg-btns"><button class="btn" id="rAdd">＋ Add a node</button><button class="btn" id="rDel">− Remove a node</button></div>
    <p class="note">Each key belongs to the first node clockwise from its hash. Virtual nodes give every physical node many small slices of the ring, which evens out the load and spreads the work when a node joins or leaves.</p>
    <p class="note"><b>Try:</b> with 1 virtual node, look at the load bars (very uneven). Raise virtual nodes to 100. Then add a node: consistent hashing moves about 1/N of the keys; naive <code>hash % N</code> moves almost all of them.</p>
  </div><div class="card out"><div id="rTiles"></div><div class="pg-split"><svg id="rSvg" viewBox="-220 -220 440 440" class="pg-ring"></svg><div><div class="pg-sub">KEYS PER NODE (ideal = equal bars)</div><canvas class="pg-canvas" id="rBars" style="height:240px"></canvas></div></div><p class="note" id="rMove"></p></div></div>`;
  let names = [], counter = 0, prevOwner = null, prevMod = null, moveMsg = 'Add or remove a node to see how many keys move.';
  const NS = 'http://www.w3.org/2000/svg';
  const setN = n => { while (names.length < n) names.push('node-' + (++counter)); names = names.slice(0, n); };
  setN(4);
  function compute() {
    const V = +$('#rV', root).value, K = +$('#rK', root).value;
    const points = [];
    names.forEach((nm, ni) => { for (let v = 0; v < V; v++) points.push([hash32(nm + '#' + v), ni]); });
    points.sort((a, b) => a[0] - b[0]);
    const owner = new Int32Array(K), modOwner = new Int32Array(K), loads = new Array(names.length).fill(0);
    for (let k = 0; k < K; k++) {
      const h = hash32('key:' + k);
      let lo = 0, hi = points.length; while (lo < hi) { const m = (lo + hi) >> 1; points[m][0] < h ? lo = m + 1 : hi = m; }
      const o = points[lo % points.length][1]; owner[k] = o; loads[o]++; modOwner[k] = h % names.length;
    }
    return { points, owner, modOwner, loads, K };
  }
  function render(changeFrom) {
    const R = compute();
    if (changeFrom && prevOwner && prevOwner.length === R.K) {
      let mv = 0, mm = 0;
      for (let k = 0; k < R.K; k++) { if (names[R.owner[k]] !== changeFrom.names[prevOwner[k]]) mv++; if (R.modOwner[k] !== prevMod[k]) mm++; }
      moveMsg = `Last change (${changeFrom.names.length} → ${names.length} nodes): consistent hashing moved ${(mv / R.K * 100).toFixed(1)}% of keys; hash % N would have moved ${(mm / R.K * 100).toFixed(1)}%. Ideal: ${(100 / Math.max(names.length, changeFrom.names.length)).toFixed(1)}%.`;
    }
    prevOwner = R.owner; prevMod = R.modOwner;
    const svg = $('#rSvg', root); svg.innerHTML = '';
    const mk = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); svg.appendChild(e); return e; };
    mk('circle', { r: 170, fill: 'none', stroke: css('--line2'), 'stroke-width': 2 });
    const ang = h => h / 4294967296 * Math.PI * 2 - Math.PI / 2;
    const show = Math.min(R.K, 600);
    for (let k = 0; k < show; k++) { const a = ang(hash32('key:' + k)), r = 150 - (k % 5) * 6; mk('circle', { cx: Math.cos(a) * r, cy: Math.sin(a) * r, r: 2.2, fill: COLS[R.owner[k] % COLS.length], opacity: .85 }); }
    for (const [h, ni] of R.points.length > 1200 ? R.points.filter((_, i) => i % Math.ceil(R.points.length / 1200) === 0) : R.points) { const a = ang(h); mk('line', { x1: Math.cos(a) * 164, y1: Math.sin(a) * 164, x2: Math.cos(a) * 184, y2: Math.sin(a) * 184, stroke: COLS[ni % COLS.length], 'stroke-width': R.points.length > 300 ? 1.2 : 3 }); }
    const t = mk('text', { 'text-anchor': 'middle', y: 6, fill: css('--muted'), 'font-size': 13, 'font-family': 'IBM Plex Mono' }); t.textContent = `${names.length} nodes · ${R.points.length} points`;
    const avg = R.K / names.length, mx = Math.max(...R.loads), sd = Math.sqrt(R.loads.reduce((a, l) => a + (l - avg) ** 2, 0) / names.length);
    $('#rTiles', root).innerHTML = tiles([['AVG KEYS / NODE', fmtN(avg)], ['BUSIEST NODE', (mx / avg).toFixed(2) + '× avg', mx / avg > 1.3 ? 'bad' : mx / avg < 1.1 ? 'good' : ''], ['STD DEV', (sd / avg * 100).toFixed(1) + '%'], ['POINTS ON RING', R.points.length]]);
    const c = $('#rBars', root);
    bars(c, R.loads.map(l => [l]), { colors: [css('--acc')], labels: names.map((_, i) => 'N' + (i + 1)), hline: avg, hlabel: 'average' });
    $('#rMove', root).textContent = moveMsg;
  }
  bindSliders(root, ['rN', 'rV', 'rK'], {}, id => { const before = { names: [...names] }; if (id === 'rN') { setN(+$('#rN', root).value); render(before); } else { prevOwner = null; render(); } });
  $('#rAdd', root).onclick = () => { if (names.length >= 12) return; const before = { names: [...names] }; setN(names.length + 1); $('#rN', root).value = names.length; $('#rNV', root).textContent = names.length; render(before); };
  $('#rDel', root).onclick = () => { if (names.length <= 1) return; const before = { names: [...names] }; names.splice(Math.floor(Math.random() * names.length), 1); $('#rN', root).value = names.length; $('#rNV', root).textContent = names.length; render(before); };
  render();
}

/* ======================= 5. Rate limiter ======================= */
function limiter(root) {
  root.innerHTML = `<div class="tool"><div class="card ctl">
    ${select('aAlg', 'ALGORITHM', [['tb', 'Token bucket'], ['lb', 'Leaky bucket (queue)'], ['fw', 'Fixed window counter'], ['sl', 'Sliding window log'], ['sc', 'Sliding window counter']], 'tb')}
    ${slider('aLim', 'LIMIT (requests per second)', 2, 50, 1, 10)}
    ${slider('aBurst', 'BUCKET SIZE / BURST', 1, 50, 1, 10)}
    ${select('aPat', 'TRAFFIC', [['steady', 'Steady'], ['bursty', 'Bursty (on/off)'], ['edge', 'Window-edge attack'], ['poisson', 'Random (Poisson)']], 'edge')}
    ${slider('aRate', 'OFFERED LOAD (req/s, average)', 1, 60, 1, 20)}
    <p class="note">10 simulated seconds. Green = allowed, red = rejected (429), purple = queued and delayed (leaky bucket). The dashed line is the limit.</p>
    <p class="note"><b>Try:</b> with the <i>window-edge attack</i>, the fixed window lets through up to 2× the limit in one second (requests bunched at the end of one window and the start of the next). Sliding windows and the token bucket do not.</p>
  </div><div class="card out"><div id="aTiles"></div><canvas class="pg-canvas" id="aCh" style="height:240px"></canvas><canvas class="pg-canvas" id="aRoll" style="height:160px"></canvas><p class="note" id="aNote"></p></div></div>`;
  const NOTES = { tb: 'Token bucket: tokens refill at the rate; each request spends one. Allows bursts up to the bucket size, then the average rate. Used by AWS, Stripe and most API gateways.', lb: 'Leaky bucket: requests join a fixed-size queue drained at a constant rate. Smooth output, but requests wait (added latency) and a full queue rejects.', fw: 'Fixed window: count requests per calendar second. Cheap (one counter), but allows up to 2× the limit across a window boundary.', sl: 'Sliding window log: keep every timestamp of the last second. Exact, but memory grows with the limit.', sc: 'Sliding window counter: weight the previous window’s count by how much of it still overlaps. Nearly exact with two counters (Cloudflare’s approach).' };
  function arrivals(pat, rate) {
    const out = [], D = 10000;
    if (pat === 'steady') { const gap = 1000 / rate; for (let t = gap / 2; t < D; t += gap) out.push(t); }
    if (pat === 'poisson') { let t = 0; while ((t += expo(1000 / rate)) < D) out.push(t); }
    if (pat === 'bursty') { for (let s = 0; s < 10; s++) if (s % 2 === 0) { const n = rate * 2, gap = 300 / n; for (let k = 0; k < n; k++) out.push(s * 1000 + 100 + k * gap); } }
    if (pat === 'edge') { for (let s = 0; s < 10; s++) { const n = Math.round(rate / 2); for (let k = 0; k < n; k++) { out.push(s * 1000 + 880 + k * 110 / n); out.push(s * 1000 + 1000 + k * 110 / n); } } }
    return out.filter(t => t < D).sort((a, b) => a - b);
  }
  function run() {
    const alg = $('#aAlg', root).value, L = +$('#aLim', root).value, B = +$('#aBurst', root).value, arr = arrivals($('#aPat', root).value, +$('#aRate', root).value);
    const res = [];  // [t, status 'ok'|'rej'|'q', serveTime]
    let tokens = B, lastT = 0, qfree = 0; const log = []; const win = {};
    const queue = []; // leaky: times when slots are served
    for (const t of arr) {
      if (alg === 'tb') { tokens = Math.min(B, tokens + (t - lastT) * L / 1000); lastT = t; if (tokens >= 1) { tokens -= 1; res.push([t, 'ok', t]); } else res.push([t, 'rej']); }
      if (alg === 'lb') { while (queue.length && queue[0] <= t) queue.shift(); if (queue.length < B) { const st = Math.max(t, qfree); qfree = st + 1000 / L; queue.push(st); res.push([t, st - t > 5 ? 'q' : 'ok', st]); } else res.push([t, 'rej']); }
      if (alg === 'fw') { const w = Math.floor(t / 1000); win[w] = win[w] || 0; if (win[w] < L) { win[w]++; res.push([t, 'ok', t]); } else res.push([t, 'rej']); }
      if (alg === 'sl') { while (log.length && log[0] <= t - 1000) log.shift(); if (log.length < L) { log.push(t); res.push([t, 'ok', t]); } else res.push([t, 'rej']); }
      if (alg === 'sc') { const w = Math.floor(t / 1000), cur = win[w] || 0, prev = win[w - 1] || 0, frac = 1 - (t - w * 1000) / 1000; if (prev * frac + cur < L) { win[w] = cur + 1; res.push([t, 'ok', t]); } else res.push([t, 'rej']); }
    }
    const buckets = Array.from({ length: 40 }, () => [0, 0, 0]);
    for (const [t, s, st] of res) { const b = Math.min(39, Math.floor((s === 'rej' ? t : st) / 250)); buckets[b][s === 'ok' ? 0 : s === 'q' ? 2 : 1]++; }
    const okTimes = res.filter(r => r[1] !== 'rej').map(r => r[2]).sort((a, b) => a - b);
    const roll = []; let maxRoll = 0;
    for (let t = 1000; t <= 10000; t += 50) { let c = 0; for (const x of okTimes) if (x > t - 1000 && x <= t) c++; roll.push(c); maxRoll = Math.max(maxRoll, c); }
    const ok = res.filter(r => r[1] !== 'rej').length, rej = res.length - ok, delays = res.filter(r => r[1] === 'q').map(r => r[2] - r[0]);
    $('#aTiles', root).innerHTML = tiles([['OFFERED', res.length], ['ALLOWED', ok], ['REJECTED (429)', rej, rej ? 'bad' : 'good'], ['MOST IN ANY 1 s', maxRoll, maxRoll > L * 1.05 ? 'bad' : 'good'], ['AVG QUEUE DELAY', delays.length ? Math.round(delays.reduce((a, b) => a + b, 0) / delays.length) + ' ms' : '0 ms']]);
    bars($('#aCh', root), buckets.map(b => [b[0], b[2], b[1]]), { colors: [css('--good'), css('--acc2'), css('--bad')], labels: buckets.map((_, i) => i % 4 === 0 ? (i / 4) + 's' : ''), hline: L / 4, hlabel: 'limit per 250 ms' });
    lineChart($('#aRoll', root), [{ data: roll, color: css('--acc'), label: 'allowed in the trailing 1 s window', fill: true }], { hline: L, hlabel: 'limit', ymax: Math.max(L * 2.2, maxRoll * 1.1), xlabel: '1 s → 10 s' });
    $('#aNote', root).textContent = NOTES[alg];
  }
  bindSliders(root, ['aLim', 'aBurst', 'aRate'], {}, run);
  ['aAlg', 'aPat'].forEach(id => $('#' + id, root).onchange = run);
  requestAnimationFrame(run);
}

/* ======================= 6. Quorum replication ======================= */
function quorum(root) {
  root.innerHTML = `<div class="tool"><div class="card ctl">
    ${slider('qN', 'REPLICAS (N)', 3, 7, 1, 3)}
    ${slider('qW', 'WRITE QUORUM (W)', 1, 7, 1, 2)}
    ${slider('qR', 'READ QUORUM (R)', 1, 7, 1, 2)}
    <div><label><span><input type="checkbox" id="qLag" checked> Writes reach only W replicas (the rest lag)</span></label></div>
    <div><label><span><input type="checkbox" id="qRepair"> Read repair</span></label></div>
    <div class="pg-btns"><button class="btn primary" id="qWrite">Write next value</button><button class="btn" id="qRead">Read once</button><button class="btn" id="qRead100">Read 100×</button><button class="btn" id="qSync">Anti-entropy sync</button></div>
    <p class="note">Click a replica to take it down or bring it back. A write succeeds when W replicas acknowledge; a read asks R replicas and returns the newest version it sees.</p>
  </div><div class="card out"><div id="qRule"></div><svg id="qSvg" viewBox="0 0 720 300" class="pg-q"></svg><div id="qLog" class="pg-log"></div></div></div>`;
  let reps = [], ver = 0, logs = [];
  const log = (m, cls = '') => { logs.unshift(`<div class="${cls}">${m}</div>`); logs = logs.slice(0, 12); $('#qLog', root).innerHTML = logs.join(''); };
  const N = () => +$('#qN', root).value, W = () => Math.min(N(), +$('#qW', root).value), R = () => Math.min(N(), +$('#qR', root).value);
  const init = () => { reps = Array.from({ length: N() }, () => ({ v: 0, up: true })); ver = 0; logs = []; $('#qLog', root).innerHTML = ''; draw(); };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function write() {
    const up = reps.map((r, i) => i).filter(i => reps[i].up);
    if (up.length < W()) { log(`✕ Write v${ver + 1} FAILED: only ${up.length} replicas reachable, need W = ${W()}.`, 'bad'); return; }
    ver++;
    const targets = $('#qLag', root).checked ? shuffle(up).slice(0, W()) : up;
    targets.forEach(i => { reps[i].v = ver; });
    log(`✓ Wrote v${ver}: acknowledged by ${targets.map(i => 'R' + (i + 1)).join(', ')}.`, 'good');
  }
  function read(quiet) {
    const up = reps.map((r, i) => i).filter(i => reps[i].up);
    if (up.length < R()) { if (!quiet) log(`✕ Read FAILED: only ${up.length} replicas reachable, need R = ${R()}.`, 'bad'); return 'fail'; }
    const asked = shuffle(up).slice(0, R()), best = Math.max(...asked.map(i => reps[i].v));
    if ($('#qRepair', root).checked) asked.forEach(i => { reps[i].v = best; });
    const stale = best < ver;
    if (!quiet) log(`${stale ? '⚠' : '✓'} Read asked ${asked.map(i => `R${i + 1}(v${reps[i].v})`).join(', ')} → returned v${best}${stale ? ` — STALE (latest is v${ver})` : ''}.`, stale ? 'warn' : 'good');
    return stale ? 'stale' : 'ok';
  }
  function draw() {
    const n = N(), w = W(), r = R(), ok = r + w > n;
    $('#qRule', root).innerHTML = tiles([['R + W', `${r} + ${w} = ${r + w}`], ['VS N', `${ok ? '>' : '≤'} ${n}`, ok ? 'good' : 'bad'], ['GUARANTEE', ok ? 'reads see latest' : 'stale reads possible', ok ? 'good' : 'bad'], ['WRITES SURVIVE', `${n - w} failures`], ['READS SURVIVE', `${n - r} failures`]]);
    const svg = $('#qSvg', root), NS = 'http://www.w3.org/2000/svg'; svg.innerHTML = '';
    const mk = (t, a, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt !== undefined) e.textContent = txt; svg.appendChild(e); return e; };
    mk('rect', { x: 20, y: 120, width: 110, height: 60, rx: 10, fill: css('--node'), stroke: css('--acc2') }); mk('text', { x: 75, y: 155, 'text-anchor': 'middle', fill: css('--text'), 'font-size': 13 }, 'Coordinator');
    reps.forEach((rp, i) => {
      const x = 230 + (i % 4) * 120, y = n > 4 ? (i < 4 ? 70 : 210) : 150;
      mk('line', { x1: 130, y1: 150, x2: x - 40, y2: y, stroke: rp.up ? css('--line2') : css('--bad'), 'stroke-dasharray': rp.up ? '' : '5 5' });
      const g = mk('g', { 'data-r': i, style: 'cursor:pointer' });
      const c = document.createElementNS(NS, 'rect'); Object.entries({ x: x - 45, y: y - 32, width: 90, height: 64, rx: 10, fill: css('--node'), stroke: !rp.up ? css('--bad') : rp.v === ver ? css('--good') : css('--warn'), 'stroke-width': 2 }).forEach(([k, v]) => c.setAttribute(k, v)); g.appendChild(c);
      const t1 = document.createElementNS(NS, 'text'); Object.entries({ x, y: y - 6, 'text-anchor': 'middle', fill: css('--text'), 'font-size': 13, 'font-weight': 600 }).forEach(([k, v]) => t1.setAttribute(k, v)); t1.textContent = `R${i + 1}${rp.up ? '' : ' ✕'}`; g.appendChild(t1);
      const t2 = document.createElementNS(NS, 'text'); Object.entries({ x, y: y + 14, 'text-anchor': 'middle', fill: rp.v === ver ? css('--good') : css('--warn'), 'font-size': 12, 'font-family': 'IBM Plex Mono' }).forEach(([k, v]) => t2.setAttribute(k, v)); t2.textContent = rp.up ? `v${rp.v}` : 'down'; g.appendChild(t2);
    });
    mk('text', { x: 20, y: 290, fill: css('--muted'), 'font-size': 12 }, `latest written: v${ver} · green = has latest, amber = stale, red = down`);
  }
  $('#qSvg', root).onclick = e => { const g = e.target.closest('[data-r]'); if (!g) return; const r = reps[+g.dataset.r]; r.up = !r.up; log(`R${+g.dataset.r + 1} is now ${r.up ? 'UP' : 'DOWN'}.`); draw(); };
  $('#qWrite', root).onclick = () => { write(); draw(); };
  $('#qRead', root).onclick = () => { read(); draw(); };
  $('#qRead100', root).onclick = () => { const c = { ok: 0, stale: 0, fail: 0 }; for (let k = 0; k < 100; k++) c[read(true)]++; log(`100 reads: ${c.ok} fresh, ${c.stale} stale, ${c.fail} failed.`, c.stale || c.fail ? 'warn' : 'good'); draw(); };
  $('#qSync', root).onclick = () => { const best = Math.max(...reps.filter(r => r.up).map(r => r.v)); reps.forEach(r => { if (r.up) r.v = best; }); log(`Anti-entropy: live replicas synced to v${best}.`); draw(); };
  bindSliders(root, ['qN', 'qW', 'qR'], {}, id => { if (id === 'qN') init(); else draw(); });
  init();
}

/* ======================= 7. Queue & backpressure ======================= */
function queue(root) {
  root.innerHTML = `<div class="tool"><div class="card ctl">
    ${slider('uIn', 'PRODUCER RATE (msg/s)', 10, 1000, 10, 300)}
    ${slider('uC', 'CONSUMERS', 1, 30, 1, 4)}
    ${slider('uS', 'PROCESSING TIME (ms per message)', 5, 200, 5, 10)}
    ${slider('uQ', 'QUEUE CAPACITY', 50, 5000, 50, 1000)}
    ${select('uPol', 'WHEN THE QUEUE IS FULL', [['drop', 'Drop new messages (load shedding)'], ['block', 'Block the producer (backpressure)'], ['dlq', 'Send to a dead-letter queue']], 'block')}
    <div class="pg-btns"><button class="btn" id="uBurst">Traffic spike (5× for 3 s)</button><button class="btn" id="uReset">↻ Reset</button></div>
    <p class="note">Utilisation ρ = arrival rate × processing time ÷ consumers. Below 1 the queue drains; above 1 it grows until something gives. Little’s law: items in the system L = arrival rate λ × time in the system W.</p>
  </div><div class="card out"><div id="uTiles"></div><canvas class="pg-canvas" id="uCh" style="height:210px"></canvas><canvas class="pg-canvas" id="uCh2" style="height:170px"></canvas><p class="note" id="uNote"></p></div></div>`;
  let S;
  const reset = () => { S = { t: 0, q: [], busy: [], free: [], acc: 0, dropped: 0, dlq: 0, blocked: 0, done: 0, lat: [], hd: [], hl: [], win: 0, burstUntil: 0 }; };
  reset();
  function step(ms) {
    S.t += ms;
    const burst = S.t < S.burstUntil ? 5 : 1, rate = +$('#uIn', root).value * burst, cap = +$('#uQ', root).value, pol = $('#uPol', root).value;
    S.acc += rate * ms / 1000;
    while (S.acc >= 1) {
      if (S.q.length >= cap) { if (pol === 'drop') { S.dropped++; S.acc -= 1; continue; } if (pol === 'dlq') { S.dlq++; S.acc -= 1; continue; } S.blocked += S.acc; S.acc = 0; break; }
      S.q.push(S.t - (S.acc - 1) * 1000 / rate); S.acc -= 1;
    }
    const C = +$('#uC', root).value, svc = +$('#uS', root).value;
    while (S.free.length < C) S.free.push(S.t);
    S.free.length = C;
    // each consumer: finishes at free[i]; takes the next message that has arrived by then (exact hand-off)
    for (let i = 0; i < C; i++) {
      while (S.free[i] <= S.t && S.q.length) {
        const arr = S.q[0], start = Math.max(S.free[i], arr);
        if (start > S.t) break;
        S.q.shift(); const end = start + expo(svc); S.free[i] = end;
        if (end <= S.t) { S.done++; S.lat.push(end - arr); } else S.busy.push({ start: arr, end });
      }
      if (S.free[i] < S.t && !S.q.length) S.free[i] = S.t;
    }
    S.busy = S.busy.filter(b => { if (b.end <= S.t) { S.done++; S.lat.push(b.end - b.start); return false; } return true; });
    if (S.lat.length > 3000) S.lat = S.lat.slice(-2000);
    S.win += ms;
    if (S.win >= 250) { S.hd.push(S.q.length); S.hl.push(pct(S.lat.slice(-300), .99)); if (S.hd.length > 160) { S.hd.shift(); S.hl.shift(); } S.win = 0; }
  }
  $('#uBurst', root).onclick = () => { S.burstUntil = S.t + 3000; };
  $('#uReset', root).onclick = reset;
  bindSliders(root, ['uIn', 'uC', 'uS', 'uQ']);
  loop(root, dt => {
    for (let k = 0; k < 4; k++) step(dt / 4);
    const lam = +$('#uIn', root).value, C = +$('#uC', root).value, svc = +$('#uS', root).value, rho = lam * svc / 1000 / C;
    const W = S.lat.length ? S.lat.slice(-500).reduce((a, b) => a + b, 0) / Math.min(500, S.lat.length) : 0;
    $('#uTiles', root).innerHTML = tiles([['UTILISATION ρ', rho.toFixed(2), rho >= 1 ? 'bad' : rho > .8 ? '' : 'good'], ['QUEUE DEPTH', fmtN(S.q.length), S.q.length > +$('#uQ', root).value * .8 ? 'bad' : ''], ['P99 TIME IN SYSTEM', fmtN(S.hl.at(-1) || 0) + ' ms'], ['MAX THROUGHPUT', fmtN(C * 1000 / svc) + '/s'], ['DROPPED', fmtN(S.dropped), S.dropped ? 'bad' : ''], ['DEAD-LETTERED', fmtN(S.dlq), S.dlq ? 'bad' : ''], ['PRODUCER BLOCKED', fmtN(S.blocked), S.blocked ? 'bad' : ''], ['L = λ·W', fmtN(lam * W / 1000) + ' msgs']]);
    lineChart($('#uCh', root), [{ data: S.hd, color: css('--warn'), label: 'queue depth', fill: true }], { hline: +$('#uQ', root).value, hlabel: 'capacity', xlabel: 'last 40 s' });
    lineChart($('#uCh2', root), [{ data: S.hl, color: css('--acc2'), label: 'p99 time in system (ms)' }], { xlabel: 'last 40 s' });
    $('#uNote', root).textContent = rho >= 1 ? 'Arrivals exceed what consumers can process (ρ ≥ 1): the queue only grows. Add consumers, make processing faster, or shed load. A queue buys time; it does not add capacity.' : rho > .8 ? 'ρ is high: the queue absorbs bursts but waiting time rises sharply as ρ approaches 1 (queueing theory: wait ∝ ρ ÷ (1 − ρ)).' : 'Healthy: consumers keep up and spikes drain quickly.';
  });
}

/* ======================= 8. Tail latency & fan-out ======================= */
function tail(root) {
  root.innerHTML = `<div class="tool"><div class="card ctl">
    ${slider('tN', 'BACKENDS CALLED PER REQUEST (fan-out)', 1, 200, 1, 20)}
    ${slider('tMed', 'BACKEND MEDIAN (ms)', 2, 50, 1, 10)}
    ${slider('tP99', 'BACKEND P99 (ms)', 20, 1000, 10, 200)}
    <div><label><span><input type="checkbox" id="tHedge"> Hedged requests (resend after the backend p95)</span></label></div>
    <p class="note">The user’s request waits for the slowest of N parallel backend calls. Even if each backend is slow only 1% of the time, with 100 calls most user requests hit at least one slow call.</p>
  </div><div class="card out"><div id="tTiles"></div><div class="pg-sub">USER-FACING LATENCY DISTRIBUTION (4,000 simulated requests)</div><canvas class="pg-canvas" id="tHist" style="height:200px"></canvas><div class="pg-sub">CHANCE A USER REQUEST HITS AT LEAST ONE BACKEND P99: 1 − 0.99^N</div><canvas class="pg-canvas" id="tCurve" style="height:170px"></canvas></div></div>`;
  function run() {
    const N = +$('#tN', root).value, med = +$('#tMed', root).value, p99 = Math.max(med * 1.5, +$('#tP99', root).value), hedge = $('#tHedge', root).checked;
    const mu = Math.log(med), sigma = Math.log(p99 / med) / 2.326;
    const draw = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.exp(mu + sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)); };
    const p95 = Math.exp(mu + sigma * 1.645);
    const call = () => { const a = draw(); return hedge && a > p95 ? Math.min(a, p95 + draw()) : a; };
    const reqs = []; for (let k = 0; k < 4000; k++) { let m = 0; for (let j = 0; j < N; j++) m = Math.max(m, call()); reqs.push(m); }
    const single = []; for (let k = 0; k < 4000; k++) single.push(call());
    const P = p => pct(reqs, p);
    $('#tTiles', root).innerHTML = tiles([['USER P50', Math.round(P(.5)) + ' ms'], ['USER P99', Math.round(P(.99)) + ' ms', P(.99) > 2 * p99 ? 'bad' : ''], ['BACKEND P99', Math.round(pct(single, .99)) + ' ms'], ['REQUESTS HITTING A SLOW CALL', (100 * (1 - Math.pow(.99, N))).toFixed(0) + '%', N > 50 ? 'bad' : ''], ['EXTRA LOAD FROM HEDGING', hedge ? '≈5%' : '0%']]);
    const mx = pct(reqs, .995), bins = 40, h = new Array(bins).fill(0); for (const r of reqs) h[Math.min(bins - 1, Math.floor(r / mx * bins))]++;
    bars($('#tHist', root), h.map(v => [v]), { colors: [css('--acc')], labels: h.map((_, i) => i % 8 === 0 ? Math.round(i * mx / bins) + '' : '') });
    lineChart($('#tCurve', root), [{ data: Array.from({ length: 200 }, (_, i) => 100 * (1 - Math.pow(.99, i + 1))), color: css('--acc2'), label: '% of user requests', fill: true }], { ymax: 100, xlabel: 'fan-out 1 → 200', hline: 100 * (1 - Math.pow(.99, N)), hlabel: `N = ${N}` });
  }
  bindSliders(root, ['tN', 'tMed', 'tP99'], {}, run);
  $('#tHedge', root).onchange = run;
  requestAnimationFrame(run);
}
