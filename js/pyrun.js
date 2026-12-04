// Python runtime for guided-project code tasks: one Pyodide worker (copied from Dunder, without the visualizer).
// stop() terminates the worker (killing runaway code) and starts a fresh one.
let worker = null, readyP = null, seq = 0, statusFn = () => {}, version = '';
const pending = new Map();
export function onStatus(fn) { statusFn = fn; if (version) fn(`Python ${version} ready`); }
export function boot() {
  if (worker) return readyP;
  worker = new Worker(new URL('./pyworker.js', import.meta.url));
  statusFn('Loading Python (≈10 MB, cached after the first visit)…');
  readyP = new Promise((res, rej) => {
    worker.onmessage = e => {
      const m = e.data;
      if (m.type === 'ready') { version = m.version; statusFn(`Python ${m.version} ready`); res(); }
      else if (m.type === 'fatal') { statusFn('Could not load Python: ' + m.error); rej(new Error(m.error)); }
      else if (m.type === 'done') { pending.get(m.id)?.(m); pending.delete(m.id); }
    };
  });
  return readyP;
}
const send = msg => boot().then(() => new Promise(res => { const id = ++seq; pending.set(id, res); worker.postMessage({ id, ...msg }); }));
export const run = (code, tests) => send({ code, tests });
export function stop() {
  worker?.terminate(); worker = null; version = '';
  pending.forEach(res => res({ ok: false, out: '', error: 'Stopped. (The Python worker was restarted.)', ms: 0 })); pending.clear();
  statusFn('Restarting Python…'); return boot();
}
