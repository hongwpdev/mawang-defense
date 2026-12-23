// design/sprites.js의 도트 그림을 src/index.html의 SPRITE_DATA 블록에 써넣는다.
// 사용법: node tools/sync-sprites.js
const fs = require('fs');
const path = require('path');
const S = require('../design/sprites.js');
const file = path.join(__dirname, '..', 'src', 'index.html');
let src = fs.readFileSync(file, 'utf8');
const start = src.indexOf('  const SPRITE_DATA = {');
const end = src.indexOf('\n  };', start);
if (start < 0 || end < 0) throw new Error('SPRITE_DATA 블록을 찾지 못했습니다');
const body = Object.keys(S).map(k => {
  const s = S[k];
  if (s.rows.some(r => r.length !== s.rows.length)) throw new Error(k + ': 정사각형이 아닙니다');
  for (const r of s.rows) for (const ch of r) if (ch !== '.' && !s.pal[ch]) throw new Error(k + ': 팔레트에 없는 글자 ' + ch);
  const pal = Object.entries(s.pal).map(([c, v]) => (c === 'K' ? 'K' : `${c}: '${v}'`)).join(', ');
  // 용량을 줄이려고 같은 칸이 이어지면 줄여 적는다. 게임이 읽을 때 다시 펼친다.
  //   투명('.')이 3칸 이상 → 칸 수만 (예: 12)      같은 색이 5칸 이상 → ~칸수+글자 (예: ~12a)
  // 64자씩 끊어 +로 이어 두면 빌드할 때 한 문자열로 합쳐진다.
  const packed = s.rows.join('')
    .replace(/([A-Za-z])\1{4,}/g, (run, c) => '~' + run.length + c)
    .replace(/\.{3,}/g, run => run.length);
  return `    ${k}: [{ ${pal} },\n${packed.match(/.{1,64}/g).map(r => `      '${r}'`).join(' +\n')}\n    ]`;
}).join(',\n');
src = src.slice(0, start) + '  const SPRITE_DATA = {\n' + body + src.slice(end);
fs.writeFileSync(file, src);
console.log(Object.keys(S).length + ' sprites synced');
