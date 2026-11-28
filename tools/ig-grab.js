// Paste/run in the Instagram tab (via the browser tool), once per post or reel page.
// It scrolls the comment pane until it stops growing, then ADDS every comment
// (handle | age | full text) to one store in this tab's localStorage, keyed by post.
// Nothing leaves the browser until bkDownload() is run once at the end:
// that saves ONE file with every post, so Chrome never blocks a second download.
//
//   await bkGrab()        // on each post page (re-run if the count is still growing)
//   bkStatus()            // posts and comments stored so far
//   bkDownload()          // one file: bunker_comments_<date>.txt
//   bkClear()             // after the file is safely attached
window.bkGrab = async (maxMs = 38000) => {
  const code = (location.pathname.match(/\/(reel|p)\/([^/]+)/) || [])[2] || location.pathname;
  const cnt = () => (document.body.innerText.match(/\nReply\n/g) || []).length;
  const sc = [...document.querySelectorAll('div')].filter(d => d.scrollHeight > d.clientHeight + 50 && getComputedStyle(d).overflowY !== 'visible' && d.innerText.includes('Reply'));
  const el = sc[sc.length - 1] || document.scrollingElement;
  let last = -1, same = 0; const t0 = Date.now();
  while (same < 6 && Date.now() - t0 < maxMs) { el.scrollTop = el.scrollHeight; await new Promise(r => setTimeout(r, 800)); const n = cnt(); if (n === last) same++; else { same = 0; last = n; } }
  const t = document.body.innerText.split('\n'), rows = [];
  for (let i = 0; i < t.length - 3; i++) {
    const age = t[i + 2].trim();
    if (t[i + 1].trim() === '' && /^\d+[smhdw]( · Edited)?$/.test(age) && !/^(Reply|View)/.test(t[i]) && t[i] !== 'jointhebunker')
      rows.push([t[i].trim(), age.replace(' · Edited', ''), t[i + 3].replace(/\s+/g, ' ').replace(/\|/g, '/').slice(0, 300)]);
  }
  const S = JSON.parse(localStorage.getItem('bkGrab') || '{}');
  const old = new Map((S[code] || []).map(r => [r[0] + '|' + r[2], r]));
  for (const r of rows) old.set(r[0] + '|' + r[2], r);
  S[code] = [...old.values()];
  localStorage.setItem('bkGrab', JSON.stringify(S));
  return code + ': ' + rows.length + ' read this pass, ' + S[code].length + ' stored, still growing: ' + (same < 6);
};
window.bkStatus = () => { const S = JSON.parse(localStorage.getItem('bkGrab') || '{}'); return Object.entries(S).map(([k, v]) => k + ' ' + v.length).join(' | '); };
window.bkDownload = () => {
  const S = JSON.parse(localStorage.getItem('bkGrab') || '{}');
  const txt = Object.entries(S).flatMap(([k, v]) => v.map(r => [k, ...r].join('|'))).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' }));
  a.download = 'bunker_comments_' + new Date().toISOString().slice(0, 10) + '.txt'; document.body.appendChild(a); a.click(); a.remove();
  return txt.split('\n').length + ' lines';
};
window.bkClear = () => { localStorage.removeItem('bkGrab'); return 'cleared'; };
