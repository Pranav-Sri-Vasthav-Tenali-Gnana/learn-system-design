// Raft consensus simulator: 5 nodes, randomised election timeouts, RequestVote / AppendEntries over a
// network with delay, crashes (click a node), partitions and client commands. A faithful-but-small Raft:
// one vote per term, up-to-date log check, log matching with back-off, commit only current-term entries on a majority.
export function raft(root, { $, slider, tiles, loop }) {
  root.innerHTML = `<div class="tool"><div class="card ctl">
    ${slider('rSpeed', 'SIMULATION SPEED (% of real time)', 5, 100, 5, 20, '%')}
    ${slider('rDelay', 'NETWORK DELAY (ms, ± 50% jitter)', 2, 80, 2, 12, ' ms')}
    ${slider('rHb', 'HEARTBEAT INTERVAL (ms)', 20, 200, 10, 50, ' ms')}
    ${slider('rEt', 'ELECTION TIMEOUT MIN (ms, max = 2×)', 100, 600, 25, 150, ' ms')}
    ${slider('rLoss', 'PACKET LOSS (%)', 0, 50, 5, 0, '%')}
    <div class="pg-btns"><button class="btn primary" id="rCmd">Submit command</button><button class="btn" id="rKill">Kill leader</button><button class="btn" id="rPart">Partition leader + 1 away</button><button class="btn" id="rHeal">Heal network</button><button class="btn" id="rPause">Pause</button><button class="btn" id="rReset">↻ Reset</button></div>
    <p class="note">Click a node to crash or restart it. Coloured log cells are entries (colour = term); a solid cell is committed, a hollow one is not yet. Dots are messages in flight: <b style="color:var(--acc2)">votes</b>, <b style="color:var(--acc)">AppendEntries</b>, replies grey.</p>
    <p class="note"><b>Try:</b> (1) kill the leader and time the new election; (2) partition the leader with one follower, submit commands, and see they never commit on the minority side; heal and watch them get overwritten; (3) kill 3 of 5 nodes and confirm nothing commits; (4) set the election timeout close to the heartbeat interval or add packet loss and watch leadership flap.</p>
  </div><div class="card out"><div id="rTiles"></div><svg id="rSvg" viewBox="0 0 520 330" style="width:100%;max-height:360px"></svg><div id="rLogs" class="st-viz"></div><div id="rLog" class="pg-log"></div></div></div>`;

  const N = 5, MAJ = 3, POS = Array.from({ length: N }, (_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; return [260 + 125 * Math.cos(a), 160 + 125 * Math.sin(a)]; });
  const TERMC = ['#94a3b8', '#2dd4bf', '#a78bfa', '#fbbf24', '#60a5fa', '#f472b6', '#4ade80', '#fb923c', '#f87171', '#22d3ee'];
  const v = id => +$('#' + id, root).value;
  let S, logs = [], paused = false;
  const say = (m, cls = '') => { logs.unshift(`<div class="${cls}"><small>${(S.t / 1000).toFixed(2)} s</small> ${m}</div>`); logs = logs.slice(0, 12); $('#rLog', root).innerHTML = logs.join(''); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const newTimeout = () => S.t + rnd(v('rEt'), 2 * v('rEt'));

  function reset() {
    S = { t: 0, msgs: [], side: Array(N).fill(0), elections: 0, sent: 0, cmd: 0,
      n: Array.from({ length: N }, (_, i) => ({ id: i, alive: true, role: 'follower', term: 0, voted: null, log: [], commit: 0, deadline: 0, votes: new Set(), next: [], match: [], hbAt: 0 })) };
    S.n.forEach(x => x.deadline = newTimeout());
    logs = []; $('#rLog', root).innerHTML = ''; draw();
  }
  const leaders = () => S.n.filter(x => x.alive && x.role === 'leader').sort((a, b) => b.term - a.term);
  const leader = () => leaders()[0];
  const linked = (a, b) => S.n[a].alive && S.n[b].alive && S.side[a] === S.side[b];
  function send(from, to, m) {
    S.sent++;
    if (!linked(from, to) || Math.random() * 100 < v('rLoss')) { if (linked(from, to)) S.msgs.push({ ...m, from, to, t0: S.t, t1: S.t + v('rDelay'), lost: true }); return; }
    const d = v('rDelay') * rnd(0.5, 1.5);
    S.msgs.push({ ...m, from, to, t0: S.t, t1: S.t + d });
  }
  const lastTerm = x => x.log.length ? x.log[x.log.length - 1].term : 0;
  function stepDown(x, term) { if (x.role === 'leader') say(`N${x.id + 1} steps down (saw term ${term})`, 'warn'); x.term = term; x.role = 'follower'; x.voted = null; x.deadline = newTimeout(); }
  function startElection(x) {
    x.term++; x.role = 'candidate'; x.voted = x.id; x.votes = new Set([x.id]); x.deadline = newTimeout(); S.elections++;
    say(`N${x.id + 1} times out → candidate for term ${x.term}`);
    for (let j = 0; j < N; j++) if (j !== x.id) send(x.id, j, { k: 'RV', term: x.term, li: x.log.length, lt: lastTerm(x) });
  }
  function sendAppend(x, j) {
    const prev = x.next[j] - 1;
    send(x.id, j, { k: 'AE', term: x.term, prev, pt: prev > 0 ? x.log[prev - 1].term : 0, ents: x.log.slice(prev), lc: x.commit });
  }
  function becomeLeader(x) {
    x.role = 'leader'; x.next = Array(N).fill(x.log.length + 1); x.match = Array(N).fill(0); x.hbAt = S.t;
    say(`N${x.id + 1} becomes LEADER for term ${x.term} (${x.votes.size} votes)`, 'good');
    for (let j = 0; j < N; j++) if (j !== x.id) sendAppend(x, j);
  }
  function deliver(m) {
    const x = S.n[m.to]; if (!x.alive) return;
    if (m.term > x.term) stepDown(x, m.term);
    if (m.k === 'RV') {
      const upToDate = m.lt > lastTerm(x) || (m.lt === lastTerm(x) && m.li >= x.log.length);
      const grant = m.term === x.term && (x.voted === null || x.voted === m.from) && upToDate;
      if (grant) { x.voted = m.from; x.deadline = newTimeout(); }
      send(x.id, m.from, { k: 'RVR', term: x.term, ok: grant });
    } else if (m.k === 'RVR') {
      if (x.role === 'candidate' && m.term === x.term && m.ok) { x.votes.add(m.from); if (x.votes.size >= MAJ) becomeLeader(x); }
    } else if (m.k === 'AE') {
      if (m.term < x.term) return send(x.id, m.from, { k: 'AER', term: x.term, ok: false, mi: 0 });
      if (x.role !== 'follower') x.role = 'follower';
      x.deadline = newTimeout(); x.leader = m.from;
      if (m.prev > x.log.length || (m.prev > 0 && x.log[m.prev - 1].term !== m.pt)) return send(x.id, m.from, { k: 'AER', term: x.term, ok: false, mi: 0 });
      const dropped = x.log.slice(m.prev).filter((e, i) => !m.ents[i] || m.ents[i].term !== e.term).length;
      if (m.ents.length) { x.log = x.log.slice(0, m.prev).concat(m.ents.map(e => ({ ...e }))); }
      if (dropped && m.ents.length) say(`N${x.id + 1} overwrote ${dropped} uncommitted entr${dropped > 1 ? 'ies' : 'y'} from an old term`, 'warn');
      x.commit = Math.max(x.commit, Math.min(m.lc, x.log.length));
      send(x.id, m.from, { k: 'AER', term: x.term, ok: true, mi: m.prev + m.ents.length });
    } else if (m.k === 'AER') {
      if (x.role !== 'leader' || m.term !== x.term) return;
      if (m.ok) { x.match[m.from] = Math.max(x.match[m.from], m.mi); x.next[m.from] = x.match[m.from] + 1; advance(x); }
      else { x.next[m.from] = Math.max(1, x.next[m.from] - 1); sendAppend(x, m.from); }
    }
  }
  function advance(x) {
    for (let n = x.log.length; n > x.commit; n--) {
      const c = 1 + x.match.filter((m, j) => j !== x.id && m >= n).length;
      if (c >= MAJ && x.log[n - 1].term === x.term) { say(`Entry ${n} committed (stored on ${c}/5)`, 'good'); x.commit = n; break; }
    }
  }
  function tick(dt) {
    if (paused) return;
    const end = S.t + dt * v('rSpeed') / 100;
    while (S.t < end) {
      const step = Math.min(1, end - S.t); S.t += step;
      const due = S.msgs.filter(m => m.t1 <= S.t); S.msgs = S.msgs.filter(m => m.t1 > S.t);
      due.forEach(m => { if (!m.lost && linked(m.from, m.to)) deliver(m); });
      for (const x of S.n) {
        if (!x.alive) continue;
        if (x.role === 'leader') { if (S.t - x.hbAt >= v('rHb')) { x.hbAt = S.t; for (let j = 0; j < N; j++) if (j !== x.id) sendAppend(x, j); } }
        else if (S.t >= x.deadline) startElection(x);
      }
    }
    draw();
  }
  function draw() {
    const L = leader(), maxCommit = Math.max(0, ...S.n.filter(x => x.alive).map(x => x.commit));
    $('#rTiles', root).innerHTML = tiles([['TERM', Math.max(...S.n.map(x => x.term))], ['LEADER', L ? 'N' + (L.id + 1) : 'none', L ? 'good' : 'bad'], ['COMMITTED', maxCommit], ['ALIVE', S.n.filter(x => x.alive).length + '/5', S.n.filter(x => x.alive).length < MAJ ? 'bad' : ''], ['ELECTIONS', S.elections], ['MESSAGES', S.sent]]);
    let g = '';
    for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) {
      const ok = S.side[a] === S.side[b];
      g += `<line x1="${POS[a][0]}" y1="${POS[a][1]}" x2="${POS[b][0]}" y2="${POS[b][1]}" stroke="var(--line)" stroke-width="1" ${ok ? '' : 'stroke-dasharray="3 5" opacity=".35"'}/>`;
    }
    for (const m of S.msgs) {
      const f = Math.min(1, (S.t - m.t0) / (m.t1 - m.t0)), [x0, y0] = POS[m.from], [x1, y1] = POS[m.to];
      const col = m.k === 'RV' ? 'var(--acc2)' : m.k === 'AE' ? 'var(--acc)' : 'var(--muted)';
      g += `<circle cx="${x0 + (x1 - x0) * f}" cy="${y0 + (y1 - y0) * f}" r="${m.k.endsWith('R') ? 2.5 : 4}" fill="${m.lost ? 'var(--bad)' : col}" ${m.lost ? 'opacity=".5"' : ''}/>`;
    }
    S.n.forEach((x, i) => {
      const [cx, cy] = POS[i], stroke = !x.alive ? 'var(--bad)' : x.role === 'leader' ? 'var(--good)' : x.role === 'candidate' ? 'var(--warn)' : 'var(--line)';
      const prog = x.alive && x.role !== 'leader' ? Math.max(0, Math.min(1, 1 - (x.deadline - S.t) / (2 * v('rEt')))) : 0;
      g += `<g data-n="${i}" style="cursor:pointer"><circle cx="${cx}" cy="${cy}" r="30" fill="var(--panel2)" stroke="${stroke}" stroke-width="${x.role === 'leader' ? 3 : 2}" ${x.alive ? '' : 'stroke-dasharray="4 3" opacity=".6"'}/>`;
      if (prog) g += `<circle cx="${cx}" cy="${cy}" r="34" fill="none" stroke="var(--warn)" stroke-width="2" stroke-dasharray="${(prog * 213.6).toFixed(1)} 300" transform="rotate(-90 ${cx} ${cy})" opacity=".6"/>`;
      g += `<text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text)">N${i + 1}</text><text x="${cx}" y="${cy + 11}" text-anchor="middle" font-size="9.5" fill="var(--muted)">${x.alive ? (x.role === 'leader' ? 'LEADER' : x.role) + ' · t' + x.term : 'DOWN'}</text></g>`;
    });
    if (S.side.some(s => s)) g += `<text x="10" y="320" font-size="11" fill="var(--warn)">Partition: {${S.n.filter((_, i) => S.side[i]).map(x => 'N' + (x.id + 1)).join(', ')}} cut off</text>`;
    const svg = $('#rSvg', root); svg.innerHTML = g;
    svg.querySelectorAll('[data-n]').forEach(el => el.onclick = () => { const x = S.n[+el.dataset.n]; x.alive = !x.alive; if (x.alive) { x.role = 'follower'; x.deadline = newTimeout(); say(`N${x.id + 1} restarts (log kept on disk, term ${x.term})`); } else say(`N${x.id + 1} crashes`, 'warn'); draw(); });
    $('#rLogs', root).innerHTML = S.n.map((x, i) => `<div class="st-row" style="grid-template-columns:60px 1fr 120px"><b>N${i + 1}</b><span class="st-files">${x.log.map((e, k) => `<span title="#${k + 1} term ${e.term}: ${e.cmd}" style="display:inline-block;width:14px;height:14px;border-radius:3px;border:2px solid ${TERMC[e.term % TERMC.length]};background:${k < x.commit ? TERMC[e.term % TERMC.length] : 'transparent'}"></span>`).join('') || '<small>empty</small>'}</span><small>len ${x.log.length} · commit ${x.commit}</small></div>`).join('');
  }
  $('#rCmd', root).onclick = () => {
    const Ls = leaders(); if (!Ls.length) return say('No leader right now: the client must retry later.', 'warn');
    ++S.cmd;   // clients on both sides of a partition may reach a node that believes it is leader
    for (const L of Ls) { L.log.push({ term: L.term, cmd: 'set x=' + S.cmd }); L.match[L.id] = L.log.length; say(`Client → N${L.id + 1}: append entry ${L.log.length} (term ${L.term})${Ls.length > 1 && L !== Ls[0] ? ' on the minority side' : ''}`); }
    draw();
  };
  $('#rKill', root).onclick = () => { const L = leader(); if (!L) return say('No leader to kill.'); L.alive = false; say(`N${L.id + 1} (leader) crashes`, 'warn'); draw(); };
  $('#rPart', root).onclick = () => {
    const L = leader(); if (!L) return say('Wait for a leader first.');
    const buddy = (L.id + 1) % N; S.side = S.side.map((_, i) => (i === L.id || i === buddy) ? 1 : 0);
    say(`Partition: {N${L.id + 1}, N${buddy + 1}} | rest. The old leader cannot reach a majority.`, 'warn'); draw();
  };
  $('#rHeal', root).onclick = () => { S.side = Array(N).fill(0); say('Network healed.', 'good'); draw(); };
  $('#rPause', root).onclick = () => { paused = !paused; $('#rPause', root).textContent = paused ? 'Resume' : 'Pause'; };
  $('#rReset', root).onclick = reset;
  root.querySelectorAll('input[type=range]').forEach(el => { const u = { rSpeed: '%', rDelay: ' ms', rHb: ' ms', rEt: ' ms', rLoss: '%' }[el.id]; el.addEventListener('input', () => { $('#' + el.id + 'V', root).textContent = el.value + u; }); });
  reset();
  loop(root, tick);
}
