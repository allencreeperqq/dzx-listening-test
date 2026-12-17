"""產生「本機測試用」的假音檔（WAV 內容、.mp3 檔名，Chrome/Firefox 可播放）。
正式上線前務必用 SPEC 第 4.2 節的 ffmpeg 指令產生真正的音檔覆蓋掉！
用法：python3 tools/make_placeholders.py [秒數]
"""
import math, struct, sys, wave, os
codes = ['k213','k225','k342','k382','k404','k489','k499','k500','k546','k653','k758','k813','k986']
sec = float(sys.argv[1]) if len(sys.argv) > 1 else 4.0
sr = 22050
os.makedirs('audio', exist_ok=True)
def write(path, freq):
    n = int(sec * sr)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        frames = bytearray()
        for i in range(n):
            t = i / sr
            env = min(1, t / 0.3, (sec - t) / 0.7)
            v = 0.2 * env * (math.sin(2*math.pi*freq*t) + 0.3*math.sin(2*math.pi*freq*2*t)) * (0.8 + 0.2*math.sin(2*math.pi*5*t))
            frames += struct.pack('<h', int(max(-1, min(1, v)) * 32767))
        w.writeframes(bytes(frames))
for i, c in enumerate(codes):
    write(f'audio/{c}.mp3', 220 * 2 ** (i / 12))
write('audio/ref_speech.mp3', 150)
open('audio/PLACEHOLDER_假音檔_請替換.txt', 'w').write('audio/ 內目前是測試用假音檔，正式上線前請替換成真正的刺激音檔與參考音。\n')
print('done')
