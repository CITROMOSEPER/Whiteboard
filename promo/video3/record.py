"""Video 3: stickers. Records the demo's frames into build/ (see make.py).

It opens on the calm title card, then shows the built-in stickers (a graph and a Venn diagram
placed, moved and resized), then makes a sticker of its own (a little sun: drawn, lassoed, saved,
named, placed twice on a new board), and ends with the sticker gallery's folders."""
import asyncio, math, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from stage import Stage, circle, smooth, ease

APP_URL = 'https://citromoseper.github.io/Whiteboard/'
HERE = Path(__file__).parent
WORDS = {'kicker': 'Stickers', 'title': 'Ready in', 'mark': 'one tap.'}
# Only the pen, the select tool and the sticker button are used here: the other tools are out of the
# dock, so the sticker button and the colours have room.
CSS = '''#dock :is([data-tool="laser"], [data-tool="hand"], [data-tool="highlighter"], [data-tool="eraser"], [data-tool="text"]) { display: none !important; }
/* The gallery sits below the step captions and above the platforms' captions, so neither covers it. */
@media (max-width: 600px) { #gallery.scrim { padding-top: 168px; padding-bottom: calc(var(--bottom) - 6px); } #gallery .sheet.wide { height: 100%; } #g-grid { grid-template-columns: repeat(3, 1fr) !important; gap: 12px 8px !important; } }
/* Captions: under the app's menu (which then covers them for a moment), over the gallery. */
#promo-cap { z-index: 19 !important; }
body:has(.scrim.open) #promo-cap { z-index: 35 !important; }'''
# A phone: no folder or file dialogs. The sticker gallery then lives in the browser, as on every phone and tablet.
PHONE = """
try { delete window.showDirectoryPicker; delete window.showSaveFilePicker; delete window.showOpenFilePicker; } catch (e) {}
try { window.showDirectoryPicker = undefined; window.showSaveFilePicker = undefined; window.showOpenFilePicker = undefined; } catch (e) {}
"""

# Pace (see the skill): each step's caption has time to be read before anything moves, and its
# result stays on screen a moment after.
READ = 1.1        # caption up -> the action starts
LOOK = 1.6        # the action done -> the next caption


async def main():
    s = Stage(HERE / 'build', CSS, init=PHONE)
    async with s:
        p = s.page
        sw = lambda c: f'#swatches .swatch[data-color="{c}"]'
        tile = lambda name: f'#g-grid .g-icon[aria-label="Open: {name}"]'
        more = lambda name: f'#g-grid .g-more[aria-label="{name}"]'

        async def pick(c):
            # a colour from the dock; a tap that didn't take (it happens, now and then) is tried again
            for _ in range(3):
                await s.tap_el(sw(c), ripple=False); await s.wait(0.2)
                if await p.evaluate('WB.app.tools.pen.color') == c: return
            raise SystemExit('could not pick ' + c)

        async def tool(t, ripple=True):
            for _ in range(4):
                await s.tap_el(f'#dock [data-tool="{t}"]', ripple=ripple); await s.wait(0.3)
                if await p.evaluate('WB.app.tools.tool') == t: return
            raise SystemExit('could not pick the tool ' + t)

        async def menu(act):
            for _ in range(3):                                   # the menu must really be open before its item is tapped
                await s.tap_el('#btn-menu'); await s.wait(0.5)
                if await p.evaluate("document.querySelector('#menu').classList.contains('open')"): break
            else: raise SystemExit('menu did not open')
            await s.tap_el(f'#menu [data-act="{act}"]')

        async def open_stickers():
            await s.tap_el('#btn-sticker'); await s.wait(0.2)
            for _ in range(20):
                if await p.evaluate("document.querySelector('#gallery').classList.contains('open') && !!document.querySelector('#g-grid .g-icon')"): return
                await s.wait(0.1)
            await p.screenshot(path=str(HERE / 'build' / 'missing.png'))
            raise SystemExit('the sticker gallery did not open (see build/missing.png); marks: ' + ', '.join(s.marks))

        async def scroll_grid(to, dur):
            # the list glides to a place, like a finger's flick (the finger itself isn't drawn for a scroll)
            y0 = await p.evaluate("document.querySelector('#g-grid').scrollTop"); t0 = time.perf_counter()
            while True:
                t = (time.perf_counter() - t0) / dur
                if t >= 1: break
                k = 1 - (1 - t) ** 3
                await p.evaluate("y => { document.querySelector('#g-grid').scrollTop = y; }", y0 + (to - y0) * k)
                await s.wait(1 / 60)
            await p.evaluate("y => { document.querySelector('#g-grid').scrollTop = y; }", to)

        async def tile_top(name):
            # how far the list must scroll to show a tile near the top of the gallery
            return await p.evaluate("""n => { const g = document.querySelector('#g-grid'), t = document.querySelector(`#g-grid .g-icon[aria-label="Open: ${n}"]`);
                return Math.max(0, g.scrollTop + t.getBoundingClientRect().top - g.getBoundingClientRect().top - 40); }""", name)

        async def hold_drag(pts, dur, hold=0.5):
            # press and hold (a tile lifts), then drag it along the path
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

        async def sel_box():
            # the selection's box on screen (CSS px): x, y, w, h
            return await p.evaluate("""() => { const A = WB.app, v = A.view; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
                for (const o of A.selection) { const b = WB.fullBounds(o); x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); }
                return [x0 * v.zoom + v.x, y0 * v.zoom + v.y, (x1 - x0) * v.zoom, (y1 - y0) * v.zoom]; }""")

        async def art(name):
            # the board as it is, drawn by the app's own renderer (no bars, no selection): for the cover
            import base64
            url = await p.evaluate("""() => { const A = WB.app, R = A.rootDoc(), b = WB.contentBounds(R.strokes), pad = 18;
                const box = { x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad };
                return WB.renderToCanvas(R.strokes, box, 5, null).canvas.toDataURL('image/png'); }""")
            (HERE / 'build' / name).write_bytes(base64.b64decode(url.split(',', 1)[1]))

        async def deselect():
            await p.evaluate("PROMO.captionLow(false)")
            await p.keyboard.press('Escape'); await s.wait(0.3)
            if await p.evaluate('WB.app.selection.size'): raise SystemExit('still selected')

        async def fit(w_to, cx, cy, dur=1.0):
            # resize the selection from its bottom-right corner to w_to wide, then move it to centre on (cx, cy): two drags a viewer can follow
            x, y, w, h = await sel_box()
            k = w_to / w
            await s.drag([(x + w, y + h), (x + w - (w - w_to) * 0.5, y + h - (h - h * k) * 0.5 - 6), (x + w_to, y + h * k)], dur, ripple=True, settle=0.25)
            await s.wait(0.6)
            x, y, w, h = await sel_box()
            a, b = (x + w / 2, y + h / 2), (cx, cy)
            await s.drag([a, (a[0] + (b[0] - a[0]) * 0.5 + 8, a[1] + (b[1] - a[1]) * 0.5 - 8), b], dur, ripple=True, settle=0.25)

        # ---- Before the recording: a board named, the opening card up --------------------------
        await p.wait_for_function('window.WB && WB.app && WB.app.view', timeout=15000)   # the app is fully up
        await s.tap_el('#doc-title', ripple=False)
        await p.keyboard.press('Control+A'); await p.keyboard.type('Physics'); await p.keyboard.press('Enter')
        # Zoomed out to 50 %: the graph and the Venn diagram (made for a big screen at 100 %) then land small enough to handle on a phone.
        await p.evaluate("""() => { const A = WB.app, v = A.view, W = innerWidth, H = innerHeight, cx = (W / 2 - v.x) / v.zoom, cy = (H / 2 - v.y) / v.zoom;
            v.zoom = 0.5; v.x = W / 2 - cx * 0.5; v.y = H / 2 - cy * 0.5; A.invalidate(); }""")
        await s.wait(0.3)
        await p.evaluate("([k, t, m]) => PROMO.intro(k, t, m)", [WORDS['kicker'], WORDS['title'], WORDS['mark']])
        await s.wait(0.6)

        await s.start()
        s.mark('intro')
        await p.evaluate("PROMO.introPlay()")
        await s.wait(3.5)
        s.mark('reveal')
        await p.evaluate("PROMO.introHide()")
        await s.wait(1.0)

        # 1. The sticker button
        s.mark('s1')
        await s.caption(1, 'Open stickers', 'the sticker button')
        await s.wait(READ)
        await open_stickers()
        await s.wait(LOOK)

        # 2. The built-in ones: a slow look down the list
        s.mark('s2')
        await s.caption(2, 'Built-in stickers', 'made for class')
        await s.wait(READ)
        await s.tap_el(tile('Built-in stickers'))
        await s.wait(1.3)
        await scroll_grid(await tile_top('All four quadrants'), 1.3); await s.wait(0.8)
        await scroll_grid(await tile_top('Two sets'), 1.2); await s.wait(0.8)
        await scroll_grid(await tile_top('2 variables'), 1.3); await s.wait(0.9)

        # 3. Tap one: a graph of sin x lands on the board, selected
        s.mark('s3')
        await s.caption(3, 'Tap one', 'it lands on your board')
        await s.wait(READ)
        await scroll_grid(await tile_top('Empty graph'), 1.4); await s.wait(0.6)
        await s.tap_el(tile('Graph of sin x'))
        await s.wait(0.5)
        await p.evaluate("PROMO.captionLow(true)")              # the selection bar takes the caption's usual place
        await s.wait(LOOK)

        # 4. Move it and resize it
        s.mark('s4')
        await s.caption(4, 'Move it, resize it', 'drag it or a corner')
        await s.wait(READ)
        await fit(220, 216, 268, 1.1)
        await s.wait(LOOK)
        await deselect()

        # 5. A Venn diagram too, under it
        s.mark('s5')
        await s.caption(5, 'Venn, truth tables…', 'and many more')
        await s.wait(READ)
        await open_stickers()
        await s.wait(0.6)
        await scroll_grid(await tile_top('Two sets'), 1.3); await s.wait(0.6)
        await s.tap_el(tile('Three sets'))
        await s.wait(0.6)
        await p.evaluate("PROMO.captionLow(true)")
        await fit(160, 216, 450, 1.0)
        await s.wait(LOOK)
        await art('art_builtin.png')
        await deselect()

        # 6. Now one of your own: a little sun, on a new board
        s.mark('s6')
        await s.caption(6, 'Make your own', 'draw anything')
        await s.wait(0.8)
        await menu('new')
        await s.wait(0.8)
        await tool('pen', ripple=False)
        await pick('#ffcc00')
        await s.drag(circle(216, 330, 48, n=34, wobble=0.02), 1.1)
        for i in range(8):
            a = math.radians(-90 + 45 * i)
            await s.drag([(216 + 64 * math.cos(a), 330 + 64 * math.sin(a)), (216 + 90 * math.cos(a), 330 + 90 * math.sin(a))], 0.28)
        await pick('#ff9500')
        await s.drag(circle(200, 318, 3.5, n=10), 0.2)
        await s.drag(circle(232, 318, 3.5, n=10), 0.2)
        await s.drag([(196, 342), (206, 352), (216, 355), (226, 352), (236, 342)], 0.5)
        await s.wait(LOOK - 0.4)

        # 7. Lasso it
        s.mark('s7')
        await s.caption(7, 'Select it', 'loop round it, then Group')
        await s.wait(READ)
        await tool('select')
        await s.wait(0.4)
        await s.drag(circle(216, 330, 120, start=-100, sweep=375, n=36, wobble=0.03), 1.4)
        await s.wait(0.5)
        if not await p.evaluate('WB.app.selection.size'): raise SystemExit('the sun was not selected')
        await p.evaluate("PROMO.captionLow(true)")
        await s.wait(0.8)
        await s.tap_el('#ss-group')                             # one piece: placed later with one box round it
        await s.wait(LOOK - 0.4)

        # 8. Save as sticker: the sticker gallery asks where, then its name
        s.mark('s8')
        await s.caption(8, 'Save as sticker', 'in the top bar')
        await s.wait(READ)
        await p.evaluate("PROMO.captionLow(false)")
        await s.tap_el('#sel-sticker')
        await s.wait(1.4)
        here = await p.evaluate("[...document.querySelectorAll('#g-bar button')].findIndex(b => /save here/i.test(b.textContent))")
        if here < 0: raise SystemExit('no Save here button')
        await s.tap_el(f'#g-bar button:nth-of-type({here + 1})')
        await s.wait(1.0)
        await p.keyboard.press('Control+A')
        await s.type('Sunny', 0.14)
        await s.wait(0.4)
        await p.keyboard.press('Enter')
        await s.wait(LOOK)

        # 9. Use it anywhere: a new board, the sun placed twice
        s.mark('s9')
        await s.caption(9, 'Use it on any board', 'tap it, again and again')
        await s.wait(0.6)
        await s.tap_el('#gallery [data-close]')
        await s.wait(0.5)
        await menu('new')
        await s.wait(0.9)
        await open_stickers()
        await s.wait(0.7)
        await s.tap_el(tile('Sunny'))
        await s.wait(0.6)
        await p.evaluate("PROMO.captionLow(true)")
        x, y, w, h = await sel_box()
        await s.drag([(x + w / 2, y + h / 2), (x + w / 2 - 50, y + h / 2 - 20), (x + w / 2 - 90, y + h / 2 - 40)], 0.9, ripple=True, settle=0.2)
        await s.wait(0.5)
        await deselect()
        await p.evaluate("PROMO.captionLow(false)")
        await open_stickers()
        await s.wait(0.5)
        await s.tap_el(tile('Sunny'))
        await s.wait(0.5)
        await p.evaluate("PROMO.captionLow(true)")
        x, y, w, h = await sel_box()
        await s.drag([(x + w, y + h), (x + w - 30, y + h - 30), (x + w - 64, y + h - 64)], 0.9, ripple=True, settle=0.2)
        await s.wait(0.3)
        x, y, w, h = await sel_box()                            # ...and set apart from the first
        await s.drag([(x + w / 2, y + h / 2), (x + w / 2 + 50, y + h / 2 + 60), (x + w / 2 + 90, y + h / 2 + 110)], 0.8, ripple=True, settle=0.2)
        await s.wait(LOOK - 0.3)
        await art('art_sun.png')
        await deselect()

        # 10. The sticker gallery: folders and colours, like the board gallery
        s.mark('s10')
        await s.caption(10, 'Keep them in folders', 'like the gallery')
        await s.wait(0.7)
        await open_stickers()
        await s.wait(0.8)
        await s.tap_el('#g-new')
        await s.wait(0.6)
        await p.keyboard.press('Control+A')
        await s.type('Science', 0.12)
        await p.keyboard.press('Enter')
        await s.wait(0.8)
        await s.tap_el(more('Science'))
        await s.wait(0.7)
        await s.tap_el('#g-menu .g-colors .swatch:nth-child(5)')
        await s.wait(0.9)
        (fx, fy), (hx, hy) = await s.center(tile('Science')), await s.center(tile('Sunny'))
        await hold_drag([(hx, hy), ((hx + fx) / 2, (hy + fy) / 2 + 30), (fx, fy)], 0.9)
        await s.wait(0.6)
        await s.tap_el(tile('Science'))
        await s.wait(1.2)
        await p.screenshot(path=str(HERE / 'build' / 'final_gallery.png'))
        await s.tap_el('#gallery [data-close]')
        await s.wait(1.0)

        await p.evaluate("PROMO.hideCaption()")
        await s.wait(0.4)
        s.mark('end')
        await p.evaluate("([u]) => PROMO.endCard(u, 'Whiteboard', 'Free. No download, no account.', 'Scan to start drawing')", [APP_URL])
        await s.wait(4.6)
        s.mark('stop')
        await s.stop()
        await p.screenshot(path=str(HERE / 'build' / 'endcard.png'))


if __name__ == '__main__':
    asyncio.run(main())
