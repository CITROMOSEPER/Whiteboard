"""Video 9: Nova, the study buddy. Records the demo's frames into build/ (see make.py).

Nova uses the same key as the AI actions (Settings → AI, shown briefly); Menu → Study buddy brings it
out. Dropped on a student's attempt, it checks the working: it circles the mistake, writes the
right steps beside it and links what it talks about (tapping a link makes its pointer circle that
part). Asked, it draws (a Venn diagram) and answers questions about the app. Pushed against an
edge, it parks there.

Nova's answers come from lib/mock.py, in the JSON shape the app asks Nova for (no real key)."""
import asyncio, json, math, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from stage import Stage, circle
from kit import Kit, APP_URL, READ, LOOK, PHONE, CAP_CSS, hide_tools
import mock

HERE = Path(__file__).parent
WORDS = {'kicker': 'Study buddy', 'title': 'Stuck?', 'mark': 'Ask Nova.'}
CSS = hide_tools('highlighter', 'eraser', 'text', 'sticker', 'hand', 'laser') + '\n' + CAP_CSS


def answer(text, system, body):
    turns = [p.get('text', '') for c in body.get('contents', []) if c.get('role') == 'user' for p in c.get('parts', []) if 'text' in p]
    last = turns[-1] if turns else ''
    # the student's two lines: the problem has more strokes than the answer
    pieces = re.findall(r'^(i\d+) [^\n]*?(\d+) strokes?', last, re.M)
    pieces.sort(key=lambda q: -int(q[1]))
    prob, ans = (pieces[0][0], pieces[-1][0]) if len(pieces) > 1 else ('i1', 'i2')
    if 'Check my working' in last:
        return json.dumps({'work': 'x^2-5x+6 = (x-2)(x-3), roots 2 and 3; the student wrote -2, -3.', 'board': True,
            'reply': f'Nearly! [Your answer](#{ans}) has the signs flipped. $x^{{2}} - 5x + 6 = (x-2)(x-3)$, so **x = 2** or **x = 3**. Check: $4 - 10 + 6 = 0$ ✓. I wrote [the steps](#n1) beside it.',
            'actions': [{'do': 'point', 'at': prob}, {'do': 'circle', 'at': ans, 'color': 'red'},
                        {'do': 'write', 'id': 'n1', 'text': '$(x-2)(x-3) = 0$\n$x = 2$ or $x = 3$', 'at': ans, 'side': 'below', 'color': 'green'}]})
    if 'Venn' in last:
        return json.dumps({'work': 'two overlapping circles, A and B, the overlap shaded.', 'board': True,
            'reply': 'Here is [a Venn diagram of A and B](#venn): the overlap is $A \\cap B$.',
            'actions': [{'do': 'draw', 'id': 'venn', 'size': 'medium', 'shapes': [
                {'type': 'rect', 'x': 4, 'y': 10, 'w': 92, 'h': 80},
                {'type': 'circle', 'cx': 38, 'cy': 50, 'r': 26, 'fill': 'blue'},
                {'type': 'circle', 'cx': 62, 'cy': 50, 'r': 26, 'fill': 'orange'},
                {'type': 'text', 'x': 28, 'y': 50, 'text': 'A', 'size': 10},
                {'type': 'text', 'x': 72, 'y': 50, 'text': 'B', 'size': 10},
                {'type': 'text', 'x': 10, 'y': 18, 'text': 'U', 'size': 8}]}]})
    if 'PDF' in last:
        return json.dumps({'work': 'export', 'board': False,
            'reply': '**Menu** (top left) → **Export…** → choose **PDF** → **Export**. The shortcut is **Ctrl E**.', 'actions': []})
    return json.dumps({'work': '', 'board': False, 'reply': 'Happy to help!', 'actions': []})


async def main():
    s = Stage(HERE / 'build', CSS, init=PHONE)
    async with s:
        p = s.page; k = Kit(s)
        await mock.gemini(p, answer, delay=2.2)
        await p.wait_for_function('window.WB && WB.app && WB.app.view', timeout=15000)
        await s.tap_el('#doc-title', ripple=False)
        await p.keyboard.press('Control+A'); await p.keyboard.type('Homework'); await p.keyboard.press('Enter')
        # The student's attempt, on the board before the video starts.
        await k.write('x^2-5x+6=0', 70, 236, 36, speed=1.3)
        await k.write('x=-2,-3', 70, 300, 36, speed=1.3, seed=4)
        await s.wait(0.6)
        await k.opening(WORDS)

        async def ask(text):
            await s.tap_el('#bp-input'); await s.wait(0.3)
            await s.type(text, 0.06)
            await s.wait(0.3)
            await s.tap_el('#bp-send')

        async def replied(n):
            await k.until(f"document.querySelectorAll('#bp-log .bp-msg.pip:not(.bp-thinking)').length >= {n}", 20, 'Nova to answer')

        # 1. Nova uses your AI key (Settings → AI)
        await k.step(1, 'Uses your AI key', 'Settings → AI')
        await k.menu('settings'); await s.wait(0.8)
        await k.scroll_to('#settings .sheet', '#ai-title', 1.0, pad=150); await s.wait(0.4)
        await s.tap_el('#ai-key'); await s.wait(0.3)
        await s.type(mock.FAKE_KEY, 0.025); await p.keyboard.press('Tab')
        await s.wait(0.8)
        await k.close_settings()
        await s.wait(0.6)

        # 2. Menu → Study buddy: Nova comes out
        await k.step(2, 'Menu → Study buddy', 'meet Nova')
        await k.menu('buddy'); await s.wait(1.2)
        if await k.is_open('#buddy-panel'): await s.tap_el('#bp-close'); await s.wait(0.8)
        await s.wait(LOOK)

        # 3. Drop Nova on your work
        await k.step(3, 'Drop Nova on it', 'it looks at that part')
        nx, ny = await s.center('#buddy')
        await s.drag([(nx, ny), (nx - 80, ny - 120), (170, 300)], 1.4, ripple=True, settle=0.3)
        await s.wait(1.6)
        await k.until("document.querySelector('#buddy-panel').classList.contains('open') || getComputedStyle(document.querySelector('#buddy-panel')).display !== 'none'", 5, 'the chat')
        await s.wait(LOOK - 0.6)

        # 4. Check my working: it circles the mistake and writes the steps beside it
        await k.step(4, 'Check my working', 'it shows what to fix')
        await p.evaluate("() => { const b = [...document.querySelectorAll('#bp-log .bp-chip')].find(e => /Check my working/.test(e.textContent)); if (b) b.setAttribute('data-pick', '1'); }")
        await s.tap_el('#bp-log [data-pick="1"]')
        await replied(1)
        await s.wait(2.6)
        await s.tap_el('#bp-close'); await s.wait(3.0)          # (the chat closed: what it did on the board)

        # 5. Links in its answer: tap one, its pointer circles that part
        await k.step(5, 'It points', 'tap a link in its answer')
        await s.tap_el('#buddy'); await s.wait(1.2)
        await p.evaluate("() => { const l = [...document.querySelectorAll('#bp-log .bp-msg.pip .bp-ref')]; if (l[0]) l[0].setAttribute('data-pick', 'ref'); }")
        await s.tap_el('#bp-log [data-pick="ref"]')
        await s.wait(0.5)
        if await k.is_open('#buddy-panel'): await s.tap_el('#bp-close')
        await s.wait(2.8)

        # 6. Ask it to draw
        await k.step(6, 'Ask it to draw', 'diagrams, graphs, sketches')
        await s.tap_el('#buddy'); await s.wait(1.0)
        await ask('Draw a Venn diagram of A and B')
        await replied(2)
        await s.wait(2.0)
        await s.tap_el('#bp-close'); await s.wait(3.2)

        # 7. Ask about the app itself
        await k.step(7, 'Ask about the app', 'it knows every button')
        await s.tap_el('#buddy'); await s.wait(1.0)
        await ask('How do I export this as a PDF?')
        await replied(3)
        await s.wait(3.0)

        # 8. Close the chat; push Nova to an edge and it parks there
        await k.step(8, 'Park it at the edge', 'it peeks in')
        await s.tap_el('#bp-close'); await s.wait(0.8)
        nx, ny = await s.center('#buddy')
        await s.drag([(nx, ny), (nx + 60, ny + 20), (432, ny + 30)], 0.9, ripple=True)
        await s.wait(LOOK + 0.4)
        await k.art('art.png')

        await k.ending()


if __name__ == '__main__':
    asyncio.run(main())
