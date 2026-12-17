/* ==========================================================================
 * 分卷與隨機化（v1.1：每人題數減半，改靠人數）
 *
 * Part B 用「循環賽排程」把 13 個條件的 78 組配對切成 13 卷（round）：
 *   第 r 卷（r = 0..12）= { (r+k, r−k) mod 13 | k = 1..6 }
 *   → 每卷 6 組、12 個條件各出現 1 次（條件 r 輪空）；13 卷合起來 78 組剛好各一次。
 * Part A 每人評 7 個條件：第 r 卷 = 條件 r, r+1, …, r+6（mod 13）
 *   → 13 卷合起來每個條件剛好被評 7 次，各條件樣本數一致。
 * 卷別：網址 ?b=1..13 指定，否則隨機。
 * ========================================================================== */
(function (root) {
  'use strict';

  const mod = (a, n) => ((a % n) + n) % n;

  /** 第 b 卷（1-based）的 Part B 配對 */
  function roundPairs(b, codes) {
    const n = codes.length, r = b - 1, half = (n - 1) / 2;
    const out = [];
    for (let k = 1; k <= half; k++) out.push([codes[mod(r + k, n)], codes[mod(r - k, n)]]);
    return out;
  }

  /** 第 b 卷（1-based）的 Part A 條件 */
  function roundMos(b, codes, perPerson) {
    const n = codes.length, r = b - 1;
    const k = Math.min(perPerson || n, n);
    const out = [];
    for (let j = 0; j < k; j++) out.push(codes[mod(r + j, n)]);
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

  /** Part A：給定條件隨機排序；可選 1 題重複題（與第一次至少隔 minGap 題） */
  function buildMosTrials(list, withRepeat, minGap) {
    const order = shuffle(list).map((code) => ({ code, repeat: false }));
    if (!withRepeat) return order;
    const firstIdx = randInt(order.length);
    const code = order[firstIdx].code;
    const candidates = [];
    for (let p = 0; p <= order.length; p++) {
      const firstAfter = p <= firstIdx ? firstIdx + 1 : firstIdx;
      if (Math.abs(p - firstAfter) > minGap) candidates.push(p);
    }
    const p = candidates.length ? candidates[randInt(candidates.length)] : order.length;
    order.splice(p, 0, { code, repeat: true });
    return order;
  }

  /** Part B：卷內配對隨機順序、X/Y 左右隨機；可選 1 題注意力題（X、Y 同一檔，不放第 1 題） */
  function buildPairTrials(pairs, codes, withAttention) {
    const out = shuffle(pairs).map(([a, b]) =>
      randInt(2) ? { x: a, y: b, attention: false } : { x: b, y: a, attention: false });
    if (withAttention) {
      const c = codes[randInt(codes.length)];
      out.splice(1 + randInt(out.length), 0, { x: c, y: c, attention: true });
    }
    return out;
  }

  /** 檢查分卷性質（test-design.html 用） */
  function verify(codes, nBlocks, mosPerPerson) {
    const n = codes.length;
    const key = (a, b) => [a, b].sort().join('|');
    const seen = new Map();
    const mosCount = Object.fromEntries(codes.map((c) => [c, 0]));
    const results = [];
    const blocks = [];
    for (let b = 1; b <= nBlocks; b++) {
      const pairs = roundPairs(b, codes);
      const mos = roundMos(b, codes, mosPerPerson);
      blocks.push({ pairs, mos });
      const cnt = {};
      pairs.forEach(([x, y]) => {
        cnt[x] = (cnt[x] || 0) + 1; cnt[y] = (cnt[y] || 0) + 1;
        seen.set(key(x, y), (seen.get(key(x, y)) || 0) + 1);
      });
      mos.forEach((c) => { mosCount[c]++; });
      results.push({ name: `第 ${b} 卷：${(n - 1) / 2} 組、${n - 1} 個條件各 1 次、無自己配自己`,
        ok: pairs.length === (n - 1) / 2 && Object.keys(cnt).length === n - 1 &&
            Object.values(cnt).every((v) => v === 1) && pairs.every(([x, y]) => x !== y) });
      results.push({ name: `第 ${b} 卷：Part A ${mos.length} 個條件不重複`, ok: new Set(mos).size === mos.length });
    }
    const nAll = (n * (n - 1)) / 2;
    results.push({ name: `13 卷合起來：全部 ${nAll} 組都出現`, ok: seen.size === nAll });
    results.push({ name: '13 卷合起來：沒有任何一組重複', ok: [...seen.values()].every((v) => v === 1) });
    results.push({ name: `13 卷合起來：Part A 每個條件被評次數相同（${mosPerPerson} 次）`,
      ok: Object.values(mosCount).every((v) => v === mosPerPerson) });
    return { blocks, results, ok: results.every((r) => r.ok) };
  }

  root.Design = { roundPairs, roundMos, shuffle, randInt, pickBlock, buildMosTrials, buildPairTrials, verify };
})(typeof window !== 'undefined' ? window : globalThis);
