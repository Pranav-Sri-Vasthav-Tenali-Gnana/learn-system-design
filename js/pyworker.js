// Runs Python (CPython 3.12 compiled to WebAssembly by Pyodide) off the main thread, so the page stays
// responsive and the playground can terminate this worker to stop runaway code.
importScripts('https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js');
const ready = loadPyodide();
ready.then(py => postMessage({ type: 'ready', version: py.runPython('import sys; sys.version.split()[0]') }))
  .catch(e => postMessage({ type: 'fatal', error: String(e) }));

// Keep only the user's frames in tracebacks (drop Pyodide's internal ones).
const clean = msg => {
  const lines = String(msg).split('\n'), out = [];
  for (let i = 0; i < lines.length; i++) {
    if (/File "\/lib\/python3\d+\.zip|_pyodide|File "\/lib\/python/.test(lines[i])) { if (lines[i + 1] && /^\s{4}/.test(lines[i + 1])) i++; continue; }
    out.push(lines[i]);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
};

onmessage = async e => {
  const { id, code, tests } = e.data;
  const py = await ready;
  const out = [];
  py.setStdout({ batched: s => out.push(s) });
  py.setStderr({ batched: s => out.push(s) });
  const ns = py.globals.get('dict')();
  ns.set('__name__', '__main__');
  const t0 = performance.now();
  try {
    await py.loadPackagesFromImports(code);
    await py.runPythonAsync(code, { globals: ns, filename: '<your code>' });
  } catch (err) {
    return postMessage({ id, type: 'done', ok: false, out: out.join('\n'), error: clean(err.message), ms: performance.now() - t0 });
  }
  let test = null;
  if (tests) {
    try { await py.runPythonAsync(tests, { globals: ns, filename: '<tests>' }); test = { passed: true }; }
    catch (err) { test = { passed: false, error: clean(err.message) }; }
  }
  postMessage({ id, type: 'done', ok: true, out: out.join('\n'), test, ms: performance.now() - t0 });
};
