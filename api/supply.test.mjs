import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import crypto from 'node:crypto';
const W = (await import(new URL('./worker.js', import.meta.url))).default;
const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(new URL('./schema.sql', import.meta.url),'utf8'));
const stmt = (sql, args=[]) => ({
  bind: (...a) => stmt(sql, a),
  first: async () => { const s=db.prepare(sql); return /^\s*(SELECT|INSERT.*RETURNING|UPDATE.*RETURNING)/is.test(sql) ? (s.get(...args) ?? null) : (s.run(...args), null); },
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
});
const env = { DB: { prepare: sql => stmt(sql), batch: async arr => { for (const x of arr) await x.run(); } }, SHOPIFY_SECRET: 'shh', SUPPLY_PEPPER: 'pep' };
const call = async (path, method='GET', body, headers={}) => { const r = await W.fetch(new Request('https://x'+path, { method, body, headers }), env); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t } return [r.status, j]; };
const sign = raw => crypto.createHmac('sha256','shh').update(raw).digest('base64');
let ok = 0, bad = 0; const eq = (a,b,m) => { if (JSON.stringify(a)===JSON.stringify(b)) ok++; else { bad++; console.log('FAIL', m, a, b); } };
// two players
const [, s1] = await call('/save','POST',JSON.stringify({ handle:'alice', bed:123, state:{ coins:0, own:[], eq:{ desk:'desk-qm' }, best:{}, earned:0 } }));
const [, s2] = await call('/save','POST',JSON.stringify({ handle:'bob', bed:45000, state:{ coins:0, own:[], eq:{}, best:{}, earned:0 } }));
const A = s1.code, B = s2.code;
// webhook: bad sig rejected
const order = { id: 9001, name: '#1001', confirmation_number: 'XPAV284CT', email: 'Buyer@Example.com', line_items: [{ product_id: 10480690692394, quantity: 1 }, { product_id: 999, quantity: 1 }] };
let raw = JSON.stringify(order);
eq((await call('/shop/paid','POST',raw,{ 'x-shopify-hmac-sha256':'nope' }))[0], 401, 'bad sig');
eq((await call('/shop/paid','POST',raw,{ 'x-shopify-hmac-sha256':sign(raw) }))[0], 200, 'good sig');
eq((await call('/shop/paid','POST',raw,{ 'x-shopify-hmac-sha256':sign(raw) }))[0], 200, 'dup');
eq(db.prepare('SELECT COUNT(*) n, MAX(sup) s FROM supply_orders').get(), { n:1, s:1 }, 'dup ignored');
// redeem wrong email
eq((await call('/supply/redeem','POST',JSON.stringify({ code:A, conf:'XPAV284CT', email:'x@y.com' })))[0], 404, 'wrong email');
// redeem right (case-insensitive email, order with #)
let [st, r] = await call('/supply/redeem','POST',JSON.stringify({ code:A, conf:'xpav-284ct', email:' buyer@example.com ' }));
eq([st, r.num, r.tier], [200, 1, 'sup'], 'redeem sup');
// reuse by bob -> used
eq((await call('/supply/redeem','POST',JSON.stringify({ code:B, conf:'XPAV284CT', email:'buyer@example.com' })))[0], 409, 'used');
// QM order for alice -> upgrade keeps num 1
const o2 = { id: 9002, name: '#1002', confirmation_number: 'QM2CONF77', email: 'buyer@example.com', line_items: [{ product_id: 10480691904810, quantity: 1 }] }; raw = JSON.stringify(o2);
await call('/shop/paid','POST',raw,{ 'x-shopify-hmac-sha256':sign(raw) });
[st, r] = await call('/supply/redeem','POST',JSON.stringify({ code:A, conf:'QM2CONF77', email:'buyer@example.com' }));
eq([st, r.num, r.tier, r.upgraded], [200, 1, 'qm', true], 'upgrade');
// bob gets a sup order -> num 2
const o3 = { id: 9003, name: '#1003', confirmation_number: 'BOBCONF33', email: 'b@b.co', line_items: [{ product_id: 10480690692394, quantity: 1 }] }; raw = JSON.stringify(o3);
await call('/shop/paid','POST',raw,{ 'x-shopify-hmac-sha256':sign(raw) });
[st, r] = await call('/supply/redeem','POST',JSON.stringify({ code:B, conf:'BOBCONF33', email:'b@b.co' }));
eq([st, r.num], [200, 2], 'bob num 2');
// me + ledger + board tier
eq((await call('/supply/me?code='+A))[1], { num:1, tier:'qm', items:[] }, 'me');
eq((await call('/supply/ledger'))[1].rows.map(x=>[x.num,x.handle,x.tier]), [[1,'alice','qm'],[2,'bob','sup']], 'ledger');
db.prepare("UPDATE daily SET gained=50").run();
eq((await call('/board?kind=coins&period=all'))[1].rows.map(x=>[x.handle,x.t]).sort(), [['alice','qm'],['bob','sup']], 'board tier');
// pub: alice (qm) keeps desk; bob's desk stripped
db.prepare('UPDATE players SET updated=0').run(); await call('/save','POST',JSON.stringify({ code:B, handle:'bob', bed:45000, state:{ coins:0, own:[], eq:{ desk:'desk-qm', rug:'rug-x' }, best:{}, earned:0 } }));
await call('/pub','POST',JSON.stringify({ code:A, on:true })); await call('/pub','POST',JSON.stringify({ code:B, on:true }));
eq((await call('/visit?handle=alice'))[1].eq, { desk:'desk-qm' }, 'qm keeps desk'); eq((await call('/visit?handle=alice'))[1].tier, 'qm', 'visit tier');
eq((await call('/visit?handle=bob'))[1].eq, { rug:'rug-x' }, 'sup desk stripped');
// cancel bob's order -> revoked, num 2 retired; new player gets 3
const c = JSON.stringify({ id: 9003 }); await call('/shop/cancelled','POST',c,{ 'x-shopify-hmac-sha256':sign(c) });
eq((await call('/supply/ledger'))[1].rows.map(x=>x.num), [1], 'revoked hidden');
const [, s3] = await call('/save','POST',JSON.stringify({ handle:'cara', bed:2, state:{ coins:0, own:[], eq:{}, best:{}, earned:0 } }));
const o4 = { id: 9004, name: '#1004', confirmation_number: 'CARACONF4', email: 'c@c.co', line_items: [{ product_id: 10480690692394, quantity: 1 }] }; raw = JSON.stringify(o4);
await call('/shop/paid','POST',raw,{ 'x-shopify-hmac-sha256':sign(raw) });
eq((await call('/supply/redeem','POST',JSON.stringify({ code:s3.code, conf:'CARACONF4', email:'c@c.co' })))[1].num, 3, 'num not reused');
// order number alone is not enough
eq((await call('/supply/redeem','POST',JSON.stringify({ code:B, conf:'1001', email:'buyer@example.com' })))[0], 400, 'order number rejected');
// PIN restore (30 Nov): a second working code (keys table) must claim and show the same supporter as the original code
const shaHex = t => crypto.createHash('sha256').update(t).digest('hex');
const [, s4] = await call('/save','POST',JSON.stringify({ handle:'dana', bed:777, state:{ coins:0, own:[], eq:{}, best:{}, earned:0 } }));
const ALT = 'BUNK-AAAA-BBBB-CCCC';
db.prepare('INSERT INTO keys(id,player,created) VALUES(?,?,?)').run(shaHex(ALT), shaHex(s4.code), Date.now());
const o5 = { id: 9005, name: '#1005', confirmation_number: 'DANACONF5', email: 'd@d.co', line_items: [{ product_id: 10480690692394, quantity: 1 }] }; raw = JSON.stringify(o5);
await call('/shop/paid','POST',raw,{ 'x-shopify-hmac-sha256':sign(raw) });
[st, r] = await call('/supply/redeem','POST',JSON.stringify({ code:ALT, conf:'DANACONF5', email:'d@d.co' }));
eq([st, r.num, r.tier], [200, 4, 'sup'], 'redeem with a PIN-restored code');
eq((await call('/supply/me?code='+ALT))[1], { num:4, tier:'sup', items:[] }, 'me with a PIN-restored code');
eq((await call('/supply/me?code='+s4.code))[1], { num:4, tier:'sup', items:[] }, 'me with the original code');
// hidden names are left out of the boards, and supporter tags still show for the rest
db.prepare("INSERT INTO hides(handle,day) VALUES('bob','2026-11-30')").run();
eq((await call('/board?kind=coins&period=all&fresh=1') /* boards are kept 60 s, so a new hide shows within a minute; a different URL skips the kept copy */)[1].rows.map(x=>x.handle).includes('bob'), false, 'hidden name left off board');
// ---- Supply Line room items (1 Dec) ----
const PILLOW = 10484824736042, BLANKET = 10484840890666, TV = 10484854817066, QMP = 10480691904810;
const newRoom = async (h, b) => (await call('/save','POST',JSON.stringify({ handle:h, bed:b, state:{ coins:0, own:[], eq:{}, best:{}, earned:0 } })))[1].code;
const paid = async o => { const rw = JSON.stringify(o); return (await call('/shop/paid','POST',rw,{ 'x-shopify-hmac-sha256':sign(rw) }))[0]; };
const claim = async (code, conf, email) => call('/supply/redeem','POST',JSON.stringify({ code, conf, email }));
// items-only order: stored, claimed without a pack
const E = await newRoom('eve', 5000);
eq(await paid({ id: 9101, name:'#1101', confirmation_number:'EVEPILLOW1', email:'e@e.co', line_items:[{ product_id: PILLOW, quantity:1 }] }), 200, 'item order stored');
eq(db.prepare("SELECT item,qty,used FROM order_items WHERE order_id='9101'").all().map(x=>({...x})), [{ item:'req-pillow', qty:1, used:0 }], 'order_items row');
[st, r] = await claim(E, 'EVEPILLOW1', 'e@e.co');
eq([st, r.tier, r.got, r.items], [200, null, ['req-pillow'], ['req-pillow']], 'claim item only');
eq((await call('/supply/me?code='+E))[1], { items:['req-pillow'] }, 'me for a non-supporter lists items');
eq((await claim(E, 'EVEPILLOW1', 'e@e.co'))[1].error, 'used', 'same order again is used');
// a second pillow order for eve: she already owns it, so it stays unclaimed for another room
await paid({ id: 9102, name:'#1102', confirmation_number:'EVEPILLOW2', email:'e@e.co', line_items:[{ product_id: PILLOW, quantity:1 }] });
eq((await claim(E, 'EVEPILLOW2', 'e@e.co'))[1].error, 'already', 'owned item not claimed twice');
const G = await newRoom('gina', 6000);
eq((await claim(G, 'EVEPILLOW2', 'e@e.co'))[1].got, ['req-pillow'], 'gift: another room claims the spare');
// mixed order: Quartermaster + two items, all in one claim
const F = await newRoom('frank', 7000);
await paid({ id: 9103, name:'#1103', confirmation_number:'FRANKMIX3', email:'f@f.co', line_items:[{ product_id: QMP, quantity:1 }, { product_id: TV, quantity:1 }, { product_id: BLANKET, quantity:1 }] });
[st, r] = await claim(F, 'FRANKMIX3', 'f@f.co');
eq([st, r.tier, r.got.sort()], [200, 'qm', ['req-blanket','req-tv']], 'mixed QM + items');
// an existing Quartermaster buys an item later (the old code said "already")
await paid({ id: 9104, name:'#1104', confirmation_number:'ALICEPIL4', email:'a@a.co', line_items:[{ product_id: PILLOW, quantity:1 }] });
[st, r] = await claim(A, 'ALICEPIL4', 'a@a.co');
eq([st, r.tier, r.num, r.got, r.upgraded], [200, 'qm', 1, ['req-pillow'], false], 'QM buys an item later');
// frank's pillow from a separate order, then cancel the mixed order: only that order's items (and badge) go
await paid({ id: 9105, name:'#1105', confirmation_number:'FRANKPIL5', email:'f@f.co', line_items:[{ product_id: PILLOW, quantity:1 }] });
await claim(F, 'FRANKPIL5', 'f@f.co');
const cx = JSON.stringify({ id: 9103 }); await call('/shop/cancelled','POST',cx,{ 'x-shopify-hmac-sha256':sign(cx) });
eq((await call('/supply/me?code='+F))[1], { items:['req-pillow'] }, 'cancel revokes only that order');
// PIN-restored code claims items for the same room
await paid({ id: 9106, name:'#1106', confirmation_number:'DANATV006', email:'d@d.co', line_items:[{ product_id: TV, quantity:1 }] });
eq((await claim(ALT, 'DANATV006', 'd@d.co'))[1].got, ['req-tv'], 'item claim with a PIN-restored code');
eq((await call('/supply/me?code='+s4.code))[1].items, ['req-tv'], 'original code sees the item');
// public copy only shows paid items the room has
const H = await newRoom('harry', 8000);
db.prepare('UPDATE players SET updated=0').run();
await call('/save','POST',JSON.stringify({ code:H, handle:'harry', bed:8000, state:{ coins:0, own:[], eq:{ plate:'req-neon', rug:'rug-x' }, best:{}, earned:0 } }));
await call('/save','POST',JSON.stringify({ code:E, handle:'eve', bed:5000, state:{ coins:0, own:[], eq:{ pillow:'req-pillow', top:'req-tv' }, best:{}, earned:0 } }));
await call('/pub','POST',JSON.stringify({ code:H, on:true })); await call('/pub','POST',JSON.stringify({ code:E, on:true }));
eq((await call('/visit?handle=harry'))[1].eq, { rug:'rug-x' }, 'unpaid neon hidden from visitors');
eq((await call('/visit?handle=eve'))[1].eq, { pillow:'req-pillow' }, 'paid pillow shown, unpaid TV hidden');
// the bunk kit unlocks all four; a room that already owns some only takes the rest, and the spares stay for another room
const KIT = 10484919173418;
const I = await newRoom('ivy', 9000);
await paid({ id: 9108, name:'#1108', confirmation_number:'IVYKIT008', email:'i@i.co', line_items:[{ product_id: KIT, quantity:1 }] });
eq((await claim(I, 'IVYKIT008', 'i@i.co'))[1].got.sort(), ['req-blanket','req-neon','req-pillow','req-tv'], 'bunk kit unlocks all four');
await paid({ id: 9109, name:'#1109', confirmation_number:'EVEKIT009', email:'e@e.co', line_items:[{ product_id: KIT, quantity:1 }] });
eq((await claim(E, 'EVEKIT009', 'e@e.co'))[1].got.sort(), ['req-blanket','req-neon','req-tv'], 'kit for a room that has the pillow takes the other three');
eq((await claim(G, 'EVEKIT009', 'e@e.co'))[1].error, 'already', 'gina already has the pillow; nothing else left');
// an order with nothing we sell is ignored
eq(await paid({ id: 9107, name:'#1107', confirmation_number:'NOTHING07', email:'n@n.co', line_items:[{ product_id: 999, quantity:1 }] }), 200, 'other product ok');
eq(db.prepare("SELECT COUNT(*) n FROM supply_orders WHERE order_id='9107'").get().n, 0, 'other product not stored');
// rate limit
let last; for (let i=0;i<10;i++) last = (await call('/supply/redeem','POST',JSON.stringify({ code:B, conf:'NOPENOPE1', email:'z@z.co' })))[0];
eq(last, 429, 'rate limit');
// no pepper -> closed
eq((await W.fetch(new Request('https://x/supply/redeem',{method:'POST',body:JSON.stringify({code:A,conf:'AAAAAAAA',email:'a@b.co'})}), { ...env, SUPPLY_PEPPER: undefined })).status, 503, 'closed without secret');
console.log(`${ok} passed, ${bad} failed`);
