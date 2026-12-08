"""Video 2: saving and opening, the gallery in detail. Records the demo's frames into build/ (see make.py).

It starts from video 1's finished drawing ("My house"), drawn before the recording starts, and
answers the question everyone asks next: but how do I save this?"""
import asyncio, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from stage import Stage, circle

APP_URL = 'https://citromoseper.github.io/Whiteboard/'
HERE = Path(__file__).parent
# Stickers and the laser have videos of their own: out of the dock here, so it has room for more colours.
CSS = '''#btn-sticker, #dock [data-tool="laser"] { display: none !important; }
/* The gallery sits below the step captions and above the platforms' captions, so neither covers it. */
@media (max-width: 600px) { #gallery.scrim { padding-top: 168px; padding-bottom: calc(var(--bottom) - 6px); } #gallery .sheet.wide { height: 100%; } #g-grid { grid-template-columns: repeat(3, 1fr) !important; gap: 12px 8px !important; } }
/* Captions: under the app's menu (which then covers them for a moment), over the gallery. */
#promo-cap { z-index: 19 !important; }
body:has(.scrim.open) #promo-cap { z-index: 35 !important; }'''
# A phone: no folder or file dialogs (Chrome on a computer has them). The gallery then lives in the
# browser, as on every phone and tablet, and "Save as…" saves to Downloads.
PHONE = """
try { delete window.showDirectoryPicker; delete window.showSaveFilePicker; delete window.showOpenFilePicker; } catch (e) {}
try { window.showDirectoryPicker = undefined; window.showSaveFilePicker = undefined; window.showOpenFilePicker = undefined; } catch (e) {}
"""


def zigzag(x0, y0, x1, y1, rows):
    pts, h = [], (y1 - y0) / max(1, rows - 1)
    for i in range(rows):
        y = y0 + h * i
        pts += [(x0, y), (x1, y + h * 0.3)] if i % 2 == 0 else [(x1, y), (x0, y + h * 0.3)]
    return pts


async def main():
    s = Stage(HERE / 'build', CSS, init=PHONE)
    async with s:
        p = s.page
        sw = lambda c: f'#swatches .swatch[data-color="{c}"]'

        async def pick(c):
            # a colour from the dock; a tap that didn't take (it happens, now and then) is tried again
            for _ in range(3):
                await s.tap_el(sw(c), ripple=False); await s.wait(0.15)
                if await p.evaluate('WB.app.tools.pen.color') == c: return
            raise SystemExit('could not pick ' + c)

        async def menu(act):
            for _ in range(3):                                   # the menu must really be open before its item is tapped
                await s.tap_el('#btn-menu'); await s.wait(0.45)
                if await p.evaluate("document.querySelector('#menu').classList.contains('open')"): break
            else: raise SystemExit('menu did not open')
            await s.tap_el(f'#menu [data-act="{act}"]')

        async def hold_drag(pts, dur, hold=0.5):
            # press and hold (a tile lifts), then drag it along the path
            from stage import smooth, ease
            import math, time
            pts = smooth(pts)
            await p.evaluate('([x, y]) => PROMO.tap(x, y)', list(pts[0]))
            await s._touch('touchStart', [pts[0]]); await s.wait(hold)
            lens = [0.0]
            for a, b in zip(pts, pts[1:]): lens.append(lens[-1] + math.dist(a, b))
            total = lens[-1] or 1; t0 = time.perf_counter(); i = 0
            while True:
                t = (time.perf_counter() - t0) / dur
                if t >= 1: break
                d = ease(t) * total
                while i < len(lens) - 2 and lens[i + 1] < d: i += 1
                a, b = pts[i], pts[i + 1]; k = (d - lens[i]) / ((lens[i + 1] - lens[i]) or 1)
                await s._touch('touchMove', [(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)])
                await s.wait(1 / 90)
            await s._touch('touchMove', [pts[-1]]); await s.wait(0.25)
            await s._touch('touchEnd', []); await s.wait(0.05)

        tile = lambda name: f'#g-grid .g-icon[aria-label="Open: {name}"]'
        more = lambda name: f'#g-grid .g-more[aria-label="{name}"]'

        # ---- Yesterday's drawing, made before the recording starts (video 1's house) ----
        await s.tap_el('#doc-title', ripple=False)
        await p.keyboard.press('Control+A'); await p.keyboard.type('My house'); await p.keyboard.press('Enter')
        await s.drag([(150, 330), (150, 430), (252, 430), (252, 330), (150, 330)], 1.0, corners=True)
        await s.drag([(96, 432), (190, 436), (300, 431), (392, 435)], 0.6)
        await pick('#ff3b30')
        await s.drag([(136, 336), (201, 274), (266, 336), (136, 336)], 0.75, corners=True)
        await pick('#ff9500')
        await s.drag([(186, 430), (186, 388), (216, 388), (216, 430)], 0.5, corners=True)
        await pick('#ffcc00')
        x, y, w, h = await s.rect('#sl-size')
        await s.drag([(x + w / 2, y + h * 0.72), (x + w / 2, y + h * 0.42)], 0.2, settle=0.1)
        await s.drag(circle(130, 191, 15, n=18) + circle(130, 191, 6, n=10), 0.3)
        x, y, w, h = await s.rect('#sl-size')
        await s.drag([(x + w / 2, y + h * 0.42), (x + w / 2, y + h * 0.12)], 0.2, settle=0.1)
        x, y, w, h = await s.rect('#sl-opacity')
        await s.drag([(x + w / 2, y + h * 0.1), (x + w / 2, y + h * 0.72)], 0.2, settle=0.1)
        await s.drag(circle(130, 191, 38, start=200, sweep=370, n=28), 0.3)
        x, y, w, h = await s.rect('#sl-opacity')                   # back to full opacity and the usual pen for later
        await s.drag([(x + w / 2, y + h * 0.72), (x + w / 2, y + h * 0.05)], 0.2, settle=0.1)
        x, y, w, h = await s.rect('#sl-size')
        await s.drag([(x + w / 2, y + h * 0.12), (x + w / 2, y + h * 0.72)], 0.3, settle=0.1)
        await s.tap_el('#dock [data-tool="text"]', ripple=False); await s.wait(0.2)
        await s.tap(108, 478, ripple=False); await s.wait(0.2)
        await p.keyboard.type('Home sweet home'); await s.wait(0.2)
        await s.tap_el('#dock [data-tool="highlighter"]', ripple=False); await s.wait(0.2)
        await s.drag([(104, 482), (200, 480), (292, 481)], 0.3)
        for _ in range(4):                                       # back to the pen (a tap now and then doesn't take)
            await s.tap_el('#dock [data-tool="pen"]', ripple=False); await s.wait(0.25)
            if await p.evaluate('WB.app.tools.tool') == 'pen': break
        await pick('#ffffff')
        await s.wait(0.6)

        downloads = []
        p.on('download', lambda d: downloads.append(d))

        await s.start()
        await s.wait(0.6)

        # 1. Save it into the gallery
        s.mark('s1')
        await s.caption(1, 'Save to gallery', 'from the menu')
        await s.wait(0.8)
        await menu('save-gallery')
        await s.wait(1.4)

        # 2. The gallery: every board, with a preview
        s.mark('s2')
        await s.caption(2, 'Open the gallery', 'with previews')
        await s.wait(0.6)
        await menu('gallery')
        await s.wait(1.8)

        # 3. A folder, named
        s.mark('s3')
        await s.caption(3, 'New folder', 'name it')
        await s.wait(0.5)
        await s.tap_el('#g-new')
        await s.wait(0.5)
        await p.keyboard.press('Control+A')
        await s.type('Art', 0.12)
        await p.keyboard.press('Enter')
        await s.wait(0.8)

        # 4. Give it a colour
        s.mark('s4')
        await s.caption(4, 'Colour it', 'tap ⋯')
        await s.wait(0.5)
        await s.tap_el(more('Art'))
        await s.wait(0.6)
        await s.tap_el('#g-menu .g-colors .swatch:nth-child(3)')
        await s.wait(0.9)

        # 5. Drag the board into it, then look inside
        s.mark('s5')
        await s.caption(5, 'Drag boards in', 'hold, then drag')
        await s.wait(0.5)
        (fx, fy), (hx, hy) = await s.center(tile('Art')), await s.center(tile('My house'))
        await hold_drag([(hx, hy), ((hx + fx) / 2, (hy + fy) / 2 + 30), (fx, fy)], 0.8)
        await s.wait(0.7)
        await s.tap_el(tile('Art'))
        await s.wait(1.1)

        # 6. The ⋯ menu: open, rename, duplicate, move, delete
        s.mark('s6')
        await s.caption(6, 'Rename, copy, move', 'tap ⋯')
        await s.wait(0.5)
        await s.tap_el(more('My house'))
        await s.wait(1.0)
        await s.tap_el('#g-menu .mi:nth-child(3)')                 # Duplicate
        await s.wait(1.1)

        # 7. Back up the whole gallery (the footer)
        s.mark('s7')
        await s.caption(7, 'Back up everything', 'one file')
        await s.wait(0.6)
        await s.tap_el('#g-back')
        await s.wait(0.7)
        bk = await p.evaluate("[...document.querySelectorAll('#g-foot button')].findIndex(b => /back up/i.test(b.textContent))")
        await s.tap_el(f'#g-foot button:nth-of-type({bk + 1})' if bk >= 0 else '#g-foot button')
        await s.wait(1.4)

        # 8. A new board, straight from the gallery
        s.mark('s8')
        await s.caption(8, 'Start another', 'New board')
        await s.wait(0.5)
        await s.tap_el('#gallery [data-close]')
        await s.wait(0.5)
        await menu('new')
        await s.wait(0.6)
        await s.tap_el('#doc-title')
        await p.keyboard.press('Control+A')
        await s.type('Stars', 0.1)
        await p.keyboard.press('Enter')
        await pick('#ffcc00')
        star = lambda cx, cy, r: [(cx + (r if i % 2 == 0 else r * 0.42) * __import__('math').cos(__import__('math').radians(-90 + 36 * i)),
                                   cy + (r if i % 2 == 0 else r * 0.42) * __import__('math').sin(__import__('math').radians(-90 + 36 * i))) for i in range(11)]
        await s.drag(star(200, 330, 60), 0.9, corners=True)
        await pick('#ff9500')
        await s.drag(star(300, 250, 30), 0.6, corners=True)
        await s.wait(0.3)

        # 9. Saving a new board: the gallery asks where it goes
        s.mark('s9')
        await s.caption(9, 'Choose where', 'then Save here')
        await menu('save-gallery')
        await s.wait(1.0)
        if not await p.evaluate("document.querySelector('#gallery').classList.contains('open')"):
            raise SystemExit('the gallery did not ask where to save')
        if await p.evaluate(f"!!document.querySelector('{tile('Art')}')"):
            await s.tap_el(tile('Art')); await s.wait(0.8)
        here = await p.evaluate("[...document.querySelectorAll('#g-bar button')].findIndex(b => /save here/i.test(b.textContent))")
        if here < 0: raise SystemExit('no Save here button')
        await s.tap_el(f'#g-bar button:nth-of-type({here + 1})')
        await s.wait(1.3)

        # 10. Back to the house: the gallery switches boards
        s.mark('s10')
        await s.caption(10, 'Switch boards', 'tap one')
        await s.wait(0.4)
        await menu('gallery')
        await s.wait(1.0)
        if await p.evaluate(f"!document.querySelector('{tile('Stars')}')"):
            await s.tap_el(tile('Art')); await s.wait(0.8)
        await p.screenshot(path=str(HERE / 'build' / 'final.png'))     # the folder with its boards: for the cover
        await s.wait(0.5)
        await s.tap_el(tile('My house'))
        await s.wait(1.4)

        # 11. Or your own files: Save as… (to Downloads on a phone) and Open from…
        s.mark('s11')
        await s.caption(11, 'Files too', 'Save as… · Open from…')
        await s.wait(0.5)
        await menu('save-to')
        await s.wait(1.3)
        if downloads:
            f = HERE / 'build' / 'My house.whtbd'
            await downloads[-1].save_as(str(f))
            p.once('filechooser', lambda fc: asyncio.ensure_future(fc.set_files(str(f))))
        await menu('new')                                         # an empty board, then the file brings the house back
        await s.wait(1.0)
        await menu('open')
        await s.wait(1.8)

        await p.evaluate("PROMO.hideCaption()")
        await s.wait(0.3)
        s.mark('end')
        await p.evaluate("([u]) => PROMO.endCard(u, 'Whiteboard', 'Free. No download, no account.', 'Scan to start drawing')", [APP_URL])
        await s.wait(4.2)
        s.mark('stop')
        await s.stop()
        await p.screenshot(path=str(HERE / 'build' / 'endcard.png'))


if __name__ == '__main__':
    asyncio.run(main())
