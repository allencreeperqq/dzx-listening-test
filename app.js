/* ==========================================================================
 * 〈大醉俠〉AI 歌聲聽測｜流程、狀態、播放、送出
 * 步驟：0 說明與同意 → 1 耳機檢查 → 2 前測 → 3 Part A → 4 Part B → 5 後測 → 6 送出／感謝
 * 前端只知道音檔代碼，解盲在分析端做。
 * ========================================================================== */
(function () {
  'use strict';
  const C = window.CONFIG;
  const D = window.Design;
  const T = C.TEXT;
  const app = document.getElementById('app');
  const params = new URLSearchParams(location.search);
  const DEBUG = params.get('debug') === '1';
  const PILOT = params.get('pilot') === '1';
  const STEPS = ['說明', '耳機', '前測', 'Part A', 'Part B', '後測', '送出'];

  /* ------------------------------------------------------------ 小工具 */
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const src = (code) => C.AUDIO_DIR + code + C.AUDIO_EXT;

  function isoLocal(d = new Date()) {
    const pad = (n) => String(Math.floor(Math.abs(n))).padStart(2, '0');
    const off = -d.getTimezoneOffset();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
      `${off >= 0 ? '+' : '-'}${pad(off / 60)}:${pad(off % 60)}`;
  }
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 無痕模式等 */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };

  /* ------------------------------------------------------------ 狀態 */
  let S = store.get(C.STORAGE_KEY);
  let skipListen = false; // debug 用

  function newState() {
    const { block, assigned } = D.pickBlock(location.search, C.N_BLOCKS);
    const hpTrials = [];
    for (let i = 0; i < C.HEADPHONE.trials; i++) {
      hpTrials.push({ order: D.shuffle(['normal', 'quiet', 'anti']), answer: null, correct: null, plays: 0 });
    }
    return {
      pid: uuid(),
      version: C.VERSION + (PILOT ? '-pilot' : ''),
      design: { n_blocks: C.N_BLOCKS, mos_per_person: C.MOS_PER_PERSON, ref_every_trial: C.REF_EVERY_TRIAL },
      block, block_assigned: assigned,
      started_at: null,
      step: 0,
      step_times: {},
      prior_completion: !!store.get(C.DONE_KEY),
      hp: { calibrated: false, idx: 0, trials: hpTrials },
      pre: {},
      mos: { idx: 0, trials: D.buildMosTrials(D.roundMos(block, C.CODES, C.MOS_PER_PERSON), C.MOS_REPEAT, C.REPEAT_MIN_GAP).map((t) => ({ ...t, score: null, plays: 0, heard: false })) },
      pairs: {
        idx: 0,
        ref_heard: false,
        trials: D.buildPairTrials(D.roundPairs(block, C.CODES), C.CODES, C.ATTENTION_TRIAL).map((t) => ({
          ...t, answer: null, plays_ref: 0, plays_x: 0, plays_y: 0, heard_ref: false, heard_x: false, heard_y: false })),
      },
      post: {},
      open: {},
      finished_at: null,
      submit: { status: null, tries: 0 },
    };
  }
  function save() { store.set(C.STORAGE_KEY, S); }

  function goStep(n) {
    AudioMgr.stop();
    HP.stopAll();
    S.step = n;
    if (!S.step_times['s' + n]) S.step_times['s' + n] = isoLocal();
    save();
    render();
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------ 音檔播放（一次只播一個、不可拖曳） */
  const AudioMgr = (() => {
    const el = new Audio();
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    const urls = {};        // 原始路徑 → blob URL
    let cur = null;         // { src, cb, listened, lastT }
    let raf = 0;

    // 鎖定畫面／耳機按鍵不得拖曳進度
    if ('mediaSession' in navigator) {
      ['seekto', 'seekforward', 'seekbackward', 'previoustrack', 'nexttrack'].forEach((a) => {
        try { navigator.mediaSession.setActionHandler(a, () => {}); } catch (e) { /* 不支援 */ }
      });
    }

    // 「聽了多久」用 timeupdate 累計（背景分頁也會觸發），進度條用 rAF 畫
    function accumulate() {
      if (!cur) return;
      const t = el.currentTime;
      const dt = t - cur.lastT;
      if (dt > 0 && dt < 1.5) cur.listened += dt;   // 只累計連續播放的時間，跳躍不算
      cur.lastT = t;
    }
    el.addEventListener('timeupdate', accumulate);
    function tick() {
      if (!cur) return;
      const dur = el.duration || 1;
      cur.cb.onProgress && cur.cb.onProgress(Math.min(1, el.currentTime / dur));
      raf = requestAnimationFrame(tick);
    }
    el.addEventListener('ended', () => {
      accumulate();
      if (!cur) return;
      cancelAnimationFrame(raf);
      const done = cur;
      cur = null;
      const full = done.listened >= (el.duration || 0) * 0.9;
      done.cb.onProgress && done.cb.onProgress(1);
      done.cb.onEnd && done.cb.onEnd(full);
    });
    el.addEventListener('error', () => {
      if (!cur) return;
      const done = cur; cur = null;
      cancelAnimationFrame(raf);
      done.cb.onError && done.cb.onError();
    });

    function stop() {
      if (!cur) return;
      const done = cur; cur = null;
      cancelAnimationFrame(raf);
      el.pause();
      done.cb.onStop && done.cb.onStop();
    }
    function play(path, cb) {
      stop();
      cur = { src: path, cb, listened: 0, lastT: 0 };
      el.src = urls[path] || path;
      el.currentTime = 0;
      const p = el.play();
      if (p && p.catch) p.catch(() => { if (cur && cur.src === path) { const d = cur; cur = null; d.cb.onError && d.cb.onError(); } });
      cb.onStart && cb.onStart();
      raf = requestAnimationFrame(tick);
    }
    function isPlaying(path) { return !!cur && cur.src === path; }

    /** 預先下載成 blob，播放時不會卡頓（iOS 也能預載） */
    async function preload(paths, onProgress) {
      const todo = paths.filter((p) => !urls[p]);
      let n = paths.length - todo.length;
      onProgress(n, paths.length);
      const failed = [];
      await Promise.all(todo.map(async (p) => {
        try {
          const r = await fetch(p, { cache: 'force-cache' });
          if (!r.ok) throw new Error(r.status);
          urls[p] = URL.createObjectURL(await r.blob());
        } catch (e) {
          if (location.protocol === 'file:') urls[p] = p; else failed.push(p);
        }
        onProgress(++n, paths.length);
      }));
      return failed;
    }
    return { play, stop, isPlaying, preload, el };
  })();

  /** 建立播放器 HTML */
  function playerHTML(key, label) {
    return `<div class="player" data-key="${key}">
      <button type="button" class="play-btn" aria-label="播放 ${esc(label)}"><span class="icon" aria-hidden="true">▶</span><span class="lbl">${esc(label)}</span></button>
      <div class="bar" aria-hidden="true"><div class="fill"></div></div>
      <span class="status" role="status"></span>
    </div>`;
  }
  /**
   * 綁定播放器
   * opts: { path, heard(), locked(), onPlay(), onHeard() }
   */
  function bindPlayer(el, opts) {
    const btn = $('.play-btn', el);
    const fill = $('.fill', el);
    const status = $('.status', el);
    const icon = $('.icon', el);
    function paint() {
      const playing = AudioMgr.isPlaying(opts.path);
      const locked = opts.locked ? opts.locked() : false;
      el.classList.toggle('playing', playing);
      el.classList.toggle('heard', opts.heard());
      el.classList.toggle('locked', locked);
      btn.disabled = locked;
      icon.textContent = playing ? '■' : '▶';
      if (!playing) status.textContent = opts.heard() ? '✓' : '';
    }
    btn.addEventListener('click', () => {
      if (AudioMgr.isPlaying(opts.path)) { AudioMgr.stop(); return; }
      opts.onPlay && opts.onPlay();
      AudioMgr.play(opts.path, {
        onStart: () => { status.textContent = ''; repaintAll(); },
        onProgress: (f) => { fill.style.width = (f * 100).toFixed(1) + '%'; },
        onStop: () => { fill.style.width = '0%'; repaintAll(); },
        onEnd: (full) => {
          if (full || skipListen) opts.onHeard();
          setTimeout(() => { fill.style.width = '0%'; }, 400);
          repaintAll();
        },
        onError: () => { status.textContent = '⚠'; status.title = '音檔無法播放'; repaintAll(); },
      });
    });
    el._paint = paint;
    paint();
  }
  let repaintHook = null;
  function repaintAll() {
    $$('.player', app).forEach((p) => p._paint && p._paint());
    repaintHook && repaintHook();
  }

  /* ------------------------------------------------------------ 耳機檢查（Web Audio） */
  const HP = (() => {
    const H = C.HEADPHONE;
    let ctx = null, bufs = null, noiseSrc = null, toneSrcs = [];
    function getCtx() {
      if (!ctx) {
        try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* iOS 16.4+ 才有 */ }
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function makeBuffers() {
      const c = getCtx();
      const sr = c.sampleRate, len = Math.round(H.toneSec * sr), ramp = Math.round(H.rampSec * sr);
      const mk = (gain, anti) => {
        const b = c.createBuffer(2, len, sr);
        const L = b.getChannelData(0), R = b.getChannelData(1);
        for (let i = 0; i < len; i++) {
          let env = 1;
          if (i < ramp) env = 0.5 - 0.5 * Math.cos(Math.PI * i / ramp);
          else if (i > len - ramp) env = 0.5 - 0.5 * Math.cos(Math.PI * (len - i) / ramp);
          const s = Math.sin(2 * Math.PI * H.freq * i / sr) * env * gain;
          L[i] = s; R[i] = anti ? -s : s;
        }
        return b;
      };
      bufs = {
        normal: mk(H.baseGain, false),
        quiet: mk(H.baseGain * Math.pow(10, H.quietDb / 20), false),
        anti: mk(H.baseGain, true),
      };
    }
    function playTrial(order, onTone, onDone) {
      const c = getCtx();
      if (!bufs) makeBuffers();
      stopAll();
      const t0 = c.currentTime + 0.3;
      const step = H.toneSec + H.gapSec;
      order.forEach((type, i) => {
        const s = c.createBufferSource();
        s.buffer = bufs[type];
        s.connect(c.destination);
        s.start(t0 + i * step);
        toneSrcs.push(s);
        setTimeout(() => onTone(i), (0.3 + i * step) * 1000);
        setTimeout(() => onTone(-1), (0.3 + i * step + H.toneSec) * 1000);
      });
      setTimeout(onDone, (0.3 + 3 * step) * 1000);
    }
    function toggleNoise() {
      const c = getCtx();
      if (noiseSrc) { noiseSrc.stop(); noiseSrc = null; return false; }
      const len = c.sampleRate * 2;
      const b = c.createBuffer(2, len, c.sampleRate);
      // 粉紅雜訊（Paul Kellet 近似），RMS 約與測驗音相當
      for (let ch = 0; ch < 2; ch++) {
        const d = b.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913;
          d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.05 * (H.baseGain / 0.15);
        }
      }
      noiseSrc = c.createBufferSource();
      noiseSrc.buffer = b; noiseSrc.loop = true;
      noiseSrc.connect(c.destination);
      noiseSrc.start();
      return true;
    }
    function stopAll() {
      if (noiseSrc) { try { noiseSrc.stop(); } catch (e) { /* */ } noiseSrc = null; }
      toneSrcs.forEach((s) => { try { s.stop(); } catch (e) { /* */ } });
      toneSrcs = [];
    }
    return { playTrial, toggleNoise, stopAll, getCtx };
  })();

  /* ------------------------------------------------------------ 表單元件 */
  function radios(name, options, selected, { cls = '', disabled = false } = {}) {
    return `<div class="choices ${cls}" role="radiogroup">` + options.map((o) => {
      const v = String(o.value);
      return `<label class="chip"><input type="radio" name="${name}" value="${esc(v)}"${String(selected) === v ? ' checked' : ''}${disabled ? ' disabled' : ''}><span>${o.html || esc(o.label)}</span></label>`;
    }).join('') + '</div>';
  }
  function likertOptions(labels) {
    return labels.map((l, i) => ({ value: i + 1, html: `<b>${i + 1}</b>${esc(l)}` }));
  }
  function questionSet(list, answers, prefix) {
    return list.map((q) => `<fieldset class="q" data-id="${q.id}"><legend>${esc(q.q)}</legend>` +
      (q.opts ? radios(prefix + q.id, q.opts.map((o) => ({ value: o, label: o })), answers[q.id])
        : radios(prefix + q.id, likertOptions(C.LIKERT), answers[q.id], { cls: 'scale' })) +
      '</fieldset>').join('');
  }
  /** 讀取並檢查問卷；回傳是否全部作答 */
  function collect(list, target, prefix, numeric) {
    let firstMissing = null;
    list.forEach((q) => {
      const el = $(`input[name="${prefix + q.id}"]:checked`, app);
      const fs = $(`fieldset[data-id="${q.id}"]`, app);
      if (el) { target[q.id] = numeric && !q.opts ? Number(el.value) : el.value; fs.classList.remove('missing'); }
      else { fs.classList.add('missing'); firstMissing = firstMissing || fs; }
    });
    save();
    if (firstMissing) { firstMissing.scrollIntoView({ behavior: 'smooth', block: 'center' }); return false; }
    return true;
  }

  /* ------------------------------------------------------------ 畫面 */
  function renderStepper() {
    const ol = document.getElementById('stepper');
    ol.innerHTML = STEPS.map((s, i) =>
      `<li class="${i < S.step ? 'done' : i === S.step ? 'now' : ''}" title="${s}"${i === S.step ? ' aria-current="step"' : ''}><span class="sr-only" hidden>${s}</span></li>`).join('');
  }

  function render() {
    repaintHook = null;
    document.title = T.title;
    $('#site-title').textContent = T.title;
    renderStepper();
    [viewConsent, viewHeadphone, viewPre, viewMos, viewPairs, viewPost, viewSubmit][S.step]();
    if (DEBUG) renderDebug();
  }

  /* Step 0 說明與同意 */
  function viewConsent() {
    app.innerHTML = `<section class="card">
      <h2>${esc(T.title)}</h2>
      <p class="muted">${esc(T.subtitle)}</p>
      ${T.consentHtml}
      <label class="check"><input type="checkbox" id="agree"> <span>${esc(T.consentCheck)}</span></label>
      <div class="actions"><button class="primary" id="go" disabled>${esc(T.start)}</button></div>
    </section>`;
    const agree = $('#agree'), go = $('#go');
    agree.addEventListener('change', () => { go.disabled = !agree.checked; });
    go.addEventListener('click', () => {
      S.consent = true;
      S.started_at = S.started_at || isoLocal();
      goStep(1);
    });
  }

  /* Step 1 耳機檢查 */
  function viewHeadphone() {
    const hp = S.hp;
    if (!hp.calibrated) {
      app.innerHTML = `<section class="card">
        <h2>${esc(T.calibTitle)}</h2>${T.calibHtml}
        <p class="hint">iPhone 使用者：請確認側邊的<strong>靜音開關已關閉</strong>，否則可能聽不到聲音。</p>
        <div class="actions">
          <button id="noise" type="button">▶ 播放校準音</button>
          <button class="primary" id="ok" disabled>音量已調好，開始耳機檢查</button>
        </div></section>`;
      const noise = $('#noise'), ok = $('#ok');
      noise.addEventListener('click', () => {
        const on = HP.toggleNoise();
        noise.textContent = on ? '■ 停止校準音' : '▶ 播放校準音';
        ok.disabled = false;
      });
      ok.addEventListener('click', () => { HP.stopAll(); hp.calibrated = true; save(); render(); });
      return;
    }
    if (hp.idx >= hp.trials.length) { goStep(2); return; }
    const tr = hp.trials[hp.idx];
    const limit = C.HEADPHONE.playsPerTrial;            // 0 = 不限次數
    const canPlay = () => !limit || tr.plays < limit;
    const playLabel = () => (tr.plays ? '↻ 再播一次' : '▶ 播放三個聲音');
    app.innerHTML = `<section class="card">
      <h2>${esc(T.hpTitle)}</h2>
      <div class="progress-text">第 ${hp.idx + 1} / ${hp.trials.length} 題</div>
      ${hp.idx === 0 ? T.hpHtml : ''}
      <button id="play" type="button" ${canPlay() ? '' : 'disabled'}>${playLabel()}</button>
      <div class="tones" aria-hidden="true"><div class="tone">1</div><div class="tone">2</div><div class="tone">3</div></div>
      <fieldset class="q"><legend>最小聲的是第幾個？</legend>
        ${radios('hp', [1, 2, 3].map((n) => ({ value: n, label: `第 ${n} 個` })), tr.answer, { cls: 'three', disabled: !tr.plays && !skipListen })}
      </fieldset>
      <p class="hint">${esc(T.hpReplayHint)}</p>
      <div class="actions"><button class="primary" id="next" ${tr.answer ? '' : 'disabled'}>${esc(T.next)}</button></div>
    </section>`;
    const tones = $$('.tone', app);
    const play = $('#play'), next = $('#next');
    const enableAnswers = () => $$('input[name="hp"]', app).forEach((i) => { i.disabled = false; });
    play.addEventListener('click', () => {
      play.disabled = true;
      tr.plays++; save();
      HP.playTrial(tr.order, (i) => tones.forEach((t, k) => t.classList.toggle('on', k === i)), () => {
        enableAnswers();
        play.textContent = playLabel();
        play.disabled = !canPlay();
      });
    });
    $$('input[name="hp"]', app).forEach((i) => i.addEventListener('change', () => {
      tr.answer = Number(i.value);
      tr.correct = tr.order[tr.answer - 1] === 'quiet';
      save();
      next.disabled = false;
    }));
    next.addEventListener('click', () => { HP.stopAll(); hp.idx++; save(); render(); });
  }

  /* Step 2 前測 */
  function viewPre() {
    app.innerHTML = `<section class="card">
      <h2>${esc(T.preTitle)}</h2>
      ${questionSet(C.PRE_QUESTIONS, S.pre, 'pre_')}
      <h3>${esc(T.attitudeIntro)}</h3>
      ${questionSet(C.ATTITUDE, S.pre, 'pre_')}
      <div class="actions"><button class="primary" id="go">${esc(T.continue)}</button></div>
    </section>`;
    const attIds = new Set(C.ATTITUDE.map((q) => q.id));
    $$('input', app).forEach((i) => i.addEventListener('change', () => {
      const id = i.name.slice(4);
      S.pre[id] = attIds.has(id) ? Number(i.value) : i.value;
      i.closest('fieldset').classList.remove('missing');
      save();
    }));
    $('#go').addEventListener('click', () => {
      if (collect(C.PRE_QUESTIONS.concat(C.ATTITUDE), S.pre, 'pre_', true)) goStep(3);
    });
  }

  /* 預載音檔（進入 Part A / Part B 時） */
  function withPreload(paths, then) {
    app.innerHTML = `<section class="card loading-box"><div class="spinner"></div><p>音檔載入中… <span id="pl">0</span> / ${paths.length}</p></section>`;
    AudioMgr.preload(paths, (n) => { const el = $('#pl'); if (el) el.textContent = n; }).then((failed) => {
      if (failed.length) {
        app.innerHTML = `<section class="card"><h2>音檔載入失敗</h2>
          <p>有 ${failed.length} 個音檔無法下載，請確認網路連線後重試。</p>
          <div class="actions"><button class="primary" id="retry">重新載入</button></div></section>`;
        $('#retry').addEventListener('click', () => withPreload(paths, then));
        if (DEBUG) app.insertAdjacentHTML('beforeend', `<pre class="small">${esc(failed.join('\n'))}</pre>`);
        return;
      }
      then();
    });
  }

  /* Step 3 Part A 自然度 */
  function viewMos() {
    withPreload([...new Set(S.mos.trials.map((t) => src(t.code)))], viewMosTrial);
  }
  function viewMosTrial() {
    const M = S.mos;
    if (M.idx >= M.trials.length) { goStep(4); return; }
    const tr = M.trials[M.idx];
    const canRate = () => tr.heard || !C.REQUIRE_FULL_LISTEN || skipListen;
    app.innerHTML = `<section class="card">
      <h2>${esc(T.mosTitle)}</h2>
      <div class="progress-text">第 ${M.idx + 1} / ${M.trials.length} 段</div>
      ${playerHTML('s', '播放')}
      <fieldset class="q" style="margin-top:12px"><legend>${esc(T.mosQuestion)}<br><span class="muted small" style="font-weight:400">${esc(T.mosHint)}</span></legend>
        ${radios('mos', likertOptions(C.MOS_LABELS), tr.score, { cls: 'scale', disabled: !canRate() })}
      </fieldset>
      <p class="hint" id="lh">${canRate() ? '' : esc(T.listenFirst)}</p>
      <div class="actions"><button class="primary" id="next" disabled>${esc(T.next)}</button></div>
    </section>`;
    const next = $('#next');
    bindPlayer($('.player', app), {
      path: src(tr.code),
      heard: () => tr.heard,
      onPlay: () => { tr.plays++; save(); },
      onHeard: () => { tr.heard = true; save(); },
    });
    repaintHook = () => {
      $$('input[name="mos"]', app).forEach((i) => { i.disabled = !canRate(); });
      $('#lh').textContent = canRate() ? '' : T.listenFirst;
      next.disabled = !(canRate() && tr.score);
    };
    $$('input[name="mos"]', app).forEach((i) => i.addEventListener('change', () => {
      tr.score = Number(i.value); save(); repaintHook();
    }));
    repaintHook();
    next.addEventListener('click', () => {
      AudioMgr.stop(); M.idx++; save(); viewMosTrial(); window.scrollTo(0, 0);
    });
  }

  /* Step 4 Part B 相似度比對 */
  function viewPairs() {
    const paths = new Set([C.REFERENCE.src]);
    S.pairs.trials.forEach((t) => { paths.add(src(t.x)); paths.add(src(t.y)); });
    withPreload([...paths], viewPairTrial);
  }
  function viewPairTrial() {
    const P = S.pairs;
    if (P.idx >= P.trials.length) { goStep(5); return; }
    const tr = P.trials[P.idx];
    const free = !C.REQUIRE_FULL_LISTEN || skipListen;
    const refOk = () => tr.heard_ref || (!C.REF_EVERY_TRIAL && P.ref_heard);
    const canAnswer = () => free || (refOk() && tr.heard_x && tr.heard_y);
    app.innerHTML = `
      <section class="card ref-card">
        <h3>${esc(C.REFERENCE.label)}</h3>
        ${playerHTML('ref', '參考音')}
      </section>
      <section class="card">
        <h2>${esc(T.pairTitle)}</h2>
        <div class="progress-text">第 ${P.idx + 1} / ${P.trials.length} 題</div>
        ${P.idx === 0 ? `<p>${T.pairIntro}</p>` : ''}
        <div class="pair-row"><span class="tag">X</span>${playerHTML('x', '播放 X')}</div>
        <div class="pair-row"><span class="tag">Y</span>${playerHTML('y', '播放 Y')}</div>
        <fieldset class="q" style="margin-top:12px"><legend>${esc(T.pairQuestion)}</legend>
          ${radios('pair', C.PAIR_OPTIONS, tr.answer, { cls: 'three', disabled: !canAnswer() })}
        </fieldset>
        <p class="hint" id="lh"></p>
        <div class="actions"><button class="primary" id="next" disabled>${esc(T.next)}</button></div>
      </section>`;
    const next = $('#next');
    bindPlayer($('.player[data-key="ref"]', app), {
      path: C.REFERENCE.src, heard: refOk,
      onPlay: () => { tr.plays_ref++; save(); }, onHeard: () => { tr.heard_ref = true; P.ref_heard = true; save(); },
    });
    bindPlayer($('.player[data-key="x"]', app), {
      path: src(tr.x), heard: () => tr.heard_x, locked: () => !free && !refOk(),
      onPlay: () => { tr.plays_x++; save(); }, onHeard: () => { tr.heard_x = true; save(); },
    });
    bindPlayer($('.player[data-key="y"]', app), {
      path: src(tr.y), heard: () => tr.heard_y, locked: () => !free && !tr.heard_x,
      onPlay: () => { tr.plays_y++; save(); }, onHeard: () => { tr.heard_y = true; save(); },
    });
    repaintHook = () => {
      $$('input[name="pair"]', app).forEach((i) => { i.disabled = !canAnswer(); });
      const lh = $('#lh');
      lh.textContent = canAnswer() ? '' : !refOk() ? '請先完整聽完參考音' : !tr.heard_x ? '請完整聽完 X' : '請完整聽完 Y';
      next.disabled = !(canAnswer() && tr.answer);
    };
    $$('input[name="pair"]', app).forEach((i) => i.addEventListener('change', () => {
      tr.answer = i.value; save(); repaintHook();
    }));
    repaintAll();
    next.addEventListener('click', () => {
      AudioMgr.stop(); P.idx++; save(); viewPairTrial(); window.scrollTo(0, 0);
    });
  }

  /* Step 5 後測 */
  function viewPost() {
    app.innerHTML = `<section class="card">
      <h2>${esc(T.postTitle)}</h2>
      <p>${T.postIntro}</p>
      ${questionSet(C.ATTITUDE, S.post, 'post_')}
      ${C.OPEN_QUESTIONS.map((q) => `<div class="q" style="margin-bottom:18px"><label for="open_${q.id}"><strong>${esc(q.q)}</strong> <span class="muted small">（選填）</span></label>
        <textarea id="open_${q.id}" maxlength="2000">${esc(S.open[q.id] || '')}</textarea></div>`).join('')}
      <div class="actions"><button class="primary" id="go">${esc(T.submit)}</button></div>
    </section>`;
    $$('input', app).forEach((i) => i.addEventListener('change', () => {
      S.post[i.name.slice(5)] = Number(i.value); i.closest('fieldset').classList.remove('missing'); save();
    }));
    $$('textarea', app).forEach((t) => t.addEventListener('input', () => { S.open[t.id.slice(5)] = t.value; save(); }));
    $('#go').addEventListener('click', () => {
      if (!collect(C.ATTITUDE, S.post, 'post_', true)) return;
      S.finished_at = isoLocal();
      S.submit = { status: 'pending', tries: 0 };
      goStep(6);
      doSubmit();
    });
  }

  /* ------------------------------------------------------------ 資料組裝與送出 */
  function buildPayload() {
    const hpCorrect = S.hp.trials.filter((t) => t.correct).length;
    const mosMain = S.mos.trials.filter((t) => !t.repeat);
    const rep = S.mos.trials.find((t) => t.repeat);
    const repFirst = rep && mosMain.find((t) => t.code === rep.code);
    const pairsMain = [], att = [];
    S.pairs.trials.forEach((t, i) => {
      const row = { x: t.x, y: t.y, answer: t.answer, order: i + 1, plays_ref: t.plays_ref, plays_x: t.plays_x, plays_y: t.plays_y };
      (t.attention ? att : pairsMain).push(row);
    });
    const t0 = new Date(S.started_at), t1 = new Date(S.finished_at);
    return {
      pid: S.pid,
      version: S.version,
      block: S.block,
      block_assigned: S.block_assigned,
      started_at: S.started_at,
      finished_at: S.finished_at,
      duration_sec: Math.round((t1 - t0) / 1000),
      ua_mobile: (navigator.userAgentData && navigator.userAgentData.mobile) || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent),
      stimulus_set: C.STIMULUS_SET,
      design: S.design,  // 建立進度當時的設計參數
      reference: C.REFERENCE.kind,
      prior_completion: S.prior_completion,
      step_times: S.step_times,
      pre: S.pre,
      headphone: {
        correct: hpCorrect, total: S.hp.trials.length, pass: hpCorrect >= C.HEADPHONE.passMin,
        trials: S.hp.trials.map((t) => ({ order: t.order.join(','), answer: t.answer, correct: t.correct, plays: t.plays })),
      },
      mos: mosMain.map((t) => ({ code: t.code, score: t.score, order: S.mos.trials.indexOf(t) + 1, plays: t.plays })),
      mos_repeat: rep ? (() => {
        // first／second 依實際播放先後；repeat_first = 重複題是否先出現
        const [a, b] = S.mos.trials.indexOf(rep) < S.mos.trials.indexOf(repFirst) ? [rep, repFirst] : [repFirst, rep];
        return {
          code: rep.code, first: a.score, second: b.score,
          order_first: S.mos.trials.indexOf(a) + 1, order_second: S.mos.trials.indexOf(b) + 1,
          flag: Math.abs(a.score - b.score) >= 3,
        };
      })() : null,
      pairs: pairsMain,
      attention: att.length ? { pass: att.every((a) => a.answer === 'same'), trials: att } : null,
      post: S.post,
      open: S.open,
    };
  }

  async function doSubmit() {
    const data = buildPayload();
    S.submit.tries++;
    S.submit.status = 'pending';
    save();
    viewSubmit();
    let ok = false;
    if (C.ENDPOINT) {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), C.SUBMIT_TIMEOUT_MS);
      try {
        await fetch(C.ENDPOINT, {
          method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify(data), signal: ctl.signal,
        });
        ok = true; // no-cors 讀不到回應；請求有送出即視為成功，請以試算表確認
      } catch (e) {
        ok = false;
      } finally { clearTimeout(timer); }
    }
    if (ok) {
      store.set(C.DONE_KEY, { pid: S.pid, at: isoLocal() });
      S.submit.status = 'ok';
      store.del(C.STORAGE_KEY); // 送出後清除進度
    } else {
      S.submit.status = 'fail';
      save(); // 失敗時保留在 localStorage，不會遺失
    }
    if (S.step === 6) viewSubmit();
  }

  /* Step 6 送出／感謝 */
  function viewSubmit() {
    const st = S.submit.status;
    if (st === 'pending') {
      app.innerHTML = `<section class="card loading-box"><div class="spinner"></div><p>${esc(T.submitting)}</p></section>`;
    } else if (st === 'ok') {
      app.innerHTML = `<section class="card center"><h2>${esc(T.thanksTitle)}</h2>${T.thanksHtml}</section>`;
    } else if (st === 'fail') {
      const json = JSON.stringify(buildPayload());
      app.innerHTML = `<section class="card fallback">
        <h2>${esc(T.failTitle)}</h2>${T.failHtml}
        <div class="actions">
          <button class="primary" id="retry">再試一次</button>
          <button id="copy">複製作答資料</button>
        </div>
        <label for="raw" class="small muted" style="display:block;margin-top:14px">作答資料</label>
        <textarea id="raw" readonly>${esc(json)}</textarea>
      </section>`;
      $('#retry').addEventListener('click', doSubmit);
      $('#copy').addEventListener('click', async (e) => {
        const ta = $('#raw');
        try { await navigator.clipboard.writeText(ta.value); }
        catch (err) { ta.focus(); ta.select(); document.execCommand && document.execCommand('copy'); }
        e.target.textContent = '已複製 ✓';
      });
    } else {
      // 重新整理時停在送出步驟但還沒送 → 直接送
      S.submit = { status: 'pending', tries: 0 };
      doSubmit();
    }
  }

  /* ------------------------------------------------------------ debug 模式（?debug=1） */
  function renderDebug() {
    document.body.classList.add('debug');
    let bar = $('.debug-bar');
    if (!bar) { bar = document.createElement('div'); bar.className = 'debug-bar'; document.body.appendChild(bar); }
    bar.innerHTML = `<b>DEBUG</b> 卷 ${S.block} | ` +
      STEPS.map((s, i) => `<button data-step="${i}"${i === S.step ? ' style="background:#8c2f1d"' : ''}>${i} ${s}</button>`).join('') +
      ` <label><input type="checkbox" id="dbg-skip"${skipListen ? ' checked' : ''}> 略過聆聽限制</label>` +
      ' <button id="dbg-dump">印出資料</button> <button id="dbg-reset">清除進度</button>';
    $$('button[data-step]', bar).forEach((b) => b.addEventListener('click', () => {
      const n = Number(b.dataset.step);
      if (!S.started_at) S.started_at = isoLocal();
      if (n === 6) { S.finished_at = isoLocal(); S.submit = { status: null, tries: 0 }; }
      goStep(n);
    }));
    $('#dbg-skip', bar).addEventListener('change', (e) => { skipListen = e.target.checked; render(); });
    $('#dbg-dump', bar).addEventListener('click', () => { console.log(buildPayload()); console.log(S); alert('已輸出到 console'); });
    $('#dbg-reset', bar).addEventListener('click', () => { store.del(C.STORAGE_KEY); store.del(C.DONE_KEY); location.reload(); });
  }

  /* ------------------------------------------------------------ 啟動 */
  // 網站改版後，舊版本存下的未完成進度（題數、設計不同）直接作廢，從新版本重新開始；
  // 但已作答完、只是送出失敗的舊資料保留，讓受試者仍能重送。
  if (S && S.pid && String(S.version).split('-')[0] !== C.VERSION && S.step < 6) S = null;
  // QR code 指定的卷別優先：若舊進度還沒按「開始」，就以網址的 ?b= 重新建立
  if (S && S.pid && !S.consent && /[?&]b=\d/.test(location.search)) {
    const want = D.pickBlock(location.search, C.N_BLOCKS);
    if (want.assigned === 'url' && (want.block !== S.block || S.block_assigned !== 'url')) S = null;
  }
  if (!S || !S.pid) {
    if (store.get(C.DONE_KEY) && !DEBUG) {
      app.innerHTML = `<section class="card center"><h2>${esc(T.thanksTitle)}</h2><p>${esc(T.alreadyDone)}</p></section>`;
      document.getElementById('stepper').innerHTML = '';
      return;
    }
    S = newState();
    S.step_times.s0 = isoLocal();
    save();
  }
  if (S.step === 6 && S.submit && S.submit.status === 'pending') S.submit.status = null; // 上次送出中被中斷 → 重送
  render();
})();
