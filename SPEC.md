# 〈大醉俠〉AI 歌聲線上聽測網站｜Vibe Coding 規劃書

> 版本：v1.0（2026-12-14）｜依據：12/4 團隊會議 19 點決議、聽測試題概念頁 v0.1
> 用途：交給 Claude Code 逐階段開發，並架設在 GitHub Pages

> **v1.1 變更（2026-12-17）**：為縮短作答時間、改靠人數取得樣本——耳機檢查 6 題 → 3 題（全對通過）；
> Part A 每人 13+1 段 → 7 段（13 卷輪流）、取消重複題；Part B 改為 13 卷循環賽排程，每人 6 組 + 1 題注意力題；
> 參考音只有第一次必聽；目標有效樣本 ≈ 130 份；作答時長下限 8 分 → 6 分。詳見 README「施測設計」。

---

## 0. 這份文件怎麼用

1. 開一個新的資料夾（例如 `dzx-listening-test`），把這份文件放進去，改名為 `SPEC.md`。
2. 把概念版原型（`prototype/index.html` 與 `prototype/audio/`）也放進去，當作 Claude Code 的起點。
3. 在資料夾內啟動 Claude Code，第一句話這樣說：
   ```
   請先完整閱讀 SPEC.md 與 prototype/，然後只做「Phase 1」。
   做完後列出你改了哪些檔案，並對照 Phase 1 的驗收清單逐項回報。
   ```
4. **一次只做一個 Phase**，每個 Phase 驗收通過、git commit 之後再進下一個。
5. 遇到第 3 節「待確認事項」還沒定案的地方，一律先用「預設值」，並在程式裡集中放在 `config.js`，之後改一個檔就好。

> ⚠ 附錄 A（條件代碼對照表）不能出現在公開網站上。如果這份文件要 commit 進公開 repo，請先把附錄 A 移到 `analysis/`，並加進 `.gitignore`。

---

## 1. 專案背景（一段話版）

研究團隊用 4 套 AI 系統（RVC-WebUI、Applio、ElevenLabs、ControllaVoice）× 3 組訓練資料（Set A 完整混合、Set B 高品質語音、Set C 歌聲），讓胡金銓導演「演唱」《大醉俠》（1966）主題曲，共 12 個版本。研討會版只有文字描述的評聽結果，期刊版需要**有人數、有分數、盲測**的主觀聽測。這個網站就是那份線上聽測。

---

## 2. 已確定的設計決策（12/4 會議）

| # | 決議 | 在網站上的落實方式 |
|---|---|---|
| 1 | 來不及申請倫理審查 | 全程匿名、不收姓名／email／IP；首頁有知情同意與隨時退出說明 |
| 4 | 線上 pages、戴耳機聽 | GitHub Pages 靜態網站 + 耳機檢查 |
| 6 | 不重新訓練、不產生新資料 | 只用現有 12 個版本 + 原唱，僅做剪輯與響度統一 |
| 7、8 | 主觀分數 1–5、參考 SVC 評分方式 | Part A 自然度 MOS（同 SVCC 2023 題型） |
| 9、10 | 發表會 MV 不作為論文依據 | 網站不使用 MV 素材 |
| 11、12 | 先給參考音（說話或歌聲）、盲測 | Part B 每題先播參考音；檔名代碼化、順序隨機 |
| 13 | 著重兩兩比對、要有參考點 | Part B 兩兩比對（參考音 → X → Y） |
| 14 | 人數要多 | 分卷設計（第 9 節），每人約 15 分鐘，降低流失 |
| 15 | source 與 target 聲線太近？ | 原唱（未轉換）列為第 13 個條件，當錨點 |
| 16 | 詢問聽完後對 AI 的看法是否改變 | 前測、後測問同樣的 4 題態度題 + 開放題 |
| 17 | 加「無法區別」選項 | Part B 三選一：X／無法區別／Y |
| 19 | 聽測做完先 email 中研院 | 後台資料可一鍵匯出 CSV |

---

## 3. 待確認事項（先用預設值開發）

| 問題 | 預設值 | 放在 |
|---|---|---|
| 參考音用說話、歌聲，還是兩者？ | 說話（導演訪談片段 1 段，約 10 秒） | `config.js` → `REFERENCE` |
| 參考音檔從哪來？ | **目前雲端資料夾裡沒有**，需向團隊索取 | `audio/ref_speech.mp3` |
| 用混音版還是純人聲版？ | 混音版（RVC 沒有純人聲檔，13 個條件才能一致） | `config.js` → `STIMULUS_SET` |
| 最低有效樣本數 | 每卷 ≥ 10 份有效 → 總共 ≥ 60 份 | 分析端 |
| 是否擷取第二段歌詞（例如高音段）？ | 先只用一段 | `config.js` → `SEGMENTS` |
| 資料存哪裡？ | Google Apps Script + Google 試算表（第 13 節） | `config.js` → `ENDPOINT` |

---

## 4. 素材清單

### 4.1 雲端來源（團隊 Google Drive）

- `完整版/`：12 個轉換版本的混音 MP3 + `Original.mp3`（原唱），長度皆約 256 秒，**時間軸已驗證完全對齊**
- `純人聲/`：Applio、ElevenLabs、ControllaVoice 的乾聲 WAV（**缺 RVC**）
- `背景配樂/`：`Vocal.wav`（原唱乾聲）、`Instrument.wav`、`Original.wav`

檔名規則：`All` = Set A、`Select` = Set B、`Sing` = Set C；`CV` = ControllaVoice、`AP` = Applio、`EL` = ElevenLabs。

### 4.2 刺激音檔處理（概念版已完成，可沿用）

- 截取段落：**0:50.8 – 1:07.6**（16.8 秒，同一句歌詞）
- 淡入 0.3 秒、淡出 0.7 秒
- 響度統一：EBU R128，目標 −20 LUFS、True Peak −1.5 dBTP
- 輸出：MP3 128 kbps、44.1 kHz、立體聲（每檔約 270 KB）
- 檔名改成隨機代碼（`k225.mp3` 等），對照表見附錄 A

重新產生的指令（需要 ffmpeg）：

```bash
ffmpeg -ss 50.8 -t 16.8 -i 輸入.mp3 \
  -af "afade=t=in:d=0.3,afade=t=out:st=16.1:d=0.7,loudnorm=I=-20:TP=-1.5:LRA=11" \
  -ar 44100 -ac 2 -b:a 128k audio/k代碼.mp3
```

> 參考音拿到後，用同樣的響度參數處理。

---

## 5. 系統架構

```
受試者手機／電腦（戴耳機）
        │  開啟網址（發表會 QR code）
        ▼
GitHub Pages（純靜態：HTML / CSS / JS / MP3）
        │  作答完成 → POST 一筆 JSON
        ▼
Google Apps Script（Web App，免費）
        │  appendRow
        ▼
Google 試算表（團隊共用，可匯出 CSV 給中研院）
```

選這個組合的原因：

- **零成本、零伺服器**：GitHub Pages 與 Apps Script 都免費，團隊本來就用 Google Drive。
- **不需要套件或建置流程**：原生 HTML + JS 就能完成，vibe coding 最不容易出錯。
- **資料直接進試算表**：老師們打開就能看，不必學新工具。

---

## 6. Repo 結構

```
dzx-listening-test/
├─ index.html            # 單頁應用，所有步驟都在這
├─ style.css
├─ app.js                # 流程、狀態、送出
├─ config.js             # 所有可調參數（第 3 節）
├─ design.js             # 分卷與隨機化（第 9 節）
├─ audio/
│  ├─ k213.mp3 … k986.mp3   # 13 個刺激音檔
│  └─ ref_speech.mp3        # 參考音（待補）
├─ backend/
│  └─ apps-script.gs     # 貼到 Google Apps Script 用，網站不會載入
├─ analysis/             # ⚠ 加入 .gitignore，不上傳
│  ├─ conditions.csv     # 代碼 → 系統對照表
│  └─ analyze.ipynb
├─ SPEC.md
├─ .gitignore
└─ README.md
```

**重要**：概念版把條件對照表寫在前端 JS 裡（研究者檢視用），正式版**必須移除**。前端只知道代碼，解盲在分析端做。

---

## 7. 頁面流程與題目規格

```
0 說明與同意 → 1 耳機檢查 → 2 前測問卷 → 3 Part A 自然度
→ 4 Part B 相似度比對 → 5 後測問卷 → 6 送出／感謝
```

### 共通規則

- 手機優先設計，最小點擊區 44px，字級 ≥ 16px（受試者可能有年長者）。
- 一次只播一個音檔，按新的播放鍵就停掉舊的。
- **不能拖曳進度條**；可以重聽，但每段至少要完整聽完一次，作答按鈕才會亮起。
- 中途重新整理頁面：用 `localStorage` 暫存進度，回來可以接著做（送出後清除）。
- 每一步記錄開始時間，用來算作答總時長。

### Step 0：說明與同意

- 研究目的（一句話）、預估 15 分鐘、全程匿名、可隨時退出、請在安靜處戴耳機。
- 勾選「我已閱讀並同意」才能繼續。
- 文案沿用概念版。

### Step 1：耳機檢查

- 正式版採 **Woods 等人（2017）的反相位耳機篩選**：每題播三個 200 Hz 純音，請受試者選「最小聲的是第幾個」。其中一個音的左右聲道反相，用喇叭外放時會因相位抵銷而聽起來特別小聲，造成誤判；戴耳機則不受影響。
- 共 6 題，答對 ≥ 5 題算通過。
- **未通過仍可繼續作答**，只是資料標記 `headphone_pass=false`，分析時決定要不要剔除（避免受試者覺得被拒絕）。
- 開始前先播一段校準音，請受試者把音量調到舒適，之後不要再改。

### Step 2：前測問卷（全部單選）

| 欄位 | 題目 | 選項 |
|---|---|---|
| `age` | 年齡 | 20 歲以下／21–40／41–60／61 歲以上 |
| `film` | 看過幾部胡金銓導演的電影？ | 沒看過／1–2 部／3 部以上 |
| `voice` | 聽過胡金銓本人說話的錄音嗎？ | 聽過／沒聽過／不確定 |
| `relation` | 你與胡金銓導演的關係 | 家屬或舊識／影迷或研究者／一般聽眾 |
| `music` | 音樂訓練 | 沒有／3 年以下／3 年以上 |
| `abs` | 你有絕對音感嗎？ | 有／沒有／不確定 |
| `event` | 參加過本團隊 12 月的發表會嗎？ | 有／沒有 |
| `device` | 使用哪種耳機？ | 耳罩式／入耳式／其他 |

**AI 態度題**（1–5：非常不同意 → 非常同意），前後測題目完全相同：

- `a1` 我能接受用 AI 重現已故人物的聲音
- `a2` AI 重現的聲音有助於保存文化記憶
- `a3` 我擔心 AI 聲音被誤用，或讓人分不清真假
- `a4` 我期待未來看到更多這類應用

### Step 3：Part A 自然度（MOS）

- 題目：「這段歌聲聽起來有多自然？（像真人在唱，不必管像不像誰）」
- 1 非常不自然／2 不自然／3 普通／4 自然／5 非常自然
- **13 個條件全部都要評**，順序每人隨機。
- 另外隨機重複 1 段（共 14 題），用來檢查評分一致性（前後兩次差 ≥ 3 分就標記）。

### Step 4：Part B 相似度比對

- 頁首固定一張參考音卡片；**每題都要先聽參考音**，再聽 X、Y。
- 題目：「X 和 Y，哪一段的聲音比較像參考音中的人？」
- 選項：X 比較像／無法區別／Y 比較像
- 每人做 **13 題正式比對 + 1 題注意力題**（X、Y 為同一檔案，正確答案是「無法區別」）。
- X、Y 左右位置隨機，題目順序隨機。

### Step 5：後測問卷

- 再問一次 `a1`–`a4`，頁首提醒「請依你**現在**的想法作答」。
- 開放題（選填）：
  - `open_change` 聽完之後，你對 AI 重現歷史人物聲音的想法有改變嗎？為什麼？
  - `open_future` 你覺得這類技術未來最適合用在哪裡？

### Step 6：送出與感謝

- 按下「送出」後 POST 到後端；成功顯示感謝頁。
- **送出失敗的備援**：顯示「複製作答資料」按鈕與文字框，請受試者把內容傳給研究者（資料存在 `localStorage`，不會遺失）。
- 感謝頁**不顯示**任何解盲資訊。

---

## 8. 資料格式

前端送出的一筆 JSON：

```json
{
  "pid": "隨機 UUID",
  "version": "1.0",
  "block": 3,
  "started_at": "2026-12-28T19:02:11+08:00",
  "finished_at": "2026-12-28T19:17:40+08:00",
  "duration_sec": 929,
  "ua_mobile": true,
  "pre":  { "age": "21–40", "film": "1–2 部", "voice": "沒聽過", "relation": "一般聽眾",
            "music": "沒有", "abs": "不確定", "event": "有", "device": "入耳式",
            "a1": 3, "a2": 4, "a3": 4, "a4": 3 },
  "headphone": { "correct": 5, "total": 6, "pass": true },
  "mos":  [ { "code": "k500", "score": 4, "order": 1, "plays": 1 } ],
  "mos_repeat": { "code": "k404", "first": 3, "second": 4 },
  "pairs": [ { "x": "k500", "y": "k225", "answer": "X", "order": 1, "plays_ref": 1, "plays_x": 2, "plays_y": 1 } ],
  "attention": { "pass": true },
  "post": { "a1": 4, "a2": 4, "a3": 4, "a4": 4 },
  "open": { "change": "…", "future": "…" }
}
```

試算表欄位：Apps Script 把上面攤平成一列，巢狀的 `mos`、`pairs` 以 JSON 字串存一欄，另存一欄 `raw`（完整 JSON），方便日後重新解析。

---

## 9. 分卷與隨機化（`design.js`）

13 個條件兩兩配對共 **78 組**，一個人做不完，所以切成 **6 卷、每卷 13 組**。

利用 13 是質數的性質，切出來的每一卷剛好讓**每個條件出現 2 次**，非常平衡：

```js
// 條件編號 0..12 對應 13 個代碼（順序固定寫在 config.js）
// 第 d 卷（d = 1..6）= { (i, (i + d) mod 13) | i = 0..12 }
function makeBlock(d, codes) {
  return codes.map((_, i) => [codes[i], codes[(i + d) % 13]]);
}
```

- 6 卷合起來剛好涵蓋全部 78 組、不重複（已數學驗證：每個差值 d 對應一卷）。
- **卷別分派**：網址帶 `?b=1`～`?b=6` 就固定卷別（發表會可以印 6 種 QR code 輪流發）；沒有帶參數就隨機分派。
- 每卷再插入 1 題注意力題 → 每人 14 題比對。
- 預估時間：Part A 14 段 × 約 25 秒 ≈ 6 分鐘；Part B 14 題 × 約 50 秒 ≈ 12 分鐘；加上問卷，總共約 20 分鐘。**若太長**，可把 Part B 改成每卷 13 題、取消一致性重複題。

---

## 10. 品質控制與剔除規則（分析前就寫死）

| 檢核 | 標準 | 處理 |
|---|---|---|
| 耳機檢查 | 6 題答對 < 5 題 | 主要分析剔除，附錄報告全體結果 |
| 注意力題 | 沒選「無法區別」 | 剔除 |
| 作答時間 | 總時長 < 8 分鐘 | 剔除（不可能聽完所有音檔） |
| 一致性 | 重複題前後差 ≥ 3 分 | 標記，不直接剔除 |
| 重複填答 | 同一 `pid`，或 localStorage 已有完成紀錄 | 只保留第一份 |

> 剔除規則要在**收資料之前**跟老師確認並記錄下來，避免被審稿人質疑事後挑資料。

---

## 11. 開發階段（逐段交給 Claude Code）

### Phase 1：重構原型成正式架構

**給 Claude Code 的指令**
```
依照 SPEC.md 第 6 節的檔案結構，把 prototype/index.html 拆成 index.html、style.css、app.js、config.js。
移除前端所有「代碼 → 系統名稱」的對照，以及完成頁的研究者檢視。
所有可調參數（音檔清單、參考音路徑、後端網址、文字）集中到 config.js。
不要使用任何框架或建置工具，維持純 HTML/CSS/JS。
```
**驗收**
- [ ] 用 `python -m http.server` 本機開啟，流程可從頭走到尾
- [ ] 在瀏覽器檢視原始碼，搜尋 `RVC`、`Applio`、`ElevenLabs`、`Controlla`，**一個都找不到**
- [ ] 改 `config.js` 的文字，頁面跟著變

### Phase 2：分卷、隨機化與作答規則

**指令**
```
實作 SPEC.md 第 9 節的 design.js（6 卷、每卷 13 組 + 1 題注意力題），支援網址參數 ?b=1~6。
Part A 改成 13 個條件全評 + 1 題重複題。
實作第 7 節共通規則：至少完整聽完一次才能作答、不能拖曳進度、一次只播一個、localStorage 暫存進度。
寫一個 test-design.html，列出 6 卷的配對，並自動檢查「78 組全部出現、每卷每個條件剛好 2 次」。
```
**驗收**
- [ ] `test-design.html` 顯示全部檢查通過
- [ ] 重新整理頁面，進度還在
- [ ] 沒聽完就按不了評分

### Phase 3：耳機檢查（Woods 反相位測驗）

**指令**
```
用 Web Audio API 實作 SPEC.md 第 7 節 Step 1 的反相位耳機檢查：
6 題、每題三個 200 Hz 純音（1 秒，含 100 ms 淡入淡出），其中一個比另外兩個小 6 dB（正確答案），
另一個是左右聲道反相（喇叭外放時會因抵銷而變小聲）。三者的位置每題隨機。
答對 ≥ 5 題 → pass。未通過不擋人，只記錄結果。開始前加一段校準音讓受試者調音量。
```
**驗收**
- [ ] 戴耳機自己測，能穩定通過
- [ ] 筆電喇叭外放測，**大多會失敗**（這才代表測驗有效）

### Phase 4：後端（Apps Script + 試算表）

**指令**
```
依 SPEC.md 第 13 節寫 backend/apps-script.gs，並在 app.js 實作送出：
fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', headers: {'Content-Type': 'text/plain'}, body: JSON.stringify(data) })。
送出失敗或逾時 10 秒 → 顯示「複製作答資料」備援畫面。
```
**驗收**
- [ ] 作答一次，試算表多一列、欄位正確
- [ ] 把 ENDPOINT 改成錯的網址，會出現備援畫面

### Phase 5：手機實測與無障礙

**指令**
```
檢查並修正：iPhone Safari、Android Chrome、桌機 Chrome／Edge 的音檔播放（必須由使用者點擊觸發）、
360px 寬度不破版、字級與按鈕大小、深色模式可讀性、鍵盤可操作。
音檔改成進入該步驟時預先載入，並顯示載入中狀態。
```
**驗收**：第 14 節測試清單全部打勾

### Phase 6：上線前收尾

**指令**
```
加上 <meta name="robots" content="noindex">；README 寫清楚如何更新音檔與 config；
加一個 ?debug=1 模式，可直接跳到任一步（審閱用，正式連結不帶此參數）。
```

---

## 12. GitHub Pages 架設步驟

1. GitHub 新增 repository，例如 `dzx-listening-test`。
   - 免費帳號只能用 **public repo** 開 Pages。用學校 email 申請 GitHub Student Developer Pack，可以免費取得 Pro，就能從 private repo 開 Pages（但網站本身一樣是公開的）。
2. 本機：
   ```bash
   git init
   git add .
   git commit -m "init listening test"
   git branch -M main
   git remote add origin https://github.com/<你的帳號>/dzx-listening-test.git
   git push -u origin main
   ```
3. Repo → **Settings → Pages** → Source 選 `Deploy from a branch`，Branch 選 `main`／`/ (root)` → Save。
4. 約 1–2 分鐘後，網址會是 `https://<你的帳號>.github.io/dzx-listening-test/`。
5. 之後每次 `git push`，網站就會自動更新。
6. 產生 QR code：6 卷各做一個，網址分別加上 `?b=1` … `?b=6`。

---

## 13. 後端：Google Apps Script

1. 在團隊雲端建立一份 Google 試算表，命名「大醉俠聽測_回收」。
2. 試算表選單 → **擴充功能 → Apps Script**，貼上：

   ```javascript
   const SHEET = '回收';
   function doPost(e) {
     const lock = LockService.getScriptLock();
     lock.waitLock(10000);
     try {
       const d = JSON.parse(e.postData.contents);
       const sh = SpreadsheetApp.getActive().getSheetByName(SHEET)
               || SpreadsheetApp.getActive().insertSheet(SHEET);
       if (sh.getLastRow() === 0) sh.appendRow(['received_at','pid','block','duration_sec',
         'headphone_pass','attention_pass','pre','mos','pairs','post','open','raw']);
       sh.appendRow([new Date(), d.pid, d.block, d.duration_sec,
         d.headphone && d.headphone.pass, d.attention && d.attention.pass,
         JSON.stringify(d.pre), JSON.stringify(d.mos), JSON.stringify(d.pairs),
         JSON.stringify(d.post), JSON.stringify(d.open), e.postData.contents]);
       return ContentService.createTextOutput('ok');
     } finally { lock.releaseLock(); }
   }
   ```
3. **部署 → 新增部署作業 → 類型：網頁應用程式**
   - 執行身分：我
   - 誰可以存取：**所有人**
4. 複製網頁應用程式網址，貼到 `config.js` 的 `ENDPOINT`。
5. 注意：
   - 前端用 `mode: 'no-cors'`，讀不到回應內容，所以「成功」只能靠逾時判斷 + 試算表確認。
   - 修改 `.gs` 之後要「管理部署作業 → 編輯 → 新版本」，網址才會套用新程式。
   - 網址是公開的，可能收到垃圾資料，分析時用 `pid` 格式和必填欄位過濾即可。

---

## 14. 測試清單（上線前）

- [ ] iPhone Safari、Android Chrome、Mac／Windows Chrome、Edge 都能播放並送出
- [ ] 360px 寬度不破版，所有按鈕都點得到
- [ ] 深色模式文字清楚
- [ ] 沒聽完不能作答；同時只會播一個音檔
- [ ] 重新整理後進度保留；送出後清除
- [ ] `?b=1`～`?b=6` 各跑一次，試算表的 `block` 欄位正確
- [ ] 網頁原始碼找不到任何系統名稱
- [ ] 斷網送出 → 出現備援畫面
- [ ] 請 3–5 位不知情的同學試做，記錄實際花費時間與卡住的地方（試測）

---

## 15. 上線與招募

- **試測**：上線前先找 3–5 人，依回饋修正。試測資料不列入正式分析（`version` 標記 `pilot`）。
- **發表會**：印 6 種 QR code（對應 6 卷）輪流發，說明「回家戴耳機再做」效果最好。
- **其他管道**：熱音社、通識課、電影社群、胡金銓影迷社團。
- **追蹤進度**：每天看各卷的有效份數，份數少的卷加強發放。
- **收集截止**：約 1/15，之後初步整理寄給中研院（#19）。

---

## 16. 倫理、隱私、版權注意事項

- **匿名**：不蒐集姓名、email、IP（Apps Script 本身不會記錄 IP）；`pid` 是前端隨機產生的 UUID。
- **同意**：首頁清楚寫明研究目的、時間、匿名、可隨時退出；勾選同意才能開始。
- **投稿前**：逐一確認目標期刊對「未經倫理審查的人類受試者研究」的要求，並在論文中寫清楚匿名與同意程序。
- **版權與聲音權**：網站公開放置〈大醉俠〉主題曲片段與 AI 生成的胡導演聲音。片段只用 17 秒並加上 `noindex`，仍建議先請老師確認是否需要家屬或版權方同意，並在網站註明「僅供學術研究使用」。
- **家屬訪談**（#2）不在網站範圍內，另外處理同意與錄音授權。

---

## 17. 時程

| 日期 | 項目 |
|---|---|
| 12/14–12/16 | Phase 1–2 |
| 12/17–12/18 | Phase 3–4；向團隊索取參考音；跟老師確認第 3 節待確認事項與剔除規則 |
| 12/19–12/21 | Phase 5–6，GitHub Pages 上線 |
| 12/22–12/24 | 試測 3–5 人並修正 |
| 12 月底 | 發表會發放 QR code；會後家屬小型訪談 |
| 約 1/15 | 回收截止 |
| 約 1/22 | 初步分析，email 中研院 |

---

## 附錄 A：條件代碼對照表

> 已移到 `analysis/conditions.csv`（不上傳公開 repo）。

## 附錄 B：分析計畫（給之後的 analyze.ipynb）

- **Part A 自然度**：各條件平均 MOS ± 95% 信賴區間；條件間比較用無母數檢定（Friedman／Wilcoxon，多重比較校正）；也可用混合效應模型（受試者為隨機效應）。
- **Part B 相似度**：各條件勝率；用含平手的 Bradley–Terry 模型（Davidson 延伸）估計每個條件的「像導演程度」量尺；重點看各 AI 版本是否顯著勝過原唱錨點（回應 #15）。
- **AI 態度**：前後測配對比較（Wilcoxon signed-rank），並依「是否為家屬／舊識」、「是否參加發表會」分組。
- **開放題**：主題分析，作為人文篇的質性材料。
