// design/bgm-score.txt의 악보를 src/index.html의 SONGS 블록으로 옮긴다.
// 사용법: node tools/score2song.js
// 한 칸 = 글자 하나. 음은 문자코드-48이 기준음(멜로디 C4, 베이스 G1)에서 올라간 반음 수, '-' 쉼표, '~' 앞 음 유지.
const fs = require('fs');
const path = require('path');
const NAMES = { '타이틀': 'title', '준비': 'prep', '전투': 'battle', '보스': 'boss', '웨이브 클리어': 'clear', '승리': 'win', '패배': 'over' };
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const BASE = { M: 60, B: 31 }; // MIDI 번호: C4, G1

const songs = {};
let cur = null;
for (const raw of fs.readFileSync(path.join(__dirname, '..', 'design', 'bgm-score.txt'), 'utf8').split('\n')) {
  const line = raw.trim();
  if (!line || line[0] === '#') continue;
  const head = line.match(/^\[(.+?)\s*\|\s*(\d+)\s*BPM/);
  if (head) {
    if (!NAMES[head[1]]) throw new Error('모르는 곡 이름: ' + head[1]);
    cur = songs[NAMES[head[1]]] = { sp: +(30 / head[2]).toFixed(3), m: '', b: '', d: '' };
    continue;
  }
  const parts = line.split('|').map(s => s.trim());
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const track = parts[i][0];
    if (!parts[i] || !'MBD'.includes(track)) continue;
    const cells = parts[i + 1].split(/\s+/).filter(Boolean);
    if (/\d/.test(parts[i]) && cells.length !== 8) throw new Error(`${parts[i]}: 8칸이어야 하는데 ${cells.length}칸 (${parts[i + 1]})`);
    for (const c of cells) {
      if (c === '-' || c === '~') { cur[track.toLowerCase()] += c; continue; }
      if (track === 'D') { cur.d += c.toLowerCase(); continue; }
      const n = c.match(/^([A-G])(#|b)?(\d)$/);
      if (!n) throw new Error(`${parts[i]}: 읽을 수 없는 음 ${c}`);
      const semis = (+n[3] + 1) * 12 + SEMI[n[1]] + (n[2] === '#' ? 1 : n[2] === 'b' ? -1 : 0) - BASE[track];
      if (semis < 0 || semis > 42) throw new Error(`${parts[i]}: 음역을 벗어난 음 ${c}`);
      cur[track.toLowerCase()] += String.fromCharCode(48 + semis);
    }
  }
}
for (const k in songs) {
  const s = songs[k];
  if (s.m.length !== s.b.length || s.m.length !== s.d.length) throw new Error(`${k}: 트랙 길이가 다릅니다 (${s.m.length}/${s.b.length}/${s.d.length})`);
}

const file = path.join(__dirname, '..', 'src', 'index.html');
let src = fs.readFileSync(file, 'utf8');
const start = src.indexOf('  const SONGS = {');
const end = src.indexOf('\n  };', start);
if (start < 0 || end < 0) throw new Error('SONGS 블록을 찾지 못했습니다');
const body = Object.keys(songs).map(k => {
  const s = songs[k];
  return `    ${k}: {\n      sp: ${s.sp},\n      m: '${s.m}',\n      b: '${s.b}',\n      d: '${s.d}'\n    }`;
}).join(',\n');
src = src.slice(0, start) + '  const SONGS = {\n' + body + src.slice(end);
fs.writeFileSync(file, src);
console.log(Object.keys(songs).map(k => `${k}(${songs[k].m.length}칸)`).join(' '));
