"""Video 4: gestures, every shortcut the hand knows. Records the demo's frames into build/ (see make.py).

Snapping shapes (and turning one while still holding), dragging a colour in to fill, dropping one on
a line to recolour it, scratching out a mistake, two- and three-finger taps to undo and redo, press
and hold to select, double-tap to select, double-tap an empty spot to paste, resizing from the
middle and turning in 45° steps with a second finger, pinch and pan, reshaping a snapped shape, and
where to switch each of them off."""
import asyncio, math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from stage import Stage, circle
from kit import Kit, APP_URL, READ, LOOK, PHONE, CAP_CSS, hide_tools

HERE = Path(__file__).parent
WORDS = {'kicker': 'Gestures', 'title': 'No buttons', 'mark': 'needed.'}
CSS = hide_tools('highlighter', 'eraser', 'text', 'sticker', 'hand', 'laser') + '\n' + CAP_CSS
# Every gesture on (the stage turns them off for the other videos).
ON = """(() => { try { const s = JSON.parse(localStorage.getItem('wb.settings')) || {};
  Object.assign(s, { snap: true, scratch: true, holdSelect: true, doubleSelect: true });
  localStorage.setItem('wb.settings', JSON.stringify(s)); } catch (e) {} })();"""

# Screen points of things on the board (CSS px)
PT = """([i, k]) => { const A = WB.app, v = A.view, s = A.doc.strokes[i < 0 ? A.doc.strokes.length + i : i], p = s.points;
  const j = Math.floor((p.length / 2) * k) * 2; return [p[j] * v.zoom + v.x, p[j + 1] * v.zoom + v.y]; }"""
NODE = """(i) => { const A = WB.app, v = A.view, s = [...A.selection][0], b = s.bez; return [b[6 * i] * v.zoom + v.x, b[6 * i + 1] * v.zoom + v.y]; }"""


async def main():
    s = Stage(HERE / 'build', CSS, init=PHONE + ON)
    async with s:
        p = s.page; k = Kit(s)
        await p.wait_for_function('window.WB && WB.app && WB.app.view', timeout=15000)
        await s.tap_el('#doc-title', ripple=False)
        await p.keyboard.press('Control+A'); await p.keyboard.type('Gestures'); await p.keyboard.press('Enter')
        await s.wait(0.3)
        await k.opening(WORDS)

        # 1. Hold at the end of a stroke: a clean shape
        await k.step(1, 'Hold to snap', 'a clean shape')
        await k.stroke_hold(circle(124, 250, 50, start=-80, sweep=352, n=26, wobble=0.07), 1.2, 1.3)
        await s.wait(0.9)
        await k.stroke_hold([(205, 206), (330, 209), (335, 294), (209, 297), (204, 214)], 1.3, 1.3, corners=True)
        await s.wait(LOOK)

        # 2. Keep holding: turn it and size it before letting go
        await k.step(2, 'Keep holding', 'to turn it and size it')
        # held at its last corner: moving the finger round the middle turns it, away from the middle grows it
        cx, cy = 126, 414
        turn = [(cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a)))
                for a, r in zip(range(143, 108, -5), [48, 49, 51, 52, 54, 55, 56, 57])]
        await k.stroke_hold([(82, 440), (126, 360), (170, 440), (88, 442)], 1.1, 1.3, corners=True, after=turn)
        await s.wait(LOOK)

        # 3. Drag a colour from the dock into a shape: it fills
        await k.step(3, 'Drag a colour in', 'to fill a shape')
        a = await s.center('#swatches .swatch[data-color="#ff9500"]')
        await s.drag([a, (a[0] - 30, 420), (124, 250)], 1.1, ripple=True, settle=0.2)
        await s.wait(1.2)
        a = await s.center('#swatches .swatch[data-color="#007aff"]')
        await s.drag([a, (a[0] + 10, 420), (270, 250)], 1.1, ripple=True, settle=0.2)
        await s.wait(LOOK)

        # 4. Drop a colour on a line: it takes that colour
        await k.step(4, 'Drop it on a line', 'to recolour it')
        tri = await p.evaluate("() => { const S = WB.app.doc.strokes, v = []; S.forEach((s, i) => { if (s.tool === 'pen' && s.bez) v.push(i); }); return v[2]; }")
        x, y = await p.evaluate(PT, [tri, 0.15])
        a = await s.center('#swatches .swatch[data-color="#34c759"]')
        await s.drag([a, ((a[0] + x) / 2, 520), (x, y)], 1.1, ripple=True, settle=0.2)
        await s.wait(LOOK)

        # 5. Scratch out a mistake: scribble over it, then hold still
        await k.step(5, 'Scratch it out', 'scribble, then hold still', read=0.8)
        end = await k.write('2+2=5', 205, 476, 32, speed=1.15)
        await s.wait(0.9)
        zig = []
        for i in range(7): zig += [(end - 19, 447 + i * 1.6), (end + 3, 455 + i * 1.8)]
        await k.stroke_hold(zig, 0.9, 0.8)
        await s.wait(0.8)
        await k.write('4', end - 25, 476, 32, seed=3)
        await s.wait(LOOK)

        # 6. Two fingers tap: undo. Three: redo.
        await k.step(6, 'Two-finger tap', 'undo')
        await k.fingers_tap([(150, 360), (226, 380)])
        await s.wait(1.1)
        await k.fingers_tap([(150, 360), (226, 380)])
        await s.wait(LOOK)
        await k.step(7, 'Three-finger tap', 'redo')
        await k.fingers_tap([(130, 360), (205, 340), (280, 368)])
        await s.wait(1.1)
        await k.fingers_tap([(130, 360), (205, 340), (280, 368)])
        await s.wait(LOOK)

        # 8. Press and hold with the pen tool: a lasso, no tool switch
        await k.step(8, 'Press and hold', 'then loop round it')
        await p.evaluate("([x, y]) => PROMO.tap(x, y)", [124, 168])
        lasso = circle(124, 250, 78, start=-90, sweep=372, n=30, wobble=0.04)
        await s._touch('touchStart', [lasso[0]]); await s.wait(1.25)
        await k._follow(__import__('stage').smooth(lasso), 1.3)
        await s.wait(0.2); await s._touch('touchEnd', []); await s.wait(0.5)
        if not await k.nsel(): raise SystemExit('hold to select did not select')
        await p.evaluate("PROMO.captionLow(true)")
        x, y, w, h = await k.sel_box()
        await s.drag([(x + w / 2, y + h / 2), (x + w / 2 + 8, y + h / 2 + 12), (x + w / 2 + 16, y + h / 2 + 22)], 0.9, ripple=True, settle=0.2)
        await s.wait(LOOK - 0.4)
        await k.deselect()
        await k.tool('pen', ripple=False)

        # 9. Double-tap something: selected, then copy it
        await k.step(9, 'Double-tap it', 'to select it')
        x, y = await p.evaluate(PT, [tri, 0.5])
        await s.tap(x, y); await s.wait(0.18); await s.tap(x, y)
        await s.wait(0.6)
        if not await k.nsel(): raise SystemExit('double tap did not select')
        await p.evaluate("PROMO.captionLow(true)")
        await s.wait(0.6)
        await s.tap_el('#sel-copy')
        await s.wait(LOOK - 0.3)
        await k.deselect()
        await k.tool('pen', ripple=False)

        # 10. Double-tap an empty spot: what you copied lands there
        await k.step(10, 'Double-tap empty space', 'to paste there')
        await s.tap(296, 364); await s.wait(0.18); await s.tap(296, 364)
        await s.wait(0.6)
        await p.evaluate("PROMO.captionLow(true)")
        await s.wait(LOOK)

        # 11. A second finger while resizing: it grows from the middle. While turning: 45° steps.
        await k.step(11, 'Add a finger', 'it sizes from the middle')
        if not await k.nsel(): raise SystemExit('the paste is not selected')
        x, y, w, h = await k.sel_box()
        await k.drag_with_finger([(x + w, y + h), (x + w - 4, y + h - 3), (x + w - 9, y + h - 7)], 1.0, (80, 520))
        await s.wait(0.9)
        x, y, w, h = await k.sel_box()
        cx, cy = x + w / 2, y + h / 2
        kx, ky = cx, y - 30
        r = math.dist((kx, ky), (cx, cy))
        arc = [(cx + r * math.sin(math.radians(a)), cy - r * math.cos(math.radians(a))) for a in range(0, 50, 6)]
        await p.evaluate("([n, t, sub]) => PROMO.caption(n, t, sub)", [11, 'Add a finger', '45° steps when turning'])
        await s.wait(0.8)
        await k.drag_with_finger(arc, 1.1, (80, 520))
        await s.wait(LOOK)
        await k.deselect()
        await k.tool('pen', ripple=False)

        # 12. Pinch to zoom, two fingers to move around
        await k.step(12, 'Pinch and pan', 'two fingers')
        await k.two_fingers((170, 330), (250, 370), (120, 300), (300, 400), 1.0)
        await s.wait(0.5)
        await k.two_fingers((160, 330), (260, 330), (200, 290), (300, 290), 0.9)
        await s.wait(0.5)
        await k.two_fingers((110, 300), (310, 400), (170, 330), (250, 370), 1.0)
        await s.wait(LOOK - 0.4)

        # 13. A snapped shape is a vector line: drag its points
        await k.step(13, 'Reshape it', 'drag a point')
        rect = await p.evaluate("() => { const S = WB.app.doc.strokes; for (let i = S.length - 1; i >= 0; i--) if (S[i].tool === 'pen' && S[i].bez) return i; return -1; }")
        x, y = await p.evaluate(PT, [rect, 0.02])
        await k.tool('select')
        await s.tap(x, y); await s.wait(0.7)
        await p.evaluate("PROMO.captionLow(true)")
        n = await p.evaluate("() => WB.vec ? WB.vec.count([...WB.app.selection][0]) : 0")
        best = None
        for i in range(n):
            q = await p.evaluate(NODE, i)
            if best is None or q[0] > best[0]: best = q
        await s.wait(0.5)
        bx, by = best
        await s.drag([(bx, by), (bx + 14, by + 4), (bx + 34, by + 8)], 1.0, ripple=True, settle=0.25)
        await s.wait(LOOK)
        await k.deselect()
        await k.tool('pen', ripple=False)
        await k.art('art.png')

        # 14. Each gesture has its own switch in Settings
        await k.step(14, 'Your choice', 'each one can be turned off', read=0.8)
        await k.menu('settings')
        await s.wait(0.8)
        await k.scroll_to('#settings .sheet', '[data-switch="snap"]', 1.2, pad=150)
        await s.wait(2.4)
        await k.close_settings()
        await s.wait(0.8)

        await k.ending()


if __name__ == '__main__':
    asyncio.run(main())
