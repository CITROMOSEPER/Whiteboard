"""Two phones side by side (videos about more than one device: live boards, cloud sync).

The first phone (build/) is recorded full screen; a second one (build/b/) from the mark 'split' on.
From 'split' to 'end' the picture shows both phones, scaled down, side by side on the dark board,
each with a label above it, and the step captions over them. Before 'split' the first phone fills
the frame (with the captions drawn over it); from 'end' (the end card) it fills it again.
The captions are drawn here, not in the phones (record.py hides them there and logs them to
build/caps.json), so they stay full size over the two small phones.

compose(here, labels) -> the callback for makevid.build(inset=...)."""
import asyncio, bisect, json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
from playwright.async_api import async_playwright

W, H = 1080, 1920
S = 0.45                                     # the phones' scale
PW, PH = int(W * S), int(H * S)
GAP = (W - 2 * PW) // 3
PY = 560                                     # their top
CAP_Y = 300                                  # the caption's top (where the overlay puts it: (--top + 58) × 2.5)
LAB_Y = PY - 76

CAP_HTML = """<!doctype html><html><head><meta charset="utf-8"><style>
html, body { margin: 0; background: transparent; }
.cap { display: inline-flex; align-items: center; gap: 10px; padding: 8px 16px 8px 8px; border-radius: 999px; white-space: nowrap; margin: 30px;
  background: rgba(28, 28, 30, 0.92); box-shadow: 0 10px 30px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.10);
  font: 700 19px/1.1 "Segoe UI Variable Display", "Segoe UI", sans-serif; color: #fff; letter-spacing: -0.2px; }
.cap b { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: #1a6bff; font-size: 16px; }
.cap b:empty { display: none; }
.cap small { font-weight: 500; color: #a1a1a6; font-size: 15px; margin-left: 2px; }
.lab { display: inline-flex; align-items: center; gap: 8px; margin: 30px; padding: 6px 14px 6px 10px; border-radius: 999px; background: rgba(255,255,255,0.08);
  font: 700 16px/1 "Segoe UI Variable Display", "Segoe UI", sans-serif; color: #fff; letter-spacing: 0.4px; }
.lab i { width: 12px; height: 12px; border-radius: 50%; }
</style></head><body></body></html>"""


async def _pills(caps, labels, out):
    """Each caption and label as a transparent PNG, drawn by Chrome at 2.5× like the phones."""
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome')
        pg = await b.new_page(viewport={'width': 600, 'height': 200}, device_scale_factor=2.5)
        await pg.set_content(CAP_HTML)
        files = []
        for i, (n, text, sub) in enumerate(caps):
            await pg.evaluate("""([n, t, s]) => { document.body.innerHTML = '<div class="cap"><b></b><span></span></div>';
                document.querySelector('b').textContent = n === '' || n == null ? '' : String(n);
                document.querySelector('span').innerHTML = t + (s ? ' <small>' + s + '</small>' : ''); }""", [n, text, sub])
            f = out / f'cap{i}.png'; await pg.locator('.cap').screenshot(path=str(f), omit_background=True); files.append(f)
        labs = []
        for i, (text, color) in enumerate(labels):
            await pg.evaluate("([t, c]) => { document.body.innerHTML = '<div class=\"lab\"><i></i><span></span></div>'; document.querySelector('i').style.background = c; document.querySelector('span').textContent = t; }", [text, color])
            f = out / f'lab{i}.png'; await pg.locator('.lab').screenshot(path=str(f), omit_background=True); labs.append(f)
        await b.close()
    return files, labs


def _board():
    bg = Image.new('RGB', (W, H), (28, 28, 30)); d = ImageDraw.Draw(bg)
    for y in range(25, H, 50):
        for x in range(25, W, 50): d.ellipse([x - 2.7, y - 2.7, x + 2.7, y + 2.7], fill=(58, 58, 60))
    glow = Image.new('L', (W, H), 0); ImageDraw.Draw(glow).ellipse([W / 2 - 520, 520, W / 2 + 520, 1560], fill=70)
    glow = glow.filter(ImageFilter.GaussianBlur(160))
    return Image.composite(Image.new('RGB', (W, H), (26, 107, 255)), bg, glow)


def _mask(w, h, r):
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=255)
    return m


def compose(here, labels=(('You', '#ff3b30'), ('A friend', '#34c759'))):
    here = Path(here); build = here / 'build'
    A = json.loads((build / 'frames.json').read_text()); B = json.loads((build / 'b' / 'frames.json').read_text())
    t0 = A['frames'][0][0]
    marks = {k: v - t0 for k, v in A['marks'].items()}
    fb = [(t - t0, build / 'b' / 'frames' / n) for t, n in B['frames']]; tb = [t for t, _ in fb]
    caps = json.loads((build / 'caps.json').read_text())
    cap_t = [c[0] - t0 for c in caps]
    files, labs = asyncio.run(_pills([c[1:] for c in caps], labels, build))
    cap_im = [Image.open(f).convert('RGBA') for f in files]
    lab_im = [Image.open(f).convert('RGBA') for f in labs]
    board = _board(); mask = _mask(PW, PH, 34)
    frame_rim = Image.new('RGBA', (PW + 8, PH + 8), (0, 0, 0, 0))
    ImageDraw.Draw(frame_rim).rounded_rectangle([0, 0, PW + 7, PH + 7], radius=38, fill=(255, 255, 255, 34))
    split, end = marks['split'], marks['end']

    def cap_at(t):
        i = bisect.bisect_right(cap_t, t) - 1
        if i < 0 or t >= end - 0.4: return None, 0
        return cap_im[i], min(1, (t - cap_t[i]) / 0.25)

    def put_cap(im, t):
        c, a = cap_at(t)
        if c is None: return
        if a < 1:
            c = c.copy(); c.putalpha(c.getchannel('A').point(lambda v: int(v * a)))
        im.paste(c, ((W - c.width) // 2, CAP_Y - 75 + int((1 - a) * -20)), c)

    def b_at(t):
        i = max(0, bisect.bisect_right(tb, t) - 1)
        return Image.open(fb[i][1]).convert('RGB')

    def make(start, fps, n):
        out = []
        for i in range(n):
            t = start + i / fps
            if t < split:
                out.append(lambda im, t=t: (put_cap(im, t), im)[1])
            elif t < end:
                out.append(lambda im, t=t: frame(im, t))
            else:
                out.append(None)
        return out

    def place(canvas, im, x, y, w, h):
        im = im.resize((w, h), Image.LANCZOS)
        canvas.paste(im, (x, y), _mask(w, h, max(8, int(34 * w / PW))) if (w, h) != (PW, PH) else mask)

    def frame(a, t):
        k = min(1, (t - split) / 0.7); k = k * k * (3 - 2 * k)        # eased, 0.7 s from full screen to side by side
        c = board.copy()
        ax, ay = int(GAP * k), int(PY * k)
        aw, ah = int(W + (PW - W) * k), int(H + (PH - H) * k)
        bx = int(W + (W - GAP - PW - W) * k)
        if k >= 1:
            c.paste(frame_rim, (GAP - 4, PY - 4), frame_rim); c.paste(frame_rim, (W - GAP - PW - 4, PY - 4), frame_rim)
        place(c, a, ax, ay, aw, ah)
        place(c, b_at(t), bx, PY, PW, PH)
        if k >= 1:
            for j, (lab, x) in enumerate(zip(lab_im, (GAP, W - GAP - PW))):
                c.paste(lab, (x + (PW - lab.width) // 2, LAB_Y), lab)
        put_cap(c, t)
        return c
    return make
