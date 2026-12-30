"""Records every line the pieces speak (PIECE_LINES in js/utils/voices.js) as voices/<kind>-<n>.mp3.

    python voices/make_voices.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> [kind ...]

Needs node on the PATH (or in NODE) and: pip install kokoro-onnx lameenc. The voices are Kokoro's (Apache 2.0), an
open neural speech model; it runs on this computer, and nobody's own voice was copied. Run it again after changing a
line: voices/lines.json keeps the words each file says, and tests/voices.test.js compares them with the game's.
"""
import json, os, subprocess, sys
from pathlib import Path
import lameenc
import numpy as np
from kokoro_onnx import Kokoro

HERE = Path(__file__).resolve().parent
# the pawn, in his helmet too, is a man and the bishop a woman (the user, 2026-12-29)
# who speaks for each kind: voice, pace, and a slight lift or drop of the pitch (1 is the voice as it is)
CAST = {
    'pawn': ('am_echo', 1.0, 1.05), 'fortified': ('am_echo', 1.0, 1.0), 'knight': ('bm_fable', 1.1, 1.0),
    'bishop': ('af_heart', .92, 1.0), 'rook': ('am_onyx', .9, .96), 'queen': ('bf_emma', .95, 1.0),
    'king': ('bm_george', .88, 1.0), 'king-m': ('bm_george', .88, 1.0), 'siege': ('am_fenrir', 1.0, .96),
    'mage': ('bf_isabella', .92, 1.0), 'paladin': ('bm_daniel', 1.0, 1.0), 'guardian': ('am_michael', .95, .95),
    'pip': ('am_puck', .95, 1.04), 'magpie': ('am_liam', .95, 1.0),
}
LOUD, PEAK = .11, .89      # every line as loud as the next

read = "const s=require('fs').readFileSync(process.argv[1],'utf8');const a=s.indexOf('const PIECE_LINES'),b=s.indexOf('\\n};',a)+3;" \
       "console.log(JSON.stringify(new Function(s.slice(a,b)+'return PIECE_LINES')()))"
lines = {k: v['say'] + v['cross'] for k, v in json.loads(subprocess.run(
    [os.environ.get('NODE', 'node'), '-e', read, str(HERE.parent / 'js/utils/voices.js')], capture_output=True, text=True, encoding='utf-8', check=True).stdout).items()}
model = Kokoro(str(Path(sys.argv[1]) / 'kokoro-v1.0.onnx'), str(Path(sys.argv[1]) / 'voices-v1.0.bin'))
for kind in sys.argv[2:] or lines:
    voice, pace, pitch = CAST[kind]
    for n, text in enumerate(lines[kind]):
        x, rate = model.create(text, voice=voice, speed=pace / pitch, lang='en-gb' if voice[0] == 'b' else 'en-us')
        if pitch != 1:
            x = np.interp(np.arange(0, len(x) - 1, pitch), np.arange(len(x)), x)
        on = np.flatnonzero(np.abs(x) > .02 * np.abs(x).max())      # no silence before the first word or after the last
        x = x[max(0, on[0] - 240):on[-1] + 1200].astype(np.float64)
        x[:120] *= np.linspace(0, 1, 120)
        x[-900:] *= np.linspace(1, 0, 900)
        x *= LOUD / np.sqrt(np.mean(x[np.abs(x) > .05 * np.abs(x).max()] ** 2))
        x = np.tanh(x / PEAK) * PEAK
        mp3 = lameenc.Encoder()
        mp3.set_bit_rate(56); mp3.set_in_sample_rate(rate); mp3.set_channels(1); mp3.set_quality(2); mp3.silence()
        (HERE / f'{kind}-{n}.mp3').write_bytes(bytes(mp3.encode((x * 32767).astype(np.int16).tobytes())) + bytes(mp3.flush()))
        print(f'{kind}-{n} {len(x) / rate:.2f}s  {text}')
(HERE / 'lines.json').write_text(json.dumps(lines, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
