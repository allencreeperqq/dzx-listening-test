#!/usr/bin/env bash
# 把 Drive「完整版」資料夾的 13 個 MP3 轉成聽測用刺激音檔 audio/k###.mp3（SPEC 第 4.2 節）
# 需要 ffmpeg；代碼對照讀 analysis/conditions.csv（不上傳 repo）。
#
# 用法：
#   bash tools/make_stimuli.sh <完整版資料夾> [參考音檔]
# 例：
#   bash tools/make_stimuli.sh ~/Downloads/完整版 ~/Downloads/ref_interview.wav
set -euo pipefail
cd "$(dirname "$0")/.."

SRC_DIR="${1:?請給「完整版」資料夾路徑}"
REF="${2:-}"
MAP="analysis/conditions.csv"
START=50.8; DUR=16.8
AF="afade=t=in:d=0.3,afade=t=out:st=16.1:d=0.7,loudnorm=I=-20:TP=-1.5:LRA=11"

command -v ffmpeg >/dev/null || { echo "找不到 ffmpeg，請先安裝（例：sudo apt install ffmpeg）"; exit 1; }
[ -f "$MAP" ] || { echo "找不到 $MAP"; exit 1; }

# 先確認 13 個檔案都在，避免只轉了一半、真假音檔混在一起
fail=0
while IFS=, read -r code system set desc file; do
  [ -f "$SRC_DIR/$file" ] || { echo "✗ 缺檔：$SRC_DIR/$file"; fail=$((fail+1)); }
done < <(tail -n +2 "$MAP")
if [ "$fail" -gt 0 ]; then
  echo "有 $fail 個檔案找不到，沒有轉換任何檔案。請確認資料夾路徑（應直接包含 13 個 MP3）。"
  exit 1
fi

ok=0
while IFS=, read -r code system set desc file; do
  in="$SRC_DIR/$file"
  ffmpeg -nostdin -hide_banner -loglevel error -y -ss "$START" -t "$DUR" -i "$in" \
    -af "$AF" -ar 44100 -ac 2 -b:a 128k "audio/$code.mp3"
  echo "✓ audio/$code.mp3"; ok=$((ok+1))
done < <(tail -n +2 "$MAP")

if [ -n "$REF" ]; then
  # 參考音：不剪輯，只做淡入淡出與相同響度
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$REF")
  st=$(python3 -c "print(max(0, $d - 0.7))")
  ffmpeg -hide_banner -loglevel error -y -i "$REF" \
    -af "afade=t=in:d=0.3,afade=t=out:st=$st:d=0.7,loudnorm=I=-20:TP=-1.5:LRA=11" \
    -ar 44100 -ac 2 -b:a 128k audio/ref_speech.mp3
  echo "✓ audio/ref_speech.mp3"
fi

rm -f "audio/PLACEHOLDER_假音檔_請替換.txt"
echo "完成：已產生 $ok 個刺激音檔。"
