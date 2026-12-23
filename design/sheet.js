const {chromium}=require('playwright');const S=require('./sprites.js');const ROLE={core:'지켜야 할 보스',novice:'초반 침입자',knight:'투사체 저항',mage:'원거리 화염',healer:'아군 치료',boss:'5·10웨이브 보스',slime:'양분 1~2 · 기반',skeleton:'양분 3~5 · 전사',golem:'양분 6 · 최상위',eye:'마력 2+ · 원거리'};for(const k in S)S[k].role=ROLE[k]||'';
for(const k in S){S[k].rows.forEach((r,i)=>{if(r.length!==S[k].rows.length)console.log('BAD',k,i,r.length);for(const ch of r)if(ch!=='.'&&!S[k].pal[ch])console.log('NOPAL',k,i,ch)});}
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1100,height:10},deviceScaleFactor:1});
await p.setContent(`<body style="margin:0;background:#111;color:#fff;font:700 14px monospace;width:1010px"><div id=g style="display:flex;flex-wrap:wrap;gap:14px;padding:14px"></div><script>
const S=${JSON.stringify(S)};
for(const k in S){const d=document.createElement('div');d.style.textAlign='center';
 const mk=(sc,bg)=>{const n=S[k].rows.length;sc=Math.round(sc*16/n*(n/16));const c=document.createElement('canvas');c.width=c.height=n*sc;c.style.background=bg;c.style.margin='2px';const g=c.getContext('2d');S[k].rows.forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch!='.'){g.fillStyle=S[k].pal[ch];g.fillRect(x*sc,y*sc,sc,sc)}}));return c};
 const r=document.createElement('div');r.textContent=S[k].role;r.style.cssText='font-weight:400;font-size:12px;color:#aaa';d.append(mk(10,'#3a2a1c'),mk(2,'#3a2a1c'),mk(2,'#000'),document.createElement('br'),S[k].name,r);g.append(d)}
</script>`);
await (await p.$('#g')).screenshot({path:process.argv[2]||'sheet.png'});await b.close()})()
