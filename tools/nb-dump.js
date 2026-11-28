const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage();
await p.route('**/*',r=>{const u=r.request().url();if(u.startsWith('file://'))r.continue();else r.abort()});
await p.goto('file:///home/claude/jointhebunker/_probe.html');await p.waitForFunction(()=>window.__bk,{timeout:20000});
const out=await p.evaluate(()=>{const k=window.__bk;const set=new Set([...k.KNOWN,...Object.keys(k.CLAIMED),...Object.keys(k.PICK)]);return [...set].map(h=>[h,k.bedFor(h).bed])});
fs.writeFileSync('roster.json',JSON.stringify(out));console.log(out.length);await b.close()})()
