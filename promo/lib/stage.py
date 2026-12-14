"""Shared stage for recording promo videos of the Whiteboard app.

The app runs in Chrome (Playwright) at 432 x 768 CSS px x 2.5 = 1080 x 1920, in dark mode, with
its top bar and dock pulled inside the area TikTok, Reels and Shorts leave uncovered. Input is
real touch (Chrome DevTools Input.dispatchTouchEvent), so the app reacts exactly as to a finger,
and no cursor is ever drawn. Frames come from Chrome's screencast, with their timestamps, and are
turned into a steady 30 fps video afterwards (see promo/lib/encode.py)."""
import asyncio, json, math, os, socket, subprocess, sys, time
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]          # the app's repo
W, H, DSF = 432, 768, 2.5
TOP, BOTTOM = 62, 190                               # CSS px kept clear for the platforms' own buttons and captions


def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


INIT = """
(() => {
  try {
    localStorage.clear();
    localStorage.setItem('wb.settings', JSON.stringify({ theme: 'dark', snap: false, scratch: false, holdSelect: false, doubleSelect: false, lang: 'en', dockEdge: 'bottom', sideEdge: 'left' }));
    localStorage.setItem('wb.homeTip', '1');
  } catch (e) {}
})();
"""
STYLE = """
html { --top: %dpx !important; --bottom: %dpx !important; }
#brush-cursor { display: none !important; }
* { cursor: none !important; }
""" % (TOP, BOTTOM)


class Stage:
    def __init__(self, out_dir, extra_css='', init=''):
        self.extra_css = extra_css
        self.extra_init = init        # more script to run before the app loads (e.g. take away the file dialogs)
        self.out = Path(out_dir); self.out.mkdir(parents=True, exist_ok=True)
        self.frames = []          # (timestamp, filename)
        self.marks = {}           # name -> timestamp
        self.recording = False
        self.radius = 6           # a finger's touch radius (smaller: Chrome doesn't retarget it to a button nearby)

    async def __aenter__(self):
        self.port = free_port()
        self.server = subprocess.Popen([sys.executable, '-m', 'http.server', str(self.port), '--bind', '127.0.0.1'], cwd=str(ROOT),
                                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.pw = await async_playwright().start()
        self.browser = await self.pw.chromium.launch(channel='chrome', headless=True, args=['--force-color-profile=srgb', '--hide-scrollbars', f'--force-device-scale-factor={DSF}'])   # (without it, headless screencast frames come at CSS size)
        await self._open()
        return self

    async def _open(self, url=None):
        self.ctx = await self.browser.new_context(viewport={'width': W, 'height': H}, device_scale_factor=DSF, has_touch=True, is_mobile=True,
                                                  color_scheme='dark', locale='en-US', reduced_motion='no-preference')
        await self.ctx.add_init_script(INIT + self.extra_init)
        self.page = await self.ctx.new_page()
        self.cdp = await self.ctx.new_cdp_session(self.page)
        for _ in range(50):
            try:
                await self.page.goto(url or f'http://127.0.0.1:{self.port}/index.html', wait_until='load'); break
            except Exception:
                await asyncio.sleep(0.1)
        await self.page.add_style_tag(content=STYLE + self.extra_css)
        await self.page.add_script_tag(path=str(ROOT / 'promo' / 'lib' / 'overlay.js'))
        await self.page.evaluate("dispatchEvent(new Event('resize'))")
        await asyncio.sleep(1.2)
        await self.page.evaluate("dispatchEvent(new Event('resize'))")
        await asyncio.sleep(0.3)

    async def peer(self, out_dir, extra_css=None, init=None, url=None):
        """A second phone in the same browser (its own storage), recorded into its own folder:
        the same methods as the stage (taps, drags, start, stop), the same clock."""
        q = Stage(out_dir, self.extra_css if extra_css is None else extra_css, self.extra_init if init is None else init)
        q.port, q.browser, q.pw, q.server = self.port, self.browser, self.pw, None
        await q._open(url and url.replace('{base}', f'http://127.0.0.1:{self.port}/index.html'))
        q.marks = self.marks
        self.peers = getattr(self, 'peers', []) + [q]
        return q

    async def __aexit__(self, *a):
        if self.frames and not (self.out / 'frames.json').exists() or (self.frames and 'stop' not in self.marks):
            # a recording that stopped short: keep what it got, to look at (lib/peek.py)
            (self.out / 'frames.json').write_text(json.dumps({'frames': self.frames, 'marks': self.marks, 'size': [int(W * DSF), int(H * DSF)]}))
        for q in getattr(self, 'peers', []):
            if q.frames: (q.out / 'frames.json').write_text(json.dumps({'frames': q.frames, 'marks': q.marks, 'size': [int(W * DSF), int(H * DSF)]}))
        try: await self.browser.close()
        finally:
            await self.pw.stop()
            if self.server: self.server.terminate()

    # ---- recording --------------------------------------------------------------
    async def start(self):
        fdir = self.out / 'frames'; fdir.mkdir(exist_ok=True)
        for f in fdir.glob('*.jpg'): f.unlink()
        n = [0]

        def on_frame(ev):
            n[0] += 1
            name = f'{n[0]:06d}.jpg'
            import base64
            (fdir / name).write_bytes(base64.b64decode(ev['data']))
            self.frames.append((ev['metadata'].get('timestamp') or time.time(), name))
            asyncio.ensure_future(self.cdp.send('Page.screencastFrameAck', {'sessionId': ev['sessionId']}))
        self.cdp.on('Page.screencastFrame', on_frame)
        await self.cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 94, 'maxWidth': int(W * DSF), 'maxHeight': int(H * DSF), 'everyNthFrame': 1})
        self.t0 = time.time()
        await asyncio.sleep(0.3)

    def mark(self, name):
        self.marks[name] = time.time()

    async def stop(self):
        await asyncio.sleep(0.3)
        await self.cdp.send('Page.stopScreencast')
        await asyncio.sleep(0.2)
        (self.out / 'frames.json').write_text(json.dumps({'frames': self.frames, 'marks': self.marks, 'size': [int(W * DSF), int(H * DSF)]}))

    # ---- input -----------------------------------------------------------------
    async def _touch(self, kind, pts):
        await self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [
            {'x': x, 'y': y, 'id': i, 'radiusX': self.radius, 'radiusY': self.radius, 'force': 0.6} for i, (x, y) in enumerate(pts)]})

    async def tap(self, x, y, ripple=True, hold=0.06):
        if ripple: await self.page.evaluate('([x, y]) => PROMO.tap(x, y)', [x, y])
        await self._touch('touchStart', [(x, y)])
        await asyncio.sleep(hold)
        await self._touch('touchEnd', [])
        await asyncio.sleep(0.05)

    async def tap_el(self, sel, ripple=True, dx=0, dy=0):
        x, y = await self.center(sel)
        await self.tap(x + dx, y + dy, ripple)

    async def drag(self, pts, dur, ripple=False, settle=0.0, corners=False):
        """A finger along a path (a list of points), at an even pace, `dur` seconds in all.
        corners: straight lines from point to point (walls, a roof); otherwise a smooth curve through them."""
        pts = [tuple(p) for p in pts] if corners else smooth(pts)
        lens = [0.0]
        for a, b in zip(pts, pts[1:]): lens.append(lens[-1] + math.dist(a, b))
        total = lens[-1] or 1
        if ripple: await self.page.evaluate('([x, y]) => PROMO.tap(x, y)', list(pts[0]))
        await self._touch('touchStart', [pts[0]])
        t0 = time.perf_counter(); i = 0
        while True:
            t = (time.perf_counter() - t0) / dur
            if t >= 1: break
            s = ease(t) * total
            while i < len(lens) - 2 and lens[i + 1] < s: i += 1
            a, b = pts[i], pts[i + 1]; seg = (lens[i + 1] - lens[i]) or 1; k = (s - lens[i]) / seg
            await self._touch('touchMove', [(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)])
            await asyncio.sleep(1 / 90)
        await self._touch('touchMove', [pts[-1]])
        if settle: await asyncio.sleep(settle)
        await self._touch('touchEnd', [])
        await asyncio.sleep(0.04)

    async def type(self, text, delay=0.075):
        for ch in text:
            await self.page.keyboard.type(ch)
            await asyncio.sleep(delay)

    async def center(self, sel):
        r = await self.page.evaluate("s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }", sel)
        if r is None:
            await self.page.screenshot(path=str(self.out / 'missing.png'))
            raise SystemExit('not on the page: ' + sel + '  (see build/missing.png)')
        return r

    async def rect(self, sel):
        return await self.page.evaluate("s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }", sel)

    async def caption(self, n, text, sub=''):
        await self.page.evaluate('([n, t, s]) => PROMO.caption(n, t, s)', [n, text, sub])

    async def wait(self, s):
        await asyncio.sleep(s)


def ease(t):
    # gentle start and end, steady in the middle, like a hand
    return t * t * (3 - 2 * t) * 0.5 + t * 0.5


def smooth(pts, steps=6):
    """Catmull-Rom through the points, so strokes curve like a hand's."""
    if len(pts) < 3: return [tuple(p) for p in pts]
    out = []
    P = [pts[0]] + list(pts) + [pts[-1]]
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for s in range(steps):
            t = s / steps; t2 = t * t; t3 = t2 * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    out.append(tuple(pts[-1]))
    return out


def circle(cx, cy, r, start=-90, sweep=360, n=24, wobble=0.0):
    pts = []
    for i in range(n + 1):
        a = math.radians(start + sweep * i / n)
        rr = r * (1 + wobble * math.sin(i * 1.7))
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return pts
