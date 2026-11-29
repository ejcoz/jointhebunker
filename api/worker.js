// Join the Bunker API: cloud save, recovery codes, leaderboards. Cloudflare Worker + D1 (binding DB).
// No accounts, no emails, no free text. A recovery code is the only key; only its hash is stored.
const ORIGINS = ["https://jointhebunker.com", "https://www.jointhebunker.com", "https://ejcoz.github.io", "http://localhost:8811"];
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
const GAMES = { pipes: 60, gen: 60, pantry: 60, shaft: 80, hatch: 60,
  // leaderboard points (uncapped in play; these are only sanity ceilings). Coins stay capped above; the boards rank on points.
  pipes_p: 20000, gen_p: 20000, pantry_p: 20000, shaft_p: 20000, hatch_p: 20000 };
const PTS_RATE = { pipes_p: 30, gen_p: 30, pantry_p: 20, shaft_p: 40, hatch_p: 40 }; // most points per second a human can make
const DAILY_CAP = 800;          // (no longer a daily ceiling: board credit is now limited by time between saves, 2 coins a second, so heavy players are not capped)
const MAX_STATE = 6000;         // bytes of JSON
const MIN_GAP_MS = 1500;
const REPORT_HIDE = 3;
// ---- Supply Line: Shopify product id -> tier. Paid room items only Quartermasters may show to visitors.
const SUPPLY_PRODUCTS = { "10480690692394": "sup", "10480691904810": "qm" };
const QM_ITEMS = ["desk-qm", "wall-qm-ledger"];
const REDEEM_TRIES = 8;         // redeem attempts per room per day          // distinct reporters before a name is masked everywhere        // min time between saves for one player

const J = (o, s = 200, req) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", ...cors(req) } });
const cors = req => { const o = req && req.headers.get("origin"); return { "access-control-allow-origin": ORIGINS.includes(o) ? o : ORIGINS[0], "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "content-type", "vary": "origin" }; };
const sha = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");
const newCode = () => { const r = crypto.getRandomValues(new Uint8Array(12)); const s = [...r].map(b => ALPHA[b % 32]).join(""); return "BUNK-" + s.slice(0, 4) + "-" + s.slice(4, 8) + "-" + s.slice(8, 12); };
const normCode = c => { const s = String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^BUNK/, ""); return s.length === 12 && [...s].every(ch => ALPHA.includes(ch)) ? "BUNK-" + s.slice(0, 4) + "-" + s.slice(4, 8) + "-" + s.slice(8, 12) : null; };
const day = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
const cleanHandle = h => String(h || "").toLowerCase().replace(/^@+/, "").replace(/[^a-z0-9._]/g, "").slice(0, 40);
const FLOORS = [[1, 10000], [10001, 20000], [20001, 30000], [30001, 40000], [40001, 70000], [70001, 85000], [85001, 99999]];
const floorOf = b => { const i = FLOORS.findIndex(f => b >= f[0] && b <= f[1]); return i < 0 ? 0 : i + 1; };
const tierOf = async (env, id) => (await env.DB.prepare("SELECT tier FROM supporters WHERE player=? AND revoked=0").bind(id).first())?.tier || null;
const stripPaid = (eq, tier) => { if (tier === "qm") return eq; const o = {}; for (const [k, v] of Object.entries(eq || {})) if (!QM_ITEMS.includes(v)) o[k] = v; return o; };
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const sameStr = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
async function hmacOk(raw, sig, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return sameStr(b64(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw))), String(sig || ""));
}

// validates and trims the room state sent by the browser
export function cleanState(s) {
  if (!s || typeof s !== "object") return null;
  const n = (v, max) => Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0;
  const strs = (a, k) => (Array.isArray(a) ? a : []).filter(x => typeof x === "string" && x.length <= 40).slice(0, k);
  const eq = {}; for (const [k, v] of Object.entries(s.eq || {})) if (typeof v === "string" && k.length <= 20 && v.length <= 40 && Object.keys(eq).length < 30) eq[k] = v;
  const best = {}; for (const g of Object.keys(GAMES)) if (s.best && Number.isFinite(s.best[g])) best[g] = n(s.best[g], GAMES[g]);
  return { coins: n(s.coins, 1e6), own: strs(s.own, 200), eq, best, earned: n(s.earned, 1e7), coat: s.coat == null ? null : (typeof s.coat === "string" || Number.isFinite(s.coat) ? s.coat : null) };
}

async function save(req, env) {
  let b; try { b = await req.json(); } catch { return J({ error: "bad json" }, 400, req); }
  const st = cleanState(b.state), handle = cleanHandle(b.handle), bed = Math.floor(b.bed);
  if (!st || !handle || !(bed >= 1 && bed <= 99999) || JSON.stringify(st).length > MAX_STATE) return J({ error: "bad state" }, 400, req);
  const now = Date.now(), d = day(now);
  let code = normCode(b.code), id, row = null, created = false;
  if (code) { id = await sha(code); row = await env.DB.prepare("SELECT * FROM players WHERE id=?").bind(id).first(); if (!row) return J({ error: "unknown code" }, 404, req); }
  else { code = newCode(); id = await sha(code); created = true; }
  if (row && now - row.updated < MIN_GAP_MS) return J({ error: "slow down" }, 429, req);
  // coins earned are counted by the server: the rise in "earned", capped per day
  const prevEarned = row ? row.earned : 0, prevDaily = (await env.DB.prepare("SELECT gained FROM daily WHERE player=? AND day=?").bind(id, d).first())?.gained || 0;
  let rise = Math.max(0, st.earned - prevEarned);
  if (created) rise = Math.min(rise, DAILY_CAP); // a first save carries history; trust it up to one day's cap, rest is local
  const allowed = Math.max(0, Math.min(rise, created ? 0 : Math.round(Math.min(21600, (now - row.updated) / 1000) * 2) + 150));
  const earned = created ? Math.min(st.earned, DAILY_CAP * 3) : prevEarned + allowed;
  const kept = JSON.stringify({ ...st, earned });
  await env.DB.batch([
    env.DB.prepare("INSERT INTO players(id,handle,bed,state,earned,created,updated) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET handle=excluded.handle,bed=excluded.bed,state=excluded.state,earned=excluded.earned,updated=excluded.updated").bind(id, handle, bed, kept, earned, row ? row.created : now, now),
    env.DB.prepare("INSERT INTO daily(player,day,gained,writes) VALUES(?,?,?,1) ON CONFLICT(player,day) DO UPDATE SET gained=gained+?, writes=writes+1").bind(id, d, allowed, allowed),
  ]);
  if (row) await env.DB.prepare("UPDATE pub SET bed=?,eq=?,coat=?,updated=? WHERE player=?").bind(bed, JSON.stringify(stripPaid(st.eq, await tierOf(env, id))), st.coat == null ? null : String(st.coat), now, id).run();
  return J({ ok: true, code: created ? code : undefined, earned }, 200, req);
}

async function load(req, env, url) {
  const code = normCode(url.searchParams.get("code")); if (!code) return J({ error: "bad code" }, 400, req);
  const row = await env.DB.prepare("SELECT handle,bed,state FROM players WHERE id=?").bind(await sha(code)).first();
  if (!row) return J({ error: "unknown code" }, 404, req);
  return J({ handle: row.handle, bed: row.bed, state: JSON.parse(row.state) }, 200, req);
}

async function score(req, env) {
  let b; try { b = await req.json(); } catch { return J({ error: "bad json" }, 400, req); }
  const code = normCode(b.code), game = String(b.game), sc = Math.floor(b.score), secs = Number(b.secs);
  if (!code || !(game in GAMES) || !(sc >= 0 && sc <= GAMES[game]) || !(secs >= 3)) return J({ error: "rejected" }, 400, req);
  if (sc / secs > (PTS_RATE[game] || 6)) return J({ error: "rejected" }, 400, req); // more than 6 coins (or the game's points rate) a second is not a human
  const id = await sha(code); if (!(await env.DB.prepare("SELECT 1 x FROM players WHERE id=?").bind(id).first())) return J({ error: "unknown code" }, 404, req);
  await env.DB.prepare("INSERT INTO scores(player,game,day,best) VALUES(?,?,?,?) ON CONFLICT(player,game,day) DO UPDATE SET best=MAX(best,excluded.best)").bind(id, game, day(), sc).run();
  return J({ ok: true }, 200, req);
}

async function board(req, env, url) {
  const kind = url.searchParams.get("kind") || "game", period = url.searchParams.get("period") || "week";
  const since = period === "today" ? day() : period === "week" ? day(Date.now() - 6 * 864e5) : "0000-00-00";
  let rows;
  if (kind === "game") {
    const g = url.searchParams.get("game"); if (!(g in GAMES)) return J({ error: "bad game" }, 400, req);
    rows = (await env.DB.prepare("SELECT p.handle,p.bed,MAX(s.best) v,su.tier t FROM scores s JOIN players p ON p.id=s.player LEFT JOIN supporters su ON su.player=p.id AND su.revoked=0 WHERE s.game=? AND s.day>=? GROUP BY s.player ORDER BY v DESC LIMIT 10").bind(g, since).all()).results;
  } else if (kind === "coins") {
    rows = (await env.DB.prepare("SELECT p.handle,p.bed,SUM(d.gained) v,su.tier t FROM daily d JOIN players p ON p.id=d.player LEFT JOIN supporters su ON su.player=p.id AND su.revoked=0 WHERE d.day>=? GROUP BY d.player HAVING v>0 ORDER BY v DESC LIMIT 10").bind(since).all()).results;
  } else if (kind === "floors") {
    const all = (await env.DB.prepare("SELECT p.bed,SUM(d.gained) v FROM daily d JOIN players p ON p.id=d.player WHERE d.day>=? GROUP BY p.bed").bind(since).all()).results;
    const t = {}; for (const r of all) { const f = floorOf(r.bed); if (f) t[f] = (t[f] || 0) + r.v; }
    rows = Object.entries(t).map(([f, v]) => ({ floor: +f, v })).sort((a, b) => b.v - a.v);
  } else return J({ error: "bad kind" }, 400, req);
  return new Response(JSON.stringify({ kind, period, rows }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=60", ...cors(req) } });
}

// ---- room visits: opt-in, view only. The public copy holds only the worn items and the pet coat (no coins, no code).
async function pub(req, env) {
  let b; try { b = await req.json(); } catch { return J({ error: "bad json" }, 400, req); }
  const code = normCode(b.code); if (!code) return J({ error: "bad code" }, 400, req);
  const id = await sha(code), row = await env.DB.prepare("SELECT handle,bed,state FROM players WHERE id=?").bind(id).first();
  if (!row) return J({ error: "unknown code" }, 404, req);
  if (!b.on) { await env.DB.prepare("DELETE FROM pub WHERE player=?").bind(id).run(); return J({ ok: true, on: false }, 200, req); }
  const held = await env.DB.prepare("SELECT player FROM pub WHERE handle=?").bind(row.handle).first();
  if (held && held.player !== id) return J({ error: "taken" }, 409, req);
  const st = JSON.parse(row.state);
  await env.DB.prepare("INSERT INTO pub(handle,player,bed,eq,coat,updated) VALUES(?,?,?,?,?,?) ON CONFLICT(handle) DO UPDATE SET bed=excluded.bed,eq=excluded.eq,coat=excluded.coat,updated=excluded.updated").bind(row.handle, id, row.bed, JSON.stringify(stripPaid(st.eq || {}, await tierOf(env, id))), st.coat == null ? null : String(st.coat), Date.now()).run();
  return J({ ok: true, on: true }, 200, req);
}
async function visit(req, env, url) {
  const h = cleanHandle(url.searchParams.get("handle"));
  const r = h && await env.DB.prepare("SELECT pub.handle,pub.bed,pub.eq,pub.coat,su.tier t,su.num sn FROM pub LEFT JOIN supporters su ON su.player=pub.player AND su.revoked=0 WHERE pub.handle=?").bind(h).first();
  if (!r) return J({ error: "closed" }, 404, req);
  if ((await env.DB.prepare("SELECT COUNT(*) n FROM reports WHERE handle=?").bind(h).first()).n >= REPORT_HIDE) return J({ error: "closed" }, 404, req);
  const likes = (await env.DB.prepare("SELECT COUNT(*) n FROM likes WHERE handle=?").bind(h).first()).n;
  return J({ handle: r.handle, bed: r.bed, eq: JSON.parse(r.eq), coat: r.coat, likes, tier: r.t || null, supNum: r.t ? r.sn : null }, 200, req);
}
async function pubs(req, env, url) {
  const hs = [...new Set(String(url.searchParams.get("handles") || "").split(",").map(cleanHandle).filter(Boolean))].slice(0, 12);
  if (!hs.length) return J({ open: [] }, 200, req);
  const rows = (await env.DB.prepare("SELECT handle FROM pub WHERE handle IN (" + hs.map(() => "?").join(",") + ")").bind(...hs).all()).results || [];
  return J({ open: rows.map(r => r.handle) }, 200, req);
}
async function like(req, env) {
  let b; try { b = await req.json(); } catch { return J({ error: "bad json" }, 400, req); }
  const h = cleanHandle(b.handle), voter = String(b.voter || "");
  if (!h || !/^[A-Za-z0-9]{8,40}$/.test(voter)) return J({ error: "bad" }, 400, req);
  if (!(await env.DB.prepare("SELECT 1 x FROM pub WHERE handle=?").bind(h).first())) return J({ error: "closed" }, 404, req);
  const d = day(), today = (await env.DB.prepare("SELECT COUNT(*) n FROM likes WHERE voter=? AND day=?").bind(voter, d).first()).n;
  if (today >= 30) return J({ error: "slow down" }, 429, req);
  await env.DB.prepare("INSERT OR IGNORE INTO likes(handle,voter,day) VALUES(?,?,?)").bind(h, voter, d).run();
  return J({ ok: true, likes: (await env.DB.prepare("SELECT COUNT(*) n FROM likes WHERE handle=?").bind(h).first()).n }, 200, req);
}

// ---- "report this name": three different reporters mask a name as Survivor B# and close its room. Ethan can review the table.
async function report(req, env) {
  let b; try { b = await req.json(); } catch { return J({ error: "bad json" }, 400, req); }
  const h = cleanHandle(b.handle), voter = String(b.voter || "");
  if (!h || !/^[A-Za-z0-9]{8,40}$/.test(voter)) return J({ error: "bad" }, 400, req);
  const d = day(), today = (await env.DB.prepare("SELECT COUNT(*) n FROM reports WHERE voter=? AND day=?").bind(voter, d).first()).n;
  if (today >= 20) return J({ error: "slow down" }, 429, req);
  await env.DB.prepare("INSERT OR IGNORE INTO reports(handle,voter,day) VALUES(?,?,?)").bind(h, voter, d).run();
  return J({ ok: true }, 200, req);
}
async function hiddenList(req, env) {
  const rows = (await env.DB.prepare("SELECT handle FROM reports GROUP BY handle HAVING COUNT(*) >= ? LIMIT 500").bind(REPORT_HIDE).all()).results || [];
  return new Response(JSON.stringify({ hidden: rows.map(r => r.handle) }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=60", ...cors(req) } });
}

// ---- vote: what should we add next? Preset choices only, one vote per topic per player, needs a logged room.
const VOTE_CATS = ["pet", "theme", "game", "feature"];
async function vote(req, env) {
  let b; try { b = await req.json(); } catch { return J({ error: "bad json" }, 400, req); }
  const code = normCode(b.code), cat = String(b.cat), choice = String(b.choice);
  if (!code || !VOTE_CATS.includes(cat) || !/^[a-z0-9-]{1,30}$/.test(choice)) return J({ error: "rejected" }, 400, req);
  const id = await sha(code); if (!(await env.DB.prepare("SELECT 1 x FROM players WHERE id=?").bind(id).first())) return J({ error: "unknown code" }, 404, req);
  await env.DB.prepare("INSERT INTO votes(player,cat,choice,day) VALUES(?,?,?,?) ON CONFLICT(player,cat) DO UPDATE SET choice=excluded.choice,day=excluded.day").bind(id, cat, choice, day()).run();
  return J({ ok: true }, 200, req);
}
async function votes(req, env, url) {
  const rows = (await env.DB.prepare("SELECT cat,choice,COUNT(*) n FROM votes GROUP BY cat,choice ORDER BY n DESC LIMIT 300").all()).results || [];
  const tally = {}; for (const r of rows) (tally[r.cat] = tally[r.cat] || {})[r.choice] = r.n;
  const code = normCode(url.searchParams.get("code")); let mine = {};
  if (code) { const mr = (await env.DB.prepare("SELECT cat,choice FROM votes WHERE player=?").bind(await sha(code)).all()).results || []; for (const r of mr) mine[r.cat] = r.choice; }
  return new Response(JSON.stringify({ tally, mine }), { headers: { "content-type": "application/json", "cache-control": code ? "no-store" : "public, max-age=30", ...cors(req) } });
}

// ---- Supply Line. Shopify calls /shop/paid (orders/paid) and /shop/cancelled (orders/cancelled), signed with SHOPIFY_SECRET.
// A buyer redeems in their room with the order's confirmation number (random, shown after checkout and added to the confirmation email) plus their checkout email. Order numbers are sequential, so they are never enough on their own.
// Secrets (wrangler secret put): SHOPIFY_SECRET (webhook signing secret), SUPPLY_PEPPER (any long random string).
const T = (t, s = 200) => new Response(t, { status: s });
const cleanConf = c => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
async function shopHook(req, env, kind) {
  const raw = await req.text();
  if (!env.SHOPIFY_SECRET || !env.SUPPLY_PEPPER || !(await hmacOk(raw, req.headers.get("x-shopify-hmac-sha256"), env.SHOPIFY_SECRET))) return T("unauthorized", 401);
  let o; try { o = JSON.parse(raw); } catch { return T("bad", 400); }
  const oid = String(o.id || ""); if (!oid) return T("ok");
  if (kind === "cancelled") {
    await env.DB.batch([
      env.DB.prepare("UPDATE supply_orders SET cancelled=1 WHERE order_id=?").bind(oid),
      env.DB.prepare("UPDATE supporters SET revoked=1 WHERE order_id=?").bind(oid),
    ]);
    return T("ok");
  }
  let sup = 0, qm = 0;
  for (const li of o.line_items || []) { const t = SUPPLY_PRODUCTS[String(li.product_id)], q = Math.max(0, Math.min(20, li.quantity | 0)); if (t === "sup") sup += q; if (t === "qm") qm += q; }
  const email = String(o.email || o.contact_email || (o.customer && o.customer.email) || "").trim().toLowerCase(), num = String(o.name || o.order_number || "").replace(/[^0-9]/g, "").slice(0, 12), conf = cleanConf(o.confirmation_number);
  if ((!sup && !qm) || !email || !conf) return T("ok");
  await env.DB.prepare("INSERT OR IGNORE INTO supply_orders(order_id,num,conf_h,email_h,sup,qm,created) VALUES(?,?,?,?,?,?,?)").bind(oid, num, await sha(env.SUPPLY_PEPPER + "|" + conf), await sha(env.SUPPLY_PEPPER + "|" + email), sup, qm, Date.now()).run();
  return T("ok");
}
async function redeem(req, env) {
  let b; try { b = await req.json(); } catch { return J({ error: "bad json" }, 400, req); }
  const code = normCode(b.code), conf = cleanConf(b.conf), email = String(b.email || "").trim().toLowerCase();
  if (!code || conf.length < 6 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return J({ error: "check" }, 400, req);
  if (!env.SUPPLY_PEPPER) return J({ error: "closed" }, 503, req);
  const id = await sha(code); if (!(await env.DB.prepare("SELECT 1 x FROM players WHERE id=?").bind(id).first())) return J({ error: "unknown code" }, 404, req);
  const d = day(), tries = (await env.DB.prepare("INSERT INTO redeem_tries(player,day,n) VALUES(?,?,1) ON CONFLICT(player,day) DO UPDATE SET n=n+1 RETURNING n").bind(id, d).first()).n;
  if (tries > REDEEM_TRIES) return J({ error: "slow down" }, 429, req);
  const ord = await env.DB.prepare("SELECT * FROM supply_orders WHERE conf_h=? AND email_h=? AND cancelled=0").bind(await sha(env.SUPPLY_PEPPER + "|" + conf), await sha(env.SUPPLY_PEPPER + "|" + email)).first();
  if (!ord) return J({ error: "no match" }, 404, req);
  const tier = ord.qm > ord.used_qm ? "qm" : ord.sup > ord.used_sup ? "sup" : null;
  if (!tier) return J({ error: "used" }, 409, req);
  const cur = await env.DB.prepare("SELECT num,tier,revoked FROM supporters WHERE player=?").bind(id).first();
  if (cur && !cur.revoked && (cur.tier === "qm" || tier === "sup")) return J({ error: "already", num: cur.num, tier: cur.tier }, 409, req);
  const col = tier === "qm" ? "used_qm" : "used_sup", cap = tier === "qm" ? "qm" : "sup";
  const took = await env.DB.prepare(`UPDATE supply_orders SET ${col}=${col}+1 WHERE order_id=? AND ${col}<${cap}`).bind(ord.order_id).run();
  if (!took.meta || !took.meta.changes) return J({ error: "used" }, 409, req);
  if (cur) await env.DB.prepare("UPDATE supporters SET tier=?,order_id=?,revoked=0 WHERE player=?").bind(tier, ord.order_id, id).run();
  else await env.DB.prepare("INSERT INTO supporters(player,tier,order_id,created) VALUES(?,?,?,?)").bind(id, tier, ord.order_id, Date.now()).run();
  const row = await env.DB.prepare("SELECT num,tier FROM supporters WHERE player=?").bind(id).first();
  return J({ ok: true, num: row.num, tier: row.tier, upgraded: !!cur && !cur.revoked }, 200, req);
}
async function supplyMe(req, env, url) {
  const code = normCode(url.searchParams.get("code")); if (!code) return J({ error: "bad code" }, 400, req);
  const r = await env.DB.prepare("SELECT num,tier FROM supporters WHERE player=? AND revoked=0").bind(await sha(code)).first();
  return new Response(JSON.stringify(r ? { num: r.num, tier: r.tier } : {}), { headers: { "content-type": "application/json", "cache-control": "no-store", ...cors(req) } });
}
async function ledger(req, env) {
  const rows = (await env.DB.prepare("SELECT su.num,su.tier,p.handle,p.bed FROM supporters su JOIN players p ON p.id=su.player WHERE su.revoked=0 ORDER BY su.num LIMIT 2000").all()).results || [];
  return new Response(JSON.stringify({ rows }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=60", ...cors(req) } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
    try {
      if (url.pathname === "/save" && req.method === "POST") return await save(req, env);
      if (url.pathname === "/load" && req.method === "GET") return await load(req, env, url);
      if (url.pathname === "/score" && req.method === "POST") return await score(req, env);
      if (url.pathname === "/board" && req.method === "GET") return await board(req, env, url);
      if (url.pathname === "/pub" && req.method === "POST") return await pub(req, env);
      if (url.pathname === "/visit" && req.method === "GET") return await visit(req, env, url);
      if (url.pathname === "/pubs" && req.method === "GET") return await pubs(req, env, url);
      if (url.pathname === "/like" && req.method === "POST") return await like(req, env);
      if (url.pathname === "/report" && req.method === "POST") return await report(req, env);
      if (url.pathname === "/hidden" && req.method === "GET") return await hiddenList(req, env);
      if (url.pathname === "/vote" && req.method === "POST") return await vote(req, env);
      if (url.pathname === "/votes" && req.method === "GET") return await votes(req, env, url);
      if (url.pathname === "/shop/paid" && req.method === "POST") return await shopHook(req, env, "paid");
      if (url.pathname === "/shop/cancelled" && req.method === "POST") return await shopHook(req, env, "cancelled");
      if (url.pathname === "/supply/redeem" && req.method === "POST") return await redeem(req, env);
      if (url.pathname === "/supply/me" && req.method === "GET") return await supplyMe(req, env, url);
      if (url.pathname === "/supply/ledger" && req.method === "GET") return await ledger(req, env);
      return J({ ok: true, service: "bunker-api" }, 200, req);
    } catch (e) { return J({ error: "server" }, 500, req); }
  },
};
