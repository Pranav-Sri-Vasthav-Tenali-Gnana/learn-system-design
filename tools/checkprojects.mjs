// Validates guided projects (js/projects/<id>.js). Usage: node tools/checkprojects.mjs [id …] [--py <dir>]
// Checks: 40–60 steps; every step has a phase, name, heading and text; nodes exist, are shown before use and fit
// the 1000×520 canvas; every task has a question, ≥1 valid learning link (hub course ids, Fanout ids, resource
// numbers, https URLs), a hint and an answer; choice answers in range; estimates computable; order tasks ≥ 3 items;
// board checks pass on the task's own solution diagram; code tasks have starter, tests and solution.
// --py <dir> writes each code task as <dir>/<project>-<step>.py (solution + tests) so they can be run with Python.
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const imp = p => import(pathToFileURL(resolve(p)).href);
const { PROJECTS } = await imp('js/projects/index.js');
const { byId } = await imp('js/course.js');
const { HUB } = await imp('js/hub.js');
const { RES } = await imp('js/resources.js');
const RESN = new Set(RES.map(r => r[0]));
const args = process.argv.slice(2), pyAt = args.indexOf('--py'), pyDir = pyAt >= 0 ? args[pyAt + 1] : null;
const ids = args.filter((a, i) => !a.startsWith('--') && !(pyAt >= 0 && i === pyAt + 1));
const want = ids.length ? ids : PROJECTS.filter(p => p.ready).map(p => p.id);
if (pyDir) mkdirSync(pyDir, { recursive: true });

// Same conversion as board.js sceneToBoard (kept in sync by hand; types come from t2, k or icon).
const ICON2TYPE = { server: 'service', db: 'sql', user: 'client', search: 'search', globe: 'cdn', shield: 'waf', bolt: 'cache', layers: 'queue', chart: 'monitor', llm: 'llm', brain: 'embed', lock: 'auth', key: 'kv', clock: 'cron', gear: 'worker', chat: 'ws', route: 'gateway', scale: 'lb', flag: 'idgen', folder: 'obj', doc: 'obj', grid: 'warehouse', sparkle: 'vector', graph: 'nosql', code: 'service', tool: 'service', filter: 'gateway', eye: 'monitor', dollar: 'extapi', chip: 'iot', play: 'service' };
function toBoard(defs, st) {
  const shown = new Set(st.show), nodes = [];
  for (const [id, d0] of Object.entries(defs)) {
    if (!shown.has(id)) continue;
    const d = { ...d0, ...(st.n[id] || {}) };
    if (d.k === 'plot') continue;
    let type = d.k === 'class' ? 'class' : d.k === 'db' ? 'sql' : d.k === 'user' ? 'users' : d.k === 'text' || d.k === 'chips' ? 'note' : d.k === 'doc' ? 'obj' : (ICON2TYPE[d.i] || 'service');
    if (d.t2) type = d.t2;
    nodes.push({ id, type, label: d.k === 'text' ? d.t : String(d.l || ''), props: d.props || {} });
  }
  const ok = new Set(nodes.map(n => n.id));
  const edges = st.f.filter(([a, b]) => ok.has(a) && ok.has(b)).map(([a, b, kind]) => ({ from: a, to: b, style: kind === 'acc2' ? 'async' : kind === 'dim' ? 'data' : 'sync' }));
  return { nodes, edges };
}
function helpers(B) {
  const arr = t => Array.isArray(t) ? t : [t], node = id => B.nodes.find(n => n.id === id);
  const of = t => B.nodes.filter(n => arr(t).includes(n.type));
  const reach = (a, b) => { const tg = new Set(of(b).map(n => n.id)), seen = new Set(), st = of(a).map(n => n.id); while (st.length) { const id = st.pop(); for (const e of B.edges) if (e.from === id && !seen.has(e.to)) { if (tg.has(e.to)) return true; seen.add(e.to); st.push(e.to); } } return false; };
  return {
    has: (t, n = 1) => of(t).length >= n, count: t => of(t).length, reach,
    link: (a, b) => B.edges.some(e => arr(a).includes(node(e.from)?.type) && arr(b).includes(node(e.to)?.type)),
    rep: (t, n) => of(t).some(x => +(x.props?.replicas || 1) >= n),
    noOverload: () => true,
    named: re => B.nodes.some(n => re.test(n.label || '')),
    linkN: (ra, rb) => B.edges.some(e => ra.test(node(e.from)?.label || '') && rb.test(node(e.to)?.label || '')),
    async: (a, b) => B.edges.some(e => e.style === 'async' && arr(a).includes(node(e.from)?.type) && arr(b).includes(node(e.to)?.type)),
  };
}
const SIZE = d => d.k === 'text' ? [d.w || 300, 40] : d.k === 'class' ? [d.w || 200, 30 + (/^«/.test(d.sub || '') ? 13 : 0) + Math.max(1, (d.fs || []).length) * 14 + Math.max(1, (d.ms || []).length) * 14 + 18] : d.k === 'chips' ? [d.w || 300, 50] : [d.w || 150, 62];   // mirrors scene.js size()

let problems = 0;
const bad = (P, i, msg) => { problems++; console.log(`${P}${i >= 0 ? ' step ' + (i + 1) : ''}: ${msg}`); };
for (const id of want) {
  const meta = PROJECTS.find(p => p.id === id); if (!meta) { bad(id, -1, 'not in catalogue'); continue; }
  const P = (await imp(`js/projects/${id}.js`)).default;
  const n = P.steps.length, tasks = P.steps.filter(s => s.task).length;
  if (n < 40 || n > 60) bad(id, -1, `${n} steps (want 40–60)`);
  if (!P.brief || !P.met) bad(id, -1, 'missing brief or met');
  for (const [nid, d] of Object.entries(P.nodes)) {
    if (nid === 'f') bad(id, -1, 'node named f');
    const [w, h] = SIZE(d);
    if (d.x - w / 2 < -2 || d.x + w / 2 > 1002 || d.y - h / 2 < -2 || d.y + h / 2 > 522) bad(id, -1, `node ${nid} outside the canvas (${d.x},${d.y} ${w}×${h})`);
  }
  const st = { show: Object.keys(P.nodes), n: {}, f: [], m: [] };
  const apply = s => {
    if (s.show) st.show = s.show; if (s.add) st.show = [...new Set([...st.show, ...s.add])]; if (s.hide) st.show = st.show.filter(x => !s.hide.includes(x));
    if (s.o) for (const k in s.o) st.n[k] = s.o[k] === null ? {} : { ...(st.n[k] || {}), ...s.o[k] };
    if (s.f) st.f = s.f; if (s.fa) st.f = [...st.f, ...s.fa]; if (s.m) st.m = s.m;
  };
  const verify = (s, i, label) => {
    for (const k of [...(s.show || []), ...(s.add || []), ...(s.hide || []), ...Object.keys(s.o || {})]) if (!P.nodes[k]) bad(id, i, `${label}unknown node ${k}`);
    const shown = new Set(st.show);
    for (const [a, b] of [...(s.f || []), ...(s.fa || [])]) { if (!P.nodes[a] || !P.nodes[b]) bad(id, i, `${label}flow uses unknown node ${a}/${b}`); else if (!shown.has(a) || !shown.has(b)) bad(id, i, `${label}flow ${a}→${b} uses a hidden node`); }
    for (const k of Object.keys(s.o || {})) if (!shown.has(k) && P.nodes[k]) bad(id, i, `${label}changes hidden node ${k}`);
  };
  if (P.steps[0] && !P.steps[0].show) bad(id, 0, 'step 1 needs show (otherwise every node starts visible)');
  P.steps.forEach((s, i) => {
    if (!s.ph || !s.n || !s.h) bad(id, i, 'missing ph/n/h');
    if (!(s.p?.length || s.table)) bad(id, i, 'no text');
    for (const x of [s.h, ...(s.p || [])]) if (/\*[^*\s][^*]*$/.test(x || '') && !/\*\*/.test(x)) bad(id, i, 'odd * in text (use ∗ for multiplicities)');
    apply(s); verify(s, i, '');
    if (s.code && pyDir) writeFileSync(`${pyDir}/${id}-${String(i + 1).padStart(2, '0')}-show.py`, s.code.src);
    const T = s.task;
    if (!T) { if (s.learn) checkLinks(id, i, s.learn); return; }
    if (!T.q || !T.hint || !T.answer) bad(id, i, 'task needs q, hint and answer');
    if (!T.learn?.length) bad(id, i, 'task has no learning links'); else checkLinks(id, i, T.learn);
    if (T.k === 'mcq') { if (!(T.ans >= 0 && T.ans < T.opts.length)) bad(id, i, 'mcq answer out of range'); }
    else if (T.k === 'multi') { if (!Array.isArray(T.ans) || T.ans.some(a => a < 0 || a >= T.opts.length)) bad(id, i, 'multi answers bad'); }
    else if (T.k === 'num') { let v; try { v = T.calc ? Function(`return (${T.calc})`)() : T.ans; } catch (e) { bad(id, i, 'calc error ' + e.message); } if (!isFinite(v)) bad(id, i, 'estimate not a number'); }
    else if (T.k === 'order') { if (!(T.items?.length >= 3)) bad(id, i, 'order needs ≥3 items'); }
    else if (T.k === 'code') { if (!T.code?.starter || !T.code?.tests || !T.code?.solution) bad(id, i, 'code needs starter/tests/solution'); else if (pyDir) writeFileSync(`${pyDir}/${id}-${String(i + 1).padStart(2, '0')}.py`, T.code.solution + '\n\n# ---- tests ----\n' + T.code.tests + '\nprint("tests passed")\n'); }
    else if (T.k === 'board') {
      if (!T.board?.checks?.length) bad(id, i, 'board task without checks');
      if (!T.sol) bad(id, i, 'board task needs sol (the reference diagram)');
    } else if (T.k !== 'text') bad(id, i, 'unknown task kind ' + T.k);
    if (T.sol) {
      const snap = JSON.stringify(st);
      apply(T.sol); verify(T.sol, i, 'sol: ');
      if (T.k === 'board') { const h = helpers(toBoard(P.nodes, st)); for (const [d, f] of T.board.checks) { let ok = false; try { ok = !!f(h); } catch { } if (!ok) bad(id, i, `reference design fails board check “${d}”`); } }
      Object.assign(st, JSON.parse(snap)); apply(T.sol);   // past tasks keep their solution on the diagram
    }
  });
  console.log(`${id}: ${n} steps, ${tasks} tasks`);
}
function checkLinks(id, i, list) {
  for (const l of list) {
    if (l[0] === 'h') { if (!HUB[l[1]]?.ls[l[2]]) bad(id, i, `hub link ${l[1]}/${l[2]} not found`); }
    else if (l[0] === 'f') { if (!byId[l[1]]) bad(id, i, `Fanout lesson ${l[1]} not found`); }
    else if (l[0] === 'r') { if (!RESN.has(l[1])) bad(id, i, `resource #${l[1]} not found`); }
    else if (l[0] === 'x') { if (!/^https:\/\//.test(l[2] || '')) bad(id, i, `external link needs https: ${l[2]}`); }
    else bad(id, i, 'unknown link kind ' + l[0]);
  }
}
console.log(`${want.length} projects, ${problems} problems`);
process.exit(problems ? 1 : 0);
