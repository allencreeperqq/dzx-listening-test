/* ==========================================================================
 * 〈大醉俠〉AI 歌聲線上聽測｜所有可調參數集中在這裡
 * 改這個檔案就好，不需要動 app.js。
 * ⚠ 這個檔案會公開在網站上：不可寫入任何「代碼 → 系統名稱」的對照。
 * ========================================================================== */
window.CONFIG = {
  /* 版本：正式施測用 '1.0'；網址加 ?pilot=1 會自動改成 '1.0-pilot'（試測資料） */
  VERSION: '1.2',

  /* 後端：Google Apps Script 網頁應用程式網址（第 13 節）。留空 = 直接顯示備援畫面 */
  ENDPOINT: 'https://script.google.com/macros/s/AKfycbxrnPKyOkADpRuyN-YbY1DaxU-iKiRUFu_8kubx3munCBH35JWpu0DvCvYN2-3oHYUBVg/exec',
  SUBMIT_TIMEOUT_MS: 10000,

  /* 刺激音檔 —— 順序固定（design.js 的分卷依此順序編號 0..12），依代碼數字排序，與條件無關 */
  AUDIO_DIR: 'audio/',
  AUDIO_EXT: '.mp3',
  CODES: ['k213', 'k225', 'k342', 'k382', 'k404', 'k489', 'k499',
          'k500', 'k546', 'k653', 'k758', 'k813', 'k986'],

  /* 待確認事項（第 3 節）—— 先用預設值 */
  STIMULUS_SET: 'mix',            // 'mix' 混音版｜'vocal' 純人聲版
  SEGMENTS: ['50.8-67.6'],        // 目前只用一段；僅作紀錄
  REFERENCE: {
    src: 'audio/ref_speech.mp3',
    kind: 'speech',               // 'speech' 說話｜'singing' 歌聲
    label: '參考音：胡金銓導演說話片段',
  },

  /* 分卷（v1.1：每人題數減半，改靠人數；見 design.js） */
  N_BLOCKS: 13,                   // 13 卷，網址 ?b=1..13；不帶參數就隨機
  MOS_PER_PERSON: 7,              // Part A 每人評幾個條件（13 = 全評）
  MOS_REPEAT: false,              // Part A 是否加一題重複題（一致性檢查）
  ATTENTION_TRIAL: true,          // Part B 是否加一題注意力題
  REPEAT_MIN_GAP: 3,              // 重複題與第一次出現至少隔幾題
  REF_EVERY_TRIAL: false,         // true = 每題都要先聽完參考音；false = 只有第一次必聽，之後可自由重聽

  /* 耳機檢查（Woods et al., 2017） */
  HEADPHONE: {
    trials: 3,
    passMin: 3,         // 3 題全對才算通過（喇叭外放猜中 3 題的機率約 4%）
    freq: 200,          // Hz
    toneSec: 1.0,
    rampSec: 0.1,
    gapSec: 0.5,
    quietDb: -6,        // 正確答案（較小聲）
    baseGain: 0.3,
    playsPerTrial: 0,   // 每題可播放次數：0 = 不限（可邊聽邊調音量）；原研究為 1 次
  },

  /* 作答規則 */
  REQUIRE_FULL_LISTEN: true,
  STORAGE_KEY: 'dzx_lt_state_v1',
  DONE_KEY: 'dzx_lt_done_v1',

  /* ---------------------------------------------------------------- 文案 */
  TEXT: {
    title: '〈大醉俠〉AI 歌聲聽測',
    subtitle: '一項關於 AI 歌聲重現的學術研究',
    consentHtml: `
      <p>本研究探討 AI 歌聲轉換技術重現已故導演胡金銓聲音的效果，以及聽眾對這類技術的看法。</p>
      <ul>
        <li>預估時間：約 <strong>10–12 分鐘</strong>。</li>
        <li><strong>全程匿名</strong>：不蒐集姓名、email 或任何可辨識個人身分的資訊。</li>
        <li>你可以<strong>隨時關閉網頁退出</strong>，不會有任何影響；未送出的資料不會被收集。</li>
        <li>請在<strong>安靜的地方、戴上耳機</strong>作答。</li>
        <li>網站中的音樂片段與 AI 生成聲音<strong>僅供學術研究使用</strong>，請勿錄音或轉傳。</li>
      </ul>`,
    consentCheck: '我已閱讀上述說明，並同意參與本研究',
    start: '開始',

    calibTitle: '音量校準',
    calibHtml: '<p>請戴上耳機，按下「播放校準音」，把音量調到<strong>清楚但舒適</strong>的程度。</p><p>調好之後，<strong>接下來整個聽測都請不要再改變音量</strong>。</p>',
    hpTitle: '耳機檢查',
    hpHtml: '<p>每一題會連續播放<strong>三個聲音</strong>，請選出<strong>最小聲</strong>的是第幾個。</p><p>共 3 題。每題可以<strong>重複播放</strong>，聽不清楚可以先調整耳機音量再聽一次，確定後按「下一題」。</p>',
    hpReplayHint: '聽不清楚？可以調整音量後按「再播一次」。',

    preTitle: '基本資料與看法（前測）',
    attitudeIntro: '請依你目前的想法，選擇同意程度：',
    postTitle: '聽完之後的看法（後測）',
    postIntro: '請依你<strong>現在</strong>的想法作答（不必和前面的答案一樣，也不必刻意不同）。',

    mosTitle: 'Part A｜自然度',
    mosQuestion: '這段歌聲聽起來有多自然？',
    mosHint: '（像真人在唱，不必管像不像誰）',
    pairTitle: 'Part B｜相似度比對',
    pairIntro: '請<strong>先完整聽一次參考音</strong>，記住這個人的聲音；之後每題依序聽 X 與 Y（參考音可隨時重聽）。',
    pairQuestion: 'X 和 Y，哪一段的聲音比較像參考音中的人？',

    listenFirst: '請先完整聽完一次，才能作答',
    next: '下一題',
    continue: '繼續',
    submit: '送出',
    submitting: '送出中…',
    thanksTitle: '感謝你的參與！',
    thanksHtml: '<p>你的作答已送出。謝謝你撥空協助這項研究。</p>',
    failTitle: '送出好像沒有成功',
    failHtml: '<p>別擔心，你的作答仍保存在這台裝置上。你可以：</p><ol><li>按「再試一次」；或</li><li>按「複製作答資料」，把內容貼給研究人員。</li></ol>',
    alreadyDone: '這台裝置已經完成過本聽測，謝謝你！',
  },

  /* 前測問卷（全部單選） */
  PRE_QUESTIONS: [
    { id: 'age',      q: '年齡', opts: ['20 歲以下', '21–40', '41–60', '61 歲以上'] },
    { id: 'film',     q: '看過幾部胡金銓導演的電影？', opts: ['沒看過', '1–2 部', '3 部以上'] },
    { id: 'voice',    q: '聽過胡金銓本人說話的錄音嗎？', opts: ['聽過', '沒聽過', '不確定'] },
    { id: 'relation', q: '你與胡金銓導演的關係', opts: ['家屬或舊識', '影迷或研究者', '一般聽眾'] },
    { id: 'music',    q: '音樂訓練', opts: ['沒有', '3 年以下', '3 年以上'] },
    { id: 'abs',      q: '你有絕對音感嗎？', opts: ['有', '沒有', '不確定'] },
    { id: 'event',    q: '參加過本團隊 12 月的發表會嗎？', opts: ['有', '沒有'] },
    { id: 'device',   q: '使用哪種耳機？', opts: ['耳罩式', '入耳式', '其他'] },
  ],

  /* AI 態度題（前後測相同） */
  ATTITUDE: [
    { id: 'a1', q: '我能接受用 AI 重現已故人物的聲音' },
    { id: 'a2', q: 'AI 重現的聲音有助於保存文化記憶' },
    { id: 'a3', q: '我擔心 AI 聲音被誤用，或讓人分不清真假' },
    { id: 'a4', q: '我期待未來看到更多這類應用' },
  ],
  LIKERT: ['非常不同意', '不同意', '普通', '同意', '非常同意'],

  MOS_LABELS: ['非常不自然', '不自然', '普通', '自然', '非常自然'],
  PAIR_OPTIONS: [
    { value: 'X',    label: 'X 比較像' },
    { value: 'same', label: '無法區別' },
    { value: 'Y',    label: 'Y 比較像' },
  ],

  OPEN_QUESTIONS: [
    { id: 'change', q: '聽完之後，你對 AI 重現歷史人物聲音的想法有改變嗎？為什麼？' },
    { id: 'future', q: '你覺得這類技術未來最適合用在哪裡？' },
  ],
};
