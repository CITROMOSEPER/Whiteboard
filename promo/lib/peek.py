"""A quick look at a recording in progress: stills from build/ around each mark.  python peek.py <videoN dir> [mark ...]"""
import sys, json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import encode
d = Path(sys.argv[1]); frames, m = encode.load(d / 'build')
keys = [k for k in sys.argv[2:] if k in m] or sorted(m, key=m.get)
times = []
for k in keys:
    nxt = sorted(v for v in m.values() if v > m[k])
    t1 = nxt[0] if nxt else frames[-1][0]
    times += [m[k] + 0.6, (m[k] + t1) / 2, t1 - 0.15]
encode.contact(d / 'build', times, d / 'build' / 'peek.jpg', cols=6, w=240)
print(' '.join(f'{k}:{m[k]:.1f}' for k in keys))
