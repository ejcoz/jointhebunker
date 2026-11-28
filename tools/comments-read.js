// One pass over a bunker_comments_<date>.txt file (post|handle|age|text per line, from tools/ig-grab.js).
// Works out, for people NOT already on the manifest:
//   new commenters, crude handles held back, bed number / floor / bed 0 picks,
// and, for everyone (new or known):
//   pet requests (type, label, name, count) and a tally of other requests for the vote list.
// Writes out/<date>/: commenters.json, picks.json, held.txt, pets.json, requests.md
// Usage: node tools/comments-read.js bunker_comments_2026-11-29.txt [--old-ok=1d]
//   --old-ok: oldest comment age to count for NEW handles (default: everything in the file).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const file = process.argv[2]; if (!file) { console.error('give the comments file'); process.exit(1); }
const date = (file.match(/\d{4}-\d{2}-\d{2}/) || [new Date().toISOString().slice(0, 10)])[0];
const OUT = path.join(ROOT, 'tools/out', date); fs.mkdirSync(OUT, { recursive: true });

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const site = new Set([...html.matchAll(/"([^"\\]{2,40})"/g)].map(m => m[1].toLowerCase()));
global.window = {}; eval(fs.readFileSync(path.join(ROOT, 'room/pets.js'), 'utf8')); const PETS = window.BK_PETS || {};

// Crude handles: word list, plus a release list of name look-alikes checked by hand.
const CRUDE = /fuck|nigg|nigr|shit|bitch|whore|rapist|\bcum|dick|porn|sex|nazi|hitler|diddy|pedo|cock|slut|nsfw|cunt|retard|fag|rape|pawg|pussy|stalin|binladen|kkk|tits|boob|horny|molest|asshole|jizz|incest|balls/i;
const RELEASE = new Set((fs.existsSync(path.join(__dirname, 'release.txt')) ? fs.readFileSync(path.join(__dirname, 'release.txt'), 'utf8') : '').split(/\s+/).filter(Boolean));
const crude = h => CRUDE.test(h) && !RELEASE.has(h);

const rows = fs.readFileSync(file, 'utf8').split('\n').map(l => l.split('|')).filter(r => r.length >= 4)
  .map(([post, h, age, ...t]) => ({ post, h: h.trim(), age, t: t.join('|') }))
  .filter(r => /^[A-Za-z0-9._]{1,30}$/.test(r.h));

// ---- picks (same reading rules as 27/28 Nov: B-numbers, "floor N", place words; single digits only after bed/room/door;
//      job words (medic, rope, light, guard, cook) are NOT floor asks; numbers over 100,000 skipped; 48,143 never)
const num = s => parseInt(s.replace(/[ ,.]/g, ''), 10);
function pick(t0) {
  const t = t0.toLowerCase(); let m;
  if (/(bed|room|door|floor|level|cama|lit)\s*(0|zero|cero)\b|\babove\s*(0|zero)\b|\bbed0\b|inside (bed )?0|right (above|by|next to) (bed )?(0|zero)|^\s*(bed\s*)?(0|zero)\s*$/.test(t)) return ['z'];
  if ((m = t.match(/\b(?:bed|room|door|no\.?|number)\s*#?\s*(\d{1,3}(?:[ ,.]\d{3})+|\d{1,6})\b/))) { const n = num(m[1]); if (n >= 1 && n <= 100000 && n !== 48143) return ['n', n]; }
  if ((m = t.match(/^\s*(?:give me |gimme |i want )?(\d{1,3}(?:[ ,.]\d{3})+|\d{3,6})\s*$/))) { const n = num(m[1]); if (n >= 10 && n <= 100000 && n !== 48143) return ['n', n]; }
  if ((m = t.match(/\bb\s?([1-7])\b/)) || (m = t.match(/\bfloor\s*([1-7])\b/))) return ['B' + m[1]];
  if (/garden|jard|plants?\b|farm|gardon|gerden/.test(t)) return ['B3'];
  if (/armo|arsenal|arcenal|amory|amry|\barmy\b|weapons?|\bguns?\b|waffen|armer/.test(t)) return ['B6'];
  if (/kitchen|pantry|buffet|\bmess\b/.test(t)) return ['B4'];
  if (/dorm|\bgym\b/.test(t)) return ['B5'];
  if (/radio|medical|command/.test(t)) return ['B2'];
  if (/generator|engine|hatch/.test(t)) return ['B7'];
  if (/decon|entry|blast door|top floor/.test(t)) return ['B1'];
  return null;
}

// ---- pets: type for the room (dog cat fish rabbit lizard critter rodent turtle bird snake), label, name, count.
const PET = [
  [/german shepherd|shepherd/, 'dog', 'German shepherd'], [/golden retriever|retriever/, 'dog', 'Golden retriever'], [/husky/, 'dog', 'Husky'], [/\bpug\b/, 'dog', 'Pug'],
  [/corgi/, 'dog', 'Corgi'], [/border collie|collie/, 'dog', 'Border collie'], [/chihuahua/, 'dog', 'Chihuahua'], [/labrador|\blab\b/, 'dog', 'Lab'], [/beagle/, 'dog', 'Beagle'],
  [/pit ?bull/, 'dog', 'Pitbull'], [/poodle|doodle/, 'dog', 'Poodle'], [/rottweiler/, 'dog', 'Rottweiler'], [/doberman/, 'dog', 'Doberman'], [/service dog/, 'dog', 'Service dog'],
  [/pupp(y|ies)|\bpup\b/, 'dog', 'Puppy'], [/\bdogs?\b|doggo|doggy/, 'dog', 'Dog'],
  [/kitt(en|y|ies)/, 'cat', 'Kitten'], [/\bcats?\b/, 'cat', 'Cat'],
  [/goldfish/, 'fish', 'Goldfish'], [/axolotl/, 'fish', 'Axolotl'], [/\bfish\b|fish tank/, 'fish', 'Fish'],
  [/rabbits?|bunn(y|ies)/, 'rabbit', 'Rabbit'],
  [/bearded dragon/, 'lizard', 'Bearded dragon'], [/gecko/, 'lizard', 'Gecko'], [/iguana/, 'lizard', 'Iguana'], [/chameleon/, 'lizard', 'Chameleon'], [/dragon/, 'lizard', 'Dragon'], [/lizard/, 'lizard', 'Lizard'],
  [/hamst(er|ers)|hampter/, 'rodent', 'Hamster'], [/guinea pig/, 'rodent', 'Guinea pig'], [/gerbil/, 'rodent', 'Gerbil'], [/chinchilla/, 'rodent', 'Chinchilla'], [/\brats?\b/, 'rodent', 'Rat'], [/\bmouse\b|\bmice\b/, 'rodent', 'Mouse'],
  [/turtle|tortoise/, 'turtle', 'Turtle'], [/parrot|macaw/, 'bird', 'Parrot'], [/\bbirds?\b|budgie|owl/, 'bird', 'Bird'], [/snake|python/, 'snake', 'Snake'],
  [/capybara/, 'critter', 'Capybara'], [/ferret/, 'critter', 'Ferret'], [/hedgehog/, 'critter', 'Hedgehog'], [/chicken/, 'critter', 'Chicken'], [/\bduck\b/, 'critter', 'Duck'],
  [/\bgoat\b/, 'critter', 'Goat'], [/\bfox\b/, 'critter', 'Fox'], [/raccoon/, 'critter', 'Raccoon'], [/lemur/, 'critter', 'Lemur'], [/monkey/, 'critter', 'Monkey'], [/\bpig\b/, 'critter', 'Pig'], [/\bfrog\b/, 'critter', 'Frog'],
];
// Not a pet ask: the armory guard dogs, being an animal, nicknames, food.
const NOT_PET = /(near|by|next to|with) (the|those|all the) (guard |cute )?dogs|be a (dog|cat)|dog caretaker|hot ?dog|chicken (nugget|wing|tender|sandwich)|\bpet peeve/;
const ASK = /\b(my|bring|can i (get|have)|i want|give me|gimme|pet|with (a|an|my|\d|two)|named|called|bunk ?mate)\b/;
function pet(t0) {
  const t = t0.toLowerCase(); if (NOT_PET.test(t)) return null;
  const hit = PET.find(([re]) => re.test(t)); if (!hit) { if (/\b(can i (get|have) a pet|i want a pet|give me a pet)\b/.test(t)) return ['dog', 'Dog', '', 1, 'pet?']; return null; }
  if (!ASK.test(t)) return null;
  const nm = (t0.match(/\b(?:named|called|name is|names?)\s+([A-Z][a-zA-Z]{1,14}|[a-z][a-z]{1,14})/) || t0.match(/\bmy (?:dog|cat|puppy|kitten|hamster|rat|bunny|rabbit|snake|parrot|husky|pug)\s+([A-Z][a-zA-Z]{1,14})\b/) || [])[1] || '';
  const two = /\b(2|two|both)\b[^.]{0,12}(dogs|cats|kittens|puppies|rats|bunnies|rabbits)|\b(cats|dogs|kittens)\b/.test(t) ? 2 : 1;
  const name = nm && !/^(and|the|with|in|on|please|pls|too|also|is|he|she|it)$/i.test(nm) ? nm[0].toUpperCase() + nm.slice(1) : '';
  return [hit[1], hit[2], name, two];
}

// ---- other requests, tallied for the vote list (room themes, features, games). Counted once per person.
const REQ = [['gaming / console / TV', /gaming|ps5|playstation|xbox|\btv\b|\bpc\b|nintendo|switch|gta/], ['gym', /\bgym\b|weights|workout/],
  ['pool / hot tub', /pool|hot tub|jacuzzi/], ['snacks / food stash', /takis|snack|chips|gatorade|mcdonald|taco bell|ice cream|pizza|candy/],
  ['bunk with a friend', /with my (bf|gf|boyfriend|girlfriend|bestie|friend|sister|brother|cousin)|me and @|with @/], ['door colour / name plate', /door.*(pink|colou?r|purple|blue)|my name on/],
  ['job / role', /\b(medic|doctor|guard|cook|chef|gardener|engineer|electrician|general|commander|captain|mayor|leader|scientist|artist|security)\b/],
  ['window / view', /window|view/], ['basketball / sports', /basketball|court|soccer|football/], ['music', /guitar|piano|music|speaker/], ['books / reading', /books?|kindle|library/]];

const newH = new Map(), held = new Set(), picks = { nums: [], levels: { B1: [], B2: [], B3: [], B4: [], B5: [], B6: [], B7: [] }, zero: [] }, picked = new Set();
const pets = {}, petNames = {}, req = Object.fromEntries(REQ.map(([k]) => [k, new Set()])), posts = {};
for (const r of rows) {
  posts[r.post] = (posts[r.post] || 0) + 1;
  const known = site.has(r.h.toLowerCase());
  if (crude(r.h)) { if (!known) held.add(r.h); continue; }
  if (!known) {
    newH.set(r.h, true);
    if (!picked.has(r.h)) { const p = pick(r.t); if (p) { picked.add(r.h); if (p[0] === 'z') picks.zero.push(r.h); else if (p[0] === 'n') picks.nums.push([r.h, p[1]]); else picks.levels[p[0]].push(r.h); } }
  }
  const pt = pet(r.t);
  if (pt) {
    const cur = PETS[r.h];
    if (!cur && !pets[r.h]) pets[r.h] = pt.slice(0, 4);
    else if (cur && !cur[2] && pt[2] && cur[0] === pt[0]) petNames[r.h] = pt[2];
  }
  for (const [k, re] of REQ) if (re.test(r.t.toLowerCase())) req[k].add(r.h);
}
const commenters = [...newH.keys()];
fs.writeFileSync(path.join(OUT, 'commenters.json'), JSON.stringify(commenters));
fs.writeFileSync(path.join(OUT, 'picks.json'), JSON.stringify(picks));
fs.writeFileSync(path.join(OUT, 'held.txt'), [...held].join('\n'));
fs.writeFileSync(path.join(OUT, 'pets.json'), JSON.stringify({ add: pets, names: petNames }, null, 0));
const lv = Object.fromEntries(Object.entries(picks.levels).map(([k, v]) => [k, v.length]));
const md = ['# Comment read ' + date, '', 'Posts: ' + Object.entries(posts).map(([k, v]) => k + ' ' + v).join(', '),
  '', `New commenters: ${commenters.length} (held: ${held.size}). Picks: ${picks.nums.length} named beds, floors ${JSON.stringify(lv)}, ${picks.zero.length} bed 0 asks.`,
  `Pets: ${Object.keys(pets).length} new, ${Object.keys(petNames).length} names for existing pets.`, '', '## Other requests (people asking)',
  ...REQ.map(([k]) => `- ${k}: ${req[k].size}`).sort((a, b) => +b.split(': ')[1] - +a.split(': ')[1])].join('\n');
fs.writeFileSync(path.join(OUT, 'requests.md'), md);
console.log(md);
