// Join the Bunker: cloud save and leaderboards (talks to the bunker-api Worker). No accounts: a recovery code is the only key.
(() => {
const API = "https://bunker-api.ejcosmedia.workers.dev";
const HIDE = new Set(["1.lanaisonesexcassbtc__", "1_sleepynigga", "903coon", "918.ih8teslutts", "_.satans._.favourite._.whore._", "__fucked_____up__", "_fucktooka", "_sexccdarkskinn._", "_yass1n.2010", "abdulaziz172016", "alivekidnamedcobi2014", "ariel20136", "bettiesbackbitches", "bigbitch776", "bitch_yougaytoo", "bitchessloveskiii._", "bitchtsrich", "chinkmq.37", "denise2sexcc_", "dimitriarakelyan2012", "emmy_gee_2010", "ezeye2010", "fck.svlovi3_", "fckklilserg_", "feras02010", "fuck_my_feelings4", "fuckallyall.ecila", "fuckthisusernaame", "glittertits_13", "gomezryan2012", "guesswatdisdick", "gyugyu201311", "h4ppy.whore", "harveytecson2012", "henry.gk.2013", "i_fuckinghate_australia", "imfckinunknown", "ineedadickandconversationn", "itsya_favnigga", "j0w3nfckno", "jakep_2009", "jankyoungnigga_pt2", "jason.hughes2010", "jaydenbadcock", "jaysnumberonegooner", "jb_yo_fav_nigge", "juan20091234413", "kyle_campbell2011", "lebronshairyniggaballsacks", "leoy2011", "lolpop2012ehe", "luhsexcstudda_", "maren_mcgill2013", "mateiantonio.2013", "mightbetherealestbitchalive", "mrs.takeyobitchforaride", "niggamonkeywhorebitchasshole", "niggasgotsomecash", "niggasinparis6789", "niggatron47", "nodrjon_2013", "ofri19042013", "pixcell.slutz", "pizzadude2010", "ramyalasmar2011", "rickrocksuckmycock1234", "ronan_burke.2011", "sagesssbitch", "sam.lee2015", "sexcdrac_", "slut4amaya", "slutty_starzzz", "sol_raped", "spaceshit_998", "ssup.nigga1", "stfufuckoff20", "t5_fuck_a_hoe", "theesexieststoner_", "thickdickgotdisabled", "thtniggazo9", "triston20100", "truckfucked", "whatthefuckaidan_", "xavienred2014", "your_fav_nigg97", "yourfavorite_gothmilf"]);
// handles that never show by name on boards (crude, or a young age in the name). They show as "Survivor B#".
const reported = new Set();   // names three different people reported (from the server)
const hidden = h => HIDE.has(h) || reported.has(h) || /(20(09|1[0-7]))|(\d{2}\s?yo)/.test(h) || /(fuck|shit|nazi|rape|nigg|fag|cunt|dick|cock|porn|sex|hitler|kkk|pedo)/.test(h);
const j = async (path, opt) => { const r = await fetch(API + path, opt); const b = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(b.error || "error"), { status: r.status, left: b.left, mins: b.mins }); return b; };
const post = (path, body) => j(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const ready = Promise.resolve().then(() => fetch(API + "/hidden")).then(r => r.json()).then(b => { (b.hidden || []).forEach(x => reported.add(x)); }).catch(() => {});
const voter = () => { try { let v = localStorage.getItem("bunkerVoter") || ""; if (!/^[A-Za-z0-9]{8,40}$/.test(v)) { v = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => "abcdefghjkmnpqrstuvwxyz23456789"[x % 31]).join(""); localStorage.setItem("bunkerVoter", v); } return v; } catch (e) { return ""; } };
// Supply Line (supporter tags): off for everyone until launch. Preview on one device with ?supply=1 (?supply=0 turns it off).
window.BK_SUPPLY_PUBLIC = true;
// Supply Line room items (neon plate, Live TV, blanket, pillow) in the shop's Supply Line tab. Off until launch; preview on one device with ?req=1 (req=0 to stop).
window.BK_REQ_PUBLIC = false;
const reqOn = (() => { try { const q = new URLSearchParams(location.search + "&" + location.hash.slice(1)); if (q.get("req") === "1") localStorage.setItem("bunkerReqPreview", "1"); if (q.get("req") === "0") localStorage.removeItem("bunkerReqPreview"); return !!localStorage.getItem("bunkerReqPreview") || window.BK_REQ_PUBLIC === true; } catch (e) { return false; } })();
const supplyOn = (() => { try { const q = new URLSearchParams(location.search + "&" + location.hash.slice(1)); if (q.get("supply") === "1") localStorage.setItem("bunkerSupplyPreview", "1"); if (q.get("supply") === "0") localStorage.removeItem("bunkerSupplyPreview"); return !!localStorage.getItem("bunkerSupplyPreview") || window.BK_SUPPLY_PUBLIC === true; } catch (e) { return false; } })();
window.BK_CLOUD_PUBLIC = true; // cloud save + leaderboards on for everyone (28 Nov)
window.BK_CLOUD = {
  hidden, ready, voter, supplyOn, reqOn,
  redeem: (code, conf, email) => post("/supply/redeem", { code, conf, email }),
  supplyMe: code => j("/supply/me?code=" + encodeURIComponent(code)),
  ledger: () => j("/supply/ledger"),
  report: handle => post("/report", { handle, voter: voter() }),
  save: (code, handle, bed, state) => post("/save", { code, handle, bed, state }),
  load: code => j("/load?code=" + encodeURIComponent(code)),
  pub: (code, on) => post("/pub", { code, on }),
  visit: handle => j("/visit?handle=" + encodeURIComponent(handle)),
  pubs: handles => j("/pubs?handles=" + encodeURIComponent(handles.join(","))),
  like: (handle, voter) => post("/like", { handle, voter }),
  score: (code, game, score, secs) => post("/score", { code, game, score, secs }),
  vote: (code, cat, choice) => post("/vote", { code, cat, choice }),
  votes: code => j("/votes" + (code ? "?code=" + encodeURIComponent(code) : "")),
  // PIN recovery (30 Nov): pinOn is true once the Worker supports it, so nothing shows before it's deployed
  pinOn: fetch(API + "/").then(r => r.json()).then(b => b.pin === true).catch(() => false),
  pinSet: (code, pin) => post("/pin/set", { code, pin }),
  pinHas: code => j("/pin/has?code=" + encodeURIComponent(code)),
  pinRestore: (handle, pin) => post("/pin/restore", { handle, pin }),
  board: (kind, period, game) => { const q = "/board?kind=" + kind + "&period=" + period + (game ? "&game=" + game : ""); return j(q).catch(() => new Promise(r => setTimeout(r, 1500)).then(() => j(q))); }, // one retry: phones on weak signal often drop the first try
};
})();
