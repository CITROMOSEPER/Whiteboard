"""Video 7: live boards, together. Records two phones into build/ and build/b/ (see make.py, which
puts them side by side).

Your phone shares the board (Share link…: it goes live, with a QR code and a room code); a friend's
phone opens the QR code's address and is on the board in seconds. Then: drawing at the same time,
laser pointers in each person's colour, who's here (and a nickname), one person at a time holding
what they move, undo that only undoes your own steps, and stopping."""
import asyncio, json, math, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from stage import Stage, circle
from kit import Kit, APP_URL, READ, LOOK, PHONE, CAP_CSS, hide_tools

HERE = Path(__file__).parent
WORDS = {'kicker': 'Live boards', 'title': 'Draw it', 'mark': 'together.'}
# The captions are drawn over the side-by-side picture instead (make.py): hidden in the phones.
CSS = hide_tools('highlighter', 'eraser', 'text', 'sticker', 'hand') + '\n' + CAP_CSS + '\n#promo-cap { visibility: hidden !important; }'


def star(cx, cy, r1, r2):
    return [(cx + (r1 if i % 2 == 0 else r2) * math.cos(math.radians(-90 + 36 * i)), cy + (r1 if i % 2 == 0 else r2) * math.sin(math.radians(-90 + 36 * i))) for i in range(11)]


async def main():
    s = Stage(HERE / 'build', CSS, init=PHONE)
    caps = []
    async with s:
        p = s.page; k = Kit(s)
        real_caption = s.caption

        async def caption(n, text, sub=''):
            caps.append([time.time(), n, text, sub])
            await real_caption(n, text, sub)
        s.caption = caption

        await p.wait_for_function('window.WB && WB.app && WB.app.view', timeout=15000)
        await s.tap_el('#doc-title', ripple=False)
        await p.keyboard.press('Control+A'); await p.keyboard.type('Team plan'); await p.keyboard.press('Enter')
        await s.wait(0.3)
        await k.opening(WORDS)

        # 1. Share link…: the board goes live, with a QR code and a room code
        await k.step(1, 'Share link', 'your board goes live')
        await k.pick('#ff9500')
        await s.drag(circle(150, 300, 46, start=-80, sweep=355, n=26, wobble=0.05), 1.0)
        await s.wait(0.4)
        await k.menu('share')
        await k.until("!!document.querySelector('#live-code').textContent", 20, 'the room code')
        room = await p.evaluate("document.querySelector('#live-code').textContent")
        await s.wait(2.4)

        # 2. A friend's phone scans the QR code: it opens the app on this board
        await k.step(2, 'A friend scans it', 'and joins in seconds')
        b = await s.peer(HERE / 'build' / 'b', url='{base}#r=' + room)
        kb = Kit(b)
        await b.start()
        s.mark('split')
        await kb.until("WB.app.doc.strokes.length > 0", 30, 'the board on the second phone')
        await s.wait(1.0)
        await s.tap_el('#share [data-close]')
        await s.wait(LOOK)

        # 3. Drawing at the same time
        await k.step(3, 'Draw together', 'see it as it happens')
        await kb.pick('#007aff')
        await asyncio.gather(
            s.drag([(110, 420), (150, 380), (200, 430), (250, 380), (300, 420)], 1.3),
            b.drag(star(290, 280, 46, 19), 1.4, corners=True))
        await s.wait(0.3)
        await k.write('plan', 120, 500, 34)
        await s.wait(LOOK)

        # 4. Laser pointers: everyone's in their own colour
        await k.step(4, 'Laser pointers', 'each in their own colour')
        await asyncio.gather(k.tool('laser'), kb.tool('laser'))
        await asyncio.gather(
            s.drag(circle(150, 300, 60, start=-90, sweep=400, n=30), 2.0),
            b.drag(circle(290, 280, 60, start=90, sweep=400, n=30), 2.0))
        await s.wait(LOOK)
        await asyncio.gather(k.tool('pen', ripple=False), kb.tool('pen', ripple=False))

        # 5. Who's here: the Live badge; tap your own name for a nickname
        await k.step(5, "Who's here", 'tap the Live badge')
        await b.tap_el('#live-pill'); await s.wait(0.8)
        await b.tap_el('#people-list li.me .pp-name'); await s.wait(0.5)
        await b.page.keyboard.press('Control+A'); await b.type('Anna', 0.12); await b.page.keyboard.press('Enter')
        await s.wait(1.0)
        await s.tap_el('#live-pill'); await s.wait(1.8)
        await p.keyboard.press('Escape'); await b.page.keyboard.press('Escape')
        await s.wait(0.6)

        # 6. One at a time: what someone holds is theirs, framed in their colour for the others
        await k.step(6, 'One at a time', 'what you hold is yours')
        await k.tool('select')
        await s.tap(150, 254); await s.wait(0.5)
        x, y, w, h = await k.sel_box()
        a = (x + w / 2, y + h / 2)
        await p.evaluate('([x, y]) => PROMO.tap(x, y)', list(a))
        await s._touch('touchStart', [a]); await s.wait(0.3)
        await k._follow([a, (a[0] + 20, a[1] + 10), (a[0] + 40, a[1] - 30)], 1.8)
        await s.wait(0.5)
        await kb.tool('select', ripple=False)
        await b.tap(150, 300); await s.wait(0.8)        # (the friend tries to take it: it's held)
        await s._touch('touchEnd', []); await s.wait(0.6)
        await k.deselect()
        await kb.tool('pen', ripple=False)
        await s.wait(LOOK - 0.6)

        await k.art('art.png')

        # 7. Undo only undoes your own steps
        await k.step(7, 'Undo is yours', 'only your own steps')
        await kb.fingers_tap([(150, 420), (230, 440)])
        await s.wait(LOOK + 0.6)

        # 8. Stop: the board is yours alone again
        await k.step(8, 'Stop sharing', 'when you are done')
        await k.tool('pen', ripple=False)
        await k.menu('share'); await s.wait(1.2)
        await s.tap_el('#live-stop'); await s.wait(1.4)
        await s.tap_el('#share [data-close]'); await s.wait(LOOK)

        await b.stop()
        (HERE / 'build' / 'caps.json').write_text(json.dumps(caps))
        await k.ending()


if __name__ == '__main__':
    asyncio.run(main())
