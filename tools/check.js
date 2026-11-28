// Bed checks for a new wave: node tools/check.js <NEWEST wave var, e.g. FOLLOWERS8>  (compares the working index.html with HEAD)
// Prints old/new counts, beds moved (must be 0), shared beds before/after, and whether 0 / 48,143 / 100,000 were given out.
// Leaves _probe.html for tools/nb-dump.js; delete it before committing.
const { chromium } = require('playwright'); const fs = require('fs'), cp = require('child_process'), path = require('path');
const ROOT = path.join(__dirname, '..'), NEW = process.argv[2]; if (!NEW) { console.error('give the newest wave var'); process.exit(1); }
const inj = (s, v) => s.replace('// ---- the silo', 'window.__bk={KNOWN,CLAIMED,PICK,bedFor,NEWEST:' + v + '};\n// ---- the silo');
const cur = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); const old = cp.execSync('git show HEAD:index.html', { cwd: ROOT, maxBuffer: 1e9 }).toString();
const oldVar = [...old.matchAll(/const ((?:FOLLOWERS|COMMENTERS)\d*) = /g)].pop()[1];
fs.writeFileSync(path.join(ROOT, '_probe.html'), inj(cur, NEW)); fs.writeFileSync('/tmp/_old_probe.html', inj(old, oldVar));
(async () => {
  const b = await chromium.launch(); const res = {};
  for (const [tag, file] of [['old', '/tmp/_old_probe.html'], ['new', path.join(ROOT, '_probe.html')]]) {
    const p = await b.newPage(); const e = []; p.on('pageerror', x => e.push(String(x)));
    await p.route('**/*', r => r.request().url().startsWith('file://') ? r.continue() : r.abort()); await p.goto('file://' + file);
    await p.waitForFunction(() => window.__bk, { timeout: 20000 }).catch(() => { });
    res[tag] = await p.evaluate(() => { const k = window.__bk; if (!k) return null; const o = {}; for (const h of new Set([...k.KNOWN, ...Object.keys(k.CLAIMED), ...Object.keys(k.PICK)])) o[h] = k.bedFor(h).bed; return o; });
    res[tag + 'E'] = e; await p.close();
  }
  await b.close(); if (!res.new) { console.log('PAGE FAILED', res.newE); process.exit(1); }
  const o = res.old, n = res.new; let moved = 0; for (const h in o) if (o[h] !== n[h]) moved++;
  const d = x => { const m = new Set(); let c = 0; for (const h in x) { if (m.has(x[h])) c++; else m.add(x[h]); } return c; }; const beds = new Set(Object.values(n));
  console.log({ old: Object.keys(o).length, new: Object.keys(n).length, moved, sharedBefore: d(o), sharedNow: d(n), reservedGiven: [0, 48143, 100000].filter(x => beds.has(x)), pageErrors: res.newE.length });
})();
