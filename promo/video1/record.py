"""Video 1: your first drawing, the basics. Records the demo's frames into build/ (see make.py)."""
import asyncio, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from stage import Stage, circle

APP_URL = 'https://citromoseper.github.io/Whiteboard/'
# Stickers and the laser have videos of their own: out of the dock here, so it has room for more colours.
CSS = '#btn-sticker, #dock [data-tool="laser"] { display: none !important; }'


def zigzag(x0, y0, x1, y1, rows):
    pts, h = [], (y1 - y0) / max(1, rows - 1)
    for i in range(rows):
        y = y0 + h * i
        pts += [(x0, y), (x1, y + h * 0.3)] if i % 2 == 0 else [(x1, y), (x0, y + h * 0.3)]
    return pts


async def main():
    s = Stage(Path(__file__).parent / 'build', CSS)
    async with s:
        p = s.page
        sw = lambda c: f'#swatches .swatch[data-color="{c}"]'

        async def pick(c):
            # a colour from the dock; a tap that didn't take (it happens, now and then) is tried again
            for _ in range(3):
                await s.tap_el(sw(c)); await s.wait(0.2)
                if await p.evaluate('WB.app.tools.pen.color') == c: return
            raise SystemExit('could not pick ' + c)
        await s.start()
        await s.wait(0.5)

        # 1. The board's name
        s.mark('s1')
        await s.caption(1, 'Name your board')
        await s.wait(0.7)
        await s.tap_el('#doc-title')
        await p.keyboard.press('Control+A')
        await s.wait(0.25)
        await s.type('My house', 0.09)
        await s.wait(0.25)
        await p.keyboard.press('Enter')
        await s.wait(0.6)

        # 2. The pen: a house, its roof, a door, a cloud
        s.mark('s2')
        await s.caption(2, 'Pen', 'tap a colour')
        await s.wait(0.5)
        await s.drag([(150, 330), (150, 430), (252, 430), (252, 330), (150, 330)], 1.0, corners=True)
        await s.drag([(96, 432), (190, 436), (300, 431), (392, 435)], 0.6)
        await pick('#ff3b30')
        await s.drag([(136, 336), (201, 274), (266, 336), (136, 336)], 0.75, corners=True)
        await pick('#ff9500')
        await s.drag([(186, 430), (186, 388), (216, 388), (216, 430)], 0.5, corners=True)
        await pick('#ffffff')
        await s.drag([(108, 214), (112, 192), (134, 186), (146, 168), (172, 168), (186, 184), (206, 184), (214, 204), (196, 216), (120, 216), (108, 214)], 0.9)
        await s.wait(0.3)

        # 3. The sliders: thickness and opacity
        s.mark('s3')
        await s.caption(3, 'Size & opacity')
        await pick('#ffcc00')
        x, y, w, h = await s.rect('#sl-size')
        await s.drag([(x + w / 2, y + h * 0.72), (x + w / 2, y + h * 0.42)], 0.55, ripple=True, settle=0.15)
        await s.wait(0.15)
        await s.drag(circle(330, 205, 15, n=18) + circle(330, 205, 6, n=10), 0.8)
        x, y, w, h = await s.rect('#sl-size')
        await s.drag([(x + w / 2, y + h * 0.42), (x + w / 2, y + h * 0.12)], 0.45, ripple=True, settle=0.15)
        x, y, w, h = await s.rect('#sl-opacity')
        await s.drag([(x + w / 2, y + h * 0.1), (x + w / 2, y + h * 0.72)], 0.55, ripple=True, settle=0.15)
        await s.wait(0.15)
        await s.drag(circle(330, 205, 38, start=200, sweep=370, n=28), 0.8)
        await s.wait(0.3)

        # 4. Text
        s.mark('s4')
        await s.caption(4, 'Text', 'tap, then type')
        await s.wait(0.3)
        await s.tap_el('#dock [data-tool="text"]')
        await s.wait(0.35)
        await s.tap(108, 478)
        await s.wait(0.3)
        await s.type('Home sweet home', 0.065)
        await s.wait(0.4)

        # 5. The highlighter, over the words
        s.mark('s5')
        await s.caption(5, 'Highlighter')
        await s.tap_el('#dock [data-tool="highlighter"]')
        await s.wait(0.4)
        await s.drag([(104, 482), (200, 480), (292, 481)], 0.6)
        await s.wait(0.4)

        # 6. The eraser: the cloud wasn't a good one
        s.mark('s6')
        await s.caption(6, 'Eraser')
        await s.tap_el('#dock [data-tool="eraser"]')
        await s.wait(0.35)
        await s.drag(zigzag(100, 172, 222, 222, 4), 1.0)
        await s.wait(0.35)

        # 7. Undo and redo
        s.mark('s7')
        await s.caption(7, 'Undo & redo')
        await s.wait(0.5)
        await s.tap_el('#btn-undo')
        await s.wait(0.75)
        await s.tap_el('#btn-redo')
        await s.wait(0.6)

        # 8. Select, and move what's selected: the sun goes over to the left
        s.mark('s8')
        await s.caption(8, 'Select', 'circle it, then drag')
        await s.tap_el('#dock [data-tool="select"]')
        await s.wait(0.35)
        await s.drag(circle(330, 205, 60, start=-120, sweep=380, n=26), 0.85)
        await p.evaluate("PROMO.hideCaption()")          # the selection's own bar takes that spot
        await s.wait(0.35)
        await s.drag([(332, 210), (260, 196), (132, 196)], 0.8, settle=0.1)
        await s.wait(0.25)
        await s.tap(330, 300, ripple=True)
        await s.wait(0.35)

        # 9. Move around the board
        s.mark('s9')
        await s.caption(9, 'Move', 'drag the board')
        await s.tap_el('#dock [data-tool="hand"]')
        await s.wait(0.35)
        await s.drag([(300, 360), (220, 320)], 0.6)
        await s.wait(0.15)
        await s.drag([(220, 320), (290, 350)], 0.5)
        await s.wait(0.5)

        # A clean still of the finished drawing, for the cover; then the end card
        await p.evaluate("PROMO.hideCaption()")
        await s.wait(0.3)
        await p.screenshot(path=str(Path(__file__).parent / 'build' / 'final.png'))
        s.mark('end')
        await p.evaluate("([u]) => PROMO.endCard(u, 'Whiteboard', 'Free. No download, no account.', 'Scan to start drawing')", [APP_URL])
        await s.wait(4.2)
        s.mark('stop')
        await s.stop()
        await p.screenshot(path=str(Path(__file__).parent / 'build' / 'endcard.png'))


if __name__ == '__main__':
    asyncio.run(main())
