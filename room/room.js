// Join the Bunker: your room. Saved on this device. Coins come only from the games.
(() => {
const PETS = window.BK_PETS || {}, { SLOTS, SECOND, EXTRA, CATS, ITEMS, BY, star, crateFor, crateLeft, weekLeftDays } = window.BK_ITEMS, GAMES = window.BK_GAMES;
const LEVELS = [["B1","Entry and decontamination",1,10000],["B2","Command and medical",10001,20000],["B3","The garden",20001,30000],["B4","Commons and pantry",30001,40000],["B5","Main dormitory",40001,70000],["B6","The armory",70001,85000],["B7","Engineering",85001,100000]];
const JOB = {B1:"Your gas mask hangs by the door. Decontamination drills at dawn.",B2:"Your med kit is on the hook. Someone always needs a doctor.",B3:"Your watering can is by the bunk. The grow-lights never really switch off.",B4:"Your pot and ladle are on the hook. Dinner is at 18:00, sharp.",B5:"Your clock is on the shelf. Lights out at 22:00.",B6:"Your helmet is on the hook, boots by the door. Night watch starts at midnight.",B7:"Your wrench is on the hook. You can feel the generators through the floor."};
const $ = id => document.getElementById(id), fmt = n => n.toLocaleString("en-US");
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const hash = s => { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) } return h >>> 0 };
const ev = n => { try { window.gcEv && window.gcEv(n) } catch (e) {} };
// Playtime: anonymous bands only (no handles). Visible time is counted per visit-segment and sent when the page is hidden.
let vis = document.visibilityState === "visible" ? Date.now() : 0, acc = 0, gamesRun = 0, coinsVisit = 0;
const cb = n => n < 1 ? "0" : n < 20 ? "1-19" : n < 50 ? "20-49" : n < 100 ? "50-99" : n < 200 ? "100-199" : "200plus";
const tb = s => s < 30 ? "under-30s" : s < 60 ? "30-60s" : s < 180 ? "1-3m" : s < 600 ? "3-10m" : "10m-plus";
const gb = s => s < 10 ? "0-10s" : s < 20 ? "10-20s" : s < 40 ? "20-40s" : s < 60 ? "40-60s" : "60s-plus";
const flushTime = () => {
  if (vis) { acc += (Date.now() - vis) / 1000; vis = 0; }
  if (acc >= 3 && document.getElementById("dock")) { ev("room-time-" + tb(acc)); if (gamesRun) ev("games-per-visit-" + (gamesRun < 2 ? "1" : gamesRun < 4 ? "2-3" : "4plus")); ev("coins-per-visit-" + cb(coinsVisit)); }
  acc = 0; gamesRun = 0; coinsVisit = 0;
};
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushTime(); else vis = Date.now(); });
window.addEventListener("pagehide", flushTime);
const qs = new URLSearchParams(location.hash.slice(1) || location.search);
// Supply Line claim link from the order email: /room/#claim=CONFNUMBER. Kept for this tab only, then removed from the address bar.
let CLAIM = "";
try {
  const c0 = (qs.get("claim") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
  if (c0.length >= 6) { sessionStorage.setItem("bunkerClaim", c0); qs.delete("claim"); const rest = qs.toString(); history.replaceState(null, "", location.pathname + (rest ? "#" + rest : "")); }
  CLAIM = sessionStorage.getItem("bunkerClaim") || "";
} catch (e) {}
const claimDone = () => { CLAIM = ""; try { sessionStorage.removeItem("bunkerClaim"); } catch (e) {} };
const handle = (qs.get("h") || "").toLowerCase().replace(/^@+/, "").replace(/[^a-z0-9._]/g, "");
const bed = parseInt(qs.get("b"), 10);
const VISIT = qs.get("v") === "1";
const L = LEVELS.find(l => bed >= l[2] && bed <= l[3]);
window.addEventListener("hashchange", () => location.reload());
const app = $("app");
// ---------- cloud save: a recovery code is the only key (no accounts) ----------
const CLOUD = window.BK_CLOUD;
const GUEST_CAP = 300; // most coins a guest can bank before moving in (added once, to a brand-new room)
// preview switch: the cloud boxes only show with &cloud=1 in the link (remembered on this device) until we turn them on for everyone
const CLOUD_ON = (() => { try { if (qs.get("cloud") === "1") localStorage.setItem("bunkerCloud", "1"); if (qs.get("cloud") === "0") localStorage.removeItem("bunkerCloud"); return !!localStorage.getItem("bunkerCloud") || window.BK_CLOUD_PUBLIC === true; } catch (e) { return window.BK_CLOUD_PUBLIC === true; } })();
// one confirm box for both report buttons: nothing is sent until the player taps "Report"
const askReport = (name, onYes) => { const old = document.getElementById("repAsk"); if (old) old.remove();
  const w = document.createElement("div"); w.id = "repAsk"; w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
  w.style.cssText = "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.72);padding:24px";
  w.innerHTML = `<div style="background:#16140f;border:2px solid #f2c230;border-radius:18px;max-width:340px;width:100%;padding:22px 20px;text-align:center;font-family:inherit;color:#eee">
    <p style="margin:0 0 6px;font-size:20px;font-weight:700">Report @${esc(name)}?</p>
    <p style="margin:0 0 18px;font-size:14px;opacity:.8">Only report names that are rude or unsafe. A real person checks every report.</p>
    <div style="display:flex;gap:10px;justify-content:center"><button type="button" id="repNo" style="flex:1;padding:12px;border-radius:12px;border:2px solid #f2c230;background:none;color:#f2c230;font:inherit;font-weight:700">Cancel</button>
    <button type="button" id="repYes" style="flex:1;padding:12px;border-radius:12px;border:0;background:#ff3b3b;color:#fff;font:inherit;font-weight:700">Report</button></div></div>`;
  document.body.appendChild(w); const close = () => w.remove();
  w.onclick = e => { if (e.target === w) close(); }; w.querySelector("#repNo").onclick = close;
  w.querySelector("#repYes").onclick = () => { close(); onYes(); }; w.querySelector("#repNo").focus(); };
const normCode = c => { const t = String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^BUNK/, ""); return t.length === 12 ? "BUNK-" + t.slice(0, 4) + "-" + t.slice(4, 8) + "-" + t.slice(8) : ""; };
const restoreWith = async raw => {
  const c = normCode(raw); if (!c) throw new Error("That code doesn't look right.");
  applyRestore(await CLOUD.load(c), c);
};
const pinOk = (p, b) => /^\d{4}$/.test(p) && !/^(\d)\1{3}$/.test(p) && !["1234", "4321", "0123", "3210", "2580", "1212", "6969"].includes(p) && p !== String(b || "").slice(-4).padStart(4, "0");
const pinMsg = (e, h) => !e || !e.status ? "Couldn't reach the bunker. Try again in a minute." : e.status === 404 ? "No PIN is set for @" + h + " yet. Set one from the phone your room is on." : e.status === 429 ? "Too many wrong tries. Try again in " + (e.mins || 60) + " minutes." : e.status === 403 ? "Wrong PIN." + (e.left ? " " + e.left + " tr" + (e.left === 1 ? "y" : "ies") + " left before a 1-hour lock." : "") : "That PIN didn't work.";
const pinRestoreAs = async (h, pin) => { const r = await CLOUD.pinRestore(h, pin); try { localStorage.setItem("bunkerPin:" + r.handle, "1"); } catch (e) {} ev("pin-restore"); applyRestore(r, r.code); };
const applyRestore = (r, c) => {
  const s = r.state || {};
  try {
    localStorage.setItem("bunkerRoom:" + r.handle, JSON.stringify(s)); localStorage.setItem("bunkerCode:" + r.handle, c);
    localStorage.setItem("bunkerHandle", r.handle); localStorage.setItem("bunkerRoomUrl", "/room/#h=" + encodeURIComponent(r.handle) + "&b=" + r.bed);
  } catch (e) { throw new Error("This browser won't let me save. Turn off private browsing and try again."); }
  location.replace("/room/#h=" + encodeURIComponent(r.handle) + "&b=" + r.bed); location.reload();
};
const restoreMsg = e => e && e.status === 404 ? "No room found for that code." : (e && e.message && !e.status ? e.message : "Couldn't reach the bunker. Try again in a minute.");
// Supply Line flags and badge (defined here so the leaderboards work on the sign-in screen too)
const SUPPLY_ON = !!(CLOUD && CLOUD.supplyOn);
const TIER_N = { sup: "Supplier", qm: "Quartermaster" };
const REQ_ON = SUPPLY_ON && !!(CLOUD && CLOUD.reqOn);
const supBadge = t => t && TIER_N[t] ? `<span class="sbdg ${t}" title="${TIER_N[t]}">${t === "qm" ? "QM" : "SUP"}</span>` : "";
// a line on the boards for players without a badge (SUP is declared further down and may not exist yet on the sign-in screen)
const boardPitch = () => { if (!SUPPLY_ON || !handle) return ""; let has = false; try { has = !!(SUP && SUP.tier); } catch (e) {} if (has) return "";
  return `<a class="bsl" id="bsl" href="https://shop.jointhebunker.com/collections/all" target="_blank" rel="noopener"><span class="sbdg sup">SUP</span><span class="sbdg qm">QM</span><span>Get a badge by your name on every board. Cosmetic only.</span><i>See packs</i></a>`; };
const openBoards = (k0, g0) => {
  ev("board-open");
  let kind = k0 || "coins", period = "week", game = g0 || GAMES[0].id;
  const ov = document.createElement("div"); ov.className = "boardov"; document.body.append(ov); document.body.classList.add("gameopen");
  const nm = r => { const f = LEVELS.find(l => r.bed >= l[2] && r.bed <= l[3]); const fl = f ? f[0] : "B?"; return CLOUD.hidden(r.handle) ? `Survivor ${fl}` : "@" + esc(r.handle); };
  const draw2 = async () => {
    const kinds = [["coins", "Coins"], ["floors", "Floors"], ...GAMES.map(g => ["g:" + g.id, g.n])], periods = [["today", "Today"], ["week", "This week"], ["all", "All time"]];
    ov.innerHTML = `<div class="bh"><b>LEADERBOARDS</b><span class="hbtns">${SUPPLY_ON ? `<a class="mini" href="/ledger/" id="bled">Supply Ledger</a>` : ""}${handle ? `<button class="mini go" data-vote="" id="bv" type="button">Vote</button>` : ""}<button class="mini" id="bx" type="button">Done</button></span></div>
    <div class="bt">${kinds.map(k => `<button class="mini${(k[0] === kind || k[0] === "g:" + game && kind === "game") ? " go" : ""}" data-k="${k[0]}" type="button">${esc(k[1])}</button>`).join("")}</div>
    <div class="bt">${periods.map(k => `<button class="mini${k[0] === period ? " go" : ""}" data-p="${k[0]}" type="button">${k[1]}</button>`).join("")}</div>
    ${boardPitch()}<div id="bl"><p>Loading...</p></div>`;
    if ($("bsl")) $("bsl").onclick = () => ev("supply-get-tap-board");
    $("bx").onclick = () => { ov.remove(); document.body.classList.remove("gameopen"); };
    if ($("bv")) $("bv").addEventListener("click", () => { ov.remove(); });
    ov.onclick = e => { const rp = e.target.closest("[data-r]"); if (rp) { if (!rp.disabled) askReport(rp.dataset.r, () => CLOUD.report(rp.dataset.r).then(() => { rp.textContent = "Reported"; rp.disabled = true; ev("report-name"); }).catch(() => { rp.textContent = "Try again"; })); return; } const k = e.target.closest("[data-k]"), p = e.target.closest("[data-p]"); if (k) { const v = k.dataset.k; if (v.startsWith("g:")) { kind = "game"; game = v.slice(2); } else kind = v; draw2(); } if (p) { period = p.dataset.p; draw2(); } };
    try {
      await CLOUD.ready; const r = await CLOUD.board(kind, period, kind === "game" ? game + "_p" : ""), box = $("bl");
      if (!r.rows.length) { box.innerHTML = `<p>No scores yet. Log your room in the Registry, play a game, and be the first.</p>`; return; }
      box.innerHTML = `<ol class="rank">${r.rows.map(x => kind === "floors"
        ? `<li><span>${esc(LEVELS[x.floor - 1][0])} · ${esc(LEVELS[x.floor - 1][1])}</span><b>${fmt(x.v)}</b></li>`
        : `<li${x.handle === handle ? ` class="me"` : ""}><span>${nm(x)}${SUPPLY_ON ? supBadge(x.t) : ""} <em>bed ${fmt(x.bed)}</em></span><b>${fmt(x.v)}</b>${x.handle !== handle && !CLOUD.hidden(x.handle) ? `<button class="rep" type="button" data-r="${esc(x.handle)}" aria-label="Report this name" title="Report this name">⚑</button>` : `<i class="rep" aria-hidden="true" style="visibility:hidden;font-style:normal">⚑</i>`}</li>` /* same-width spacer so scores line up on your own row and hidden names */).join("")}</ol>`;
    } catch (e) { $("bl").innerHTML = `<p>Couldn't reach the bunker. Try again in a minute.</p>`; }
  };
  draw2();
};
if (!handle || !L) {
  try { const ru = localStorage.getItem("bunkerRoomUrl"); if (ru && ru.includes("#h=")) { location.replace(ru); return; } } catch (e) {}
  document.body.classList.add("nodock");
  const PV = `<svg class="pv" viewBox="0 0 320 150" aria-hidden="true"><rect width="320" height="150" fill="#3f3c30"/><rect y="104" width="320" height="46" fill="#2b2820"/><rect x="0" y="102" width="320" height="4" fill="#121210"/><rect x="26" y="40" width="96" height="14" rx="3" fill="#6e6a56" stroke="#121210" stroke-width="2"/><rect x="26" y="74" width="96" height="30" rx="4" fill="#b8352b" stroke="#121210" stroke-width="2"/><rect x="26" y="66" width="30" height="12" rx="5" fill="#e9e3cf" stroke="#121210" stroke-width="2"/><rect x="30" y="40" width="4" height="64" fill="#121210"/><rect x="114" y="40" width="4" height="64" fill="#121210"/><rect x="150" y="26" width="64" height="44" fill="#1d2a3a" stroke="#121210" stroke-width="3"/><g fill="#ffc23a"><circle cx="164" cy="40" r="2"/><circle cx="186" cy="52" r="2"/><circle cx="200" cy="38" r="2.4"/><circle cx="174" cy="60" r="1.6"/></g><path d="M244 28 v22" stroke="#121210" stroke-width="2"/><path d="M230 52 h28 l-4 -14 h-20z" fill="#f2c230" stroke="#121210" stroke-width="2"/><ellipse cx="244" cy="112" rx="40" ry="6" fill="#ffc23a" opacity=".16"/><g transform="translate(250 96)"><ellipse cx="0" cy="6" rx="22" ry="10" fill="#e08a3a" stroke="#5a2e0e" stroke-width="1.5"/><circle cx="19" cy="0" r="9" fill="#e08a3a" stroke="#5a2e0e" stroke-width="1.5"/><path d="M13 -6 l2 -8 l6 6z M23 -8 l6 -6 l1 8z" fill="#e08a3a" stroke="#5a2e0e" stroke-width="1.2"/><path d="M-22 8 q-12 -2 -8 -12" stroke="#9a4e16" stroke-width="5" fill="none" stroke-linecap="round"/></g></svg>`;
  // No room on this device: open straight onto the games (Ethan, 29 Nov: games first, no gate). Coins bank on this device; the end-of-game prompt moves people in.
  const gbest = (() => { try { return JSON.parse(localStorage.getItem("bunkerGuestBest")) || {}; } catch (e) { return {}; } })();
  const gbank = () => { try { return parseInt(localStorage.getItem("bunkerGuest"), 10) || 0; } catch (e) { return 0; } };
  const gcards = () => GAMES.map(g => `<button class="gm" data-g="${g.id}" type="button" style="--c:${g.col}"><b>${g.n}</b><span>${g.d}</span><em>${gbest[g.id] ? "Best: " + gbest[g.id] + " coins" : "Not played yet"}</em></button>`).join("");
  app.innerHTML = `<div class="lock arcade"><div class="k">JOIN THE BUNKER</div><h1>PLAY <b>&amp; EARN COINS</b></h1><p class="pvc">Tap a game. Coins you earn go into your room when you move in.</p>
  ${CLAIM ? `<div class="claimnote"><b>CLAIMING YOUR SUPPLY PACK</b><p>Open your room first and we'll fill in your confirmation number. Already have a room on another phone or in the Instagram app? Get it back below with your name and PIN, or open your room there and paste this number into the Supply Line box: <b>${esc(CLAIM)}</b></p><button class="mini" id="clCopy" type="button">Copy number</button></div>` : ""}
  <p class="gbank" id="gbank"${gbank() ? "" : " hidden"}>Coins waiting for your room: <b id="gbankN">${gbank()}</b></p>
  <div id="ggrid" class="games">${gcards()}</div>
  <div class="movein"><p>Have a bed? Type your Instagram username to open your room.</p>
  <form id="go" class="goform"><span>@</span><input id="gu" autocapitalize="none" spellcheck="false" placeholder="yourname" maxlength="40"><button class="btn go" type="submit">Go</button></form></div>
  <p class="try"><button class="btn" id="seeBoards" type="button">See the leaderboards</button></p>
  <p class="fine">Can't find your name? Follow @jointhebunker and check back after the next Transmission.</p>
  <p class="fine"${CLOUD_ON ? "" : " hidden"}><a href="#" id="rcLink">Have a recovery code?</a></p><form id="rcForm" class="goform" hidden><input id="rcIn" autocapitalize="characters" spellcheck="false" placeholder="BUNK-XXXX-XXXX-XXXX" maxlength="24"><button class="btn go" type="submit">Restore</button></form><p class="fine" id="rcMsg"></p>
  <div id="gpin" hidden><p class="fine"><a href="#" id="gpLink">New phone? Get your room back with your name and PIN</a></p><form id="gpForm" class="goform" hidden><span>@</span><input id="gpU" autocapitalize="none" spellcheck="false" placeholder="yourname" maxlength="40"><input id="gpP" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="PIN" maxlength="4" style="max-width:76px"><button class="btn go" type="submit">Restore</button></form><p class="fine" id="gpMsg"></p></div></div>`;
  ev("room-gate-view");
  if (CLAIM) { const cn = app.querySelector(".claimnote"); [app.querySelector(".movein"), $("gpin"), $("rcLink") && $("rcLink").parentNode, $("rcForm"), $("rcMsg")].filter(Boolean).reverse().forEach(n => cn.after(n)); }
  if (CLAIM) { ev("supply-claim-link-gate"); $("clCopy").onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(CLAIM); ok = true; } catch (e) {} $("clCopy").textContent = ok ? "Copied" : CLAIM; }; }
  $("rcLink").onclick = e => { e.preventDefault(); $("rcForm").hidden = false; $("rcIn").focus(); };
  if (CLOUD && CLOUD_ON) CLOUD.pinOn.then(on => { if (on && $("gpin")) { $("gpin").hidden = false; if (CLAIM) $("gpForm").hidden = false; } });
  $("gpLink").onclick = e => { e.preventDefault(); $("gpForm").hidden = false; $("gpU").focus(); };
  $("gpForm").onsubmit = async e => { e.preventDefault(); const h = $("gpU").value.trim().toLowerCase().replace(/^@+/, ""), pin = $("gpP").value.trim(); if (!h || !/^\d{4}$/.test(pin)) { $("gpMsg").textContent = "Type your username and your 4-digit PIN."; return; } $("gpMsg").textContent = "Looking..."; try { await pinRestoreAs(h, pin); } catch (err) { $("gpMsg").textContent = pinMsg(err, h); } };
  $("rcForm").onsubmit = async e => { e.preventDefault(); $("rcMsg").textContent = "Looking..."; try { await restoreWith($("rcIn").value); } catch (err) { $("rcMsg").textContent = restoreMsg(err); } };
  $("go").onsubmit = e => { e.preventDefault(); const u = $("gu").value.trim().replace(/^@+/, ""); if (u) { ev("room-gate-go"); location.href = "/?u=" + encodeURIComponent(u) + "&go=room"; } };
  // guest game: one free run of Patch the Pipes before typing a username. Coins are held on this device and added to the room on its first open.
  let gStop = null;
  const guestEnd = () => { if (gStop) { gStop(); gStop = null; } $("game").classList.remove("on"); document.body.classList.remove("gameopen"); };
  let gLast = "pipes";
  const guestPlay = id => {
    if (typeof id !== "string") id = gLast; gLast = id;
    const gm = GAMES.find(g => g.id === id); if (!gm) return; const GE = $("game");
    GE.classList.remove("done"); GE.classList.add("on"); document.body.classList.add("gameopen");
    $("gname").textContent = gm.n.toUpperCase(); $("gmsg").innerHTML = `<span class="gd">${gm.d}</span>`; $("gflood").style.width = "0";
    const svg = $("gsvg"); svg.onpointerdown = svg.onpointermove = null; svg.innerHTML = ""; const gl = $("glive"); gl.className = "glive"; gl.textContent = "COINS 0";
    ev("guest-game-start"); ev("guest-" + id + "-start");
    gStop = gm.start({ svg, hud: t => $("ghud").textContent = t, bar: p => $("gflood").style.width = Math.min(100, p) + "%", live: n => { gl.textContent = "COINS " + Math.max(0, Math.round(n)); },
      end: (coins, line) => {
        coins = Math.min(60, Math.max(0, Math.round(coins))); gl.textContent = ""; GE.classList.add("done"); gStop = null;
        let bank = gbank();
        try { bank = Math.min(GUEST_CAP, bank + coins); localStorage.setItem("bunkerGuest", String(bank)); if (coins > (gbest[id] || 0)) { gbest[id] = coins; localStorage.setItem("bunkerGuestBest", JSON.stringify(gbest)); } } catch (e) {}
        ev("guest-game-done"); ev("guest-" + id + "-done");
        $("gmsg").innerHTML = `<b>+${coins} COINS</b>${esc(line)}<div class="sline">${bank} coins waiting. Move in to keep them, decorate your room and get on the leaderboards.</div><form class="goform" id="ggf"><span>@</span><input id="ggu" autocapitalize="none" spellcheck="false" placeholder="yourname" maxlength="40"><button class="btn go" type="submit">Move in</button></form><div class="row"><button class="btn" id="gga" type="button">Play again</button><button class="btn" id="ggm" type="button">More games</button></div>`;
        $("ggf").onsubmit = e => { e.preventDefault(); const u = $("ggu").value.trim().replace(/^@+/, ""); if (u) { ev("guest-claim-go"); location.href = "/?u=" + encodeURIComponent(u) + "&go=room"; } };
        $("gga").onclick = () => guestPlay(id); $("ggm").onclick = () => { guestEnd(); redraw(); };
      } });
  };
  try { const tp = document.querySelector('.tabs [data-t="play"]'), tr = document.querySelector('.tabs [data-t="room"]'); if (tp && tr) { tp.classList.add("on"); tr.classList.remove("on"); tr.removeAttribute("aria-current"); } } catch (e) {}
  const redraw = () => { $("ggrid").innerHTML = gcards(); const b = gbank(); $("gbank").hidden = !b; $("gbankN").textContent = b; };
  $("ggrid").onclick = e => { const b = e.target.closest("[data-g]"); if (b) guestPlay(b.dataset.g); };
  window.BK_OPENPLAY = () => { ev("gate-play-tab"); try { $("ggrid").scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {} }; // Play tab here: the games are already on screen
  window.BK_OPENBOARDS = () => { if (!document.querySelector(".boardov")) openBoards(); };
  $("seeBoards").onclick = () => { ev("gate-boards-open"); openBoards(); };
  try { if (sessionStorage.getItem("bunkerOpenBoards")) { sessionStorage.removeItem("bunkerOpenBoards"); if (CLOUD_ON) setTimeout(() => openBoards(), 200); } } catch (e) {}
  $("gquit").onclick = () => { ev("guest-game-quit"); guestEnd(); redraw(); };
  $("mute").onclick = () => { window.BK_MUTE = !window.BK_MUTE; $("mute").textContent = window.BK_MUTE ? "Sound off" : "Sound on"; };
  return;
}
const KEY = "bunkerRoom:" + handle;
let st = { coins: 0, own: [], eq: {}, best: {}, earned: 0, coat: null };
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s && typeof s.coins === "number") {
    st.coins = s.coins; st.best = s.best || {}; st.earned = s.earned || s.coins; st.coat = s.coat ?? null; if (s.testPet !== undefined) st.testPet = s.testPet;
    const MIG = { blanket: "blanket-red", poster: "poster-sunset", lights: "lights-rainbow", rug: "rug-braided", plant: "corner-plant", radio: "top-radio", petbed: "pet-cushion-blue", flag: "wall-banner-gold" };
    st.own = (s.own || []).map(x => MIG[x] || x).filter(x => BY[x]);
    st.eq = s.eq || {}; if (s.on) for (const x of s.on) { const id = MIG[x] || x; if (BY[id]) st.eq[BY[id].slot] = id; }
  }
} catch (e) {}
try { const gc = Math.min(GUEST_CAP, parseInt(localStorage.getItem("bunkerGuest"), 10) || 0); if (gc > 0 && !st.earned && !st.own.length) { st.coins += gc; st.earned += gc; localStorage.removeItem("bunkerGuest"); localStorage.setItem(KEY, JSON.stringify(st)); ev("guest-claimed"); } } catch (e) {}
let code = ""; try { code = localStorage.getItem("bunkerCode:" + handle) || ""; } catch (e) {}
// ---------- Supply Line: supporter tier for this room (the server decides; this is only a cached copy) ----------
const STORE_URL = "https://shop.jointhebunker.com/collections/all";
// Prices (1 Dec). Shown in both currencies so nobody sees the wrong one. The numbers here are a fallback: on load the room asks the shop for the
// live prices (US and Canada) and swaps them into every [data-px] label, so a price change in Shopify shows here without editing this file.
const PRICE = { "supply-line-supplier": ["2.99", "3.99"], "supply-line-quartermaster": ["9.99", "12.99"], "supply-line-neon-bed-plate": ["2.99", "3.99"], "supply-line-live-tv": ["2.99", "3.99"], "supply-line-gold-thread-blanket": ["1.99", "2.79"], "supply-line-glow-star-pillow": ["0.99", "1.29"], "supply-line-bunk-kit": ["6.99", "8.99"] };
// One currency per visitor: Canada pays CAD at checkout, everyone else USD. Picked from the phone's time zone (Canadian zones have their own
// names, e.g. America/Toronto vs America/New_York); if it can't tell, USD.
const IN_CA = (() => { try { return /^America\/(Toronto|Montreal|Vancouver|Halifax|Moncton|St_Johns|Winnipeg|Regina|Edmonton|Whitehorse|Yellowknife|Iqaluit|Glace_Bay|Goose_Bay|Swift_Current|Dawson_Creek|Fort_Nelson|Creston|Dawson|Inuvik|Rankin_Inlet|Resolute|Cambridge_Bay|Atikokan|Blanc-Sablon|Thunder_Bay|Nipigon|Rainy_River|Pangnirtung)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || ""); } catch (e) { return false; } })();
const CUR = IN_CA ? "Canadian dollars" : "US dollars";
const pxOf = h => PRICE[h] ? "$" + PRICE[h][IN_CA ? 1 : 0] + (IN_CA ? " CAD" : " USD") : "";
const px = h => PRICE[h] ? `<span data-px="${h}">${pxOf(h)}</span>` : "";
const pxH = i => i && i.buy ? i.buy.split("/products/")[1] : "";
(() => {
  const paint = () => document.querySelectorAll("[data-px]").forEach(e => { e.textContent = pxOf(e.dataset.px); });
  try { const c = JSON.parse(sessionStorage.getItem("bunkerPrices") || "null"); if (c) Object.assign(PRICE, c); } catch (e) {}
  const hs = Object.keys(PRICE), q = c => `query @inContext(country: ${c}) {` + hs.map((h, k) => `p${k}: product(handle: "${h}") { variants(first: 1) { nodes { price { amount } } } }`).join(" ") + "}";
  const get = c => fetch("https://shop.jointhebunker.com/api/2024-10/graphql.json", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query: q(c) }) }).then(r => r.json()).then(j => hs.map((h, k) => { const p = j && j.data && j.data["p" + k]; const a = p && p.variants.nodes[0] && p.variants.nodes[0].price.amount; return a ? (+a).toFixed(2) : null; }));
  Promise.all([get("US"), get("CA")]).then(([us, ca]) => { const out = {}; hs.forEach((h, k) => { if (us[k] && ca[k]) out[h] = [us[k], ca[k]]; }); Object.assign(PRICE, out); try { sessionStorage.setItem("bunkerPrices", JSON.stringify(out)); } catch (e) {} paint(); }).catch(() => {});
})();
let SUP = null; try { SUP = JSON.parse(localStorage.getItem("bunkerSupply:" + handle) || "null"); } catch (e) {}
let supNum = SUP ? SUP.num : null;
const QM_IDS = ITEMS.filter(i => i.paid === "qm").map(i => i.id);
function applySupply(equip) {
  if (SUP && SUP.tier === "qm") { for (const id of QM_IDS) if (!st.own.includes(id)) { st.own.push(id); if (equip) st.eq[freeSpot(BY[id])] = id; } }
  else { st.own = st.own.filter(x => !QM_IDS.includes(x)); for (const [k, v] of Object.entries(st.eq)) if (QM_IDS.includes(v)) delete st.eq[k]; }
}
const setSup = r => { SUP = r && r.tier ? { num: r.num, tier: r.tier } : null; supNum = SUP ? SUP.num : null; try { SUP ? localStorage.setItem("bunkerSupply:" + handle, JSON.stringify(SUP)) : localStorage.removeItem("bunkerSupply:" + handle); } catch (e) {} };
if (!VISIT) applySupply(false);
// Supply Line room items this room has unlocked (the server decides; this is only a cached copy). They work whether or not the shop tab is switched on.
let REQ = []; try { REQ = JSON.parse(localStorage.getItem("bunkerReq:" + handle) || "[]") || []; } catch (e) {}
const REQ_IDS = ITEMS.filter(i => i.paid === "req").map(i => i.id);
function applyReq() { for (const id of REQ_IDS) { if (REQ.includes(id)) { if (!st.own.includes(id)) st.own.push(id); } else { st.own = st.own.filter(x => x !== id); for (const [k, v] of Object.entries(st.eq)) if (v === id) delete st.eq[k]; } } }
const setReq = items => { if (!Array.isArray(items)) return; REQ = items.filter(x => REQ_IDS.includes(x)); try { localStorage.setItem("bunkerReq:" + handle, JSON.stringify(REQ)); } catch (e) {} };
if (!VISIT) applyReq();

let syncT = 0;
const cloudSync = () => { if (!code || !CLOUD) return; clearTimeout(syncT); syncT = setTimeout(() => CLOUD.save(code, handle, bed, st).catch(() => {}), 4000); };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} cloudSync(); };
// ---------- room link: the whole room packed into a link, so it can come back in any browser ----------
const b64e = t => btoa(unescape(encodeURIComponent(t))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64d = t => decodeURIComponent(escape(atob(t.replace(/-/g, "+").replace(/_/g, "/"))));
const sum = t => (hash("bnkr:" + handle + ":" + t) >>> 0).toString(36).slice(0, 5);
const packRoom = () => { const d = b64e(JSON.stringify({ v: 1, c: st.coins, o: st.own, e: st.eq, b: st.best, x: st.earned, t: st.coat })); return d + "." + sum(d); };
const unpackRoom = code => {
  try {
    const [d, k] = String(code).split("."); if (!d || k !== sum(d)) return null;
    const r = JSON.parse(b64d(d)); if (!r || r.v !== 1 || typeof r.c !== "number" || r.c < 0) return null;
    const own = (r.o || []).filter(x => BY[x]), eq = {};
    for (const [sl, id] of Object.entries(r.e || {})) if (BY[id] && own.includes(id)) eq[sl] = id;
    return { coins: Math.floor(r.c), own, eq, best: r.b || {}, earned: Math.max(r.x || 0, r.c), coat: r.t ?? null };
  } catch (e) { return null; }
};
const roomLink = () => location.origin + location.pathname + "#h=" + encodeURIComponent(handle) + "&b=" + bed + "&s=" + packRoom();
let pending = qs.get("s") ? unpackRoom(qs.get("s")) : null;
if (qs.get("s")) { try { history.replaceState(null, "", location.pathname + "#h=" + encodeURIComponent(handle) + "&b=" + bed + (qs.get("test") === "1" ? "&test=1" : "")); } catch (e) {} }
if (pending) {
  const same = pending.coins === st.coins && pending.own.length === st.own.length;
  const empty = !st.own.length && !st.earned;
  if (same) pending = null;
  else if (empty) { st = { ...st, ...pending }; save(); pending = null; }
}
const TEST = qs.get("test") === "1";
let pet = PETS[handle] || null;
if (TEST && st.testPet !== undefined) pet = st.testPet;
const lvl = L[0], H = hash(handle);
// ---------- sprites ----------
const BASEK = { 3: 0, 4: 1, 5: 0, 6: 1, 7: 0, 9: 0, 11: 0 };
const pick = (a, k) => a[((st.coat != null ? st.coat + (BASEK[k] || 0) : (H >>> k)) % a.length + a.length) % a.length];
const sp = {
  cat(x, y, s = 1, alt = 0) {
    const C = pick([["#e08a3a","#9a4e16","#5a2e0e"],["#2b2b2b","#111","#000"],["#9a9a9a","#6d6d6d","#333"],["#f1ece0","#c9c1ad","#6b6455"],["#c98b4f","#3b2a1d","#3b2a1d"]], 3 + alt);
    return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-30 12 q-10 -2 -8 -10 q4 -6 12 -2" stroke="${C[1]}" stroke-width="6" fill="none" stroke-linecap="round"/>
<ellipse cx="0" cy="6" rx="30" ry="14" fill="${C[0]}" stroke="${C[2]}" stroke-width="1.5"/><path d="M-14 -4 q4 8 0 18 M-2 -7 q4 10 0 22 M10 -5 q3 8 0 18" stroke="${C[1]}" stroke-width="2" fill="none" opacity=".7"/>
<circle cx="26" cy="0" r="12" fill="${C[0]}" stroke="${C[2]}" stroke-width="1.5"/><path d="M17 -8 l2 -10 l7 7z M28 -11 l7 -7 l1 10z" fill="${C[0]}" stroke="${C[2]}" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M20 0 q3 2 6 0 M29 0 q3 2 6 0" stroke="${C[0] === "#2b2b2b" ? "#9cf04a" : "#2a1606"}" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M30 5 l-2 2 l-2 -2z" fill="#c5476a"/>
<path d="M16 9 q10 5 20 0" stroke="#c5221f" stroke-width="3" fill="none"/><circle cx="26" cy="13" r="3" fill="#f2c230" stroke="#6b4a12"/></g>`;
  },
  dog(x, y, s = 1, alt = 0) {
    const C = pick([["#c98b4f","#8a5a2b","#3b2a1d"],["#2b2420","#15110e","#000"],["#e6c27a","#b8904a","#5a4220"],["#f1ece0","#b9b09a","#5a5444"],["#8a5a2b","#f1ece0","#2a1b0e"]], 5 + alt);
    return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-34 0 q-12 -10 -6 -18" stroke="${C[0]}" stroke-width="6" fill="none" stroke-linecap="round"/>
<ellipse cx="-6" cy="4" rx="32" ry="13" fill="${C[0]}" stroke="${C[2]}" stroke-width="1.5"/><ellipse cx="-10" cy="10" rx="18" ry="5" fill="${C[1]}" opacity=".6"/>
<path d="M-30 14 h14 M8 14 h16" stroke="${C[2]}" stroke-width="5" stroke-linecap="round"/><path d="M-30 14 h14 M8 14 h16" stroke="${C[0]}" stroke-width="3" stroke-linecap="round"/>
<circle cx="26" cy="-6" r="12" fill="${C[0]}" stroke="${C[2]}" stroke-width="1.5"/><ellipse cx="38" cy="-2" rx="8" ry="6" fill="${C[0]}" stroke="${C[2]}" stroke-width="1.5"/><circle cx="45" cy="-4" r="2.6" fill="#111"/>
<path d="M16 -14 q-8 6 -4 18 q6 -4 8 -14z" fill="${C[1]}" stroke="${C[2]}" stroke-width="1.2"/><path d="M26 -8 q3 2 6 0" stroke="#111" stroke-width="1.8" fill="none" stroke-linecap="round"/>
<path d="M18 4 q10 5 18 0" stroke="#2f7dd1" stroke-width="3" fill="none"/><circle cx="27" cy="8" r="3" fill="#f2c230" stroke="#6b4a12"/></g>`;
  },
  rabbit(x, y, s = 1) {
    const C = pick(["#f1ece0","#b9a58a","#8a8a8a","#5a4632"], 7);
    return `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="17" ry="14" fill="${C}" stroke="#3a332a" stroke-width="1.5"/><circle cx="-16" cy="2" r="5" fill="#fff" stroke="#3a332a"/>
<circle cx="13" cy="-10" r="10" fill="${C}" stroke="#3a332a" stroke-width="1.5"/><path d="M9 -18 q-6 -20 0 -24 q5 6 3 24z M16 -18 q2 -20 9 -22 q2 8 -4 23z" fill="${C}" stroke="#3a332a" stroke-width="1.3"/>
<path d="M11 -36 q1 8 1 16 M20 -36 q-2 8 -4 16" stroke="#e7a1b0" stroke-width="2.4" fill="none"/><circle cx="17" cy="-11" r="1.8" fill="#111"/><circle cx="22" cy="-8" r="1.5" fill="#c5476a"/></g>`;
  },
  rodent(x, y, s = 1) {
    const C = pick(["#e6c27a","#c98b4f","#f1ece0","#8a8a8a"], 9);
    return `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="14" ry="10" fill="${C}" stroke="#3a332a" stroke-width="1.5"/><circle cx="-4" cy="-9" r="4" fill="${C}" stroke="#3a332a" stroke-width="1.2"/><circle cx="7" cy="-9" r="4" fill="${C}" stroke="#3a332a" stroke-width="1.2"/>
<circle cx="-4" cy="-9" r="2" fill="#e7a1b0"/><circle cx="7" cy="-9" r="2" fill="#e7a1b0"/><circle cx="8" cy="-2" r="1.6" fill="#111"/><circle cx="13" cy="1" r="1.6" fill="#c5476a"/><path d="M-6 4 q5 3 10 0" stroke="#fff" stroke-width="1.5" fill="none" opacity=".6"/></g>`;
  },
  critter(x, y, s = 1) {
    return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-22 8 ${Array.from({length:10},(_, k)=>`L${-20 + k * 4.2} ${k % 2 ? -22 + Math.abs(k - 5) * 2 : -9 + Math.abs(k - 5)}`).join(" ")} L20 6z" fill="#6b5a44" stroke="#2a2016" stroke-width="1.3" stroke-linejoin="round"/>
<ellipse cx="0" cy="4" rx="20" ry="13" fill="#8a7458" stroke="#2a2016" stroke-width="1.5"/><circle cx="18" cy="0" r="9" fill="#c9b08a" stroke="#2a2016" stroke-width="1.3"/><circle cx="21" cy="-2" r="1.8" fill="#111"/><circle cx="26" cy="2" r="2" fill="#111"/></g>`;
  },
  bird(x, y, s = 1) {
    const C = pick([["#3fae49","#e8432e"],["#2f7dd1","#f2c230"],["#e8432e","#2f7dd1"],["#f2c230","#3fae49"]], 11);
    return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-4 8 l-6 22 l8 -4 l4 4z" fill="${C[1]}" stroke="#222" stroke-width="1"/><ellipse cx="0" cy="0" rx="10" ry="15" fill="${C[0]}" stroke="#222" stroke-width="1.3"/>
<path d="M-6 -2 q-6 10 2 16" stroke="#00000044" stroke-width="3" fill="none"/><circle cx="2" cy="-14" r="8" fill="${C[0]}" stroke="#222" stroke-width="1.3"/><circle cx="4" cy="-15" r="2.6" fill="#fff"/><circle cx="4.5" cy="-15" r="1.4" fill="#111"/>
<path d="M9 -15 q7 2 3 8 q-3 -2 -4 -4z" fill="#3a332a"/><path d="M-6 15 h12" stroke="#5a4220" stroke-width="2"/></g>`;
  },
  fish(x, y) {
    return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="14" rx="15" ry="3" fill="#00000055"/><path d="M-16 -6 a17 17 0 1 0 32 0 z" fill="#3aa0ff55" stroke="#bfe0ff" stroke-width="1.6"/><path d="M-14 -6 h28" stroke="#bfe0ff" stroke-width="1.6"/>
<g class="swim"><ellipse cx="-2" cy="2" rx="7" ry="4.5" fill="#ff8c2a" stroke="#8a3a0a"/><path d="M5 2 l6 -5 v10z" fill="#ff8c2a" stroke="#8a3a0a"/><circle cx="-5" cy="1" r="1.2" fill="#111"/></g>
<circle cx="8" cy="-1" r="1.3" fill="none" stroke="#bfe0ff"/><circle cx="10" cy="-5" r="1" fill="none" stroke="#bfe0ff"/></g>`;
  },
  tank(x, y, inner) {
    return `<g transform="translate(${x} ${y})"><rect x="-30" y="-22" width="60" height="34" rx="3" fill="#2f4229" stroke="#bfe0ff" stroke-width="1.6"/><rect x="-30" y="-22" width="60" height="34" rx="3" fill="#9fd6ff22"/>
<rect x="-30" y="6" width="60" height="6" fill="#8a7458"/>${inner}<rect x="-32" y="-25" width="64" height="4" rx="1.5" fill="#3a372c" stroke="#121210"/></g>`;
  },
  snake() { return `<path d="M-22 4 q8 -10 16 0 t16 0 t10 -4" stroke="#3fae49" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="21" cy="-1" r="3.6" fill="#3fae49"/><circle cx="22" cy="-2" r="1" fill="#111"/><path d="M24 0 l4 1" stroke="#e8432e" stroke-width="1"/>`; },
  lizard() { return `<path d="M-24 4 q10 -2 18 0" stroke="#6b8a2e" stroke-width="3" fill="none"/><ellipse cx="2" cy="2" rx="12" ry="5" fill="#9ab045" stroke="#3a4a14"/><circle cx="16" cy="0" r="4.5" fill="#9ab045" stroke="#3a4a14"/><circle cx="17" cy="-1" r="1" fill="#111"/><path d="M-6 6 l-3 5 M8 6 l3 5 M-6 -2 l-3 -4 M8 -2 l3 -4" stroke="#3a4a14" stroke-width="2"/>`; },
  turtle() { return `<ellipse cx="14" cy="2" rx="5" ry="4" fill="#9ab045" stroke="#3a4a14"/><circle cx="16" cy="1" r="1" fill="#111"/><path d="M-12 6 l-3 4 M8 6 l3 4" stroke="#3a4a14" stroke-width="3"/><path d="M-16 6 q14 -22 28 0z" fill="#6b5a2e" stroke="#2a2016" stroke-width="1.4"/><path d="M-8 0 l6 -6 l6 6 M-2 -6 v-4" stroke="#2a2016" fill="none"/>`; }
};

// ---------- the room ----------
const has = id => st.on.includes(id);
function bowl(x, y, name) {
  return `<ellipse cx="${x}" cy="${y + 12}" rx="26" ry="7" fill="#00000055"/><path d="M${x - 24} ${y} h48 l-6 12 h-36z" fill="#c5221f" stroke="#121210" stroke-width="1.5"/><ellipse cx="${x}" cy="${y}" rx="24" ry="5" fill="#8a2a22"/>` +
    (name ? `<text x="${x}" y="${y + 11}" text-anchor="middle" ${name.length > 7 ? `textLength="40" lengthAdjust="spacingAndGlyphs"` : ""} style="font:400 9px Anton,sans-serif;fill:#ffd9d9;letter-spacing:.08em">${esc(name.toUpperCase())}</text>` : "");
}
function jobItem() {
  const g = (b) => `<line x1="44" y1="84" x2="44" y2="94" stroke="#121210" stroke-width="2"/><g transform="translate(44 112)">${b}</g>`;
  return g({
    B1: `<ellipse cx="0" cy="0" rx="17" ry="19" fill="#3a3a32" stroke="#121210" stroke-width="1.5"/><circle cx="-7" cy="-5" r="6" fill="#9fd6ff66" stroke="#121210" stroke-width="2"/><circle cx="7" cy="-5" r="6" fill="#9fd6ff66" stroke="#121210" stroke-width="2"/><circle cx="0" cy="11" r="7" fill="#5e5a48" stroke="#121210" stroke-width="1.5"/>`,
    B2: `<rect x="-20" y="-16" width="40" height="30" rx="4" fill="#d6d2c2" stroke="#121210" stroke-width="1.5"/><rect x="-4" y="-11" width="8" height="20" fill="#c5221f"/><rect x="-10" y="-5" width="20" height="8" fill="#c5221f"/>`,
    B3: `<path d="M-14 -8 h20 l2 22 h-24z" fill="#3fae49" stroke="#121210" stroke-width="1.5"/><path d="M8 -4 l16 -10" stroke="#3fae49" stroke-width="5" stroke-linecap="round"/><path d="M-12 -8 q8 -14 18 0" stroke="#121210" stroke-width="2.5" fill="none"/>`,
    B4: `<path d="M-20 -6 h40 v10 q0 12 -20 12 q-20 0 -20 -12z" fill="#8a8670" stroke="#121210" stroke-width="1.5"/><rect x="-24" y="-9" width="48" height="5" rx="2" fill="#5e5a48" stroke="#121210"/><path d="M10 -26 v18 M10 -26 q-6 -2 -8 4" stroke="#c9c1ad" stroke-width="3" fill="none"/>`,
    B5: `<circle cx="0" cy="0" r="16" fill="#e8432e" stroke="#121210" stroke-width="1.5"/><circle cx="0" cy="0" r="11" fill="#f1ece0"/><path d="M0 0 v-8 M0 0 h6" stroke="#121210" stroke-width="2"/><circle cx="-11" cy="-15" r="5" fill="#f2c230" stroke="#121210"/><circle cx="11" cy="-15" r="5" fill="#f2c230" stroke="#121210"/>`,
    B6: `<path d="M-20 6 q0 -24 20 -24 q20 0 20 24z" fill="#4f5a3a" stroke="#121210" stroke-width="1.5"/><rect x="-23" y="4" width="46" height="5" rx="2" fill="#3a4229" stroke="#121210"/><path d="M-12 -8 h24" stroke="#00000044" stroke-width="2"/>`,
    B7: `<path d="M-4 -22 a9 9 0 1 0 8 0 v7 h-8z" fill="#9a9a9a" stroke="#121210" stroke-width="1.5"/><rect x="-3.5" y="-8" width="7" height="30" rx="2" fill="#9a9a9a" stroke="#121210" stroke-width="1.5"/>`
  }[lvl]);
}

// ---------- the room ----------
let preview = null, pvSlot = null;   // item being tried on, and the spot it is shown in
// An item can go in its main spot, a second spot in the bunk room, or the spots in bay 2 (the joined room). GRP lists those as groups; spotsOf flattens them.
const GRP = i => { const g = [[i.slot]]; if (SECOND[i.slot]) g.push([SECOND[i.slot]]); if (EXTRA[i.slot]) g.push(EXTRA[i.slot]); return g; };
const spotsOf = i => GRP(i).flat();
const isBay = s => /\d$/.test(s) && s !== "wallA2" && s !== "corner2";
const isFree = s => !st.eq[s] || !BY[st.eq[s]];
const place = i => spotsOf(i).find(s => st.eq[s] === i.id) || null;
let bayView = 0;
// when Bay 2 is on screen, a new item goes to (and is previewed in) a Bay 2 spot if it has one, so you see it where you're looking
const freeSpot = i => { if (bayView && EXTRA[i.slot]) { const b = EXTRA[i.slot]; return b.find(isFree) || b[0]; } return spotsOf(i).find(isFree) || i.slot; };
const grpLabel = g => isBay(g[0]) ? "Bay 2" : SLOTS[g[0]].n;
const grpTarget = g => g.find(isFree) || g[0];
function view(n) { bayView = n ? 1 : 0; const r = $("room"); if (r) { r.setAttribute("viewBox", bayView ? "300 0 300 400" : "0 0 300 400"); const c = $("vbr"); if (c) c.setAttribute("x", bayView ? 300 : 0); } document.querySelectorAll(".baynav button").forEach(b => b.classList.toggle("on", +b.dataset.v === bayView)); if (bayView) { try { localStorage.setItem("bunkerBaySeen", "1"); } catch (e) {} document.querySelectorAll(".baynav .nw").forEach(e => e.remove()); } }
// one-off gifts Ethan hands out (birthdays and the like). Given once: if they take it out of their room it stays in their stuff and isn't put back.
const GIFT_FOR = { kalealaniho: ["top-gift-cake"] };
if (!VISIT && GIFT_FOR[handle]) { st.gifted = st.gifted || []; let g = false; for (const id of GIFT_FOR[handle]) if (BY[id] && !st.gifted.includes(id)) { st.gifted.push(id); if (!st.own.includes(id)) st.own.push(id); const sp = freeSpot(BY[id]); if (isFree(sp)) st.eq[sp] = id; g = true; } if (g) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} } }
const worn = slot => { if (preview && pvSlot === slot) return BY[preview]; const id = st.eq[slot]; return id && BY[id] ? BY[id] : null; };
const HEAD = { cat: [186, 150], dog: [186, 302], bird: [264, 192], rabbit: [209, 300], rodent: [264, 280], critter: [218, 312], fish: [96, 222], snake: [258, 262], lizard: [258, 262], turtle: [258, 262] };
function crown(x, y) { return `<g transform="translate(${x} ${y})"><path d="M-10 0 l-2 -12 l6 6 l6 -10 l6 10 l6 -6 l-2 12z" fill="#ffc23a" stroke="#6b4a12" stroke-width="1.2"/><circle cx="0" cy="-12" r="1.8" fill="#ff3b3b"/></g>`; }
function cushion(it, x, y, rx, ry) { const c = it.color; return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" stroke="#121210" stroke-width="1.5"/><ellipse cx="${x}" cy="${y - 3}" rx="${rx - 10}" ry="${ry - 5}" fill="#ffffff22"/>` + (it.plaid ? `<path d="M${x - rx + 12} ${y} h${2 * rx - 24} M${x} ${y - ry + 2} v${2 * ry - 4}" stroke="#c5221f" stroke-width="3" opacity=".7"/>` : ""); }

// Bay 2 (1 Dec): a second room joined to the bunk room, drawn to the right of it in the same picture (x 300 to 600). The page shows one half at a time through the viewBox.
// Items draw exactly as they do in the bunk room, just shifted 300 across, so nothing needs new art.
function bay(o, a) {
  const X = 300, T = (spot, dx = 0, dy = 0) => { const i = worn(spot); if (i) a(`<g transform="translate(${X + dx} ${dy})">${i.draw(o)}</g>`); };
  a(`<g transform="translate(${X} 0)"><rect width="300" height="400" fill="url(#wl)"/>`);
  for (let r = 0; r < 8; r++) { a(`<line x1="0" y1="${40 + r * 34}" x2="300" y2="${40 + r * 34}" stroke="#00000033"/>`); for (let c = 0; c < 6; c++) { const x = c * 60 + ((r + 1) % 2) * 30; a(`<line x1="${x}" y1="${40 + r * 34}" x2="${x}" y2="${74 + r * 34}" stroke="#00000026"/>`); } }
  a(`<path d="M0 0 H300 V22 Q150 52 0 22Z" fill="#24221b"/><path d="M0 22 Q150 52 300 22" stroke="#8a8068" stroke-width="3" fill="none"/></g>`);
  T("lights2");
  a(`<g transform="translate(${X} 0)"><rect y="300" width="300" height="100" fill="url(#fl)"/><rect y="298" width="300" height="4" fill="#121210"/>
<line x1="150" y1="36" x2="150" y2="58" stroke="#121210" stroke-width="2"/><path d="M136 58 h28 l6 12 h-40z" fill="#2e2c24" stroke="#121210"/><ellipse cx="150" cy="71" rx="12" ry="3" fill="#ffe2a0"/><rect x="0" y="66" width="300" height="334" fill="url(#lg)"/>
${(() => { const np = worn("plate2"); return np ? np.draw({ ...o, top: "BAY 2" }) : `<rect x="182" y="82" width="98" height="40" rx="3" fill="#ffc23a" stroke="#6b4a12" stroke-width="1.5"/><text x="231" y="99" text-anchor="middle" style="font:400 15px Anton,sans-serif;fill:#1a1206">BAY 2</text><text x="231" y="114" text-anchor="middle" style="font:400 9px Anton,sans-serif;fill:#3a2a0c;letter-spacing:.08em">${esc(("@" + handle).slice(0, 18).toUpperCase())}</text>`; })()}
<rect x="0" y="140" width="300" height="6" fill="#2e2c24"/><circle cx="42" cy="143" r="5" fill="#4b4838" stroke="#121210"/><circle cx="258" cy="143" r="5" fill="#4b4838" stroke="#121210"/>
<rect x="40" y="206" width="220" height="8" fill="#4b4838" stroke="#121210" stroke-width="1.5"/><rect x="46" y="214" width="8" height="86" fill="#3a372c" stroke="#121210"/><rect x="246" y="214" width="8" height="86" fill="#3a372c" stroke="#121210"/>
<path d="M2 296 h296" stroke="#f2c230" stroke-width="2" stroke-dasharray="10 8" opacity=".35"/></g>`);
  T("wallA3"); T("wallA4", 58, 2); T("wallB2"); T("rug2");
  const lk = worn("locker2");
  if (lk) T("locker2"); else a(`<g transform="translate(${X} 0)"><rect x="70" y="252" width="96" height="46" rx="3" fill="#4f5a3a" stroke="#121210" stroke-width="1.5"/><rect x="70" y="262" width="96" height="5" fill="#00000040"/><rect x="112" y="270" width="12" height="10" rx="2" fill="#f2c230" stroke="#121210"/></g>`);
  T("top2"); T("corner3", 2, -42); T("corner4", 220, 0);
  a(`<path d="M${X + 300} 60 L${X + 286} 66 V312 L${X + 300} 318Z" fill="#5e5a48" stroke="#121210" stroke-width="1.5"/>`);
}
function draw() {
  const W = [], a = s => W.push(s), o = { lvl, supNum, bed, handle };
  a(`<defs><filter id="nb1" x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="5"/></filter><filter id="nb2" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="1.6"/></filter><radialGradient id="nspill" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff3fd2" stop-opacity=".55"/><stop offset=".55" stop-color="#7a3bff" stop-opacity=".18"/><stop offset="1" stop-color="#3ff2ff" stop-opacity="0"/></radialGradient><filter id="pgl" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3"/></filter><linearGradient id="gth" x1="0" x2="1"><stop offset="0" stop-color="#ffc23a" stop-opacity=".2"/><stop offset=".5" stop-color="#fff1b8"/><stop offset="1" stop-color="#ffc23a" stop-opacity=".2"/><animate attributeName="x1" values="-1;1" dur="2.4s" repeatCount="indefinite"/><animate attributeName="x2" values="0;2" dur="2.4s" repeatCount="indefinite"/></linearGradient><clipPath id="tvc"><rect x="-23" y="-21" width="38" height="31" rx="3"/></clipPath></defs>
  <defs><linearGradient id="wl" x1="0" x2="1"><stop offset="0" stop-color="#3f3c30"/><stop offset=".5" stop-color="#6e6a56"/><stop offset="1" stop-color="#3a372c"/></linearGradient>
<linearGradient id="fl" y1="0" y2="1" x1="0" x2="0"><stop offset="0" stop-color="#2b2820"/><stop offset="1" stop-color="#15130f"/></linearGradient>
<radialGradient id="lg" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#ffd27a" stop-opacity=".55"/><stop offset=".6" stop-color="#ffc23a" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>`);
  a(`<rect width="300" height="400" fill="url(#wl)"/>`);
  for (let r = 0; r < 8; r++) { a(`<line x1="0" y1="${40 + r * 34}" x2="300" y2="${40 + r * 34}" stroke="#00000033"/>`); for (let c = 0; c < 5; c++) { const x = c * 60 + (r % 2) * 30; a(`<line x1="${x}" y1="${40 + r * 34}" x2="${x}" y2="${74 + r * 34}" stroke="#00000026"/>`); } }
  a(`<path d="M0 0 H300 V22 Q150 52 0 22Z" fill="#24221b"/><path d="M0 22 Q150 52 300 22" stroke="#8a8068" stroke-width="3" fill="none"/>`);
  const it = s => { const i = worn(s); if (i) a(i.draw(o)); return i; };
  it("lights");
  a(`<rect y="300" width="300" height="100" fill="url(#fl)"/><rect y="298" width="300" height="4" fill="#121210"/>`);
  a(`<line x1="150" y1="36" x2="150" y2="58" stroke="#121210" stroke-width="2"/><path d="M136 58 h28 l6 12 h-40z" fill="#2e2c24" stroke="#121210"/><ellipse cx="150" cy="71" rx="12" ry="3" fill="#ffe2a0"/><rect x="0" y="66" width="300" height="334" fill="url(#lg)"/>`);
  const hT = "@" + handle;
  { const np = worn("plate"); if (np) a(np.draw(o)); else a(`<rect x="182" y="82" width="98" height="40" rx="3" fill="#ffc23a" stroke="#6b4a12" stroke-width="1.5"/><text x="231" y="99" text-anchor="middle" style="font:400 15px Anton,sans-serif;fill:#1a1206">BED ${fmt(bed)}</text><text x="231" y="114" text-anchor="middle" ${hT.length > 14 ? `textLength="86" lengthAdjust="spacingAndGlyphs"` : ""} style="font:600 10px Inter,sans-serif;fill:#3a2606">${esc(hT)}</text>`); }
  a(jobItem());
  it("wallA"); { const i2 = worn("wallA2"); if (i2) a(`<g transform="translate(58 2)">${i2.draw(o)}</g>`); }
  a(`<rect x="0" y="140" width="300" height="6" fill="#2e2c24"/><circle cx="96" cy="143" r="5" fill="#4b4838" stroke="#121210"/><circle cx="214" cy="143" r="5" fill="#4b4838" stroke="#121210"/>`);
  it("wallB"); it("rug");
  // bunk
  a(`<rect x="18" y="196" width="208" height="10" fill="#4b4838" stroke="#121210" stroke-width="1.5"/><rect x="18" y="160" width="8" height="140" fill="#3a372c" stroke="#121210"/><rect x="218" y="160" width="8" height="140" fill="#3a372c" stroke="#121210"/>`);
  if (!it("blanket")) a(`<rect x="26" y="178" width="192" height="20" rx="5" fill="#3f5a37" stroke="#121210" stroke-width="1.5"/><rect x="26" y="190" width="192" height="8" rx="4" fill="#2f4229"/><path d="M60 180 q20 6 40 0 M120 182 q24 7 48 0" stroke="#00000044" fill="none" stroke-width="1.5"/>`);
  if (!it("pillow")) a(`<rect x="30" y="166" width="42" height="16" rx="7" fill="#d6d2c2" stroke="#121210"/>`);
  { const i2 = worn("bedtop"); if (i2) a(`<g transform="translate(54 -70)">${i2.draw(o)}</g>`); }
  a(`<rect x="18" y="206" width="208" height="12" fill="#1b1a15"/>`);
  if (!it("locker")) a(`<rect x="70" y="252" width="96" height="46" rx="3" fill="#4f5a3a" stroke="#121210" stroke-width="1.5"/><rect x="70" y="262" width="96" height="5" fill="#00000040"/><rect x="112" y="270" width="12" height="10" rx="2" fill="#f2c230" stroke="#121210"/>`);
  it("top");
  // corners (29 Nov): the left one stands on the floor by the bunk's leg instead of floating at the very front. The gap right of the bunk, against the back wall, goes to
  // the Quartermaster's desk if there is one, otherwise to the right-corner item. Whatever doesn't get the gap keeps the front-right spot. If the pet lives there
  // (tank, cage or bird stand), nothing moves into the gap.
  { const i1 = worn("corner"); if (i1) a(`<g transform="translate(2 -42)">${i1.draw(o)}</g>`); }
  { const i2 = worn("corner2"), dk = worn("desk"), busy = pet && ["bird", "rodent", "snake", "lizard", "turtle"].includes(pet[0]);
    const back = (x, s, ox, oy, svg) => `<g transform="translate(${x} 301) scale(${s}) translate(${-ox} ${-oy})">${svg}</g>`;
    if (i2) a(!busy && !dk ? back(262, .92, 36, 374, i2.draw(o)) : `<g transform="translate(220 0)">${i2.draw(o)}</g>`);
    if (dk) a(!busy ? back(263, .72, 246, 397, dk.draw(o)) : dk.draw(o)); }
  // pet
  const petAt = W.length;
  if (pet) {
    const [k, , name, n] = pet; const two = n > 1, pb = worn("petbed"), toy = worn("pettoy"), hat = worn("pethat");
    if (k === "cat") { if (pb) a(cushion(pb, 160, 182, 42, 9)); if (two) a(sp.cat(100, 170, .85, 1)); a(sp.cat(160, 168)); a(bowl(256, 318, name.split(" & ")[0])); }
    else if (k === "dog") { if (pb) a(cushion(pb, 160, 336, 62, 14)); if (two) a(sp.dog(84, 316, .8, 1)); a(sp.dog(160, 326)); a(bowl(256, 318, name.split(" & ")[0])); }
    else if (k === "fish") { a(sp.fish(96, 240)); a(`<text x="96" y="268" text-anchor="middle" style="font:400 8px Anton,sans-serif;fill:#f2c230;letter-spacing:.08em">${esc((name || "").toUpperCase())}</text>`); }
    else if (k === "bird") { a(`<ellipse cx="262" cy="318" rx="18" ry="5" fill="#00000055"/><rect x="259" y="238" width="6" height="80" fill="#5a4220" stroke="#121210"/><rect x="244" y="236" width="36" height="5" rx="2" fill="#5a4220" stroke="#121210"/>`); a(sp.bird(262, 220)); if (name) a(`<text x="262" y="334" text-anchor="middle" style="font:400 9px Anton,sans-serif;fill:#f2c230;letter-spacing:.08em">${esc(name.toUpperCase())}</text>`); }
    else if (k === "rabbit") { if (pb) a(cushion(pb, 196, 340, 34, 9)); a(sp.rabbit(196, 330)); if (two) a(sp.rabbit(150, 336, .8)); a(bowl(256, 318, name)); }
    else if (k === "rodent") { a(`<g transform="translate(262 300)"><rect x="-30" y="-36" width="60" height="44" rx="4" fill="none" stroke="#c9c1ad" stroke-width="1.5"/>${Array.from({length:9},(_, i)=>`<line x1="${-27 + i * 6.7}" y1="-36" x2="${-27 + i * 6.7}" y2="8" stroke="#c9c1ad" stroke-width="1"/>`).join("")}<rect x="-32" y="6" width="64" height="5" fill="#8a7458"/>${sp.rodent(0, -4, 1)}</g>`); if (name) a(`<text x="262" y="326" text-anchor="middle" style="font:400 9px Anton,sans-serif;fill:#f2c230;letter-spacing:.08em">${esc(name.toUpperCase())}</text>`); }
    else if (["snake","lizard","turtle"].includes(k)) { a(sp.tank(258, 292, sp[k]())); if (name) a(`<text x="258" y="318" text-anchor="middle" style="font:400 9px Anton,sans-serif;fill:#f2c230;letter-spacing:.08em">${esc(name.toUpperCase())}</text>`); }
    else { if (pb) a(cushion(pb, 200, 340, 34, 9)); a(sp.critter(200, 330)); a(bowl(256, 318, name)); }
    if (toy) a(toy.draw(o));
    if (hat && HEAD[k]) a(crown(...HEAD[k]));
  }
  if (!VISIT) try { localStorage.setItem("bunkerPetSvg:" + handle, pet ? JSON.stringify({ k: pet[0], svg: W.slice(petAt).join("") }) : ""); } catch (e) {} // the 3D bunker shows the same pet
  a(`<path d="M0 60 L14 66 V312 L0 318Z" fill="#5e5a48" stroke="#121210" stroke-width="1.5"/>`);
  bay(o, a);
  // clip to the half on show: with the sheet open the picture is shorter than the screen is wide, and without this the other room would show beside it
  $("room").innerHTML = `<clipPath id="vbc"><rect id="vbr" x="${bayView ? 300 : 0}" y="0" width="300" height="400"/></clipPath><g clip-path="url(#vbc)">` + W.join("") + `</g>`;
  if (!document.querySelector(".baynav")) {
    const nav = document.createElement("div"); nav.className = "baynav";
    let seen = ""; try { seen = localStorage.getItem("bunkerBaySeen") || ""; } catch (e) {}
    nav.innerHTML = `<button type="button" data-v="0" class="on">Bunk room</button><button type="button" data-v="1">Bay 2${seen ? "" : ' <i class="nw">NEW</i>'}</button>`;
    nav.onclick = e => { const b = e.target.closest("button"); if (b) { view(+b.dataset.v); ev("bay-" + b.dataset.v); } };
    $("room").parentNode.appendChild(nav);
  }
  if (preview && pvSlot) view(isBay(pvSlot) ? 1 : 0); else view(bayView);
  $("coinN").textContent = fmt(st.coins);
}

// ---------- page ----------
const petLine = pet ? (() => { const [k, lab, name, n] = pet;
  return { cat: `${name || "Your cat"} found the warm spot on your bunk before you did.`, dog: `${name || "Your dog"} won't leave your side.${n > 1 ? " Neither will the other one." : ""}`, fish: `${name || "Your fish"} has the best view in the room.`, bird: `${name || "Your bird"} watches the door. Nothing gets past.`,
    rabbit: `${name || "Your rabbit"} already dug a corner of the rug.`, rodent: `${name || "Your " + lab.toLowerCase()} runs laps all night. You'll get used to it.`, snake: `${name || "Your snake"} likes the warm pipes.`, lizard: `${name || "Your " + lab.toLowerCase()} likes the warm pipes.`, turtle: `${name || "Your " + lab.toLowerCase()} is in no hurry. Nobody down here is.`, critter: `${name || "Your " + lab.toLowerCase()} made it down. Nobody asked how.` }[k]; })() : "";
const PETASK = `<div class="petask"><div class="pa-ic">🐾</div><div class="pa-t"><b>NO BUNKMATE YET?</b><span>Comment on the latest Transmission with the animal and its name. It moves in at the next manifest update.</span></div><a class="pa-go" href="https://www.instagram.com/jointhebunker/" target="_blank" rel="noopener" data-ask="1">Comment on Instagram</a><button class="pa-go pa-vote" data-vote="pet" type="button">Vote for the next pet</button></div>`;
const COATS = { cat: ["Ginger", "Black", "Grey", "White", "Brown"], dog: ["Tan", "Black", "Golden", "White", "Brown & white"], rabbit: ["White", "Fawn", "Grey", "Brown"], rodent: ["Golden", "Ginger", "White", "Grey"], bird: ["Green", "Blue", "Red", "Yellow"] };
const mate = pet ? `<div class="mate"><div style="flex:1"><small>BUNKMATE</small><b>${esc((pet[2] ? pet[2] + " · " : "") + (pet[3] > 1 ? pet[3] + " " + (/fish|sheep/i.test(pet[1]) ? pet[1] : pet[1] + "s") : pet[1])).toUpperCase()}</b></div>${COATS[pet[0]] ? `<button class="mini" id="styleBtn" type="button">Style ${esc(pet[2] ? pet[2].split(" & ")[0] : "them")}</button>` : ""}</div>` : "";
if (VISIT) {
  document.body.classList.add("visiting");
  const back = (() => { try { return localStorage.getItem("bunkerRoomUrl") || "/"; } catch (e) { return "/"; } })();
  app.innerHTML = `<div class="top"><a class="back" href="${esc(back)}">← Your room</a></div>
<div class="roomwrap"><svg id="room" viewBox="0 0 300 400" role="img" aria-label="A survivor's room"></svg></div><span id="coinN" hidden></span>
<div class="rtitle"><h1 style="font-size:22px;overflow-wrap:anywhere">@${esc(handle)}'S ROOM</h1><div class="k">${lvl} · BED ${fmt(bed)}</div></div>
<div class="savebox" id="vbox"><b>VISITING</b><p id="vmsg">Looking for the door...</p><div id="vrow"></div></div>
<p class="fine">You can look around. You can't change anything.</p>`;
  const bedLink = `<a class="mini" href="/?u=${encodeURIComponent(handle)}">See their bed</a>`;
  (async () => {
    if (CLOUD) await CLOUD.ready;
    if (!CLOUD || CLOUD.hidden(handle)) { $("vmsg").textContent = "This room isn't open to visitors."; $("vrow").innerHTML = bedLink; return; }
    try {
      const r = await CLOUD.visit(handle);
      supNum = r.supNum || null; if (SUPPLY_ON && r.tier) { const h1 = document.querySelector('.rtitle h1'); if (h1) h1.insertAdjacentHTML('beforeend', supBadge(r.tier)); }
      st = { coins: 0, own: [], eq: r.eq || {}, best: {}, earned: 0, coat: r.coat != null && r.coat !== "" && !isNaN(r.coat) ? Number(r.coat) : null };
      draw(); ev("room-visit");
      const voter = CLOUD.voter();
      let liked = false; try { liked = !!localStorage.getItem("bunkerLiked:" + handle); } catch (e) {}
      let n = r.likes || 0;
      $("vmsg").textContent = pet ? "Welcome in. Say hi to the bunkmate." : "Welcome in.";
      const paint = () => { $("vrow").innerHTML = `<button class="mini go" id="vLike" type="button" ${liked || !voter ? "disabled" : ""}>${liked ? "Nice room ✓" : "Nice room"} · ${n}</button> ${bedLink}<button class="lnk" id="vRep" type="button">Report this name</button>`; $("vRep").onclick = () => askReport(handle, async () => { try { await CLOUD.report(handle); $("vRep").textContent = "Reported. Thank you."; $("vRep").disabled = true; ev("report-name"); } catch (e) { $("vRep").textContent = "Couldn't send. Try again."; } }); if (!liked && voter) $("vLike").onclick = async () => { try { const x = await CLOUD.like(handle, voter); n = x.likes; liked = true; try { localStorage.setItem("bunkerLiked:" + handle, "1"); } catch (e) {} ev("room-like"); paint(); } catch (e) {} }; };
      paint();
    } catch (e) { $("vmsg").textContent = "This room isn't open to visitors."; $("vrow").innerHTML = bedLink; }
  })();
  return;
}
app.innerHTML = `
<div class="top"><a class="back" href="/">← Hallway</a><div class="coins" aria-label="Coins"><i></i><span id="coinN">0</span></div></div>
<div class="roomwrap"><svg id="room" viewBox="0 0 300 400" role="img" aria-label="Your bunker room"></svg></div>
<div class="rtitle"><h1>YOUR ROOM</h1><div class="k">${lvl} · BED ${fmt(bed)}</div></div>
<div id="dockSlot"></div>
${SUPPLY_ON ? `<div class="savebox supbox" id="supply"></div>` : ""}
${pet ? mate : PETASK}
<div id="coats"></div>
<p>${petLine} ${JOB[lvl]}</p>
<div class="shr"><button class="mini go" id="shareBtn" type="button">Share my room</button><span id="shareMsg"></span></div>
<div class="savebox votebox"><b>WHAT SHOULD WE ADD?</b><p>Vote for the next pet, room theme, game or feature. The most wanted gets built.</p><button class="mini go" data-vote="" type="button">Vote</button></div>
<div class="savebox nbox" id="nbox" hidden><b id="nbT">YOUR FLOOR</b><div class="nstrip" id="nstrip"></div><small>Tap a neighbour to see their bed. Gold ones have their room open.</small></div>
<div class="savebox" id="cloud"><b>LOG YOUR ROOM</b><p id="cloudP"></p><div id="cloudRow"></div><div id="cloudOut" hidden></div>
<div id="pinBox" hidden></div>
<form id="rcForm2" class="rcf"${CLOUD_ON ? "" : " hidden"}><input id="rcIn2" autocapitalize="characters" spellcheck="false" placeholder="Have a code? BUNK-XXXX-XXXX-XXXX" maxlength="24"><button class="mini" type="submit">Restore</button></form><p id="rcMsg2"></p>
<button class="lnk" id="saveBtn" type="button">Older way: save a room link</button><div id="saveOut" hidden><input id="saveLink" readonly><p id="saveMsg"></p></div></div>
<div class="hint" id="hint"><b>How it works</b><ol><li><b>Play</b> a game to earn coins.</li><li>Open the <b>Catalogue</b> and tap anything to try it on.</li><li>Buy it. It stays in your room.</li></ol><button id="hintX" type="button" aria-label="Got it">Got it</button></div>
<p class="fine">Coins are earned, never bought.</p>`;
if (pending) {
  const bar = document.createElement("div"); bar.className = "restore";
  bar.innerHTML = `<b>SAVED ROOM FOUND</b><p>${fmt(pending.coins)} coins · ${pending.own.length} item${pending.own.length === 1 ? "" : "s"}. This browser has ${fmt(st.coins)} coins · ${st.own.length}.</p><div class="row"><button class="mini go" id="rsYes" type="button">Restore saved room</button><button class="mini" id="rsNo" type="button">Keep this one</button></div>`;
  app.prepend(bar);
  $("rsYes").onclick = () => { st = { ...st, ...pending }; save(); ev("room-restore"); location.reload(); };
  $("rsNo").onclick = () => bar.remove();
}
$("saveBtn").onclick = async () => {
  const url = roomLink(); $("saveLink").value = url; $("saveOut").hidden = false;
  let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {}
  if (!ok) { try { $("saveLink").select(); ok = document.execCommand("copy"); } catch (e) {} }
  $("saveMsg").textContent = ok ? "Copied. Paste it in your Notes. Open it any time to get this room back. Save a new link after you buy something." : "Press and hold the link to copy it. Paste it in your Notes. Save a new link after you buy something.";
  ev("room-save-link");
};
let offerShown = false, offerN = 0;
function renderCloud() {
  const row = $("cloudRow"), out = $("cloudOut");
  if (code) {
    $("cloudP").textContent = "Logged in the Survivor Registry. Your room backs up after every game. Tick the box and neighbours on your floor can visit your room.";
    row.innerHTML = `<button class="mini" id="cloudShow" type="button">Show my code</button><label class="vtog"><input type="checkbox" id="pubTog"> Let neighbours visit my room <small>(view only, no chat)</small></label><span id="pubMsg"></span>`;
    $("cloudShow").onclick = () => showCode();
    let on = false; try { on = !!localStorage.getItem("bunkerPub:" + handle); } catch (e) {}
    $("pubTog").checked = on;
    $("pubTog").onchange = async () => { const want = $("pubTog").checked; $("pubMsg").textContent = "..."; try { await CLOUD.pub(code, want); try { want ? localStorage.setItem("bunkerPub:" + handle, "1") : localStorage.removeItem("bunkerPub:" + handle); } catch (e) {} $("pubMsg").textContent = want ? "Open. Neighbours on your floor can visit." : "Closed."; ev(want ? "room-open-to-visitors" : "room-closed-to-visitors"); } catch (e) { $("pubTog").checked = !want; $("pubMsg").textContent = e.status === 409 ? "Someone else already opened a room under this name." : "Couldn't reach the bunker. Try again."; } };
  } else {
    $("cloudP").textContent = "Log your room in the Survivor Registry. It keeps your coins, items and pet on any phone, and lets neighbours on your floor visit. You get a registry code. No email, no password.";
    row.innerHTML = `<button class="mini go" id="cloudSave" type="button">Log my room</button>`;
    $("cloudSave").onclick = () => cloudSaveNow();
  }
  renderPin();
}
// PIN: set one (needs a logged room; logging happens first if needed) or restore with one on this phone
let pinSet = false, pinRun = 0; try { pinSet = !!localStorage.getItem("bunkerPin:" + handle); } catch (e) {}
function renderPin() {
  const box = $("pinBox"); if (!box || !CLOUD || !CLOUD_ON || VISIT) return;
  const me = ++pinRun;
  CLOUD.pinOn.then(async on => {
    if (!on || me !== pinRun) return;
    if (code && !pinSet) { try { const r = await CLOUD.pinHas(code); if (me !== pinRun) return; if (r.pin) { pinSet = true; try { localStorage.setItem("bunkerPin:" + handle, "1"); } catch (e) {} } else if (r.taken) box.dataset.taken = "1"; } catch (e) {} }
    box.hidden = false;
    if (pinSet) { box.innerHTML = `<p class="pinok">🔒 PIN set. On any phone: open your room, tap <b>Restore with PIN</b>, type it in.</p><button class="lnk" id="pinChg" type="button">Change PIN</button><div id="pinF"></div>`; $("pinChg").onclick = () => pinForm(true); return; }
    box.innerHTML = box.dataset.taken ? `<p><b>Your main room is on another phone.</b> That room has more progress under this name, so the PIN is set from there. Already set one? Restore with it below.</p>` : `<p><b>Set a 4-digit PIN.</b> Then your name and PIN bring this room back on any phone. No code to keep.</p><div id="pinF"></div>`;
    if (!box.dataset.taken) pinForm(false);
    const rf = document.createElement("div"); rf.innerHTML = `<form id="pinR" class="rcf"><input id="pinRI" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="On a new phone? Your PIN" maxlength="4"><button class="mini" type="submit">Restore with PIN</button></form><p id="pinRM"></p>`; box.appendChild(rf);
    let confirmN = 0;
    $("pinR").onsubmit = async e => { e.preventDefault(); const pin = $("pinRI").value.trim(); if (!/^\d{4}$/.test(pin)) { $("pinRM").textContent = "Type your 4-digit PIN."; return; }
      if (st.own.length && !confirmN) { confirmN = 1; $("pinRM").textContent = "This replaces the room on this phone (" + st.own.length + " item" + (st.own.length === 1 ? "" : "s") + ") with your saved one. Tap Restore again to confirm."; return; }
      $("pinRM").textContent = "Looking..."; try { await pinRestoreAs(handle, pin); } catch (err) { $("pinRM").textContent = pinMsg(err, handle); } };
  });
}
function pinForm(change) {
  const f = $("pinF"); if (!f) return;
  f.innerHTML = `<form id="pinS" class="rcf"><input id="pinSI" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="${change ? "New" : "Pick a"} 4-digit PIN" maxlength="4"><button class="mini go" type="submit">${code ? "Set PIN" : "Log room + set PIN"}</button></form><p id="pinSM"></p>`;
  $("pinS").onsubmit = async e => { e.preventDefault(); const pin = $("pinSI").value.trim(), m = $("pinSM");
    if (!pinOk(pin, bed)) { m.textContent = "Pick 4 digits that are hard to guess: not 1234, 1111 or your bed number."; return; }
    m.textContent = "Saving...";
    if (!code && !(await cloudSaveNow())) { m.textContent = "Couldn't reach the bunker. Try again in a minute."; return; }
    try { await CLOUD.pinSet(code, pin); pinSet = true; try { localStorage.setItem("bunkerPin:" + handle, "1"); } catch (e) {} ev(change ? "pin-change" : "pin-set"); renderPin(); }
    catch (err) { m.textContent = err.status === 409 ? "Your main room (the one with the most progress under this name) is on another phone. Set the PIN there, or restore with it here." : err.status === 400 ? "Pick 4 digits that are hard to guess: not 1234, 1111 or your bed number." : "Couldn't reach the bunker. Try again in a minute."; } };
}

// "Don't lose your room" nudge (once a day, only for rooms not saved to the cloud)
function keepHide() { const k = $("keepB"); if (k) k.remove(); }
function keepShow(why) {
  if (!CLOUD || !CLOUD_ON || code || VISIT || $("keepB")) return;
  const day = new Date().toDateString(); try { if (localStorage.getItem("bunkerKeepDay") === day) return; localStorage.setItem("bunkerKeepDay", day); } catch (e) {}
  const k = document.createElement("div"); k.id = "keepB"; k.className = "keepb";
  k.innerHTML = `<p><b>Don't lose your room.</b> Your ${fmt(st.coins)} coins and ${st.own.length} item${st.own.length === 1 ? "" : "s"} only live on this phone. Clear your browser or switch phones and they're gone. Log it in the Survivor Registry. Free, no email.</p><div><button class="btn go" id="keepY" type="button">Log my room</button><button class="btn" id="keepN" type="button">Not now</button></div>`;
  document.body.appendChild(k); ev("keep-show-" + why);
  $("keepN").onclick = keepHide;
  $("keepY").onclick = async () => { $("keepY").disabled = true; $("keepY").textContent = "Logging..."; if (await cloudSaveNow()) { k.innerHTML = `<p><b>Logged.</b> Your registry code is in the Log your room card. Keep it somewhere safe.</p>`; ev("keep-accept"); setTimeout(keepHide, 4500); } else { $("keepY").disabled = false; $("keepY").textContent = "Try again"; } };
}
// Send this device's best score for each game once, so a newly logged room appears on the game boards straight away.
function seedScores() {
  if (!code || !CLOUD || !CLOUD_ON) return; const key = "bunkerSeeded2:" + handle;
  try { if (localStorage.getItem(key)) return; } catch (e) { return; }
  const list = GAMES.filter(g => (st.best[g.id + "_p"] || 0) > 0);
  Promise.all(list.map(g => CLOUD.score(code, g.id + "_p", st.best[g.id + "_p"], 600).then(() => 1, e => e && e.status === 400 ? 1 : 0))).then(r => { if (r.every(Boolean)) { try { localStorage.setItem(key, "1"); } catch (e) {} if (list.length) ev("scores-seeded"); } });
}
if (code) setTimeout(seedScores, 3000);
async function cloudSaveNow() {
  const b = $("cloudSave"); if (b) { b.disabled = true; b.textContent = "Logging..."; }
  try { const r = await CLOUD.save("", handle, bed, st); code = r.code; try { localStorage.setItem("bunkerCode:" + handle, code); } catch (e) {} ev("cloud-save");
    let gift = false; { const g = BY["top-gift-registry"]; if (g && !st.own.includes(g.id)) { st.own.push(g.id); st.eq[freeSpot(g)] = g.id; gift = true; save(); draw(); } }
    renderCloud(); showCode(true, gift); seedScores(); return true; }
  catch (e) { if (b) { b.disabled = false; b.textContent = "Log my room"; } $("cloudP").textContent = "Couldn't reach the bunker. Try again in a minute."; return false; }
}
function showCode(first, gift) {
  const out = $("cloudOut"); out.hidden = false;
  out.innerHTML = `<div class="code" id="codeTxt">${esc(code)}</div><p>${first ? "Logged. " + (gift ? "You also got a Registry tag for your locker. " : "") : ""}Write this down or keep it in Notes. It is your registry code. Set a PIN below too: name + PIN is the easy way back on another phone. Don't share it: anyone with it can use your room.</p><button class="mini" id="codeCopy" type="button">Copy code</button>`;
  $("codeCopy").onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(code); ok = true; } catch (e) {} $("codeCopy").textContent = ok ? "Copied" : "Press and hold the code to copy"; };
}
$("rcForm2").onsubmit = async e => { e.preventDefault(); $("rcMsg2").textContent = "Looking..."; try { await restoreWith($("rcIn2").value); } catch (err) { $("rcMsg2").textContent = restoreMsg(err); } };
renderCloud();
// A room that has never earned, bought or logged anything is probably a blank copy opened in a different browser (an email link opens Mail or Gmail, not Instagram).
// Claiming onto it would log a second save for this name and put the badge there, so ask first.
let supFirstOk = false;
const freshRoom = () => !code && !st.earned && !(st.own || []).length;
const supGuard = () => `<div class="supguard" id="supGuard"><p><b>Is this your room?</b> This browser has a brand-new room for @${esc(handle)}. If you already play somewhere else (another phone, or inside the Instagram app), get your real room back first so the badge lands there.</p><div class="row"><button class="mini go" id="sgBack" type="button">Get my room back</button><button class="mini" id="sgCopy" type="button">Copy number</button></div><button class="lnk" id="sgFirst" type="button">This is my first room, claim here</button></div>`;
function bindGuard() {
  if (!$("supGuard")) return;
  $("sgBack").onclick = () => { const c = $("cloud"); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" }); ev("supply-guard-back"); };
  $("sgCopy").onclick = async () => { const v = ($("supOrd") && $("supOrd").value) || CLAIM; let ok = false; try { await navigator.clipboard.writeText(v); ok = true; } catch (e) {} $("sgCopy").textContent = ok ? "Copied" : v; };
  $("sgFirst").onclick = () => { supFirstOk = true; $("supGuard").remove(); ev("supply-guard-first"); const f = $("supForm"); if (f) { if (f.requestSubmit) f.requestSubmit(); else f.onsubmit(new Event("submit")); } };
}
function renderSupply() {
  const box = $("supply"); if (!box) return;
  const ledger = `<a class="mini" href="/ledger/">See the Supply Ledger</a>`;
  const form = `<form id="supForm" class="supf"><input id="supOrd" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="Confirmation number, like XPAV284CT" maxlength="24"><input id="supEm" type="email" autocomplete="email" placeholder="Email you used at checkout" maxlength="200"><button class="mini go" type="submit">Claim</button></form><p id="supMsg" class="supmsg"></p>`;
  if (SUP) {
    box.innerHTML = `<b>SUPPLY LINE ${supBadge(SUP.tier)}</b><p>You're ${TIER_N[SUP.tier]} <b>#${fmt(SUP.num)}</b> on the Supply Ledger. That number is yours for good.${SUP.tier === "qm" ? " Your desk and Ledger board are in your room." : ""}</p><div class="row">${ledger}${SUP.tier === "sup" ? `<button class="lnk" id="supMore" type="button">Upgraded to Quartermaster? Enter the new order</button>` : ""}</div><div id="supMoreBox" hidden>${form}</div>`;
    if ($("supMore")) $("supMore").onclick = () => { $("supMoreBox").hidden = false; $("supMore").remove(); bindSup(); };
    if (CLAIM && SUP.tier === "sup" && $("supMore")) { $("supMore").onclick(); claimPrefill(box); }
    else if (CLAIM && SUP.tier === "qm") box.insertAdjacentHTML("beforeend", `<p class="supq">This room is already a Quartermaster. If the pack in your link is for someone else, they can claim it in their own room with the confirmation number <b>${esc(CLAIM)}</b>.</p>`);
  } else {
    box.innerHTML = `<b>SUPPLY LINE</b><p>Keep the bunker stocked. Suppliers (${px("supply-line-supplier")}) get a crate badge and a numbered spot on the Supply Ledger. Quartermasters (${px("supply-line-quartermaster")}) also get a desk and Ledger board for their room. Cosmetic only.</p><div class="row"><a class="mini go" href="${STORE_URL}" target="_blank" rel="noopener" id="supGet">Get a supply pack</a>${ledger}</div><p class="supq">Already bought one? Enter the confirmation number from your order email (it's also on the thank-you page) and the email you used at checkout.</p>${form}`;
    $("supGet").onclick = () => ev("supply-get-tap"); bindSup();
    if (CLAIM) claimPrefill(box);
  }
}
// arrived from the order email link: fill in the number, bring the box into view, ask only for the email
function claimPrefill(box) {
  const o = $("supOrd"), m = $("supMsg"); if (!o) return;
  o.value = CLAIM; ev("supply-claim-link-room");
  if (freshRoom() && !supFirstOk) { m.insertAdjacentHTML("beforebegin", supGuard()); bindGuard(); }
  else m.textContent = "Your confirmation number is filled in. Type the email you used at checkout and tap Claim.";
  setTimeout(() => { box.scrollIntoView({ behavior: "smooth", block: "center" }); try { $("supEm").focus({ preventScroll: true }); } catch (e) {} }, 400);
}
function bindSup() {
  const f = $("supForm"); if (!f) return;
  f.onsubmit = async e => {
    e.preventDefault(); const m = $("supMsg"), ord = $("supOrd").value.toUpperCase().replace(/[^A-Z0-9]/g, ""), em = $("supEm").value.trim();
    if (ord.length < 6 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { m.textContent = "Enter the confirmation number and the email you used at checkout."; return; }
    if (freshRoom() && !supFirstOk) { if (!$("supGuard")) { m.insertAdjacentHTML("beforebegin", supGuard()); bindGuard(); } m.textContent = ""; $("supGuard").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    m.textContent = "Checking the ledger..."; ev("supply-redeem-try");
    if (!code && !(await cloudSaveNow())) { m.textContent = "Couldn't log your room. Try again in a minute."; return; }
    try {
      const r = await CLOUD.redeem(code, ord, em), first = !SUP || SUP.tier !== "qm";
      claimDone(); setSup(r); applySupply(first && r.tier === "qm"); setReq(r.items); applyReq();
      const got = (r.got || []).filter(id => BY[id]); for (const id of got) { const sp = freeSpot(BY[id]); if (sp) st.eq[sp] = id; }
      save(); draw(); renderSupply(); ev("supply-redeemed-" + (r.tier || "items")); for (const id of got) ev("supply-item-" + id);
      if (got.length && $("supply")) $("supply").insertAdjacentHTML("beforeend", `<p class="supmsg">Unlocked: <b>${got.map(id => esc(BY[id].n)).join(", ")}</b>. ${got.length > 1 ? "They're" : "It's"} in your room now.</p>`);
    } catch (err) {
      if (err.message === "used" || err.message === "already") claimDone();
      const msg = { "no match": "No match yet. Use the exact email you typed at checkout, and the letters-and-numbers confirmation code from your order email (not the #1006-style order number).", used: "That order has already been claimed.", already: "This room already has that.", "slow down": "Too many tries today. Try again tomorrow.", closed: "The Supply Line isn't open yet.", "unknown code": "Your room isn't logged yet. Log it first, then try again." }[err.message];
      m.textContent = msg || "Couldn't reach the bunker. Try again in a minute."; ev("supply-redeem-fail");
    }
  };
}
if (SUPPLY_ON) {
  renderSupply(); ev("supply-box-view");
  if (code && CLOUD) CLOUD.supplyMe(code).then(r => { const wasQm = SUP && SUP.tier === "qm"; setSup(r); applySupply(!wasQm); setReq(r.items); applyReq(); save(); draw(); renderSupply(); }).catch(() => {});
}

// ---------- share card: a story-sized picture of your room, drawn on this phone (nothing is uploaded) ----------
const b64 = buf => { let s = "", u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
async function makeCard() {
  const W = 1080, H = 1920, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
  try { await Promise.all([document.fonts.load("400 40px Anton"), document.fonts.load("600 30px Fredoka")]); } catch (e) {}
  if (CLOUD) await CLOUD.ready;
  const anon = !!(CLOUD && CLOUD.hidden(handle)), pn = pet && pet[2] ? pet[2] : "", petAnon = !!(pn && CLOUD && (CLOUD.hidden(pn.toLowerCase().replace(/\s+/g, "")) ));
  let svg = $("room").outerHTML;
  if (anon) svg = svg.split("@" + handle).join("Survivor " + lvl);
  if (petAnon) svg = svg.split(esc(pn)).join("").split(esc(pn.toUpperCase())).join("");
  const [a, f] = await Promise.all([fetch("/scene/fonts/Anton-Regular.ttf").then(r => r.arrayBuffer()), fetch("/scene/fonts/Fredoka-latin.woff2").then(r => r.arrayBuffer())]);
  const css = `<style>@font-face{font-family:Anton;src:url(data:font/ttf;base64,${b64(a)})}@font-face{font-family:Fredoka;src:url(data:font/woff2;base64,${b64(f)})}</style>`;
  svg = svg.replace(/<svg([^>]*)>/, (m, at) => `<svg${at.replace(/\s(width|height)="[^"]*"/g, "")} xmlns="http://www.w3.org/2000/svg" width="828" height="1104">${css}`);
  const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); });
  const bg = g.createRadialGradient(W / 2, 560, 80, W / 2, 560, 1300); bg.addColorStop(0, "#3a2a14"); bg.addColorStop(1, "#120c08"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.textAlign = "center"; g.fillStyle = "#ffc23a"; g.font = "400 36px Anton, Impact, sans-serif"; if (g.letterSpacing !== undefined) g.letterSpacing = "10px"; g.fillText("ENTER THE BUNKER", W / 2, 128); if (g.letterSpacing !== undefined) g.letterSpacing = "0px";
  const x = (W - 828) / 2, y = 198; g.save(); g.shadowColor = "#000a"; g.shadowBlur = 60; g.shadowOffsetY = 24; g.beginPath(); g.roundRect ? g.roundRect(x, y, 828, 1104, 42) : g.rect(x, y, 828, 1104); g.fillStyle = "#000"; g.fill(); g.restore();
  g.save(); g.beginPath(); g.roundRect ? g.roundRect(x, y, 828, 1104, 42) : g.rect(x, y, 828, 1104); g.clip(); g.drawImage(img, x, y, 828, 1104); g.restore();
  g.fillStyle = "#f4ecd8"; g.font = "400 78px Anton, Impact, sans-serif"; g.fillText("I MADE IT TO " + lvl, W / 2, 1420);
  const line = pet ? (pet[3] > 1 ? "My bunkmates made it down too." : (pn && !petAnon ? pn + " the " + pet[1].toLowerCase() + " made it down too." : "My " + pet[1].toLowerCase() + " made it down too.")) : "Bed " + fmt(bed) + ". Come and find yours.";
  g.fillStyle = "#d8cfb6"; g.font = "600 40px Fredoka, Arial, sans-serif"; g.fillText(line, W / 2, 1494);
  g.fillStyle = "#ffc23a"; g.beginPath(); g.roundRect ? g.roundRect(72, 1630, 936, 140, 70) : g.rect(72, 1630, 936, 140); g.fill();
  g.fillStyle = "#1a1206"; g.font = "400 56px Anton, Impact, sans-serif"; if (g.letterSpacing !== undefined) g.letterSpacing = "3px"; g.fillText("CLAIM YOUR BED", W / 2, 1722); if (g.letterSpacing !== undefined) g.letterSpacing = "0px";
  g.fillStyle = "#a89c7e"; g.font = "500 36px Fredoka, Arial, sans-serif"; g.fillText("follow @jointhebunker  ·  jointhebunker.com", W / 2, 1830);
  return new Promise(ok => cv.toBlob(ok, "image/png"));
}
$("shareBtn").onclick = async () => {
  const btn = $("shareBtn"), msg = $("shareMsg"); btn.disabled = true; msg.textContent = " Drawing...";
  try {
    const blob = await makeCard(); if (!blob) throw new Error("no image");
    const file = new File([blob], "my-bunker-room.png", { type: "image/png" });
    ev("share-card");
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text: "I made it into the bunker. Claim your bed: jointhebunker.com" }); msg.textContent = ""; } catch (e) { msg.textContent = ""; } }
    else { const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = "my-bunker-room.png"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); msg.textContent = " Saved as a picture. Post it to your story."; }
  } catch (e) { msg.textContent = " Couldn't make the picture. Try again."; }
  btn.disabled = false;
};

// ---------- neighbours: the survivors on your floor (static shards, hidden names never included) ----------
(async () => {
  try {
    const SZ = 1000, k = Math.floor(bed / SZ), got = [];
    for (const kk of [k - 1, k, k + 1]) { if (kk < 0 || kk > 99) continue; try { const r = await fetch("/room/nb/" + kk + ".json"); if (!r.ok) continue; for (const e of await r.json()) { const i = e.indexOf(":"); got.push([kk * SZ + +e.slice(0, i), e.slice(i + 1)]); } } catch (e) {} }
    if (CLOUD) await CLOUD.ready;
    const near = got.filter(([b, h]) => h !== handle && !(CLOUD && CLOUD.hidden(h)) && b !== bed && (!L || (b >= L[2] && b <= L[3]))).sort((a, c) => Math.abs(a[0] - bed) - Math.abs(c[0] - bed)).slice(0, 6).sort((a, c) => a[0] - c[0]);
    if (!near.length) return;
    $("nbT").textContent = "YOUR FLOOR · " + (L ? L[0] : "");
    $("nstrip").innerHTML = near.map(([b, h]) => `<a class="nb" href="/?u=${encodeURIComponent(h)}" data-nb="1"><i style="background:hsl(${hash(h) % 360} 28% 42%)"></i><span>@${esc(h)}</span><em>BED ${fmt(b)}</em></a>`).join("");
    $("nbox").hidden = false;
    if (CLOUD && CLOUD_ON) CLOUD.pubs(near.map(n => n[1])).then(x => { const open = new Set(x.open || []); document.querySelectorAll("#nstrip .nb").forEach(a => { const h = decodeURIComponent(a.getAttribute("href").split("u=")[1]); if (open.has(h)) { const bd = a.querySelector("em").textContent.replace(/\D/g, ""); a.href = "/room/#v=1&h=" + encodeURIComponent(h) + "&b=" + bd; a.classList.add("vis"); a.querySelector("em").textContent = "VISIT ROOM"; a.dataset.nb = "room"; } }); }).catch(() => {});
    $("nstrip").onclick = e => { if (e.target.closest("[data-nb]")) ev("neighbour-tap"); };
  } catch (e) {}
})();
// ---------- vote: what should we add next? Preset choices only, one vote per topic, needs a logged room ----------
const openVote = start => {
  const V = (window.BK_VOTE || { cats: [] }).cats; if (!V.length) return; ev("vote-open");
  let cur = V.some(c => c.id === start) ? start : V[0].id, tally = {}, mine = {}, msg = "Loading...";
  const ov = document.createElement("div"); ov.className = "boardov voteov"; document.body.append(ov); document.body.classList.add("gameopen");
  const draw3 = () => {
    const c = V.find(x => x.id === cur), t = tally[cur] || {}, max = Math.max(1, ...c.opts.map(o => t[o[0]] || 0));
    const opts = c.opts.map(o => ({ id: o[0], label: o[1], n: t[o[0]] || 0, ship: o[2] === "shipped" })).sort((a, b) => (a.id === "other") - (b.id === "other") || b.n - a.n);
    ov.innerHTML = `<div class="bh"><b>WHAT'S NEXT?</b><button class="mini" id="vx" type="button">Done</button></div>
    <div class="bt">${V.map(x => `<button class="mini${x.id === cur ? " go" : ""}" data-c="${x.id}" type="button">${esc(x.tab)}${mine[x.id] ? " ✓" : ""}</button>`).join("")}</div>
    <p class="vsub">${esc(c.sub)} One vote per topic. You can change it any time.</p>
    ${code ? "" : `<div class="offer"><p>Log your room in the Survivor Registry to vote. It's free, with no email and no password.</p><button class="btn go" id="vlog" type="button">Log my room</button></div>`}
    <div class="vlist">${opts.map(o => `<button class="vo${mine[cur] === o.id ? " me" : ""}" data-o="${o.id}" type="button"><i style="width:${Math.round(o.n / max * 100)}%"></i><span>${esc(o.label)}${o.ship ? " <em>SHIPPED</em>" : ""}</span><b>${o.n}</b></button>`).join("")}</div>
    <p class="vmsg">${esc(msg)}</p>`;
  };
  const load = async keep => { try { const r = await CLOUD.votes(code || ""); tally = r.tally || {}; mine = r.mine || {}; if (!keep) msg = ""; } catch (e) { msg = "Couldn't load the votes. Try again in a minute."; } draw3(); };
  ov.onclick = async e => {
    if (e.target.closest("#vx")) { ov.remove(); document.body.classList.remove("gameopen"); return; }
    const cb = e.target.closest("[data-c]"); if (cb) { cur = cb.dataset.c; msg = ""; draw3(); return; }
    if (e.target.closest("#vlog")) { ev("vote-login-tap"); msg = "Logging..."; draw3(); if (await cloudSaveNow()) { msg = "Logged. Your registry code is in the Log your room card. Now pick one."; ev("vote-login-ok"); await load(true); return; } msg = "Couldn't reach the bunker. Try again in a minute."; draw3(); return; }
    const ob = e.target.closest("[data-o]"); if (!ob) return;
    if (!code) { msg = "Log your room first to vote."; draw3(); return; }
    const id = ob.dataset.o, was = mine[cur]; if (was === id) return;
    const t = tally[cur] = tally[cur] || {}; if (was) t[was] = Math.max(0, (t[was] || 0) - 1); t[id] = (t[id] || 0) + 1; mine[cur] = id; msg = "Vote counted."; draw3();
    try { await CLOUD.vote(code, cur, id); ev("vote-" + cur + "-" + id); }
    catch (er) { t[id] = Math.max(0, (t[id] || 1) - 1); if (was) { t[was] = (t[was] || 0) + 1; mine[cur] = was; } else delete mine[cur]; msg = "Couldn't reach the bunker. Try again."; draw3(); }
  };
  draw3(); load();
};
document.addEventListener("click", e => { const v = e.target.closest("[data-vote]"); if (v) { ev("vote-tap-" + (v.dataset.vote || "card")); openVote(v.dataset.vote); } });
// ---------- leaderboards ----------
// ---- Daily Shift: play all five games once a day for a bonus, with a streak (kept on this device) ----
const SK = "bunkerShift:" + handle;
const hDay = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Halifax" });
const hYest = () => { const [y, m, d] = hDay().split("-").map(Number); return new Date(Date.UTC(y, m - 1, d) - 864e5).toISOString().slice(0, 10); };
const shiftBonus = n => 20 + 5 * (Math.min(Math.max(n, 1), 7) - 1);
function shiftGet() { let s = { d: "", done: [], streak: 0, last: "" }; try { const r = JSON.parse(localStorage.getItem(SK)); if (r && typeof r === "object") s = { ...s, ...r, done: Array.isArray(r.done) ? r.done : [] }; } catch (e) {} if (s.d !== hDay()) { s.d = hDay(); s.done = []; } return s; }
function shiftPut(s) { try { localStorage.setItem(SK, JSON.stringify(s)); } catch (e) {} }
function shiftInfo() { const s = shiftGet(), t = hDay(), y = hYest(), complete = s.last === t; return { s, complete, live: complete || s.last === y ? s.streak : 0, nextStreak: complete || s.last === y ? s.streak + 1 : 1 }; }
function games() {
  const si = shiftInfo(), n = si.s.done.length, tot = GAMES.length;
  const strip = `<div class="shift${si.complete ? " ok" : ""}"><div class="sh"><b>DAILY SHIFT</b><span>${si.complete ? "COMPLETE" : n + "/" + tot}</span></div><div class="dots">${GAMES.map(g => `<i class="${si.s.done.includes(g.id) ? "on" : ""}" style="--c:${g.col}"></i>`).join("")}</div><small>${si.complete ? `Shift done. Come back tomorrow for +${shiftBonus(si.nextStreak)} coins${si.live ? ` and a ${si.live + 1}-day streak` : ""}.` : `Play all five once today for +${shiftBonus(si.nextStreak)} coins.${si.live ? ` You are on a ${si.live}-day streak. Keep it going.` : " Start a streak."}`}</small></div>`;
  $("pgrid").innerHTML = strip + GAMES.map(g => `<button class="gm" data-g="${g.id}" type="button" style="--c:${g.col}"><b>${g.n}</b><span>${g.d}</span><em>${st.best[g.id + "_p"] ? "Best: " + fmt(st.best[g.id + "_p"]) + " pts" : st.best[g.id] ? "Best: " + st.best[g.id] + " coins" : "Not played yet"}${si.s.done.includes(g.id) ? " · done today" : ""}</em></button>`).join("");
}
draw(); games();
ev(pet ? "room-open-pet" : "room-open");
try { if (localStorage.getItem("bunkerHintSeen")) $("hint").hidden = true; } catch (e) {}
$("hintX").onclick = () => { $("hint").hidden = true; try { localStorage.setItem("bunkerHintSeen", "1") } catch (e) {} };
function coatPicker() {
  const box = $("coats"); if (!pet || !COATS[pet[0]]) { box.innerHTML = ""; return; }
  const k = pet[0], names = COATS[k], keep = st.coat, POS = { cat: [0, 0], dog: [0, 0], rabbit: [-4, 10], rodent: [0, 4], bird: [0, 10] };
  box.innerHTML = `<div class="coats">${names.map((n, i) => { st.coat = i; const [dx, dy] = POS[k]; const sv = `<svg viewBox="-48 -40 96 64"><g transform="translate(${dx} ${dy})">${sp[k](k === "dog" ? -6 : 0, 0, k === "rodent" ? 1.6 : 1)}</g></svg>`; return `<button class="coat${keep === i ? " on" : ""}" data-coat="${i}" type="button">${sv}<span>${n}</span></button>`; }).join("")}</div>`;
  st.coat = keep;
}
let coatOpen = false;
document.addEventListener("click", e => {
  if (e.target.closest("[data-ask]")) ev("pet-ask-click");
  if (e.target.closest("#styleBtn")) { coatOpen = !coatOpen; coatOpen ? coatPicker() : ($("coats").innerHTML = ""); return; }
  const c = e.target.closest("[data-coat]"); if (c) { st.coat = +c.dataset.coat; save(); draw(); coatPicker(); ev("pet-style"); }
});
if (TEST) {
  const kinds = ["cat", "dog", "fish", "bird", "rabbit", "rodent", "snake", "lizard", "turtle", "critter"];
  app.insertAdjacentHTML("beforeend", `<div class="test"><b>TEST MODE</b> <small>Only changes this phone.</small>
  <div class="row"><button class="btn" data-t="coins" type="button">+500 coins</button><button class="btn" data-t="all" type="button">Unlock all</button><button class="btn" data-t="reset" type="button">Reset room</button></div>
  <div class="tpets">Preview pet: ${kinds.map(k => `<button class="mini" data-tp="${k}" type="button">${k}</button>`).join("")}<button class="mini" data-tp="none" type="button">none</button><button class="mini" data-tp="real" type="button">real</button></div></div>`);
  app.addEventListener("click", e => {
    const t = e.target.closest("[data-t]"), tp = e.target.closest("[data-tp]");
    if (t) { if (t.dataset.t === "coins") st.coins += 500; if (t.dataset.t === "all") st.own = ITEMS.map(i => i.id); if (t.dataset.t === "reset") st = { coins: 0, own: [], eq: {}, best: {}, earned: 0, coat: null }; save(); location.reload(); }
    if (tp) { const v = tp.dataset.tp; if (v === "real") delete st.testPet; else st.testPet = v === "none" ? null : [v, v[0].toUpperCase() + v.slice(1), "Test", 1]; st.coat = null; save(); location.reload(); }
  });
}

// ---------- catalogue ----------
const sheet = $("cat");
let cat = "all", sel = null;
function thumb(i) {
  const [x, y, w, hh] = i.tb || SLOTS[i.slot].box;   // tb: an item bigger than its spot's box (the Quartermaster's desk) frames itself
  let inner = i.draw({ lvl, supNum, bed, handle });
  if (i.slot === "petbed") inner = cushion(i, 180, 336, 44, 12);
  if (i.slot === "pethat") inner = crown(170, 180);
  return `<svg viewBox="${x} ${y} ${w} ${hh}" preserveAspectRatio="xMidYMid meet"><rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="#4b4838"/>${inner}</svg>`;
}
const CSHIFT = (qs.get("test") === "1" && parseInt(qs.get("cd") || "0", 10)) || 0;
const fmtLeft = n => { const h = Math.floor(n / 3600), m = Math.floor(n % 3600 / 60); return h ? `${h}h ${m}m` : `${m}m ${n % 60}s`; };
let crTimer = null;
function crTick() { clearInterval(crTimer); const t = () => { const e = $("crT"); if (!e) { clearInterval(crTimer); return; } e.textContent = "New stock in " + fmtLeft(crateLeft()); }; t(); crTimer = setInterval(t, 1000); }
function crateDot() { let seen = ""; try { seen = localStorage.getItem("bunkerCrateSeen") || ""; } catch (e) {} const b = document.querySelector('#dock button[data-d="cat"]'); if (b) b.classList.toggle("fresh", seen !== String(crateFor(CSHIFT).day)); }
function supplyPanel() {
  const qmThumb = id => BY[id] ? thumb(BY[id]) : "";
  const upg = SUP && SUP.tier === "sup";
  const isQm = SUP && SUP.tier === "qm";
  const packs = isQm ? "" : `<div class="supp" style="grid-column:1/-1">
<b class="sph">SUPPLY LINE</b>
<p>${upg ? `You're a Supplier <b>#${fmt(SUP.num)}</b>. Upgrade to Quartermaster and keep your number.` : "Help keep the bunker running. It's a one-time pack, and everything in it is cosmetic."}</p>
<div class="spt"><div><span class="sbdg sup">SUP</span><b>Supplier</b><small class="spx">${px("supply-line-supplier")}</small><small>A crate badge by your name on the boards, and a numbered spot on the Supply Ledger for good.</small></div>
<div><span class="sbdg qm">QM</span><b>Quartermaster</b><small class="spx">${px("supply-line-quartermaster")}</small><small>A gold badge, a highlighted Ledger spot, and two room items only Quartermasters have.</small></div></div>
<div class="spi"><div class="ci">${qmThumb("desk-qm")}<span class="cn">Quartermaster's desk</span><span class="cp">Quartermaster only</span></div><div class="ci">${qmThumb("wall-qm-ledger")}<span class="cn">Ledger board</span><span class="cp">Quartermaster only</span></div></div>
<div class="row"><button class="cb" id="spClaim" type="button">Already bought one? Claim it</button></div>
<small class="spn">Real money, one time. Prices in ${CUR}; tax may be added at checkout. If you're under 18, ask a parent or guardian first. Coins can't buy these and no pack makes the games easier.</small></div>`;
  const reqs = REQ_ON ? `<div class="supp reqh" style="grid-column:1/-1"><b class="sph">ROOM ITEMS</b><p>Tap one to try it in your room. Bought with real money in the shop, yours for good. Cosmetic only.</p></div>` + REQ_IDS.map(id => { const it = BY[id], own = st.own.includes(id), on = !!place(it); return `<button class="ci${sel === id ? " sel" : ""}" data-i="${id}" type="button">${thumb(it)}<span class="cn">${esc(it.n)}</span><span class="cp">${on ? "In your room" : own ? "Owned" : px(pxH(it))}</span></button>`; }).join("") + `<small class="spn" style="grid-column:1/-1">Real money, one time. Prices in ${CUR}; tax may be added at checkout. Tap one to try it on for free. If you're under 18, ask a parent or guardian first. Already bought? Claim it in the Supply Line box in your room.</small>` : "";
  $("grid").innerHTML = packs + reqs;
  if (!$("spClaim")) return;
  $("spClaim").onclick = () => { ev("supply-claim-tap-shop"); closeSheets(); setTimeout(() => { const e = $("supply"); if (e) e.scrollIntoView({ behavior: "smooth", block: "center" }); }, 150); };
}
function renderCat() {
  const CS = crateFor(CSHIFT), inCrate = i => CS.daily.includes(i.id) || i.id === CS.weekly;
  const list = cat === "crate" ? [...CS.daily, CS.weekly].filter(Boolean).map(id => BY[id]) : ITEMS.filter(i => (cat === "all" || i.cat === cat) && (!i.pet || pet) && (!i.ltd || st.own.includes(i.id)) && (!i.gift || st.own.includes(i.id)) && (!i.paid || st.own.includes(i.id)));
  if (cat === "crate") { try { localStorage.setItem("bunkerCrateSeen", String(CS.day)); } catch (e) {} crateDot(); }
  const reqLeft = REQ_ON && REQ_IDS.some(id => !st.own.includes(id));
  const slOn = SUPPLY_ON && (!(SUP && SUP.tier === "qm") || reqLeft);   // the Supply Line tab and tile are for people who don't have the top pack yet
  const TABS = slOn ? [CATS[0], ["supply", "Supply Line"], ...CATS.slice(1)] : CATS;
  if (cat === "supply" && !slOn) cat = "all";
  $("tabs").innerHTML = TABS.map(([id, n]) => `<button data-c="${id}" class="${id === cat ? "on" : ""}${id === "supply" ? " sl" : ""}" type="button">${n}</button>`).join("");
  if (cat === "supply") { if (!(sel && BY[sel] && BY[sel].paid === "req")) { sel = null; preview = null; } supplyPanel(); bar(); return; }
  if (!pet && cat === "pet") { $("grid").innerHTML = `<div style="grid-column:1/-1">${PETASK}</div>`; sel = null; bar(); return; }
  const slt = slOn && (cat === "crate" || cat === "all") ? `<div class="slt" style="grid-column:1/-1" data-go="supply" role="button" tabindex="0"><b>SUPPLY LINE</b><span>${SUP ? "Upgrade to Quartermaster for the desk and Ledger board." : "A crate badge, a numbered spot on the Supply Ledger, a Quartermaster's desk. Cosmetic only."}</span><i>See packs</i></div>` : "";
  const crh = cat === "crate" ? `<div class="crh" style="grid-column:1/-1"><b>SUPPLY CRATE</b><span id="crT"></span><small>New stock every day at midnight. The weekly rare stays until Monday (${weekLeftDays(CSHIFT)} day${weekLeftDays(CSHIFT) === 1 ? "" : "s"} left). Anything you buy is yours to keep.</small></div>` : "";
  $("grid").innerHTML = crh + slt + list.map(i => { const own = st.own.includes(i.id), on = !!place(i);
    return `<button class="ci${sel === i.id ? " sel" : ""}${i.rare ? " rare" : ""}" data-i="${i.id}" type="button">${thumb(i)}<span class="cn">${i.n}</span><span class="cp">${on ? "In your room" : own ? "Owned" : `<i></i>${i.c}`}</span>${cat === "crate" && i.id === CS.weekly ? `<span class="wk">WEEKLY RARE</span>` : ""}</button>`; }).join("");
  if (cat === "crate") crTick();
  bar();
}
function bar() {
  const b = $("cbar");
  if (cat === "supply" && !(sel && BY[sel] && BY[sel].paid === "req")) { b.innerHTML = `<div class="cbt"><b>Supply Line</b><small>Cosmetic only. Real money, one time.</small></div><div class="cbs"><a class="cb go" id="spGet" href="${STORE_URL}" target="_blank" rel="noopener" style="text-decoration:none">Get a supply pack</a></div>`; return; }
  if (!sel) { b.innerHTML = `<span class="cbt">Tap anything to try it in your room.</span>`; return; }
  const i = BY[sel], own = st.own.includes(i.id), on = place(i), grps = GRP(i), multi = grps.length > 1;
  const where = on ? SLOTS[on].n : multi ? grps.map(grpLabel).join(" or ") : SLOTS[i.slot].n;
  const inGrp = grps.findIndex(g => g.includes(on));
  const mv = grps.map((g, k) => k === inGrp ? "" : `<button class="cb" data-a="put" data-g="${k}" type="button">Move to ${esc(grpLabel(g).toLowerCase())}</button>`).join("");
  const go = grps.map((g, k) => `<button class="cb go" data-a="put" data-g="${k}" type="button">${esc(grpLabel(g))}</button>`).join("");
  b.innerHTML = `<div class="cbt"><b>${i.n}${i.rare ? " · RARE" : ""}</b><small>${i.paid === "req" && !own ? `<b class="spx">${px(pxH(i))}</b> · ` : ""}${i.d} · ${where}</small></div><div class="cbs">` +
    (on ? `<button class="cb" data-a="off" type="button">Take it out</button>${mv}` : own ? (multi ? go : `<button class="cb go" data-a="on" type="button">Put it in</button>`) :
      i.paid === "req" ? `<a class="cb go" id="reqBuy" href="${i.buy}" target="_blank" rel="noopener" style="text-decoration:none">Buy in the shop</a><button class="cb" id="reqClaim" type="button">Claim</button>` :
      `<button class="cb go" data-a="buy" type="button" ${st.coins < i.c ? "disabled" : ""}>${st.coins < i.c ? `Need ${i.c - st.coins} more` : `Buy · ${i.c}`}</button>`) + `</div>`;
}
const dockSet = d => document.querySelectorAll("#dock button").forEach(b => b.classList.toggle("on", b.dataset.d === d));
let keepPending = false;
const closeSheets = () => { if (keepPending) { keepPending = false; setTimeout(() => keepShow("buy"), 700); } sheet.classList.remove("on"); $("play").classList.remove("on"); document.body.classList.remove("sheetopen"); if (preview || sel) { preview = null; sel = null; draw(); } dockSet("room"); };
const openCat = () => { { let seen = ""; try { seen = localStorage.getItem("bunkerCrateSeen") || ""; } catch (e) {} if (seen !== String(crateFor(CSHIFT).day)) cat = "crate"; } closeSheets(); sheet.classList.add("on"); document.body.classList.add("sheetopen"); renderCat(); scrollTo({ top: 0, behavior: "smooth" }); dockSet("cat"); ev("catalogue-open"); };
const openPlay = () => { closeSheets(); $("play").classList.add("on"); document.body.classList.add("sheetopen"); games(); scrollTo({ top: 0, behavior: "smooth" }); dockSet("play"); ev("play-open"); };
$("cclose").onclick = closeSheets; $("pclose").onclick = closeSheets;
const boardTab = document.querySelector('#dock [data-d="board"]'); if (boardTab && !CLOUD_ON) boardTab.hidden = true;
$("pboard").onclick = () => { ev("board-open-play"); closeSheets(); openBoards(); };
$("cboard").onclick = () => { ev("board-open-shop"); closeSheets(); openBoards(); };
try { if (sessionStorage.getItem("bunkerOpenBoards")) { sessionStorage.removeItem("bunkerOpenBoards"); if (CLOUD_ON) setTimeout(() => openBoards(), 300); } } catch (e) {}
const petBtn = document.querySelector('#dock [data-d="pet"]');
if (pet && !COATS[pet[0]]) petBtn.hidden = true; else if (!pet) petBtn.querySelector("span").textContent = "Get a pet";
$("dock").onclick = e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset.d;
  if (d === "room") { closeSheets(); scrollTo({ top: 0, behavior: "smooth" }); }
  if (d === "play") $("play").classList.contains("on") ? closeSheets() : openPlay();
  if (d === "cat") sheet.classList.contains("on") ? closeSheets() : openCat();
  if (d === "board") { closeSheets(); openBoards(); }
  if (d === "pet") { closeSheets(); if (pet) { if (!coatOpen) { coatOpen = true; coatPicker(); } $("coats").scrollIntoView({ behavior: "smooth", block: "center" }); }
    else { const pa = document.querySelector("#app .petask"); if (pa) { pa.scrollIntoView({ behavior: "smooth", block: "center" }); pa.classList.remove("flash"); void pa.offsetWidth; pa.classList.add("flash"); } } dockSet(d); }
};
crateDot();
if (!VISIT && (st.earned >= 100 || st.own.length >= 3)) setTimeout(() => keepShow("load"), 5000);
$("tabs").onclick = e => { const b = e.target.closest("[data-c]"); if (b) { cat = b.dataset.c; if (cat === "supply") ev("supply-shop-tab"); renderCat(); $("grid").scrollTop = 0; } };
$("grid").onclick = e => { const g = e.target.closest("[data-go]"); if (g) { cat = "supply"; ev("supply-shop-tile"); renderCat(); $("grid").scrollTop = 0; return; } const b = e.target.closest("[data-i]"); if (!b) return; sel = b.dataset.i; preview = place(BY[sel]) ? null : sel; pvSlot = freeSpot(BY[sel]); draw(); renderCat(); };
$("cbar").onclick = e => {
  if (e.target.closest("#spGet")) { ev("supply-get-tap-shop"); return; }
  if (e.target.closest("#reqBuy")) { ev("supply-item-buy-" + sel); return; }
  if (e.target.closest("#reqClaim")) { ev("supply-item-claim-tap"); closeSheets(); setTimeout(() => { const x = $("supply"); if (x) x.scrollIntoView({ behavior: "smooth", block: "center" }); }, 150); return; }
  const b = e.target.closest("[data-a]"); if (!b || !sel) return; const i = BY[sel];
  const clear = () => { for (const sp of spotsOf(i)) if (st.eq[sp] === i.id) delete st.eq[sp]; };
  if (b.dataset.a === "buy" && st.coins >= i.c) { st.coins -= i.c; st.own.push(i.id); st.eq[freeSpot(i)] = i.id; ev("buy-" + i.id); keepPending = true; }
  if (b.dataset.a === "on") { clear(); st.eq[i.slot] = i.id; }
  if (b.dataset.a === "put") { const g = GRP(i)[+b.dataset.g]; if (g) { const t = g.find(sp => isFree(sp) || st.eq[sp] === i.id) || g[0]; clear(); st.eq[t] = i.id; ev(isBay(t) ? "bay-place-" + i.slot : "second-spot-" + i.slot); } }
  if (b.dataset.a === "off") clear();
  preview = null; { const pl = place(i); if (pl) view(isBay(pl) ? 1 : 0); } save(); draw(); renderCat();
};

// ---------- games ----------
const G = $("game"); let stop = null, gId = null, gT0 = 0;
function play(id) {
  const gm = GAMES.find(g => g.id === id); G.classList.remove("done"); G.classList.add("on"); document.body.classList.add("gameopen");
  $("gname").textContent = gm.n.toUpperCase(); $("gmsg").innerHTML = `<span class="gd">${gm.d}</span>`; $("gflood").style.width = "0";
  const svg = $("gsvg"); svg.onpointerdown = svg.onpointermove = null; svg.innerHTML = "";
  ev("game-start-" + id); gamesRun++; gId = id; gT0 = Date.now();
  const prevBest = st.best[id] || 0; let nbFired = false; const gl = $("glive"); gl.className = "glive"; gl.textContent = prevBest ? "COINS 0 · BEST " + prevBest : "COINS 0";
  stop = gm.start({ svg, hud: t => $("ghud").textContent = t, bar: p => $("gflood").style.width = Math.min(100, p) + "%",
    live: n => { n = Math.max(0, Math.round(n)); const nb = prevBest > 0 && n > prevBest; gl.className = "glive" + (nb ? " nb" : ""); gl.textContent = nb ? "NEW BEST " + n : "COINS " + n + (prevBest ? " · BEST " + prevBest : ""); if (nb && !nbFired) { nbFired = true; ev("newbest-live"); } },
    end: (coins, line, pts) => {
      coins = Math.max(0, Math.round(coins)); pts = Math.max(0, Math.round(pts == null ? coins : pts)); const pbest = pts > (st.best[id + "_p"] || 0); if (pbest) st.best[id + "_p"] = pts; st.coins += coins; st.earned += coins; coinsVisit += coins; const best = coins > (st.best[id] || 0); if (best) st.best[id] = coins;
      let sh = null; if (coins > 0) { const s = shiftGet(), t = hDay(); if (!s.done.includes(id)) s.done.push(id); if (s.done.length >= GAMES.length && s.last !== t) { const ns = s.last === hYest() ? s.streak + 1 : 1, bonus = shiftBonus(ns); s.streak = ns; s.last = t; st.coins += bonus; st.earned += bonus; coinsVisit += bonus; sh = { bonus, streak: ns, next: shiftBonus(ns + 1) }; ev("shift-done-d" + Math.min(ns, 7)); } shiftPut(s); }
      gl.className = "glive"; gl.textContent = ""; G.classList.add("done");
      save(); draw(); games(); try { localStorage.setItem("bunkerHintSeen", "1"); } catch (e) {} { const hn = $("hint"); if (hn) hn.hidden = true; }
      if (code && CLOUD && pts > 0) CLOUD.score(code, id + "_p", pts, (Date.now() - gT0) / 1000).catch(() => {});
      ev("game-" + id + "-secs-" + gb((Date.now() - gT0) / 1000)); gId = null;
      ev("game-" + id + "-" + (coins < 10 ? "0-9" : coins < 20 ? "10-19" : coins < 40 ? "20-39" : coins < 70 ? "40-69" : "70plus"));
      const si2 = shiftInfo(), left = GAMES.filter(g => !si2.s.done.includes(g.id)), nxt = left.find(g => GAMES.indexOf(g) > GAMES.indexOf(gm)) || left[0];
      const leaves = i => i.id === crateFor(0).weekly ? `${weekLeftDays()} day${weekLeftDays() === 1 ? "" : "s"}` : fmtLeft(crateLeft());
      const CSn = crateFor(0), cand = [...CSn.daily, CSn.weekly].filter(Boolean).map(x => BY[x]).filter(i => i && !st.own.includes(i.id));
      const aff = cand.filter(i => i.c <= st.coins).sort((a, b) => b.c - a.c)[0], near = cand.filter(i => i.c > st.coins).sort((a, b) => a.c - b.c)[0];
      let extra = "";
      if (sh) extra += `<div class="sline done"><b>SHIFT COMPLETE +${sh.bonus}</b>${sh.streak}-day streak. Come back tomorrow for +${sh.next}.</div>`;
      else if (!si2.complete && coins > 0) extra += `<div class="sline">Daily shift ${si2.s.done.length}/${GAMES.length}. Finish it for +${shiftBonus(si2.nextStreak)} coins.</div>`;
      if (aff) { extra += `<div class="goal"><span>You have ${st.coins} coins. <b>${esc(aff.n)}</b> costs ${aff.c} and leaves the crate in ${leaves(aff)}.</span><button class="btn go" id="gs" type="button">Open shop</button></div>`; ev("goal-shown-afford"); }
      else if (near) { const gap = near.c - st.coins, runs = Math.max(1, Math.ceil(gap / Math.max(10, coins))); extra += `<div class="goal"><span><b>${gap} coins</b> from <b>${esc(near.n)}</b> (${near.c}). About ${runs} more run${runs === 1 ? "" : "s"}. It leaves the crate in ${leaves(near)}.</span></div>`; ev("goal-shown-near"); }
      $("gmsg").innerHTML = `<b>+${coins} COINS</b>${esc(line)}<div class="sline"><b>${fmt(pts)} POINTS</b>${pbest && pts ? "New personal best." : "Your best: " + fmt(st.best[id + "_p"] || 0)}</div><div class="row"><button class="btn" id="gx" type="button">Back to my room</button><button class="btn go" id="gy" type="button">Again</button></div><div class="row">${!si2.complete && nxt ? `<button class="btn" id="gz" type="button">Shift: ${esc(nxt.n)}</button>` : ""}<button class="btn" id="gb" type="button">Leaderboard</button></div>${extra}`;
      $("gx").onclick = closeGame; $("gy").onclick = () => play(id);
      $("gb").onclick = () => { ev("board-open-game"); openBoards("game", id); };
      if ($("gz")) $("gz").onclick = () => { ev("shift-next-tap"); play(nxt.id); };
      if ($("gs")) $("gs").onclick = () => { ev("goal-shop-tap"); closeGame(); cat = "crate"; openCat(); };
      try {
        let doorOn = false; try { doorOn = !!localStorage.getItem("bunkerPub:" + handle); } catch (e) {}
        if (CLOUD && CLOUD_ON && ((!code && offerN < 3 && coins > 0) || (code && !doorOn && !offerShown))) {
          offerN++; if (code) offerShown = true; const o = document.createElement("div"); o.className = "offer";
          o.innerHTML = code ? `<p>Open your door? Neighbours on your floor can visit your room. View only, no chat.</p><button class="btn go" id="ofY" type="button">Open my door</button>` : `<p id="ofT">Log your room in the Survivor Registry to keep your coins on any phone. First entry gets a free Registry tag.</p><button class="btn go" id="ofY" type="button">Log my room</button>`;
          $("gmsg").appendChild(o);
          if (!code) CLOUD.board("game", "week", id + "_p").then(bd => {
            const t = $("ofT"); if (!t) return; const rows = bd.rows || [], above = rows.filter(x => x.v > pts).length, nm = gm.n;
            t.textContent = !rows.length ? `Nobody is on this week's ${nm} board yet. Log your room and take #1. First entry gets a free Registry tag.`
              : above < 10 ? `${fmt(pts)} points would rank #${above + 1} on this week's ${nm} board. Log your room to enter it. First entry gets a free Registry tag.`
              : `This week's ${nm} top 10 starts at ${rows[Math.min(9, rows.length - 1)].v}. You scored ${fmt(pts)} points. Log your room to get on the board. First entry gets a free Registry tag.`;
            ev("offer-rank-shown");
          }).catch(() => {});
          $("ofY").onclick = async () => { const bt = $("ofY"); bt.disabled = true; try {
            if (!code) { if (!(await cloudSaveNow())) throw 0; keepHide(); bt.textContent = "Logged. Your code is in your room card."; { const t = $("ofT"); if (t) t.textContent = "Logged. A Registry tag is now on your locker."; } ev("offer-save"); }
            else { await CLOUD.pub(code, true); try { localStorage.setItem("bunkerPub:" + handle, "1"); } catch (e) {} renderCloud(); bt.textContent = "Open. Neighbours can visit."; ev("offer-open-door"); }
          } catch (e) { bt.textContent = "Try again later"; bt.disabled = false; } };
        }
      } catch (e) {}
    } });
}
function closeGame() { if (gId) { ev("game-" + gId + "-quit-" + gb((Date.now() - gT0) / 1000)); gId = null; } if (stop) stop(); G.classList.remove("on"); document.body.classList.remove("gameopen"); }
$("pgrid").onclick = e => { const b = e.target.closest("[data-g]"); if (b) play(b.dataset.g); };
$("gquit").onclick = closeGame;
$("mute").onclick = () => { window.BK_MUTE = !window.BK_MUTE; $("mute").textContent = window.BK_MUTE ? "Sound off" : "Sound on"; try { localStorage.setItem("bunkerMute", window.BK_MUTE ? "1" : "") } catch (e) {} };
try { window.BK_MUTE = !!localStorage.getItem("bunkerMute"); } catch (e) {}
$("mute").textContent = window.BK_MUTE ? "Sound off" : "Sound on";
ev("earned-total-" + cb(st.earned || 0));
// Returning visitors: one anonymous event per page load, based on this device's last visit day (no handle).
try {
  const day = new Date().toLocaleDateString("en-CA"), prev = localStorage.getItem("bunkerSeenDay");
  if (!TEST) {
    if (!prev) ev("visit-new");
    else { const d = Math.round((new Date(day) - new Date(prev)) / 864e5); ev(d <= 0 ? "visit-back-same-day" : d === 1 ? "visit-back-1d" : d < 7 ? "visit-back-2-6d" : "visit-back-7d-plus"); }
    localStorage.setItem("bunkerSeenDay", day);
  }
} catch (e) {}
})();
