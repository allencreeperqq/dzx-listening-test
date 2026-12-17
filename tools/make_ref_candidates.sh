#!/usr/bin/env bash
# 從導演說話錄音產生參考音候選（-20 LUFS，與刺激音檔一致），放在 analysis/ref_candidates/（不上傳）
# 用法：bash tools/make_ref_candidates.sh <說話錄音資料夾>
# 選定後：cp analysis/ref_candidates/<選的>.mp3 audio/ref_speech.mp3
set -euo pipefail
cd "$(dirname "$0")/.."
SRC="${1:?請給說話錄音資料夾}"
OUT=analysis/ref_candidates
mkdir -p "$OUT"

# 名稱|來源檔|起點秒|長度秒（長度留空 = 整段）
CANDS=(
  "A_Hu-1-7_full|Hu-1-7.mp3|0|"
  "B_Hu-007_full|Hu-007.mp3|0|"
  "C_Hu-002_64-73|Hu-002.mp3|64.0|9.6"
  "D_Hu-002_19-29|Hu-002.mp3|18.8|10.6"
  "E_Hu-01-5_full|Hu-01-5.mp3|0|"
)
for c in "${CANDS[@]}"; do
  IFS='|' read -r name file ss len <<< "$c"
  in="$SRC/$file"
  if [ -z "$len" ]; then len=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$in"); fi
  st=$(python3 -c "print(max(0, $len - 0.5))")
  ffmpeg -nostdin -hide_banner -loglevel error -y -ss "$ss" -t "$len" -i "$in" \
    -af "afade=t=in:d=0.15,afade=t=out:st=$st:d=0.5,loudnorm=I=-20:TP=-1.5:LRA=11" \
    -ar 44100 -ac 2 -b:a 128k "$OUT/$name.mp3"
  echo "✓ $OUT/$name.mp3 (${len%.*}s)"
done
