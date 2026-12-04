"""Pre-record the museum guide with Kokoro TTS (Apache-2.0), one MP3 per sentence.

Setup (outside the repo):  pip install kokoro-onnx soundfile
Model files (kokoro-v1.0.onnx, voices-v1.0.bin):
  https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
Usage:
  node tools/narration/list-lines.mjs > lines.json
  python tools/narration/generate.py lines.json <model-dir> public/assets/audio/narration [voice] [speed]
Writes <key>.mp3 for every sentence plus manifest.json (the keys the game may play).
"""
import json, os, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

lines_path, model_dir, out_dir = sys.argv[1], sys.argv[2], sys.argv[3]
voice = sys.argv[4] if len(sys.argv) > 4 else 'bm_george'
speed = float(sys.argv[5]) if len(sys.argv) > 5 else 0.88
lines = json.load(open(lines_path, encoding='utf-8'))
os.makedirs(out_dir, exist_ok=True)
kokoro = Kokoro(os.path.join(model_dir, 'kokoro-v1.0.onnx'), os.path.join(model_dir, 'voices-v1.0.bin'))
style = voice
if '+' in voice:  # blend, e.g. "bm_george:0.6+am_onyx:0.4"
    parts = [p.split(':') for p in voice.split('+')]
    style = sum(kokoro.get_voice_style(n) * float(w) for n, w in parts)
keys = []
for key, text in lines.items():
    path = os.path.join(out_dir, f'{key}.mp3')
    if not os.path.exists(path):
        samples, rate = kokoro.create(text.replace('’', "'"), voice=style, speed=speed, lang='en-gb')
        tail = np.zeros(int(rate * 0.15), dtype=samples.dtype)
        sf.write(path, np.concatenate([samples, tail]), rate, format='MP3')
        print('wrote', key, text[:60])
    keys.append(key)
json.dump({'voice': voice, 'speed': speed, 'keys': sorted(keys)}, open(os.path.join(out_dir, 'manifest.json'), 'w'), indent=1)
print('done:', len(keys), 'sentences')
