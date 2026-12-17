/* ==========================================================================
 * 分卷與隨機化（SPEC 第 9 節）
 * 13 個條件兩兩配對共 78 組，切成 6 卷：第 d 卷 = { (i, (i+d) mod 13) | i = 0..12 }
 * 每卷 13 組、每個條件剛好出現 2 次；6 卷合起來剛好涵蓋全部 78 組。
 * ========================================================================== */
(function (root) {
  'use strict';

  function makeBlock(d, codes) {
    const n = codes.length;
    return codes.map((_, i) => [codes[i], codes[(i + d) % n]]);
  }

  function allBlocks(codes, nBlocks) {
    const out = [];
    for (let d = 1; d <= nBlocks; d++) out.push(makeBlock(d, codes));
    return out;
  }

  function randInt(n) {
    if (root.crypto && root.crypto.getRandomValues) {
      const a = new Uint32Array(1);
      root.crypto.getRandomValues(a);
      return a[0] % n;
    }
    return Math.floor(Math.random() * n);
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = randInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /** 網址 ?b=1..N 固定卷別，否則隨機 */
  function pickBlock(search, nBlocks) {
    const m = /[?&]b=(\d+)/.exec(search || '');
    const b = m ? parseInt(m[1], 10) : NaN;
    if (b >= 1 && b <= nBlocks) return { block: b, assigned: 'url' };
    return { block: randInt(nBlocks) + 1, assigned: 'random' };
  }

  /** Part A：13 個條件隨機順序 + 1 題重複題（與第一次至少隔 minGap 題） */
  function buildMosTrials(codes, withRepeat, minGap) {
    const order = shuffle(codes).map((code) => ({ code, repeat: false }));
    if (!withRepeat) return order;
    const firstIdx = randInt(order.length);
    const code = order[firstIdx].code;
    // 插入位置 p（插入後重複題在索引 p），需 p - firstIdx > minGap 或 firstIdx - p >= minGap
    const candidates = [];
    for (let p = 0; p <= order.length; p++) {
      const firstAfter = p <= firstIdx ? firstIdx + 1 : firstIdx;
      if (Math.abs(p - firstAfter) > minGap) candidates.push(p);
    }
    const p = candidates.length ? candidates[randInt(candidates.length)] : order.length;
    order.splice(p, 0, { code, repeat: true });
    return order;
  }

  /** Part B：卷內 13 組隨機順序、X/Y 左右隨機 + 1 題注意力題（X、Y 為同一檔） */
  function buildPairTrials(block, codes, withAttention) {
    const pairs = shuffle(makeBlock(block, codes)).map(([a, b]) =>
      randInt(2) ? { x: a, y: b, attention: false } : { x: b, y: a, attention: false });
    if (withAttention) {
      const c = codes[randInt(codes.length)];
      // 不放第一題，讓受試者先熟悉
      const p = 1 + randInt(pairs.length);
      pairs.splice(p, 0, { x: c, y: c, attention: true });
    }
    return pairs;
  }

  /** 檢查分卷性質（test-design.html 用） */
  function verify(codes, nBlocks) {
    const blocks = allBlocks(codes, nBlocks);
    const key = (a, b) => [a, b].sort().join('|');
    const seen = new Map();
    const results = [];
    blocks.forEach((bl, bi) => {
      const count = Object.fromEntries(codes.map((c) => [c, 0]));
      bl.forEach(([a, b]) => {
        count[a]++; count[b]++;
        seen.set(key(a, b), (seen.get(key(a, b)) || 0) + 1);
      });
      const self = bl.filter(([a, b]) => a === b).length;
      results.push({
        name: `第 ${bi + 1} 卷：13 組`, ok: bl.length === codes.length });
      results.push({
        name: `第 ${bi + 1} 卷：每個條件剛好 2 次`, ok: Object.values(count).every((v) => v === 2) });
      results.push({ name: `第 ${bi + 1} 卷：沒有自己配自己`, ok: self === 0 });
    });
    const nAll = (codes.length * (codes.length - 1)) / 2;
    results.push({ name: `全部 ${nAll} 組都出現`, ok: seen.size === nAll });
    results.push({ name: '沒有任何一組重複出現', ok: [...seen.values()].every((v) => v === 1) });
    return { blocks, results, ok: results.every((r) => r.ok) };
  }

  root.Design = { makeBlock, allBlocks, shuffle, randInt, pickBlock, buildMosTrials, buildPairTrials, verify };
})(typeof window !== 'undefined' ? window : globalThis);
