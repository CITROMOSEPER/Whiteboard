"""Stills of the second phone (build/b) around the given marks.  python peekb.py <videoN dir> mark ..."""
import sys, json, bisect
from pathlib import Path
from PIL import Image
d = Path(sys.argv[1]) / 'build'
A = json.loads((d / 'frames.json').read_text()); B = json.loads((d / 'b' / 'frames.json').read_text())
t0 = A['frames'][0][0]; m = {k: v - t0 for k, v in A['marks'].items()}
fr = [(t - t0, d / 'b' / 'frames' / n) for t, n in B['frames']]; ts = [t for t, _ in fr]
times = [m[k] + o for k in sys.argv[2:] if k in m for o in (0.8, 2.5, 4.5)]
ims = []
for t in times:
    i = max(0, bisect.bisect_right(ts, t) - 1); im = Image.open(fr[i][1]); im.thumbnail((240, 480)); ims.append(im)
rows = (len(ims) + 5) // 6
sh = Image.new('RGB', (240 * 6, ims[0].height * rows))
for j, im in enumerate(ims): sh.paste(im, ((j % 6) * 240, (j // 6) * im.height))
sh.save(d / 'peekB.jpg')
