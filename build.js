// src/index.html(읽기 좋은 원본)을 압축해 배포용 index.html을 만든다.
// 사용법: node build.js [--test]   (--test: 자동 플레이용 훅을 넣은 test.html 생성)
const fs = require('fs');
const path = require('path');
const { minify } = require('html-minifier-terser');

const STORE_LIMIT = 100000; // 스토어 한도(바이트): 홍보 오버레이를 합친 최종 파일 기준
const OVERLAY = 1213;       // 출시 전에 따로 붙이는 홍보 오버레이(#ps-ov) 크기
const LIMIT = STORE_LIMIT - OVERLAY; // 빌드된 index.html의 한도
const test = process.argv.includes('--test');

(async () => {
  let src = fs.readFileSync(path.join(__dirname, 'src/index.html'), 'utf8');
  if (test) {
    const hook = '  window.__t = { state, update, digTile, startWave, isDiggable, getPredictedSpawn, initGame, selectPerk, PERK_DEFS, saveData, MONSTER_DEFS, HERO_DEFS, DIFF_DEFS };\n';
    const mark = '  function boot() {';
    if (!src.includes(mark)) throw new Error('boot() 위치를 찾지 못했습니다');
    src = src.replace(mark, hook + mark);
    // 자동 플레이는 중·상 난이도도 바로 돌려야 하므로 test.html에서만 전 난이도를 연다
    const lock = 'const TEST_UNLOCK_ALL = false;';
    if (!src.includes(lock)) throw new Error('TEST_UNLOCK_ALL 위치를 찾지 못했습니다');
    src = src.replace(lock, 'const TEST_UNLOCK_ALL = true;');
  }
  const out = await minify(src, {
    collapseWhitespace: true,
    removeComments: true,
    removeAttributeQuotes: true,
    removeOptionalTags: false,
    minifyCSS: true,
    minifyJS: {
      ecma: 2020,
      toplevel: true,
      compress: { passes: 3, unsafe_arrows: true },
      mangle: true
    }
  });
  const file = test ? 'test.html' : 'index.html';
  fs.writeFileSync(path.join(__dirname, file), out);
  const bytes = Buffer.byteLength(out);
  console.log(`${file}: ${bytes} bytes (한도 ${LIMIT}, 여유 ${LIMIT - bytes}) · 오버레이 병합 후 ${bytes + OVERLAY} / ${STORE_LIMIT}`);
  if (!test && bytes > LIMIT) {
    console.error('한도 초과!');
    process.exit(1);
  }
})();
