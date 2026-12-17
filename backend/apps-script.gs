/**
 * 〈大醉俠〉AI 歌聲聽測｜Google Apps Script 後端（SPEC 第 13 節）
 * 這個檔案「不會」被網站載入，請貼到 Google 試算表 → 擴充功能 → Apps Script。
 *
 * 部署：部署 → 新增部署作業 → 類型「網頁應用程式」
 *   執行身分：我；誰可以存取：所有人
 * 複製網址貼到 config.js 的 ENDPOINT。
 * 修改本檔後：管理部署作業 → 編輯 → 版本選「新版本」，網址才會套用新程式。
 */
const SHEET = '回收';
const HEADER = [
  'received_at', 'pid', 'version', 'block', 'block_assigned', 'started_at', 'finished_at', 'duration_sec',
  'ua_mobile', 'headphone_correct', 'headphone_pass', 'attention_pass', 'mos_repeat_flag', 'prior_completion',
  'pre', 'headphone', 'mos', 'mos_repeat', 'pairs', 'attention', 'post', 'open', 'raw',
];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const raw = e.postData.contents;
    if (raw.length > 100000) return ContentService.createTextOutput('too large');
    const d = JSON.parse(raw);
    const ss = SpreadsheetApp.getActive();
    const sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
    if (sh.getLastRow() === 0) { sh.appendRow(HEADER); sh.setFrozenRows(1); }
    const j = (v) => (v === undefined ? '' : JSON.stringify(v));
    sh.appendRow([
      new Date(), d.pid, d.version, d.block, d.block_assigned, d.started_at, d.finished_at, d.duration_sec,
      d.ua_mobile,
      d.headphone && d.headphone.correct, d.headphone && d.headphone.pass,
      d.attention && d.attention.pass, d.mos_repeat && d.mos_repeat.flag, d.prior_completion,
      j(d.pre), j(d.headphone), j(d.mos), j(d.mos_repeat), j(d.pairs), j(d.attention), j(d.post), j(d.open),
      raw,
    ]);
    return ContentService.createTextOutput('ok');
  } catch (err) {
    return ContentService.createTextOutput('error: ' + err);
  } finally {
    lock.releaseLock();
  }
}

/** 用瀏覽器打開網址可確認部署成功 */
function doGet() {
  return ContentService.createTextOutput('listening-test endpoint ok');
}

/** 每卷有效份數（在 Apps Script 編輯器手動執行，看「執行記錄」）——招募時追蹤進度用 */
function countByBlock() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEET);
  const rows = sh.getDataRange().getValues();
  const h = rows.shift();
  const col = (n) => h.indexOf(n);
  const count = {};
  rows.forEach((r) => {
    if (String(r[col('version')]).indexOf('pilot') >= 0) return;
    const valid = r[col('headphone_pass')] === true && r[col('attention_pass')] === true && Number(r[col('duration_sec')]) >= 360;
    const b = r[col('block')];
    count[b] = count[b] || { total: 0, valid: 0 };
    count[b].total++;
    if (valid) count[b].valid++;
  });
  Logger.log(JSON.stringify(count, null, 2));
}
