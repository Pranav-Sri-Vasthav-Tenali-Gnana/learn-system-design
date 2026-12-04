// Browser-side walker for guided projects (dev only). In the dev page console:
//   (await import('/tools/walkprojects.js?' + Date.now())).walk('hld-url-shortener')
// Visits every step, reports missing headings, empty diagrams, overlapping visible nodes and JS errors.
export async function walk(id) {
  const errs = [], onErr = e => errs.push(e.message); window.addEventListener('error', onErr);
  const P = (await import(`/js/projects/${id}.js?` + Date.now())).default, out = [];
  const keep = localStorage.getItem('fanout:proj:' + id); localStorage.removeItem('fanout:proj:' + id);
  location.hash = '#/projects'; await new Promise(r => setTimeout(r, 400));
  for (let i = 0; i < P.steps.length; i++) {
    location.hash = `#/projects/${id}/${i + 1}`; await new Promise(r => setTimeout(r, 220));
    const h = document.querySelector('#stepPanel h2')?.textContent, gs = [...document.querySelectorAll('#svg .n-g:not(.hid)')];
    if (!h || !gs.length) out.push(`step ${i + 1}: empty (${h})`);
    const rs = gs.map(g => { const b = g.getBBox(), m = g.style.transform.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px/); return m ? { x: +m[1] + b.x, y: +m[2] + b.y, w: b.width, h: b.height, t: g.textContent.slice(0, 16) } : null; }).filter(Boolean);
    for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) { const A = rs[a], B = rs[b]; if (A.x < B.x + B.w - 4 && B.x < A.x + A.w - 4 && A.y < B.y + B.h - 4 && B.y < A.y + A.h - 4) out.push(`step ${i + 1}: overlap “${A.t}” / “${B.t}”`); }
    for (const r of rs) if (r.x < -2 || r.y < -2 || r.x + r.w > 1002 || r.y + r.h > 522) out.push(`step ${i + 1}: “${r.t}” outside the canvas`);
  }
  if (keep) localStorage.setItem('fanout:proj:' + id, keep); else localStorage.removeItem('fanout:proj:' + id);
  window.removeEventListener('error', onErr);
  return { id, steps: P.steps.length, problems: [...new Set(out)], errors: errs };
}
