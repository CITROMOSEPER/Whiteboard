"""Checks a finished video before it goes to the user:
  python review.py <videoN dir> <name>
- a contact sheet of the final MP4 at each step (and a few moments between), build/contact.jpg
- the end card's QR code decoded from a frame of the final video (ZXing), at several sizes
- loudness (ebur128): close to -14 LUFS
- the stream's pixel format and colour (yuv420p, tv, bt709)."""
import json, re, subprocess, sys
from pathlib import Path
from PIL import Image
import zxingcpp
sys.path.insert(0, str(Path(__file__).parent))
import encode

APP_URL = 'https://citromoseper.github.io/Whiteboard/'


def frame(mp4, t, w=None):
    out = subprocess.run([encode.FFMPEG, '-loglevel', 'error', '-ss', f'{t:.2f}', '-i', str(mp4), '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-'], capture_output=True).stdout
    import io
    im = Image.open(io.BytesIO(out)).convert('RGB')
    if w: im.thumbnail((w, w * 2))
    return im


def main(d, name):
    d = Path(d); mp4 = d / 'out' / f'{name}.mp4'
    m = json.loads((d / 'build' / 'frames.json').read_text())['marks']
    start = m['intro'] - 0.05
    at = {k: v - start for k, v in m.items()}
    steps = sorted((k for k in at if k[0] == 's' and k[1:].isdigit()), key=lambda k: int(k[1:]))
    times = [2.5, at['reveal'] + 0.9]
    keys = steps + ['end']
    for a, b in zip(keys, keys[1:]):
        t0, t1 = at[a], at[b]
        times += [t0 + 0.8, t0 + (t1 - t0) * 0.55, t1 - 0.25]
    times.append(at['end'] + 3.5)
    cols, w = 6, 240
    ims = [frame(mp4, t, w) for t in times]
    rows = (len(ims) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * w, rows * ims[0].height), (0, 0, 0))
    for k, im in enumerate(ims): sheet.paste(im, ((k % cols) * w, (k // cols) * im.height))
    sheet.save(d / 'build' / 'contact.jpg', quality=88)
    print('contact sheet:', d / 'build' / 'contact.jpg', f'({len(ims)} frames)')
    print('  times:', ' '.join(f'{t:.1f}' for t in times))

    end = frame(mp4, at['end'] + 3.6)
    ok = True
    for sc in (1, 0.5, 0.3):
        got = [r.text for r in zxingcpp.read_barcodes(end.resize((int(end.width * sc), int(end.height * sc)), Image.LANCZOS))]
        print('  QR at', sc, got); ok = ok and got == [APP_URL]
    print('QR', 'OK' if ok else 'FAILED')

    r = subprocess.run([encode.FFMPEG, '-hide_banner', '-nostats', '-i', str(mp4), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    summ = r[r.rfind('Summary:'):]
    i = re.search(r'I:\s+(-?[\d.]+) LUFS', summ); tp = re.search(r'Peak:\s+(-?[\d.]+) dBFS', summ)
    print('loudness', i and i.group(1), 'LUFS, true peak', tp and tp.group(1), 'dBFS')
    info = subprocess.run([encode.FFMPEG, '-hide_banner', '-i', str(mp4)], capture_output=True, text=True).stderr
    v = re.search(r'Video: .*', info); a = re.search(r'Audio: .*', info); dur = re.search(r'Duration: ([\d:.]+)', info)
    print('video:', v and v.group(0)); print('audio:', a and a.group(0)); print('duration:', dur and dur.group(1))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
