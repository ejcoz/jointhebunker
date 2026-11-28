// Adds the next manifest wave to index.html and the pets to room/pets.js. Append-only: nobody's bed moves.
//   node tools/wave-add.js comments tools/out/<date>        -> COMMENTERS<n> + PICKS<n> (+ pets)
//   node tools/wave-add.js followers <followers.txt> [label] -> FOLLOWERS<n>  (one handle per line; crude handles held)
// It copies the newest existing block of the same kind, so the placement rules stay identical.
// Then: build _probe.html, run the bed checks (0 moved, no new shared beds, 0/48,143/100,000 not given),
// rebuild room/nb with tools/nb-dump.js + nb-build.js, set MANIFEST_UPDATED, commit, and ask before pushing.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), IDX = path.join(ROOT, 'index.html');
const [kind, src, label] = process.argv.slice(2);
let s = fs.readFileSync(IDX, 'utf8');
const site = new Set([...s.matchAll(/"([^"\\]{2,40})"/g)].map(m => m[1].toLowerCase()));
const lines = s.split('\n');
const starts = lines.map((l, i) => [l, i]).filter(([l]) => /\/\/ ---- \w+ wave/.test(l)).map(([, i]) => i);
const endAll = lines.findIndex(l => l.includes('const $ = id => document.getElementById(id);'));
const blockOf = re => { for (let k = starts.length - 1; k >= 0; k--) { const a = starts[k], b = starts[k + 1] ?? endAll; const t = lines.slice(a, b).join('\n'); if (re.test(t)) return t; } };
const nextN = v => Math.max(1, ...[...s.matchAll(new RegExp('const ' + v + '(\\d*) = ', 'g'))].map(m => +(m[1] || 1))) + 1;
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Halifax' });
let blk;
if (kind === 'comments') {
  const c = JSON.parse(fs.readFileSync(path.join(src, 'commenters.json'), 'utf8')).filter(h => !site.has(h.toLowerCase()));
  const p = JSON.parse(fs.readFileSync(path.join(src, 'picks.json'), 'utf8'));
  const n = nextN('COMMENTERS'), old = blockOf(/const COMMENTERS\d* = /), on = old.match(/const COMMENTERS(\d*) = /)[1], pn = old.match(/const PICKS(\d*) = /)[1];
  blk = old.replace(/\/\/ ---- [^\n]*/, `// ---- comments wave ${n} (pulled ${label || today}). Append-only: nobody's bed moves; picks only go to beds nobody holds.`)
    .replace(new RegExp('const COMMENTERS' + on + ' = \\[[^\\n]*\\];'), () => `const COMMENTERS${n} = ${JSON.stringify(c)};`)
    .replace(new RegExp('const PICKS' + pn + ' = \\{[^\\n]*\\};'), () => `const PICKS${n} = ${JSON.stringify(p)};`)
    .replace(new RegExp('COMMENTERS' + on + '\\b', 'g'), 'COMMENTERS' + n).replace(new RegExp('PICKS' + pn + '\\b', 'g'), 'PICKS' + n);
  // pets
  const PF = path.join(ROOT, 'room/pets.js'); global.window = {}; eval(fs.readFileSync(PF, 'utf8')); const P = window.BK_PETS;
  const { add, names } = JSON.parse(fs.readFileSync(path.join(src, 'pets.json'), 'utf8')); let a = 0, nm = 0;
  for (const h in add) if (!P[h]) { P[h] = add[h]; a++; }
  for (const h in names) if (P[h] && !P[h][2]) { P[h][2] = names[h]; nm++; }
  fs.writeFileSync(PF, 'window.BK_PETS=' + JSON.stringify(P) + ';\n');
  console.log({ wave: 'COMMENTERS' + n, added: c.length, pets: a, petNames: nm, petTotal: Object.keys(P).length });
} else if (kind === 'followers') {
  const CRUDE = /fuck|nigg|nigr|shit|bitch|whore|rapist|\bcum|dick|porn|sex|nazi|hitler|diddy|pedo|cock|slut|nsfw|cunt|retard|fag|rape|pawg|pussy|stalin|binladen|kkk|tits|boob|horny|molest|asshole|jizz|incest|balls/i;
  const REL = new Set((fs.existsSync(path.join(__dirname, 'release.txt')) ? fs.readFileSync(path.join(__dirname, 'release.txt'), 'utf8') : '').split(/\s+/).filter(Boolean));
  const all = fs.readFileSync(src, 'utf8').split(/\s+/).filter(Boolean).filter(h => !site.has(h.toLowerCase()));
  const held = all.filter(h => CRUDE.test(h) && !REL.has(h)), f = all.filter(h => !held.includes(h));
  const n = nextN('FOLLOWERS'), old = blockOf(/const FOLLOWERS\d* = /), on = old.match(/const FOLLOWERS(\d*) = /)[1];
  blk = old.replace(/\/\/ ---- [^\n]*/, `// ---- followers wave ${n} (export ${label || today}). Append-only: nobody's bed moves; new followers keep the HELD number they were shown unless it's already taken.`)
    .replace(new RegExp('const FOLLOWERS' + on + ' = \\[[^\\n]*\\];'), () => `const FOLLOWERS${n} = ${JSON.stringify(f)};`)
    .replace(new RegExp('FOLLOWERS' + on + '\\b', 'g'), 'FOLLOWERS' + n);
  fs.writeFileSync(path.join(path.dirname(path.resolve(src)), 'held-followers.txt'), held.join('\n'));
  console.log({ wave: 'FOLLOWERS' + n, added: f.length, held: held.length, heldList: held.join(' ') });
} else { console.error('kind: comments | followers'); process.exit(1); }
const marker = '  const $ = id => document.getElementById(id);';
s = s.replace(marker, () => blk + '\n' + marker);
fs.writeFileSync(IDX, s);
