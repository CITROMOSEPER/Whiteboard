"""Shared helpers for the promo videos from video 4 on (the calm format of video 3).

Kit(stage) wraps the stage with what every recording needs: picking tools and colours (checked),
the menu, selections, pen input with pressure, several fingers at once (taps, pinches), strokes
that end in a hold (shape snapping, scratch-out), handwriting from a small stroke font, the
opening and end cards, and a picture of the board for the cover."""
import asyncio, base64, math, random, time
from stage import smooth, ease, circle

APP_URL = 'https://citromoseper.github.io/Whiteboard/'
READ = 1.1        # caption up -> the action starts
LOOK = 1.6        # the action done -> the next caption

# A phone: no folder or file dialogs (the gallery lives in the browser, Save as… downloads).
PHONE = """
try { delete window.showDirectoryPicker; delete window.showSaveFilePicker; delete window.showOpenFilePicker; } catch (e) {}
try { window.showDirectoryPicker = undefined; window.showSaveFilePicker = undefined; window.showOpenFilePicker = undefined; } catch (e) {}
"""
# Captions under the app's menus, over its dialogs (as in video 3).
FULL_MENU = '#menu .squeezed { display: flex !important; } #menu hr.squeezed { display: block !important; }'
CAP_CSS = '''#promo-cap { z-index: 19 !important; }
body:has(.scrim.open) #promo-cap { z-index: 35 !important; }'''


def hide_tools(*tools):
    """CSS that takes dock tools out of a video they don't belong in."""
    sel = ', '.join(f'[data-tool="{t}"]' for t in tools if t != 'sticker')
    out = f'#dock :is({sel}) {{ display: none !important; }}' if sel else ''
    if 'sticker' in tools: out += '\n#btn-sticker { display: none !important; }'
    return out


# ---- A small handwriting font ---------------------------------------------------
# Each glyph: (advance, [strokes]); a stroke is a list of points in a box 1 high: y 0 is the top
# of a capital, 0.45 the top of an x, 1 the baseline, below 1 the descenders. The strokes are
# drawn through these points as smooth curves, slanted a little and never quite the same twice.
def _arc(cx, cy, rx, ry, a0, a1, n=14):
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


G = {
    '0': (.58, [_arc(.27, .5, .23, .49, -95, 268, 18)]),
    '1': (.40, [[(.06, .2), (.22, .02), (.22, 1)]]),
    '2': (.56, [_arc(.25, .27, .21, .25, 200, 370, 8) + [(.32, .66), (.04, 1), (.5, 1)]]),
    '3': (.54, [_arc(.23, .25, .2, .23, 210, 450, 9) + _arc(.24, .73, .23, .27, -90, 150, 9)[1:]]),
    '4': (.58, [[(.55, .68), (.03, .68), (.38, .02), (.38, 1)]]),
    '5': (.54, [[(.47, .02), (.12, .02), (.08, .46)] + _arc(.26, .71, .23, .28, -140, 150, 10)]),
    '6': (.54, [[(.44, .05), (.24, .16), (.09, .48)] + _arc(.27, .72, .19, .27, 180, 538, 14)]),
    '7': (.52, [[(.03, .02), (.5, .02), (.18, 1)]]),
    '8': (.54, [_arc(.27, .25, .18, .23, 90, 450, 12) + _arc(.27, .73, .23, .27, -90, 270, 14)[1:]]),
    '9': (.54, [_arc(.25, .28, .2, .26, 10, 372, 13) + [(.45, .5), (.42, 1)]]),
    'x': (.46, [[(.02, .46), (.42, 1)], [(.42, .46), (.02, 1)]]),
    'y': (.46, [[(.0, .46), (.2, .96)], [(.44, .46), (.14, 1.3), (.02, 1.32)]]),
    'a': (.48, [_arc(.22, .73, .2, .26, -15, -370, 14), [(.42, .47), (.42, 1)]]),
    'b': (.48, [[(.05, 0), (.05, 1)], _arc(.24, .73, .2, .26, 175, 538, 13)]),
    'c': (.44, [_arc(.23, .73, .2, .27, -40, -318, 12)]),
    'd': (.48, [_arc(.22, .73, .2, .26, 0, -360, 14), [(.42, 0), (.42, 1)]]),
    'e': (.46, [[(.04, .73), (.42, .72)] + _arc(.23, .73, .2, .27, -5, -320, 12)[1:]]),
    'f': (.40, [[(.42, .05), (.3, 0), (.2, .08), (.18, 1)], [(.02, .45), (.38, .45)]]),
    'g': (.48, [_arc(.22, .71, .2, .25, 0, -360, 14), [(.42, .46), (.42, 1.15), (.3, 1.32), (.06, 1.25)]]),
    'h': (.46, [[(.05, 0), (.05, 1)], [(.05, .66), (.16, .48), (.31, .47), (.39, .6), (.39, 1)]]),
    'i': (.22, [[(.1, .47), (.1, 1)], [(.1, .26), (.115, .275)]]),
    'k': (.44, [[(.05, 0), (.05, 1)], [(.38, .45), (.06, .75), (.4, 1)]]),
    'l': (.22, [[(.09, 0), (.09, 1)]]),
    'm': (.66, [[(.04, .47), (.04, 1)], [(.04, .63), (.14, .48), (.26, .5), (.31, .62), (.31, 1)], [(.31, .62), (.41, .48), (.53, .5), (.58, .62), (.58, 1)]]),
    'n': (.46, [[(.04, .47), (.04, 1)], [(.04, .63), (.16, .48), (.32, .5), (.38, .62), (.38, 1)]]),
    'o': (.48, [_arc(.23, .73, .21, .27, -90, 270, 14)]),
    'p': (.48, [[(.05, .47), (.05, 1.33)], _arc(.24, .72, .2, .25, 175, 538, 13)]),
    'r': (.36, [[(.05, .47), (.05, 1)], [(.05, .66), (.18, .49), (.34, .48)]]),
    's': (.42, [[(.37, .52), (.22, .46), (.06, .52), (.08, .66), (.32, .78), (.37, .92), (.2, 1), (.02, .94)]]),
    't': (.38, [[(.15, .15), (.15, .9), (.22, 1), (.34, .97)], [(.02, .46), (.34, .46)]]),
    'u': (.46, [[(.04, .47), (.04, .85), (.14, 1), (.3, .98), (.38, .85)], [(.38, .47), (.38, 1)]]),
    'v': (.44, [[(0, .47), (.2, 1), (.4, .47)]]),
    'w': (.6, [[(0, .47), (.13, 1), (.27, .6), (.41, 1), (.54, .47)]]),
    'z': (.44, [[(.03, .47), (.38, .47), (.03, 1), (.4, 1)]]),
    'A': (.56, [[(.0, 1), (.26, 0), (.52, 1)], [(.11, .64), (.42, .64)]]),
    'C': (.52, [_arc(.28, .5, .25, .5, -40, -320, 14)]),
    'F': (.46, [[(.05, 1), (.05, 0), (.42, 0)], [(.05, .48), (.34, .48)]]),
    'P': (.48, [[(.05, 1), (.05, 0), (.3, 0), (.42, .12), (.42, .3), (.3, .45), (.05, .45)]]),
    'T': (.50, [[(.0, 0), (.48, 0)], [(.24, 0), (.24, 1)]]),
    '+': (.54, [[(.26, .45), (.26, .97)], [(.02, .71), (.5, .71)]]),
    '-': (.46, [[(.04, .7), (.4, .7)]]),
    '=': (.50, [[(.04, .6), (.43, .6)], [(.04, .83), (.43, .83)]]),
    '(': (.30, [[(.25, 0), (.09, .3), (.05, .6), (.1, .95), (.25, 1.22)]]),
    ')': (.30, [[(.05, 0), (.21, .3), (.25, .6), (.2, .95), (.05, 1.22)]]),
    '.': (.20, [[(.08, .97), (.1, 1)]]),
    ',': (.20, [[(.1, .95), (.06, 1.15)]]),
    ':': (.22, [[(.09, .55), (.1, .57)], [(.09, .95), (.1, .97)]]),
    '/': (.40, [[(.36, 0), (.02, 1.05)]]),
    '!': (.24, [[(.11, .02), (.1, .7)], [(.1, .95), (.11, .97)]]),
    '?': (.44, [_arc(.21, .22, .19, .2, 200, 400, 8) + [(.21, .5), (.21, .7)], [(.21, .95), (.22, .97)]]),
    'π': (.54, [[(.02, .52), (.12, .46), (.5, .46)], [(.18, .48), (.13, 1)], [(.38, .48), (.38, .92), (.46, 1)]]),
    '√': (.62, [[(.0, .62), (.1, .55), (.24, 1), (.36, .02), (.62, .02)]]),
    ' ': (.32, []),
}


def handwriting(text, x, y, size, seed=7, slant=0.12):
    """Strokes (lists of screen points) for `text` written from (x, y), the baseline's start,
    `size` px high. '^' raises the next character (a small exponent)."""
    rnd = random.Random(seed)
    strokes, cx, up = [], x, False
    for ch in text:
        if ch == '^': up = True; continue
        adv, glyph = G[ch]
        k = size * (0.58 if up else 1.0)
        base = y - (size * 0.55 if up else 0)          # an exponent's baseline sits at the top of an x
        dx, dy = rnd.uniform(-0.02, 0.02), rnd.uniform(-0.02, 0.02)
        for st in glyph:
            pts = []
            for (gx, gy) in st:
                gx += dx + rnd.uniform(-0.012, 0.012); gy += dy + rnd.uniform(-0.012, 0.012)
                pts.append((cx + (gx + (1 - gy) * slant) * k, base - (1 - gy) * k))
            strokes.append(pts)
        cx += (adv + 0.1) * k
        up = False
    return strokes, cx


class Kit:
    def __init__(self, s):
        self.s, self.p = s, s.page

    # ---- the dock ----------------------------------------------------------------
    async def pick(self, c, tool='pen'):
        """A colour from the dock; a tap that didn't take (it happens, now and then) is tried again."""
        for _ in range(3):
            await self.s.tap_el(f'#swatches .swatch[data-color="{c}"]', ripple=False); await self.s.wait(0.2)
            if (await self.p.evaluate(f'WB.app.tools["{tool}"] && WB.app.tools["{tool}"].color')) == c: return
        raise SystemExit('could not pick ' + c)

    async def tool(self, t, ripple=True):
        for _ in range(4):
            await self.s.tap_el(f'#dock [data-tool="{t}"]', ripple=ripple); await self.s.wait(0.3)
            if await self.p.evaluate('WB.app.tools.tool') == t: return
        raise SystemExit('could not pick the tool ' + t)

    async def menu(self, act):
        for _ in range(3):                                   # the menu must really be open before its item is tapped
            await self.s.tap_el('#btn-menu'); await self.s.wait(0.5)
            if await self.p.evaluate("document.querySelector('#menu').classList.contains('open')"): break
        else: raise SystemExit('menu did not open')
        await self.p.evaluate("a => document.querySelector(`#menu [data-act=\"${a}\"]`).scrollIntoView({ block: 'nearest' })", act)
        await self.s.wait(0.15)
        await self.s.tap_el(f'#menu [data-act="{act}"]')

    async def close_settings(self):
        """Back to the top of Settings (its Done button scrolls away with it), then Done."""
        await self.scroll_to('#settings .sheet', '#settings .sheet-head', 0.8, pad=0)
        await self.s.wait(0.3)
        await self.s.tap_el('#settings [data-close]')
        await self.s.wait(0.5)
        if await self.is_open('#settings'): await self.p.keyboard.press('Escape'); await self.s.wait(0.4)

    async def swatches(self):
        """The colours the dock shows now (a phone's dock has room for only a few)."""
        return await self.p.evaluate("[...document.querySelectorAll('#swatches .swatch')].filter(e => e.offsetParent && e.getBoundingClientRect().width > 4).map(e => e.dataset.color)")

    async def is_open(self, sel):
        return await self.p.evaluate("s => { const e = document.querySelector(s); return !!e && e.classList.contains('open'); }", sel)

    async def until(self, js, timeout=10, what=''):
        t0 = time.time()
        while time.time() - t0 < timeout:
            if await self.p.evaluate(js): return
            await self.s.wait(0.1)
        await self.p.screenshot(path=str(self.s.out / 'missing.png'))
        raise SystemExit(f'timed out waiting for {what or js} (see build/missing.png); marks: ' + ', '.join(self.s.marks))

    # ---- selections ---------------------------------------------------------------
    async def sel_box(self):
        return await self.p.evaluate("""() => { const A = WB.app, v = A.view; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
            for (const o of A.selection) { const b = WB.fullBounds(o); x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); }
            return [x0 * v.zoom + v.x, y0 * v.zoom + v.y, (x1 - x0) * v.zoom, (y1 - y0) * v.zoom]; }""")

    async def deselect(self):
        await self.p.evaluate("PROMO.captionLow(false)")
        await self.p.keyboard.press('Escape'); await self.s.wait(0.3)
        if await self.p.evaluate('WB.app.selection.size'):
            await self.p.keyboard.press('Escape'); await self.s.wait(0.3)

    async def nsel(self):
        return await self.p.evaluate('WB.app.selection.size')

    # ---- input ----------------------------------------------------------------------
    async def stroke_hold(self, pts, dur, hold, corners=False, after=None):
        """A stroke that ends with the finger resting `hold` s before it lifts (shape snapping, scratch-out).
        after: more points to move through while still down, after the hold (turning a snapped shape)."""
        s = self.s
        pts = [tuple(q) for q in pts] if corners else smooth(pts)
        await self._path([pts[0]], start=True)
        await self._follow(pts, dur)
        await s.wait(hold)
        if after:
            await self._follow([pts[-1]] + list(after), 0.9)
            await s.wait(0.4)
        await s._touch('touchEnd', []); await s.wait(0.05)

    async def _path(self, pts, start=False):
        await self.s._touch('touchStart' if start else 'touchMove', pts)

    async def _follow(self, pts, dur, extra=None):
        """Moves the touch along pts over dur seconds (extra: fingers resting still beside it)."""
        lens = [0.0]
        for a, b in zip(pts, pts[1:]): lens.append(lens[-1] + math.dist(a, b))
        total = lens[-1] or 1; t0 = time.perf_counter(); i = 0
        while True:
            t = (time.perf_counter() - t0) / dur
            if t >= 1: break
            d = ease(t) * total
            while i < len(lens) - 2 and lens[i + 1] < d: i += 1
            a, b = pts[i], pts[min(i + 1, len(pts) - 1)]; k = (d - lens[i]) / ((lens[i + 1] - lens[i]) if i + 1 < len(lens) and lens[i + 1] > lens[i] else 1)
            await self.s._touch('touchMove', [(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)] + (extra or []))
            await asyncio.sleep(1 / 90)
        await self.s._touch('touchMove', [pts[-1]] + (extra or []))

    async def fingers_tap(self, pts, hold=0.08):
        """Two or three fingers set down together and lifted together (undo, redo)."""
        for x, y in pts: await self.p.evaluate('([x, y]) => PROMO.tap(x, y)', [x, y])
        await self.s._touch('touchStart', pts); await asyncio.sleep(hold)
        await self.s._touch('touchEnd', []); await asyncio.sleep(0.05)

    async def two_fingers(self, a0, b0, a1, b1, dur, ripple=True):
        """Two fingers from (a0, b0) to (a1, b1): a pinch, a spread or a two-finger pan."""
        if ripple:
            for x, y in (a0, b0): await self.p.evaluate('([x, y]) => PROMO.tap(x, y)', [x, y])
        await self.s._touch('touchStart', [a0, b0])
        t0 = time.perf_counter()
        while True:
            t = (time.perf_counter() - t0) / dur
            if t >= 1: break
            k = ease(t)
            await self.s._touch('touchMove', [(a0[0] + (a1[0] - a0[0]) * k, a0[1] + (a1[1] - a0[1]) * k), (b0[0] + (b1[0] - b0[0]) * k, b0[1] + (b1[1] - b0[1]) * k)])
            await asyncio.sleep(1 / 90)
        await self.s._touch('touchMove', [a1, b1]); await asyncio.sleep(0.1)
        await self.s._touch('touchEnd', []); await asyncio.sleep(0.05)

    async def drag_with_finger(self, pts, dur, extra, ripple=True, settle=0.25):
        """A drag while another finger rests on the screen (centred resize, 45° steps)."""
        s = self.s
        pts = smooth(pts)
        if ripple: await self.p.evaluate('([x, y]) => PROMO.tap(x, y)', list(pts[0]))
        await s._touch('touchStart', [pts[0]]); await s.wait(0.15)
        await self.p.evaluate('([x, y]) => PROMO.tap(x, y)', list(extra))
        await s._touch('touchMove', [pts[0], extra]); await s.wait(0.25)
        await self._follow(pts, dur, extra=[extra])
        await s.wait(settle)
        await s._touch('touchEnd', []); await s.wait(0.05)

    async def pen(self, pts, dur, pressure=None, corners=False):
        """A stylus stroke (a pen pointer, no finger), with pressure from `pressure(t)` (0..1 along the stroke)."""
        cdp = self.s.cdp
        pts = [tuple(q) for q in pts] if corners else smooth(pts)
        f = pressure or (lambda t: 0.5)
        ev = lambda kind, x, y, t, b=1: cdp.send('Input.dispatchMouseEvent', {'type': kind, 'x': x, 'y': y, 'button': 'left' if kind != 'mouseMoved' else 'none',
                                                                          'buttons': b, 'clickCount': 1, 'pointerType': 'pen', 'force': max(0.01, min(1, f(t)))})
        lens = [0.0]
        for a, b in zip(pts, pts[1:]): lens.append(lens[-1] + math.dist(a, b))
        total = lens[-1] or 1
        await cdp.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': pts[0][0], 'y': pts[0][1], 'buttons': 0, 'pointerType': 'pen', 'force': 0})
        await ev('mousePressed', *pts[0], 0)
        t0 = time.perf_counter(); i = 0
        while True:
            t = (time.perf_counter() - t0) / dur
            if t >= 1: break
            d = ease(t) * total
            while i < len(lens) - 2 and lens[i + 1] < d: i += 1
            a, b = pts[i], pts[i + 1]; k = (d - lens[i]) / ((lens[i + 1] - lens[i]) or 1)
            await ev('mouseMoved', a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, d / total)
            await asyncio.sleep(1 / 90)
        await ev('mouseMoved', *pts[-1], 1)
        await ev('mouseReleased', *pts[-1], 1, 0)
        await asyncio.sleep(0.05)

    async def write(self, text, x, y, size=30, speed=1.0, seed=7):
        """Writes `text` by hand from (x, y) (the baseline), a stroke at a time. Returns where it ended."""
        strokes, end = handwriting(text, x, y, size, seed)
        for st in strokes:
            L = sum(math.dist(a, b) for a, b in zip(st, st[1:]))
            await self.s.drag(st, (0.07 + L / 520) / speed)
            await asyncio.sleep(0.05 / speed)
        return end

    async def write_pen(self, text, x, y, size=30, speed=1.0, seed=7):
        strokes, end = handwriting(text, x, y, size, seed)
        for st in strokes:
            L = sum(math.dist(a, b) for a, b in zip(st, st[1:]))
            await self.pen(st, (0.07 + L / 520) / speed)
            await asyncio.sleep(0.05 / speed)
        return end

    async def slide(self, sel, frac, dur=0.9):
        """Drags a slider of the brush panel (vertical) to frac (0 bottom .. 1 top)."""
        x, y, w, h = await self.s.rect(sel)
        cur = await self.p.evaluate("s => Number(document.querySelector(s).getAttribute('aria-valuenow')) || 50", sel)
        horiz = w > h
        if horiz: a, b = (x + w * cur / 100, y + h / 2), (x + w * frac, y + h / 2)
        else: a, b = (x + w / 2, y + h * (1 - cur / 100)), (x + w / 2, y + h * (1 - frac))
        await self.s.drag([a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), b], dur, ripple=True, settle=0.2)

    async def scroll_to(self, scroller, target, dur=1.0, pad=60):
        """Glides a scrolling box until `target` is near its top (like a finger's flick)."""
        to = await self.p.evaluate("""([s, t, pad]) => { const g = document.querySelector(s), e = document.querySelector(t);
            return Math.max(0, Math.min(g.scrollHeight - g.clientHeight, g.scrollTop + e.getBoundingClientRect().top - g.getBoundingClientRect().top - pad)); }""", [scroller, target, pad])
        y0 = await self.p.evaluate("s => document.querySelector(s).scrollTop", scroller); t0 = time.perf_counter()
        while True:
            t = (time.perf_counter() - t0) / dur
            if t >= 1: break
            k = 1 - (1 - t) ** 3
            await self.p.evaluate("([s, y]) => { document.querySelector(s).scrollTop = y; }", [scroller, y0 + (to - y0) * k])
            await asyncio.sleep(1 / 60)
        await self.p.evaluate("([s, y]) => { document.querySelector(s).scrollTop = y; }", [scroller, to])

    # ---- the cards -----------------------------------------------------------------
    async def opening(self, words):
        p, s = self.p, self.s
        await p.evaluate("([k, t, m]) => PROMO.intro(k, t, m)", [words['kicker'], words['title'], words['mark']])
        await s.wait(0.6)
        await s.start()
        s.mark('intro')
        await p.evaluate("PROMO.introPlay()")
        await s.wait(3.5)
        s.mark('reveal')
        await p.evaluate("PROMO.introHide()")
        await s.wait(1.0)

    async def ending(self, shot=None):
        p, s = self.p, self.s
        await p.evaluate("PROMO.hideCaption()")
        await s.wait(0.4)
        s.mark('end')
        await p.evaluate("([u]) => PROMO.endCard(u, 'Whiteboard', 'Free. No download, no account.', 'Scan to start drawing')", [APP_URL])
        await s.wait(4.6)
        s.mark('stop')
        await s.stop()
        await p.screenshot(path=str(s.out / 'endcard.png'))

    async def step(self, n, text, sub='', read=READ):
        self.s.mark(f's{n}')
        await self.s.caption(n, text, sub)
        await self.s.wait(read)

    # ---- pictures for the cover -------------------------------------------------------
    async def art(self, name, pad=18, scale=5, only=None):
        """The board as it is, drawn by the app's own renderer (no bars, no selection)."""
        url = await self.p.evaluate("""([pad, scale]) => { const A = WB.app, R = A.doc, items = R.strokes, b = WB.contentBounds(items);
            const box = { x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad };
            return WB.renderToCanvas(items, box, scale, null).canvas.toDataURL('image/png'); }""", [pad, scale])
        (self.s.out / name).write_bytes(base64.b64decode(url.split(',', 1)[1]))

    async def shot(self, name, clip=None):
        """A screenshot (CSS-px clip x, y, w, h), captions hidden."""
        await self.p.evaluate("document.querySelector('#promo-cap').style.visibility = 'hidden'")
        kw = {'clip': dict(zip('x y width height'.split(), clip))} if clip else {}
        await self.p.screenshot(path=str(self.s.out / name), **kw)
        await self.p.evaluate("document.querySelector('#promo-cap').style.visibility = ''")
