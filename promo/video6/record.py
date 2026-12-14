"""Video 6: sheets, and boards inside boards. Records the demo's frames into build/ (see make.py).

A sheet (A4, lined): writing on it, adding a page, a page's handle (moving it, adding one), locking
sideways scrolling; then shapes that hold boards of their own (an endless board and an A5 sheet),
named, going in with three taps, a board inside that one, the tree of every board, going back up,
and ink on a shape staying on it as it moves."""
import asyncio, math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from stage import Stage, circle
from kit import Kit, APP_URL, READ, LOOK, PHONE, CAP_CSS, hide_tools

HERE = Path(__file__).parent
WORDS = {'kicker': 'Sheets & boards', 'title': 'Notes with', 'mark': 'structure.'}
CSS = hide_tools('highlighter', 'eraser', 'text', 'sticker', 'hand', 'laser') + '\n' + CAP_CSS
# Lined paper; snapping on for clean boxes; the brush panel on the right, so the pages' handles sit on the left
# (out of the way of the platforms' buttons).
SET = """(() => { try { const s = JSON.parse(localStorage.getItem('wb.settings')) || {};
  Object.assign(s, { snap: true, grid: 'ruled', sideEdge: 'right' });
  localStorage.setItem('wb.settings', JSON.stringify(s)); } catch (e) {} })();"""


async def main():
    s = Stage(HERE / 'build', CSS, init=PHONE + SET)
    async with s:
        p = s.page; k = Kit(s)
        await p.wait_for_function('window.WB && WB.app && WB.app.view', timeout=15000)
        await k.opening(WORDS)

        async def tap3(x, y):
            await k.tool('select', ripple=False)
            for _ in range(3): await s.tap(x, y); await s.wait(0.14)

        async def hier(kind, name):
            # the selected shape gets a board of its own: an endless board, or a sheet of a paper size
            await s.tap_el('#ss-mkhier'); await s.wait(0.9)
            if kind == 'board':
                await k.scroll_to('#sheets .sheet', '#sheet-board-block', 0.7, pad=90); await s.wait(0.4)
                await s.tap_el('#sheet-board')
            else:
                await k.scroll_to('#sheets .sheet', '#sz-list', 0.8, pad=40); await s.wait(0.3)
                i = await p.evaluate("n => [...document.querySelectorAll('#sz-list .sz-tile b')].findIndex(b => b.textContent === n)", kind)
                await s.tap_el(f'#sz-list .sz-tile:nth-of-type({1})') if i < 0 else None
                await p.evaluate("n => { const b = [...document.querySelectorAll('#sz-list .sz-tile')].find(t => t.querySelector('b').textContent === n); b.setAttribute('data-pick', '1'); }", kind)
                await s.tap_el('#sz-list .sz-tile[data-pick="1"]')
            await s.wait(0.9)
            for _ in range(3):
                await s.tap_el('#ss-name'); await s.wait(0.3)
                if await p.evaluate("document.activeElement.id") == 'ss-name': break
            await p.keyboard.press('Control+A'); await s.type(name, 0.1); await p.keyboard.press('Enter')
            await s.wait(0.6)
            got = await p.evaluate("[...WB.app.selection].map(o => o.hier && o.hier.name).filter(Boolean)")
            if got != [name]: raise SystemExit(f'naming failed: {got}')

        # 1. A new sheet: a page of a real paper size
        await k.step(1, 'New sheet', 'A4, Letter, slides…')
        await k.menu('sheet'); await s.wait(0.9)
        await p.evaluate("() => { const b = [...document.querySelectorAll('#sz-list .sz-tile')].find(t => t.querySelector('b').textContent === 'A4'); b.setAttribute('data-pick', 'a4'); }")
        await k.scroll_to('#sheets .sheet', '#sz-list .sz-tile[data-pick="a4"]', 0.9, pad=120); await s.wait(0.4)
        await s.tap_el('#sz-list .sz-tile[data-pick="a4"]')
        await s.wait(1.2)
        await s.tap_el('#doc-title', ripple=False)
        await p.keyboard.press('Control+A'); await p.keyboard.type('Physics'); await p.keyboard.press('Enter')
        await s.wait(0.3)
        page = await p.evaluate("() => { const v = WB.app.view, q = WB.app.doc.pages[0]; return [q.x * v.zoom + v.x, q.y * v.zoom + v.y, q.w * v.zoom, q.h * v.zoom]; }")
        px, py, pw, ph = page
        await k.write('Physics', px + pw * 0.1, py + ph * 0.1, 30)
        await s.wait(LOOK - 0.3)

        # 2. More pages: the + under the last one
        await k.step(2, 'Add pages', 'the + under the sheet')
        await k.two_fingers((150, 470), (260, 470), (150, 250), (260, 250), 1.1)
        await s.wait(0.5)
        await s.tap_el('#page-add-bottom'); await s.wait(1.0)
        await k.two_fingers((150, 470), (260, 470), (150, 230), (260, 230), 1.1)
        await s.wait(LOOK - 0.4)

        # 3. Each page has a handle: move it, delete it, add one above or below
        await k.step(3, 'Page handles', 'move, add, delete')
        await s.tap_el('#page-tools .page-handle.on .ph-above'); await s.wait(1.2)
        await k.two_fingers((150, 230), (260, 230), (150, 470), (260, 470), 1.1)
        await s.wait(LOOK - 0.4)

        # 4. Lock sideways scrolling: a calm, PDF-like page
        await k.step(4, 'Lock sideways', 'scroll like a PDF')
        await s.tap_el('#btn-hlock'); await s.wait(0.8)
        await k.two_fingers((150, 300), (260, 300), (210, 520), (320, 520), 1.2)
        await s.wait(LOOK - 0.4)
        await p.evaluate("() => { const A = WB.app, q = A.doc.pages.slice().sort((a, b) => a.y - b.y)[0], v = A.view; const z = 0.5, cx = innerWidth / 2; v.x = cx - (q.x + q.w / 2) * z; v.y = 190 - (q.y + 90) * z; v.zoom = z; A.invalidate(); }")
        await s.wait(0.5)

        # 5. Any closed shape can hold a board of its own
        await k.step(5, 'A board in a shape', 'Add hierarchical…')
        page = await p.evaluate("() => { const v = WB.app.view, q = WB.app.doc.pages.slice().sort((a, b) => a.y - b.y)[0]; return [q.x * v.zoom + v.x, q.y * v.zoom + v.y, q.w * v.zoom, q.h * v.zoom]; }")
        px, py, pw, ph = page
        bx, by = px + pw * 0.1, py + 175
        await k.stroke_hold([(bx, by), (bx + 150, by + 2), (bx + 152, by + 92), (bx + 2, by + 94), (bx, by + 6)], 1.1, 1.2, corners=True)
        await s.wait(2.2)          # (the shape's name passes, off the style bar)
        await k.tool('select'); await s.tap(bx + 75, by + 1); await s.wait(0.6)
        await p.evaluate("PROMO.captionLow(true)")
        await hier('board', 'Waves')
        await s.wait(LOOK - 0.4)
        await k.deselect()
        await k.tool('pen', ripple=False)

        # 6. A second one: an A5 sheet inside a circle
        await k.step(6, 'Or a sheet inside', 'name it')
        cx, cy = px + pw * 0.75, by + 46
        await k.stroke_hold(circle(cx, cy, 50, start=-80, sweep=352, n=24, wobble=0.06), 1.0, 1.2)
        await s.wait(2.2)
        await k.tool('select'); await s.tap(cx + 50, cy); await s.wait(0.6)
        await p.evaluate("PROMO.captionLow(true)")
        await hier('A5', 'Optics')
        await s.wait(LOOK - 0.4)
        await k.deselect()

        # 7. Go in: three taps
        await k.step(7, 'Tap three times', 'to go in')
        await tap3(bx + 75, by + 50)
        await s.wait(1.4)
        await k.tool('pen', ripple=False)
        await s.drag([(110 + 22 * i, 300 - 50 * math.sin(i / 10 * math.pi * 2)) for i in range(11)], 1.2)
        await k.write('f = 1/T', 120, 420, 34)
        await s.wait(LOOK - 0.4)

        # 8. Boards inside boards inside boards
        await k.step(8, 'As deep as you like', 'a board in this one')
        await k.stroke_hold([(250, 380), (350, 382), (352, 440), (252, 442), (250, 386)], 1.0, 1.2, corners=True)
        await s.wait(2.2)
        await k.tool('select'); await s.tap(300, 381); await s.wait(0.6)
        await p.evaluate("PROMO.captionLow(true)")
        await hier('board', 'Exercise')
        await k.deselect()
        await tap3(300, 420)
        await s.wait(1.2)
        await k.tool('pen', ripple=False)
        await k.write('T = 2 s', 110, 300, 34)
        await s.wait(LOOK - 0.4)

        # 9. Every board in the file, as a tree; tap one to go there
        await k.step(9, 'Find your way', 'every board, as a tree')
        await s.tap_el('#nav-path'); await s.wait(1.6)
        await p.evaluate("() => { const b = [...document.querySelectorAll('#nav-menu .mi, #nav-menu button')].find(e => /Physics/.test(e.textContent)); if (b) b.setAttribute('data-pick', 'root'); }")
        await s.tap_el('#nav-menu [data-pick="root"]'); await s.wait(1.2)
        await s.wait(LOOK - 0.6)

        # 10. It works like a note on paper: what's written on it moves with it
        await k.step(10, 'Ink stays on it', 'move it, it all comes along')
        await k.tool('pen', ripple=False)
        await k.pick('#ff3b30')
        await s.drag([(bx + 22 + 106 * i / 12, by + 52 - 18 * math.sin(i / 12 * math.pi * 2)) for i in range(13)], 0.9)
        await s.wait(0.4)
        await k.tool('select'); await s.tap(bx + 75, by + 1); await s.wait(0.6)
        await p.evaluate("PROMO.captionLow(true)")
        x, y, w, h = await k.sel_box()
        await s.drag([(x + w / 2, y + h / 2), (x + w / 2 + 10, y + h / 2 + 50), (x + w / 2 + 20, y + h / 2 + 110)], 1.1, ripple=True, settle=0.25)
        await s.wait(LOOK)
        await k.deselect()
        await k.art('art.png')

        await k.ending()


if __name__ == '__main__':
    asyncio.run(main())
