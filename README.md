# 〈大醉俠〉AI 歌聲線上聽測

純靜態網站（HTML/CSS/JS，無框架、無建置），架在 GitHub Pages；作答以 Google Apps Script 寫進 Google 試算表。完整規格見 `SPEC.md`。

## 檔案

| 檔案 | 用途 |
|---|---|
| `index.html` / `style.css` / `app.js` | 聽測網站本體（7 個步驟） |
| `config.js` | **所有可調參數**：後端網址、音檔清單、參考音、文案、問卷題目 |
| `design.js` | 6 卷分卷、隨機順序、重複題、注意力題 |
| `test-design.html` | 打開即自動檢查分卷設計（78 組、每卷每條件 2 次） |
| `audio/` | 13 個刺激音檔 `k###.mp3` + 參考音 `ref_speech.mp3` |
| `backend/apps-script.gs` | 貼到 Google Apps Script 用（網站不載入） |
| `analysis/` | ⚠ 解盲對照表與完整規格，已列入 `.gitignore`，**不可上傳** |
| `tools/make_placeholders.py` | 產生本機測試用的假音檔 |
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

1. **替換音檔**：`audio/` 目前是假音檔（4 秒的嗡嗡聲）。依 SPEC 4.2 節用 ffmpeg 產生真正的 13 個片段，並向團隊索取參考音，用相同響度參數處理成 `audio/ref_speech.mp3`。替換後刪除 `audio/PLACEHOLDER_假音檔_請替換.txt`。
   ```bash
   ffmpeg -ss 50.8 -t 16.8 -i 輸入.mp3 \
     -af "afade=t=in:d=0.3,afade=t=out:st=16.1:d=0.7,loudnorm=I=-20:TP=-1.5:LRA=11" \
     -ar 44100 -ac 2 -b:a 128k audio/k代碼.mp3
   ```
   代碼與原始檔的對照在 `analysis/conditions.csv`。也可以把 Drive「完整版」整個資料夾下載下來，一次轉完：
   ```bash
   bash tools/make_stimuli.sh ~/Downloads/完整版 [參考音檔]
   ```
2. **設定後端**：依 SPEC 第 13 節部署 `backend/apps-script.gs`，把網址貼到 `config.js` 的 `ENDPOINT`。
3. 確認 `analysis/` 沒有被 commit：`git status` 不應出現它。

## 更新內容

- **文案、問卷題目、選項**：改 `config.js` 的 `TEXT`、`PRE_QUESTIONS`、`ATTITUDE`、`OPEN_QUESTIONS`。
- **換音檔**：同名覆蓋 `audio/k###.mp3` 即可。若條件數量改變，需同步修改 `CODES`（分卷公式要求條件數為質數才能完美平衡）。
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
網址：`https://<帳號>.github.io/dzx-listening-test/`；6 卷 QR code 分別加 `?b=1` … `?b=6`。

## 資料

一份作答 = 試算表一列，`raw` 欄是完整 JSON（格式見 SPEC 第 8 節）。補充欄位：

- `pairs[].answer`：`X`／`same`（無法區別）／`Y`
- `attention.trials`：注意力題（不在 `pairs` 內）
- `mos_repeat.flag`：重複題前後差 ≥ 3
- `headphone.trials[].order`：三個音的類型順序（`quiet` 為正確答案）
- `block_assigned`：`url`（QR code 指定）或 `random`
- `prior_completion`：這台裝置之前已完成過
- `step_times`：每一步的開始時間

在 Apps Script 編輯器手動執行 `countByBlock()` 可看各卷有效份數。
