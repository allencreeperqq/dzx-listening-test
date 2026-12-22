# 〈大醉俠〉AI 歌聲線上聽測

純靜態網站（HTML/CSS/JS，無框架、無建置），架在 GitHub Pages；作答以 Google Apps Script 寫進 Google 試算表。完整規格見 `SPEC.md`。

## 檔案

| 檔案 | 用途 |
|---|---|
| `index.html` / `style.css` / `app.js` | 聽測網站本體（7 個步驟） |
| `config.js` | **所有可調參數**：後端網址、音檔清單、參考音、文案、問卷題目 |
| `design.js` | 13 卷分卷（循環賽排程）、隨機順序、注意力題 |
| `test-design.html` | 打開即自動檢查分卷設計，並估算每人作答時間 |
| `audio/` | 13 個刺激音檔 `k###.mp3` + 參考音 `ref_speech.mp3` |
| `backend/apps-script.gs` | 貼到 Google Apps Script 用（網站不載入） |
| `analysis/` | ⚠ 解盲對照表與完整規格，已列入 `.gitignore`，**不可上傳** |
| `tools/make_stimuli.sh` | 從 Drive 原始 MP3 產生刺激音檔 |
| `tools/make_ref_candidates.sh` | 從說話錄音產生參考音候選供試聽 |
| `tools/parse_results.py` | 把試算表匯出的 CSV 拆成分析用表格並解盲 |
| `tools/make_placeholders.py` | 產生本機測試用的假音檔 |
| `qr/` | 發放用 QR code（PNG／SVG）與列印頁 `qr/print.html`（本機開啟列印，不放上網站） |
| `_config.yml` | 讓 GitHub Pages 不對外提供 SPEC/README/backend |

## 本機測試

```bash
python3 -m http.server 8000
```

- 正式流程：http://localhost:8000/
- 指定卷別：http://localhost:8000/?b=3
- 試測（資料 version 標記 `-pilot`）：http://localhost:8000/?pilot=1
- 審閱模式（可跳到任一步、略過聆聽限制、清除進度）：http://localhost:8000/?debug=1
- 分卷檢查：http://localhost:8000/test-design.html

## ⚠ 上線前一定要做

1. **音檔（已完成 2026-12-17）**：13 個刺激音檔由 Drive 原始 MP3 剪出（0:50.8–1:07.6，−20 LUFS）；
   參考音 `ref_speech.mp3` 取自說話錄音 `Hu-002.mp3` 的 1:04.0–1:13.6（9.6 秒，前後皆為自然停頓）。
   若要重做：
   ```bash
   bash tools/make_stimuli.sh <Drive 原始 MP3 資料夾>
   bash tools/make_ref_candidates.sh <說話錄音資料夾>   # 產生參考音候選到 analysis/ref_candidates/，本機開 /analysis/ref_candidates/ 試聽
   ```
2. **後端（已完成 2026-12-17）**：`config.js` 的 `ENDPOINT` 已指向 Apps Script；改 `.gs` 後記得「管理部署作業 → 新版本」。
3. 確認 `analysis/` 沒有被 commit：`git status` 不應出現它。

## 更新內容

- **文案、問卷題目、選項**：改 `config.js` 的 `TEXT`、`PRE_QUESTIONS`、`ATTITUDE`、`OPEN_QUESTIONS`。
- **換音檔**：同名覆蓋 `audio/k###.mp3` 即可。若條件數量改變，需同步修改 `CODES`（循環賽排程要求條件數為奇數）。
- **改參考音**：改 `config.js` 的 `REFERENCE`。
- 修改題目或規則後請把 `VERSION` 往上加（例如 `1.1`），分析時才能分辨。
- ⚠ `CODES` 的順序決定分卷內容，**收資料開始後不要再改**。

## 架設到 GitHub Pages

```bash
git init
git add .
git commit -m "init listening test"
git branch -M main
git remote add origin https://github.com/<帳號>/dzx-listening-test.git
git push -u origin main
```

Repo → Settings → Pages → Source：`Deploy from a branch`，Branch：`main` / `(root)`。
網址：`https://<帳號>.github.io/dzx-listening-test/`。發放時用**同一個網址／一個 QR code** 即可，卷別會隨機分派；`?b=1` … `?b=13` 只在想手動補某一卷時使用。

## 施測設計（v1.1）

| 項目 | 每人 | 說明 |
|---|---|---|
| 耳機檢查 | 3 題，全對才算通過 | 可重複播放、邊聽邊調音量，按「下一題」前進（播放次數有記錄） |
| Part A 自然度 | 7 段 | 13 卷輪流，每個條件被評的次數相同 |
| Part B 相似度 | 6 組 + 1 題注意力題 | 循環賽排程：每人 12 個條件各出現 1 次；13 卷合起來 78 組各一次 |
| 參考音 | 第一題必須完整聽一次 | 之後可隨時重聽（`REF_EVERY_TRIAL` 可改回每題必聽） |
| 預估時間 | 約 10–12 分鐘 | 純聆聽下限約 6 分鐘 |

**人數目標**：每卷 ≥ 10 份有效 → 總共約 **130 份有效**。這樣每組配對約 10 次比較、每個條件約 70 個自然度分數，與原本 6 卷 × 10 人的設計相當，但每人時間少一半。

## 怎麼取得作答資料

### 一次性設定（約 10 分鐘）

1. 在 Google 雲端硬碟新增一份**試算表**，命名「大醉俠聽測_回收」。
2. 試算表上方選單 **擴充功能 → Apps Script**。
3. 刪掉編輯器裡原本的內容，把 `backend/apps-script.gs` 整份貼上，按 💾 儲存。
4. 右上 **部署 → 新增部署作業** → 齒輪選「**網頁應用程式**」：
   - 執行身分：**我**
   - 誰可以存取：**所有人**
   - 按「部署」，第一次會要求授權 → 選你的帳號 →「進階」→「前往（不安全）」→ 允許。
5. 複製「網頁應用程式網址」（`https://script.google.com/macros/s/…/exec`）。
6. 用瀏覽器打開該網址，看到 `listening-test endpoint ok` 就代表成功。
7. 貼到 `config.js` 的 `ENDPOINT: '…'`，`git commit` + `git push`，約 1 分鐘後網站生效。
8. 自己完整做一次，確認試算表出現「回收」工作表、多了一列。

### 收資料期間

- 每份作答會即時變成「回收」工作表的一列。
- 看各卷進度：Apps Script 編輯器上方函式選 `countByBlock` → 執行 → 下方「執行記錄」。
- 送出失敗的受試者會看到「複製作答資料」，請他們把那段文字傳給你；把文字貼到試算表新的一列 `raw` 欄即可一起分析。

### 分析

1. 試算表 → **檔案 → 下載 → 逗號分隔值 (.csv)**。
2. 在專案資料夾執行：
   ```bash
   python3 tools/parse_results.py ~/Downloads/下載的檔名.csv
   ```
3. 會印出份數、各卷份數、各條件平均自然度與勝率，並在 `analysis/results/` 產生
   `participants.csv`、`mos.csv`、`pairs.csv`（Excel 可直接開；已依 `analysis/conditions.csv` 解盲）。
4. 有效資料條件：耳機 3/3、注意力題正確、總時長 ≥ 6 分鐘、非試測、非同裝置重做；同一 `pid` 只留第一份。

## 資料欄位

一份作答 = 試算表一列，`raw` 欄是完整 JSON（格式見 SPEC 第 8 節）。補充欄位：

- `pairs[].answer`：`X`／`same`（無法區別）／`Y`
- `attention.trials`：注意力題（不在 `pairs` 內）
- `headphone.trials[].order`：三個音的類型順序（`quiet` 為正確答案）
- `block_assigned`：`url`（網址指定）或 `random`
- `design`：該份作答用的設計參數（卷數、Part A 段數、參考音規則）
- `prior_completion`：這台裝置之前已完成過
- `step_times`：每一步的開始時間
