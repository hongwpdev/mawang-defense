// 방침별(greedy · eye · balanced · golem) 자동 플레이 승률과 이긴 판의 몬스터 구성을 잰다.
// 사용법: node tools/bot-smart.js [판수] [방침 목록] [난이도] ['{"easy":{"hpMult":1.2}}' 수치 덮어쓰기]
const { chromium } = require('playwright');
const N = Number(process.argv[2]) || 30; const STR = (process.argv[3]||'greedy,eye,balanced,golem').split(','); const DIFF = process.argv[4] || 'hard'; const OVER = JSON.parse(process.argv[5] || '{}');
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto('file://' + require('path').join(__dirname, '..', 'test.html') + ''); await page.waitForTimeout(300);
  const res = await page.evaluate(([N, STR, DIFF, OVER]) => {
    const T = window.__t, S = T.state;
    for (const d in OVER) Object.assign(T.DIFF_DEFS[d], OVER[d]);
    const hide = () => document.querySelectorAll('.show').forEach(e => e.classList.remove('show'));
    const NEED = { slime: 6, skeleton: 4, golem: 2, eye: 3 };
    const PERKPREF = {
      greedy: null,
      eye: ['mana_surge', 'ambush_master', 'harvest', 'golden_pick', 'fertile_nest', 'sticky_swamp', 'toxic_spore', 'gluttony'],
      balanced: ['harvest', 'fertile_nest', 'golden_pick', 'gluttony', 'sticky_swamp', 'mana_surge', 'toxic_spore', 'ambush_master'],
      golem: ['harvest', 'gluttony', 'fertile_nest', 'golden_pick', 'sticky_swamp', 'toxic_spore', 'mana_surge', 'ambush_master'],
    };
    function counts() { const c = { slime: 0, skeleton: 0, golem: 0, eye: 0 }; S.monsters.forEach(m => c[m.kind]++); return c; }
    function prep(strat) {
      for (let guard = 0; S.pickaxes > 0 && guard < 300; guard++) {
        const c0 = counts(); let best = null, bs = -1;
        for (let y = 0; y < S.grid.length; y++) for (let x = 0; x < S.grid[0].length; x++) {
          const c = S.grid[y][x];
          if (c.type !== 1 || !T.isDiggable(x, y)) continue;
          const pred = T.getPredictedSpawn(c);
          let sc = c.nutrient * 2 + c.mana + (c.landmark === 'ore' ? 20 : 0) + (c.landmark === 'swamp' ? 1 : 0) + Math.random() * 0.5;
          if (strat === 'eye' && pred === 'eye') sc += 12;
          if (strat === 'golem' && pred === 'golem') sc += 12;
          if (strat === 'golem' && pred === 'skeleton') sc += 4;
          if (strat === 'balanced' && pred && c0[pred] < NEED[pred]) sc += 10;
          if (sc > bs) { bs = sc; best = [x, y]; }
        }
        if (!best || bs < 0) break;
        T.digTile(best[0], best[1]);
      }
    }
    function run(strat) {
      T.initGame(DIFF); const king = S.king; let comp = null, forms = null;
      for (let w = 0; w < 10; w++) {
        prep(strat); comp = counts(); forms = Object.keys(S.form).filter(k => S.form[k]).length;
        T.startWave();
        for (let t = 0; S.phase === 'wave' && t < 60 * 900; t++) T.update(1 / 60);
        if (S.phase === 'prep') continue; // 카드는 2웨이브마다
        if (S.phase !== 'perk') break;
        const pool = T.PERK_DEFS.slice().sort(() => Math.random() - 0.5).slice(0, T.DIFF_DEFS[DIFF].perkChoices);
        const pref = PERKPREF[strat];
        if (pref) pool.sort((a, b) => pref.indexOf(a.id) - pref.indexOf(b.id));
        T.selectPerk(pool[0]); hide();
      }
      hide();
      return { win: S.phase === 'victory', wave: S.wave, king, comp, forms };
    }
    const out = {}; const byKing = {};
    for (const st of STR) {
      let wins = 0; const wc = { slime: 0, skeleton: 0, golem: 0, eye: 0 }, lc = { slime: 0, skeleton: 0, golem: 0, eye: 0 }; let losses = 0, wf = 0, lf = 0;
      for (let i = 0; i < N; i++) {
        const r = run(st); const bk = byKing[r.king] = byKing[r.king] || [0, 0]; bk[1]++;
        if (r.win) { wins++; bk[0]++; wf += r.forms; for (const k in wc) wc[k] += r.comp[k]; } else { losses++; lf += r.forms; for (const k in lc) lc[k] += r.comp[k]; }
      }
      const avg = (o, n) => n ? Object.keys(o).map(k => k[0] + k[1] + ':' + (o[k] / n).toFixed(1)).join(' ') : '-';
      out[st] = `win ${wins}/${N} | 승리 조합 ${avg(wc, wins)} 진형 ${wins ? (wf / wins).toFixed(1) : '-'} | 패배 조합 ${avg(lc, losses)} 진형 ${losses ? (lf / losses).toFixed(1) : '-'}`;
    }
    out.byKing = JSON.stringify(byKing);
    return out;
  }, [N, STR, DIFF, OVER]);
  for (const k in res) console.log(DIFF, k.padEnd(10), res[k]);
  await browser.close();
})();
