// Storage engines simulator: Bitcask-style log + hash index vs an LSM-tree (leveled or size-tiered).
// Counts user bytes, disk bytes (WAL + flushes + compaction), files touched per read, and space amplification.
export function storage(root, { $, slider, select, tiles }) {
  root.innerHTML = `<div class="tool"><div class="card ctl">
    ${select('sMode', 'ENGINE', [['lsm', 'LSM-tree (memtable + SSTables)'], ['log', 'Log + hash index (Bitcask)']], 'lsm')}
    ${select('sComp', 'LSM COMPACTION', [['leveled', 'Leveled (non-overlapping levels, ×10)'], ['tiered', 'Size-tiered (merge 4 similar runs)']], 'leveled')}
    ${slider('sKeys', 'DISTINCT KEYS', 100, 5000, 100, 1000)}
    ${slider('sMem', 'MEMTABLE / SEGMENT SIZE (records)', 20, 400, 20, 100)}
    <div><label><span><input type="checkbox" id="sBloom" checked> Bloom filters (1% false positives)</span></label></div>
    <div class="pg-btns"><button class="btn primary" id="sW1">Write 100</button><button class="btn" id="sW10">Write 2,000</button><button class="btn" id="sGet">Read an existing key</button><button class="btn" id="sMiss">Read a missing key</button><button class="btn" id="sRead100">100 random reads</button><button class="btn" id="sCompact">Compact now</button><button class="btn" id="sReset">↻ Reset</button></div>
    <p class="note">Each record is 100 bytes. Writes update random keys, so most of the log quickly becomes obsolete values. Watch disk bytes, write amplification, and how many files a read touches.</p>
    <p class="note"><b>Try:</b> (1) LSM, write 2,000 several times, compare leveled vs size-tiered write amplification; (2) read missing keys with and without Bloom filters; (3) switch to the log engine and watch space amplification until you compact.</p>
  </div><div class="card out"><div id="sTiles"></div><div id="sViz" class="st-viz"></div><div id="sLog" class="pg-log"></div></div></div>`;

  const REC = 100;
  let S, logs = [];
  const log = (m, cls = '') => { logs.unshift(`<div class="${cls}">${m}</div>`); logs = logs.slice(0, 10); $('#sLog', root).innerHTML = logs.join(''); };
  const mode = () => $('#sMode', root).value, comp = () => $('#sComp', root).value, K = () => +$('#sKeys', root).value, M = () => +$('#sMem', root).value, bloom = () => $('#sBloom', root).checked;
  function reset() {
    S = { user: 0, disk: 0, seq: 0, mem: new Map(), l0: [], levels: [], runs: [], segs: [[]], index: new Map(), lastTouched: null, reads: 0, touchedTotal: 0 };
    logs = []; $('#sLog', root).innerHTML = ''; draw();
  }
  const mergeRuns = runs => { const out = new Map(); for (const r of runs) for (const [k, v] of r) if (!out.has(k) || out.get(k) < v) out.set(k, v); return out; };
  // ---------- LSM ----------
  function flush() {
    if (!S.mem.size) return;
    const run = new Map([...S.mem.entries()].sort((a, b) => a[0] - b[0]));
    S.disk += run.size * REC; S.mem = new Map();
    if (comp() === 'leveled') S.l0.unshift(run); else S.runs.unshift(run);
    compactAuto();
  }
  const cap = i => M() * 4 * Math.pow(10, i);       // L1 = 4 memtables, ×10 per level
  function compactAuto(force = false) {
    if (comp() === 'leveled') {
      if (S.l0.length >= 4 || (force && S.l0.length)) {
        const merged = mergeRuns([S.levels[0] || new Map(), ...[...S.l0].reverse()]);
        S.disk += merged.size * REC; S.levels[0] = merged; S.l0 = [];
        log(`L0 → L1 compaction: rewrote ${merged.size} records`, 'warn');
      }
      for (let i = 0; i < S.levels.length; i++) {
        const L = S.levels[i];
        if (L && (L.size > cap(i) || (force && i < S.levels.length - 1))) {
          const merged = mergeRuns([S.levels[i + 1] || new Map(), L]);
          S.disk += merged.size * REC; S.levels[i + 1] = merged; S.levels[i] = new Map();
          log(`L${i + 1} → L${i + 2} compaction: rewrote ${merged.size} records`, 'warn');
        }
      }
    } else {
      let again = true;
      while (again) {
        again = false;
        const tier = r => Math.floor(Math.log(Math.max(1, r.size / M())) / Math.log(4) + 1e-9);
        const groups = {};
        S.runs.forEach((r, i) => { (groups[tier(r)] ||= []).push(i); });
        for (const t in groups) if (groups[t].length >= 4) {
          const idx = groups[t].slice(0, 4), chosen = idx.map(i => S.runs[i]);
          const merged = mergeRuns([...chosen].reverse());
          S.disk += merged.size * REC;
          S.runs = S.runs.filter((_, i) => !idx.includes(i)); S.runs.splice(Math.min(...idx), 0, merged);
          log(`Tier ${t}: merged 4 runs → ${merged.size} records`, 'warn'); again = true; break;
        }
      }
      if (force && S.runs.length > 1) { const merged = mergeRuns([...S.runs].reverse()); S.disk += merged.size * REC; S.runs = [merged]; log(`Full compaction → ${merged.size} records`, 'warn'); }
    }
  }
  function lsmRuns() { return comp() === 'leveled' ? [...S.l0, ...S.levels.filter(Boolean)] : S.runs; }
  function lsmGet(k) {
    if (S.mem.has(k)) return 0;
    let touched = 0;
    for (const r of lsmRuns()) {
      if (!r.size) continue;
      if (r.has(k)) return touched + 1;
      if (!bloom() || Math.random() < 0.01) touched++;
    }
    return touched;
  }
  // ---------- Log + hash ----------
  function logPut(k) {
    let seg = S.segs[S.segs.length - 1];
    if (seg.length >= M()) { seg = []; S.segs.push(seg); }
    seg.push([k, ++S.seq]); S.index.set(k, S.segs.length - 1); S.disk += REC;
  }
  function logCompact() {
    const frozen = S.segs.slice(0, -1); if (!frozen.length) return;
    const latest = new Map();
    frozen.forEach((seg, si) => seg.forEach(([k, v]) => { if (S.index.get(k) === si) latest.set(k, v); }));
    const merged = [...latest.entries()];
    const segs = [];
    for (let i = 0; i < merged.length; i += M()) segs.push(merged.slice(i, i + M()));
    const active = S.segs[S.segs.length - 1];
    S.segs = [...segs, active]; S.disk += merged.length * REC;
    S.index = new Map(); S.segs.forEach((seg, si) => seg.forEach(([k]) => S.index.set(k, si)));
    log(`Compacted ${frozen.length} frozen segments → ${segs.length} (${merged.length} live records rewritten)`, 'warn');
  }
  // ---------- actions ----------
  function write(n) {
    for (let i = 0; i < n; i++) {
      const k = 1 + Math.floor(Math.random() * K());
      S.user += REC;
      if (mode() === 'log') logPut(k);
      else { S.disk += REC; S.mem.set(k, ++S.seq); if (S.mem.size >= M()) flush(); }   // WAL + memtable
    }
    log(`Wrote ${n} records`); draw();
  }
  function read(missing) {
    const live = liveKeys(); let k;
    if (missing) k = K() + 1 + Math.floor(Math.random() * 1e6);
    else { const arr = [...live]; if (!arr.length) return log('Nothing written yet.'); k = arr[Math.floor(Math.random() * arr.length)]; }
    const t = mode() === 'log' ? (S.index.has(k) ? 1 : 0) : lsmGet(k);
    S.lastTouched = t; S.reads++; S.touchedTotal += t;
    return t;
  }
  function liveKeys() {
    if (mode() === 'log') return new Set(S.index.keys());
    const s = new Set(S.mem.keys()); for (const r of lsmRuns()) for (const k of r.keys()) s.add(k); return s;
  }
  function diskRecords() { return mode() === 'log' ? S.segs.reduce((a, s) => a + s.length, 0) : lsmRuns().reduce((a, r) => a + r.size, 0); }
  function draw() {
    const live = liveKeys().size, onDisk = diskRecords();
    $('#sTiles', root).innerHTML = tiles([['USER BYTES', fmt(S.user)], ['DISK BYTES WRITTEN', fmt(S.disk)], ['WRITE AMPLIFICATION', S.user ? (S.disk / S.user).toFixed(1) + '×' : '—', S.user && S.disk / S.user > 8 ? 'bad' : ''], ['SPACE AMPLIFICATION', live ? (onDisk / live).toFixed(2) + '×' : '—', live && onDisk / live > 2 ? 'bad' : 'good'], ['FILES TOUCHED (LAST READ)', S.lastTouched ?? '—'], ['AVG FILES PER READ', S.reads ? (S.touchedTotal / S.reads).toFixed(2) : '—'], ['LIVE KEYS', live]]);
    let html = '';
    if (mode() === 'log') {
      html += `<div class="st-row"><b>Hash index</b><span class="note">${S.index.size} keys in memory → segment + offset</span></div>`;
      S.segs.forEach((seg, si) => {
        const liveCount = seg.reduce((a, [k, v]) => a + (S.index.get(k) === si && isLatest(k, v, si) ? 1 : 0), 0);
        html += `<div class="st-row"><b>seg-${si + 1}${si === S.segs.length - 1 ? ' (active)' : ''}</b><span class="st-file" style="width:${Math.max(4, seg.length / M() * 100)}%"><i style="width:${seg.length ? liveCount / seg.length * 100 : 0}%"></i></span><small>${seg.length} rec · ${liveCount} live</small></div>`;
      });
    } else {
      html += `<div class="st-row"><b>Memtable</b><span class="st-file mem" style="width:${S.mem.size / M() * 100}%"></span><small>${S.mem.size}/${M()}</small></div>`;
      if (comp() === 'leveled') {
        html += `<div class="st-row"><b>L0</b><span class="st-files">${S.l0.map(r => `<span class="st-file" style="width:${Math.max(18, r.size / M() * 60)}px" title="${r.size} records"></span>`).join('') || '<small>empty</small>'}</span><small>${S.l0.length} files (overlapping)</small></div>`;
        S.levels.forEach((L, i) => { if (!L) return; const files = Math.ceil(L.size / M()); html += `<div class="st-row"><b>L${i + 1}</b><span class="st-files">${Array.from({ length: Math.min(files, 40) }, () => '<span class="st-file lv" style="width:18px"></span>').join('')}${files > 40 ? '<small>…</small>' : ''}</span><small>${L.size} rec · cap ${cap(i)}</small></div>`; });
      } else {
        S.runs.forEach((r, i) => { html += `<div class="st-row"><b>run ${i + 1}</b><span class="st-file" style="width:${Math.max(3, Math.min(100, r.size / K() * 100))}%"></span><small>${r.size} rec</small></div>`; });
      }
    }
    $('#sViz', root).innerHTML = html;
  }
  function isLatest(k, v, si) { const seg = S.segs[si]; for (let i = seg.length - 1; i >= 0; i--) if (seg[i][0] === k) return seg[i][1] === v; return false; }
  const fmt = b => b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : b >= 1e3 ? (b / 1e3).toFixed(1) + ' KB' : b + ' B';
  $('#sW1', root).onclick = () => write(100);
  $('#sW10', root).onclick = () => write(2000);
  $('#sGet', root).onclick = () => { const t = read(false); if (t !== undefined) log(`Read existing key: touched ${t} file(s)`, 'good'); draw(); };
  $('#sMiss', root).onclick = () => { const t = read(true); log(`Read missing key: touched ${t} file(s)${mode() === 'lsm' && !bloom() ? ' (no Bloom filters: every file)' : ''}`, t > 1 ? 'warn' : 'good'); draw(); };
  $('#sRead100', root).onclick = () => { let tot = 0; for (let i = 0; i < 100; i++) tot += read(Math.random() < 0.5) || 0; log(`100 reads (half missing): ${(tot / 100).toFixed(2)} files per read on average`); draw(); };
  $('#sCompact', root).onclick = () => { if (mode() === 'log') logCompact(); else { flush(); compactAuto(true); } draw(); };
  $('#sReset', root).onclick = reset;
  ['sMode', 'sComp'].forEach(id => $('#' + id, root).onchange = reset);
  $('#sBloom', root).onchange = draw;
  root.querySelectorAll('input[type=range]').forEach(el => el.addEventListener('input', () => { $('#' + el.id + 'V', root).textContent = el.value; }));
  ['sKeys', 'sMem'].forEach(id => $('#' + id, root).addEventListener('change', reset));
  reset();
}
