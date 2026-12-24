// 방침별 자동 플레이 승률과 이긴 판의 몬스터 구성을 잰다.
//   greedy   양분·마력이 높은 흙부터            camp  입구 가까운 흙부터 (입구 농성)
//   long     마왕 옆을 파서 길을 길게            deep  깊은 층(기름지고 마력 많은 흙)부터
//   eye      마법 눈알이 나올 흙 우선            golem 골렘 > 해골이 나올 흙 우선
//   nest     2x2 방(번식 둥지)을 완성하는 흙 우선   ambush golem 방침 + 막다른 칸(매복실)에서 낳기
//   swamp    점액 늪을 파서 길에 넣기
//   bat      golem 방침 + 흡혈 박쥐 5마리까지 우선   nobat  golem 방침에서 박쥐 흙만 피하기 (비교용)
//   route    golem 방침 + 용사가 지나올 길에 붙은 흙에서 낳기
//   balanced 진형 조건(슬라임 6 · 해골 4 · 골렘 2 · 눈알 3)에 모자란 종류 우선
// 사용법: node tools/bot-smart.js [판수] [방침 목록] [난이도] ['{"easy":{"hpMult":1.2}}' 수치 덮어쓰기]
// 환경 변수: KING=0~5 마왕 고정, TEST_HTML=다른 빌드 경로
const { chromium } = require('playwright');
const N = Number(process.argv[2]) || 30; const STR = (process.argv[3]||'greedy,camp,long,deep,eye,golem,balanced').split(','); const DIFF = process.argv[4] || 'hard'; const OVER = JSON.parse(process.argv[5] || '{}');
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto('file://' + (process.env.TEST_HTML || require('path').join(__dirname, '..', 'test.html'))); await page.waitForTimeout(300);
  const res = await page.evaluate(([N, STR, DIFF, OVER, KING]) => {
    const T = window.__t, S = T.state;
    for (const d in OVER) Object.assign(T.DIFF_DEFS[d], OVER[d]);
    const hide = () => document.querySelectorAll('.show').forEach(e => e.classList.remove('show'));
    const NEED = { slime: 6, skeleton: 4, golem: 2, eye: 3, bat: 3 };
    const PERKPREF = {
      greedy: null, camp: null, long: null, deep: null,
      bat: ['harvest', 'gluttony', 'fertile_nest', 'golden_pick', 'sticky_swamp', 'toxic_spore', 'split', 'mana_surge', 'ambush_master'],
      nobat: ['harvest', 'gluttony', 'fertile_nest', 'golden_pick', 'sticky_swamp', 'toxic_spore', 'split', 'mana_surge', 'ambush_master'],
      nest: ['fertile_nest', 'harvest', 'gluttony', 'golden_pick', 'toxic_spore', 'split', 'sticky_swamp', 'mana_surge', 'ambush_master'],
      ambush: ['ambush_master', 'harvest', 'gluttony', 'fertile_nest', 'golden_pick', 'sticky_swamp', 'toxic_spore', 'split', 'mana_surge'],
      swamp: ['sticky_swamp', 'harvest', 'golden_pick', 'fertile_nest', 'gluttony', 'toxic_spore', 'split', 'mana_surge', 'ambush_master'],
      eye: ['mana_surge', 'ambush_master', 'harvest', 'golden_pick', 'fertile_nest', 'sticky_swamp', 'toxic_spore', 'split', 'gluttony'],
      balanced: ['harvest', 'fertile_nest', 'golden_pick', 'gluttony', 'sticky_swamp', 'mana_surge', 'toxic_spore', 'split', 'ambush_master'],
      golem: ['harvest', 'gluttony', 'fertile_nest', 'golden_pick', 'sticky_swamp', 'toxic_spore', 'split', 'mana_surge', 'ambush_master'],
      slime: ['split', 'toxic_spore', 'fertile_nest', 'harvest', 'golden_pick', 'gluttony', 'sticky_swamp', 'mana_surge', 'ambush_master'],
      route: ['harvest', 'gluttony', 'fertile_nest', 'golden_pick', 'sticky_swamp', 'toxic_spore', 'split', 'mana_surge', 'ambush_master'],
    };
    function counts() { const c = { slime: 0, skeleton: 0, golem: 0, eye: 0, bat: 0 }; S.monsters.forEach(m => c[m.kind]++); return c; }
    function prep(strat) {
      for (let guard = 0; S.pickaxes > 0 && guard < 300; guard++) {
        const c0 = counts(); let best = null, bs = -1;
        for (let y = 0; y < S.grid.length; y++) for (let x = 0; x < S.grid[0].length; x++) {
          const c = S.grid[y][x];
          if (c.type !== 1 || !T.isDiggable(x, y)) continue;
          const pred = T.getPredictedSpawn(c);
          let sc = c.nutrient * 2 + c.mana + (c.landmark === 'ore' ? 20 : 0) + (c.landmark === 'swamp' ? 1 : 0) + Math.random() * 0.5;
          if (strat === 'camp') sc += 10 - 2 * Math.min(...S.entrances.map(g => Math.abs(g.x - x) + Math.abs(g.y - y)));
          if (strat === 'long' && Math.abs(S.core.x - x) + Math.abs(S.core.y - y) === 1) sc += 10;
          if (strat === 'deep') sc += y * 1.2;
          const open = (ax, ay) => { const g = S.grid[ay] && S.grid[ay][ax]; return !!g && (g.type === 0 || g.type === 2); };
          const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(d => open(x + d[0], y + d[1]));
          if (strat === 'nest') {
            // 이 칸을 파면 2x2 방이 완성되는가 (나머지 3칸이 이미 뚫려 있는 블록이 있는가)
            for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
              const k = open(x + sx, y) + open(x, y + sy) + open(x + sx, y + sy);
              sc += k === 3 ? 9 : k === 2 ? 3 : 0;
            }
          }
          if (strat === 'ambush') {
            // golem 방침에 더해: 길 옆 막다른 칸에서 몬스터를 낳고, 이미 만든 매복실은 깨지 않는다
            // (마왕 칸 옆은 길 끝을 늘리는 것이라 포켓이 아니다)
            if (nb.length === 1 && pred && !(x + nb[0][0] === S.core.x && y + nb[0][1] === S.core.y)) sc += 6;
            if (nb.some(d => (S.grid[y + d[1]][x + d[0]].shape === 'ambush'))) sc -= 4;
          }
          if (strat === 'swamp') {
            if (c.landmark === 'swamp') sc += 12;
            let near = 9;
            for (let yy = 0; yy < S.grid.length; yy++) for (let xx = 0; xx < S.grid[0].length; xx++) if (S.grid[yy][xx].landmark === 'swamp' && S.grid[yy][xx].type === 1) near = Math.min(near, Math.abs(xx - x) + Math.abs(yy - y));
            sc += Math.max(0, 6 - 2 * near);
          }
          if (strat === 'eye' && pred === 'eye') sc += 12;
          if (strat === 'slime' && pred === 'slime') sc += c0.slime < 10 ? 9 : 0; // 슬라임 10마리까지 우선 (분열 · 산성 폭발 빌드)
          if (strat === 'slime' && pred === 'skeleton') sc += 4;
          const g = strat === 'golem' || strat === 'ambush' || strat === 'bat' || strat === 'route';
          if (g && pred === 'golem') sc += 12;
          if (g && pred === 'skeleton') sc += 4;
          // route: golem 방침 + 용사가 지나올 길(붉은 선)에 붙은 흙에서 낳기
          if (strat === 'route' && pred && S.corePaths.some(p => p.some(q => Math.abs(q.x - x) + Math.abs(q.y - y) === 1))) sc += 7;
          if (strat === 'bat' && pred === 'bat') sc += c0.bat < 5 ? 9 : 2; // golem 방침 + 박쥐 5마리까지 우선
          if (strat === 'nobat' && pred === 'bat') sc = -1;                  // 박쥐 흙은 파지 않는다 (비교용)
          if (strat === 'nobat' && pred === 'golem') sc += 12;
          if (strat === 'nobat' && pred === 'skeleton') sc += 4;
          if (strat === 'balanced' && pred && c0[pred] < NEED[pred]) sc += 10;
          if (sc > bs) { bs = sc; best = [x, y]; }
        }
        if (!best || bs < 0) break;
        T.digTile(best[0], best[1]);
      }
    }
    function run(strat) {
      T.initGame(DIFF); if (KING >= 0) S.king = KING; const king = S.king; // KING: 마왕 고정 (철갑 마왕의 체력 +2는 반영되지 않는다) let comp = null, forms = null;
      for (let w = 0; w < 10; w++) {
        prep(strat); comp = counts(); forms = Object.keys(S.form).filter(k => S.form[k]).length;
        T.startWave();
        for (let t = 0; S.phase === 'wave' && t < 60 * 900; t++) T.update(1 / 60);
        if (S.phase === 'prep') continue; // 카드는 2웨이브마다
        if (S.phase !== 'perk') break;
        // 게임과 같은 방식으로 고르게 섞는다 (sort에 무작위 비교를 넣으면 목록 앞쪽 카드가 더 자주 뽑힌다)
        const pool = T.PERK_DEFS.slice();
        for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
        pool.length = T.DIFF_DEFS[DIFF].perkChoices;
        const pref = PERKPREF[strat];
        if (pref) pool.sort((a, b) => pref.indexOf(a.id) - pref.indexOf(b.id));
        T.selectPerk(pool[0], (r => r < 0.02 ? 3 : r < 0.12 ? 2 : 1)(Math.random())); /* 카드 등급도 게임과 같은 확률로 */ hide();
      }
      hide();
      return { win: S.phase === 'victory', wave: S.wave, king, comp, forms, len: S.mazeLength };
    }
    const out = {}; const byKing = {};
    for (const st of STR) {
      let wins = 0; const wc = { slime: 0, skeleton: 0, golem: 0, eye: 0, bat: 0 }, lc = { slime: 0, skeleton: 0, golem: 0, eye: 0, bat: 0 }; let losses = 0, wf = 0, lf = 0, lw = 0, len = 0;
      for (let i = 0; i < N; i++) {
        const r = run(st); const bk = byKing[r.king] = byKing[r.king] || [0, 0]; bk[1]++;
        if (r.win) { wins++; bk[0]++; wf += r.forms; for (const k in wc) wc[k] += r.comp[k]; } len += r.len; if (!r.win) lw += r.wave; if (r.win) {} else { losses++; lf += r.forms; for (const k in lc) lc[k] += r.comp[k]; }
      }
      const avg = (o, n) => n ? Object.keys(o).map(k => k[0] + k[1] + ':' + (o[k] / n).toFixed(1)).join(' ') : '-';
      out[st] = `win ${wins}/${N} 패배 시 평균 W${losses ? (lw / losses).toFixed(1) : '-'} 길 ${(len / N).toFixed(0)} | 승리 조합 ${avg(wc, wins)} 진형 ${wins ? (wf / wins).toFixed(1) : '-'} | 패배 조합 ${avg(lc, losses)} 진형 ${losses ? (lf / losses).toFixed(1) : '-'}`;
    }
    out.byKing = JSON.stringify(byKing);
    return out;
  }, [N, STR, DIFF, OVER, process.env.KING === undefined ? -1 : +process.env.KING]);
  for (const k in res) console.log(DIFF, k.padEnd(10), res[k]);
  await browser.close();
})();
