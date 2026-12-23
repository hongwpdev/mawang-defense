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
  // 줄들을 +로 이어 둔다: 소스에서는 줄 단위로 읽히고, 빌드하면 한 문자열로 합쳐진다
  return `    ${k}: [{ ${pal} },\n${s.rows.map(r => `      '${r}'`).join(' +\n')}\n    ]`;
}).join(',\n');
src = src.slice(0, start) + '  const SPRITE_DATA = {\n' + body + src.slice(end);
fs.writeFileSync(file, src);
console.log(Object.keys(S).length + ' sprites synced');
