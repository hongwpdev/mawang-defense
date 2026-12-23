// 자동 플레이로 난이도별 승률을 잰다. 먼저 `node build.js --test`로 test.html을 만들어야 한다.
// 사용법: node tools/bot.js [판수=20] ['{"normal":{"hpGrow":0.3},"mon":{"golem":{"hp":150}}}' 수치 덮어쓰기] [난이도 목록]
const { chromium } = require('playwright');
const path = require('path');
const N = Number(process.argv[2]) || 20;
const OVER = JSON.parse(process.argv[3] || '{}');
const DIFFS = (process.argv[4] || 'easy,normal,hard').split(',');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.join(__dirname, '..', 'test.html'));
  await page.waitForTimeout(300);
  const res = await page.evaluate(([N, OVER, DIFFS]) => {
    const T = window.__t, S = T.state;
    for (const d in OVER) {
      if (d === 'mon') for (const k in OVER.mon) Object.assign(T.MONSTER_DEFS[k], OVER.mon[k]);
      else if (d === 'hero') for (const k in OVER.hero) Object.assign(T.HERO_DEFS[k], OVER.hero[k]);
      else for (const k of (d === 'all' ? Object.keys(T.DIFF_DEFS) : [d])) Object.assign(T.DIFF_DEFS[k], OVER[d]);
    }
    const hide = () => document.querySelectorAll('.show').forEach(e => e.classList.remove('show'));
    // greedy: 양분·마력이 높은 흙부터 곡괭이를 다 쓴다 / lazy: 몬스터가 나올 흙만 판다
    function prep(strat) {
      for (let guard = 0; S.pickaxes > 0 && guard < 300; guard++) {
        let best = null, bs = -1;
        for (let y = 0; y < S.grid.length; y++) for (let x = 0; x < S.grid[0].length; x++) {
          const c = S.grid[y][x];
          if (c.type !== 1 || !T.isDiggable(x, y)) continue;
          let sc = c.nutrient * 2 + c.mana + (c.landmark === 'ore' ? 20 : 0) + (c.landmark === 'swamp' ? 1 : 0) + Math.random() * 0.5;
          if (strat === 'lazy' && !T.getPredictedSpawn(c) && c.landmark !== 'ore') sc = -1;
          if (sc > bs) { bs = sc; best = [x, y]; }
        }
        if (!best || bs < 0) break;
        T.digTile(best[0], best[1]);
      }
    }
    function run(diff, strat) {
      T.initGame(diff);
      const pops = [];
      for (let w = 0; w < 10; w++) {
        prep(strat);
        pops.push(S.monsters.length);
        T.startWave();
        for (let t = 0; S.phase === 'wave' && t < 60 * 900; t++) T.update(1 / 60);
        if (S.phase === 'perk') T.selectPerk(T.PERK_DEFS[Math.floor(Math.random() * T.PERK_DEFS.length)], (r => r < 0.02 ? 3 : r < 0.12 ? 2 : 1)(Math.random())); /* 카드 등급도 게임과 같은 확률로 */ // 카드는 2웨이브마다
        else if (S.phase !== 'prep') break;
        hide();
      }
      hide();
      return { win: S.phase === 'victory', wave: S.wave, hp: S.coreHp, pops };
    }
    const out = {};
    for (const d of DIFFS) for (const st of ['greedy', 'lazy']) {
      let wins = 0, hp = 0; const lost = {}; const pop = Array(10).fill(0), cnt = Array(10).fill(0);
      for (let i = 0; i < N; i++) {
        const r = run(d, st);
        if (r.win) { wins++; hp += r.hp; } else lost[r.wave] = (lost[r.wave] || 0) + 1;
        r.pops.forEach((p, k) => { pop[k] += p; cnt[k]++; });
      }
      out[d + '/' + st] = `win ${wins}/${N}` + (wins ? ` avgHP ${(hp / wins).toFixed(1)}` : '') +
        ` lostAt ${JSON.stringify(lost)} pop ${pop.map((p, k) => cnt[k] ? Math.round(p / cnt[k]) : '-').join(',')}`;
    }
    return out;
  }, [N, OVER, DIFFS]);
  for (const k in res) console.log(k.padEnd(14), res[k]);
  if (errs.length) console.log('ERRORS', errs);
  await browser.close();
})();
