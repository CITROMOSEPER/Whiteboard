"""Video 5: the dock, tool by tool. Records the demo's frames into build/ (see make.py).

The pen (thickness, opacity, line types, pressure with a stylus), the highlighter (its neon colours,
always under the ink), the eraser, text (font, size), the colour mixer, select (move,
resize, turn, restyle), the hand, the laser pointer, stickers, and moving the dock itself."""
import asyncio, math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from stage import Stage, circle
from kit import Kit, APP_URL, READ, LOOK, PHONE, CAP_CSS

HERE = Path(__file__).parent
WORDS = {'kicker': 'The dock', 'title': 'Every tool,', 'mark': 'explained.'}
CSS = CAP_CSS + '''
/* The sticker gallery below the captions (as in video 3). */
@media (max-width: 600px) { #gallery.scrim { padding-top: 168px; padding-bottom: calc(var(--bottom) - 6px); } #gallery .sheet.wide { height: 100%; } #g-grid { grid-template-columns: repeat(3, 1fr) !important; gap: 12px 8px !important; } }'''


def wave(x0, x1, y, amp=12, n=10):
    return [(x0 + (x1 - x0) * i / n, y + amp * math.sin(i / n * math.pi * 2.2)) for i in range(n + 1)]


async def main():
    s = Stage(HERE / 'build', CSS, init=PHONE)
    async with s:
        p = s.page; k = Kit(s)
        await p.wait_for_function('window.WB && WB.app && WB.app.view', timeout=15000)
        await s.tap_el('#doc-title', ripple=False)
        await p.keyboard.press('Control+A'); await p.keyboard.type('My tools'); await p.keyboard.press('Enter')
        await s.wait(0.3)
        await k.opening(WORDS)

        # 1. The pen: thickness
        await k.step(1, 'Pen', 'thickness: the top slider')
        await s.drag(wave(70, 200, 212), 0.8)
        await s.wait(0.4)
        await k.slide('#sl-size', 0.55)
        await s.wait(0.5)
        await s.drag(wave(70, 200, 256), 0.8)
        await s.wait(LOOK - 0.4)

        # 2. Opacity
        await k.step(2, 'Opacity', 'the slider under it')
        await k.slide('#sl-opacity', 0.35)
        await s.wait(0.5)
        await s.drag(wave(70, 200, 300), 0.8)
        await s.wait(LOOK - 0.4)
        await k.slide('#sl-opacity', 1.0, 0.6)
        await k.slide('#sl-size', 0.2, 0.6)

        # 3. Line types
        await k.step(3, 'Line type', 'dotted, dashed…')
        await s.tap_el('#btn-dash'); await s.wait(0.7)
        await s.tap_el('#dash-menu [data-dash="dashed"]'); await s.wait(0.5)
        await s.drag(wave(70, 200, 342), 0.8)
        await s.wait(0.4)
        await s.tap_el('#btn-dash'); await s.wait(0.6)
        await s.tap_el('#dash-menu [data-dash="dotted"]'); await s.wait(0.5)
        await s.drag(wave(70, 200, 380), 0.8)
        await s.wait(0.5)
        await s.tap_el('#btn-dash'); await s.wait(0.5)
        await s.tap_el('#dash-menu [data-dash="solid"]'); await s.wait(LOOK - 0.6)

        # 4. Pressure, with a stylus (a setting)
        await k.step(4, 'Pressure', 'press harder, thicker line')
        await k.menu('settings'); await s.wait(0.8)
        await k.scroll_to('#settings .sheet', '[data-switch="pressure"]', 1.0, pad=220)
        await s.wait(0.4)
        await s.tap_el('#settings [data-switch="pressure"]'); await s.wait(0.9)
        await k.close_settings(); await s.wait(0.3)
        await k.slide('#sl-size', 0.45, 0.6)
        pts = [(230 + 130 * i / 20, 205 + 90 * i / 20 + 22 * math.sin(i / 20 * math.pi * 3)) for i in range(21)]
        await k.pen(pts, 1.4, pressure=lambda t: 0.08 + 0.92 * math.sin(t * math.pi))
        await s.wait(0.3)
        await k.pen([(236, 336), (290, 324), (356, 332)], 0.9, pressure=lambda t: 0.1 + 0.9 * t)
        await s.wait(LOOK)
        await k.slide('#sl-size', 0.2, 0.6)

        # 5. The highlighter: neon colours, always under the ink
        await k.step(5, 'Highlighter', 'it slides under your ink', read=0.8)
        await k.write('notes', 78, 486, 40, speed=1.1)
        await s.wait(0.4)
        await k.tool('highlighter')
        await s.wait(0.6)
        sw = await k.swatches()
        await k.pick(sw[min(2, len(sw) - 1)], tool='highlighter')
        await s.drag([(70, 470), (140, 468), (210, 470)], 0.9)
        await s.wait(LOOK)

        # 6. The eraser: what it rubs out is gone from the line itself
        await k.step(6, 'Eraser', 'rub out just a part')
        await k.tool('eraser')
        await s.drag([(132, 232), (138, 256), (130, 282), (136, 304)], 0.9)
        await s.wait(LOOK)

        # 7. Text: tap, type; font, size and colour in its bar
        await k.step(7, 'Text', 'pick a font and size')
        await k.tool('text')
        await s.tap(250, 470); await s.wait(0.6)
        await s.type('Hello!', 0.12)
        await s.wait(0.5)
        for _ in range(3):
            await s.tap_el('#tb-bigger'); await s.wait(0.25)
        await s.tap_el('#tb-font'); await s.wait(0.7)
        fonts = await p.evaluate("[...document.querySelectorAll('#font-menu .mi')].map(b => b.textContent.trim())")
        hand = next((i for i, f in enumerate(fonts) if 'hand' in f.lower() or 'script' in f.lower()), len(fonts) - 1)
        await s.tap_el(f'#font-menu .mi:nth-child({hand + 1})'); await s.wait(0.7)
        await s.wait(LOOK - 0.6)

        # 8. Any colour: the last swatch mixes one (HEX, RGB, HSL, a pipette)
        await k.step(8, 'Any colour', 'the last swatch')
        await k.tool('pen', ripple=False)
        await s.tap_el('#btn-custom'); await s.wait(0.6)
        if not await k.is_open('#picker'): await s.tap_el('#btn-custom'); await s.wait(0.7)
        x, y, w, h = await s.rect('#picker .pk-hue')
        await s.drag([(x + w * 0.1, y + h / 2), (x + w * 0.5, y + h / 2), (x + w * 0.82, y + h / 2)], 1.0, ripple=True, settle=0.2)
        await s.wait(0.4)
        x, y, w, h = await s.rect('#picker .pk-sv')
        await s.drag([(x + w * 0.5, y + h * 0.5), (x + w * 0.75, y + h * 0.25), (x + w * 0.9, y + h * 0.1)], 0.9, ripple=True, settle=0.2)
        await s.wait(0.4)
        await s.tap_el('#pk-swap'); await s.wait(0.9)
        await s.wait(0.6)
        await p.keyboard.press('Escape'); await s.wait(0.4)        # (closes the mixer)
        star = [(300 + (34 if i % 2 == 0 else 14) * math.cos(math.radians(-90 + 36 * i)), 398 + (34 if i % 2 == 0 else 14) * math.sin(math.radians(-90 + 36 * i))) for i in range(11)]
        await s.drag(star, 1.1, corners=True)
        await s.wait(LOOK - 0.3)

        # 9. Select: loop round it, then move, resize, turn, restyle
        await k.step(9, 'Select', 'move, size, turn, restyle')
        await k.tool('select')
        await s.drag(circle(300, 398, 52, start=-100, sweep=375, n=30, wobble=0.03), 1.1)
        await s.wait(0.5)
        if not await k.nsel(): raise SystemExit('the star was not selected')
        await p.evaluate("PROMO.captionLow(true)")
        x, y, w, h = await k.sel_box()
        await s.drag([(x + w, y + h), (x + w + 14, y + h + 12), (x + w + 26, y + h + 22)], 0.9, ripple=True, settle=0.2)
        await s.wait(0.5)
        x, y, w, h = await k.sel_box()
        cx, cy = x + w / 2, y + h / 2; r = h / 2 + 30
        await s.drag([(cx + r * math.sin(math.radians(a)), cy - r * math.cos(math.radians(a))) for a in range(0, 40, 5)], 0.9, ripple=True, settle=0.2)
        await s.wait(0.5)
        await s.tap_el('#ss-colors .swatch:nth-child(5)'); await s.wait(0.5)
        await s.tap_el('#ss-thicker'); await s.wait(0.25); await s.tap_el('#ss-thicker')
        await s.wait(LOOK - 0.3)
        await k.deselect()
        await k.art('art.png')

        # 10. The hand moves the board (so do two fingers)
        await k.step(10, 'Hand', 'move around the board')
        await k.tool('hand')
        await s.drag([(220, 420), (180, 380), (150, 350)], 1.0, ripple=True)
        await s.wait(0.4)
        await s.drag([(150, 350), (190, 390), (220, 420)], 1.0, ripple=True)
        await s.wait(LOOK - 0.4)

        # 11. The laser pointer, for presenting: nothing is drawn
        await k.step(11, 'Laser pointer', 'point, nothing is drawn')
        await k.tool('laser')
        await s.drag(circle(300, 398, 50, start=-90, sweep=380, n=30) + [(250, 330), (160, 470), (120, 470)], 2.2)
        await s.wait(LOOK)

        # 12. Stickers: ready-made drawings, one tap
        await k.step(12, 'Stickers', 'ready-made drawings')
        await s.tap_el('#btn-sticker'); await s.wait(0.3)
        await k.until("document.querySelector('#gallery').classList.contains('open') && !!document.querySelector('#g-grid .g-icon')", what='sticker gallery')
        await s.wait(0.6)
        await s.tap_el('#g-grid .g-icon[aria-label="Open: Built-in stickers"]'); await s.wait(1.6)
        await s.tap_el('#gallery [data-close]'); await s.wait(0.8)

        # 13. The dock itself: drag it to another edge
        await k.step(13, 'Move the dock', 'drag it to any edge')
        # (with a stylus: in Chrome's touch emulation a finger on the dock's body is always taken for the nearest button)
        x, y, w, h = await s.rect('#dock .sep')
        a = (x + w / 2, y + h / 2)
        await p.evaluate('([x, y]) => PROMO.tap(x, y)', list(a))
        await k.pen([a, (200, 420), (120, 300), (14, 260)], 1.3)
        await s.wait(1.6)
        x, y, w, h = await s.rect('#dock .sep')
        a = (x + w / 2, y + h / 2)
        await p.evaluate('([x, y]) => PROMO.tap(x, y)', list(a))
        await k.pen([a, (120, 420), (216, 560), (216, 760)], 1.3)
        await s.wait(LOOK)

        await k.ending()


if __name__ == '__main__':
    asyncio.run(main())
