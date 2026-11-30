const fs=require('fs');global.window={};
try{global.fetch=()=>new Promise(()=>{})}catch(e){}
eval(fs.readFileSync('/home/claude/jointhebunker/room/cloud.js','utf8'));
const hid=window.BK_CLOUD.hidden;
const roster=JSON.parse(fs.readFileSync('roster.json'));
const SIZE=1000,shards={};let kept=0;
for(const [h,b] of roster){ if(b<1||b>99999||b===48143) continue; if(hid(h)!==false && typeof hid(h)!=='boolean'){} if(hid(h)) continue; kept++; (shards[Math.floor(b/SIZE)]??=[]).push([b,h]); }
const dir='/home/claude/jointhebunker/room/nb';fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
let bytes=0;for(const k in shards){shards[k].sort((a,c)=>a[0]-c[0]);const t=JSON.stringify(shards[k].map(([b,h])=>b-k*SIZE+':'+h));fs.writeFileSync(dir+'/'+k+'.json',t);bytes+=t.length}
console.log({roster:roster.length,kept,hiddenOut:roster.length-kept,shards:Object.keys(shards).length,bytes,max:Math.max(...Object.values(shards).map(a=>a.length))});

// Just moved in: first 16 kept handles of the newest manifest wave (export order), for the home page strip
if(fs.existsSync('newest.json')){const nw=JSON.parse(fs.readFileSync('newest.json')).filter(([h,b])=>b>=1&&b<=99999&&b!==48143&&!hid(h)).slice(0,16);fs.writeFileSync(dir+'/new.json',JSON.stringify(nw.map(([h,b])=>b+':'+h)));console.log('new strip',nw.length)}
