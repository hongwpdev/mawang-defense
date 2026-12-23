// 게임 화면을 찍어 확인한다. 사용법: node tools/shot.js <출력폴더> [난이도=normal] [웨이브수=3]
const { chromium } = require('playwright');
const path = require('path');
const out = process.argv[2] || '.';
const diff = process.argv[3] || 'normal';
const waves = Number(process.argv[4] || 3);
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.join(__dirname, '..', 'test.html'));
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(out, 'title.png') });
  await page.keyboard.press('Enter');
  // 준비 → 전투를 몇 번 돌려 몬스터가 섞인 상태를 만든다
  await page.evaluate(([diff, waves]) => {
    const T = window.__t, S = T.state;
    T.initGame(diff);
    const prep = () => {
      for (let g = 0; S.pickaxes > 0 && g < 200; g++) {
        let best = null, bs = -1;
        for (let y = 0; y < 13; y++) for (let x = 0; x < 11; x++) {
          const c = S.grid[y][x];
          if (c.type !== 1 || !T.isDiggable(x, y)) continue;
          const sc = c.nutrient * 2 + c.mana + (c.landmark ? 5 : 0) + Math.random();
          if (sc > bs) { bs = sc; best = [x, y]; }
        }
        if (!best) break;
        T.digTile(best[0], best[1]);
      }
    };
    for (let w = 0; w < waves; w++) {
      prep();
      T.startWave();
      for (let t = 0; S.phase === 'wave' && t < 60 * 600; t++) T.update(1 / 60);
      if (S.phase === 'perk') T.selectPerk(T.PERK_DEFS[w % T.PERK_DEFS.length], (r => r < 0.02 ? 3 : r < 0.12 ? 2 : 1)(Math.random())); /* 카드 등급도 게임과 같은 확률로 */
      else if (S.phase !== 'prep') break;
      document.querySelectorAll('.modal-bg.show').forEach(e => e.classList.remove('show'));
    }
    prep();
  }, [diff, waves]);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, 'prep.png') });
  await page.click('#btn-wave');
  await page.waitForTimeout(Number(process.argv[5] || 4500));
  await page.screenshot({ path: path.join(out, 'wave.png') });
  if (errs.length) console.log('ERRORS', errs);
  await browser.close();
})();
