"""Video 8: AI, the basics. Records the demo's frames into build/ (see make.py).

Setting it up (Settings → AI: Gemini, which has a free tier; Get a key; the key, kept on this
device; Show available models), then the three actions in the selection's AI menu: Solve (the
working written under the problem, the answer checked on the device), Tidy up handwriting (typed
text with typeset maths) and Plot as a graph.

The provider's answers come from lib/mock.py (in Gemini's own format), so no real key is needed
or shown: the key typed in is a dummy."""
import asyncio, json, math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from stage import Stage, circle
from kit import Kit, APP_URL, READ, LOOK, PHONE, CAP_CSS, hide_tools
import mock

HERE = Path(__file__).parent
WORDS = {'kicker': 'AI', 'title': 'Solve it.', 'mark': 'Plot it.'}
CSS = hide_tools('highlighter', 'eraser', 'text', 'sticker', 'hand', 'laser') + '\n' + CAP_CSS


def oval(cx, cy, rx, ry, n=30):
    return [(cx + rx * math.cos(math.radians(-100 + 375 * i / n)), cy + ry * math.sin(math.radians(-100 + 375 * i / n))) for i in range(n + 1)]


def answer(text, system, body):
    if 'Solve it and show' in text:
        return json.dumps({'problem': '2x + 3 = 7', 'plain': '2*x+3=7', 'steps': ['2x = 7 - 3', '2x = 4', 'x = 2'],
                           'answer': 'x = 2', 'solutions': [{'x': '2'}]})
    if 'Transcribe all the handwriting' in text:
        return json.dumps({'lines': ['$a^{2} + b^{2} = c^{2}$']})
    if 'functions to graph' in text:
        return json.dumps({'functions': [{'name': 'y', 'plain': 'x^2-2'}]})
    return '{}'


async def main():
    s = Stage(HERE / 'build', CSS, init=PHONE)
    async with s:
        p = s.page; k = Kit(s)
        await mock.gemini(p, answer)
        await p.wait_for_function('window.WB && WB.app && WB.app.view', timeout=15000)
        await s.tap_el('#doc-title', ripple=False)
        await p.keyboard.press('Control+A'); await p.keyboard.type('Maths'); await p.keyboard.press('Enter')
        await s.wait(0.3)
        await k.opening(WORDS)

        async def ai(task, loop):
            await k.tool('select')
            await s.drag(loop, 1.2)
            await s.wait(0.5)
            if not await k.nsel(): raise SystemExit('nothing selected for ' + task)
            await p.evaluate("PROMO.captionLow(true)")
            await s.wait(0.4)
            await s.tap_el('#sel-ai'); await s.wait(0.8)
            await s.tap_el(f'#ai-menu [data-ai="{task}"]')
            await s.wait(3.0)

        # 1. Settings → AI: your own key, from a provider you choose
        await k.step(1, 'Settings → AI', 'bring your own key')
        await k.menu('settings'); await s.wait(0.8)
        await k.scroll_to('#settings .sheet', '#ai-title', 1.2, pad=150)
        await s.wait(0.6)
        await s.tap_el('#ai-provider [data-value="gemini"]'); await s.wait(LOOK - 0.4)

        # 2. Gemini has a free tier: Get a key ↗ opens Google AI Studio
        await k.step(2, 'Gemini is free to start', 'tap Get a key ↗')
        x, y = await s.center('#ai-key-link')
        for _ in range(2):
            await p.evaluate('([x, y]) => PROMO.tap(x, y)', [x, y]); await s.wait(0.7)
        await s.wait(LOOK)

        # 3. Paste the key: it stays in this browser, and goes only to the provider
        await k.step(3, 'Paste your key', 'it never leaves your device')
        await s.tap_el('#ai-key'); await s.wait(0.4)
        await s.type(mock.FAKE_KEY, 0.03)
        await p.keyboard.press('Tab')
        await s.wait(LOOK - 0.3)

        # 4. Pick a model: Show available lists what the key can use
        await k.step(4, 'Pick a model', 'Show available')
        await s.tap_el('#ai-list'); await s.wait(1.6)
        await k.until("document.querySelector('#ai-model-menu').classList.contains('open')", 6, 'the model list')
        await s.wait(1.0)
        await p.evaluate("() => { const b = [...document.querySelectorAll('#ai-model-menu .mi')].find(e => /flash-lite-latest/.test(e.textContent)); if (b) b.setAttribute('data-pick', '1'); }")
        await s.tap_el('#ai-model-menu [data-pick="1"]'); await s.wait(LOOK - 0.4)
        await k.close_settings()

        # 5. Write a problem, select it, AI → Solve
        await k.step(5, 'Solve', 'select it, then AI', read=0.8)
        await k.write('2x+3=7', 90, 250, 34)
        await s.wait(0.5)
        await ai('solve', oval(170, 236, 120, 48))
        await k.deselect()
        await s.wait(LOOK)

        # 6. Tidy up handwriting: typed text, the maths typeset
        await k.step(6, 'Tidy up handwriting', 'typed, maths and all', read=0.8)
        await k.tool('pen', ripple=False)
        await k.two_fingers((170, 470), (260, 470), (170, 250), (260, 250), 1.1)
        await s.wait(0.4)
        await k.write('a^2+b^2=c^2', 80, 430, 34, seed=5)
        await s.wait(0.5)
        await ai('tidy', oval(180, 416, 135, 50))
        await k.deselect()
        await s.wait(LOOK)
        await k.art('art_solve.png')

        # 7. Plot as a graph: a function you wrote becomes a graph you can explore
        await k.step(7, 'Plot as a graph', 'then explore it', read=0.8)
        await k.tool('pen', ripple=False)
        await k.menu('new'); await s.wait(0.8)
        await k.write('y=x^2-2', 110, 290, 36, seed=9)
        await s.wait(0.5)
        await ai('plot', oval(190, 276, 125, 52))
        await s.wait(0.6)
        await k.deselect()
        await s.tap_el('#btn-zoom'); await s.wait(0.6)
        await s.tap_el('#zoom-menu [data-act="zoom-fit"]'); await s.wait(1.0)
        g = await p.evaluate("() => { const A = WB.app, v = A.view, s = A.doc.strokes.find(o => o.tool === 'plot'); if (!s) return null; const F = WB.frameOf(s); return [F.x * v.zoom + v.x, F.y * v.zoom + v.y, F.w * v.zoom, F.h * v.zoom]; }")
        if not g: raise SystemExit('no graph')
        gx, gy, gw, gh = g
        cx, cy = gx + gw / 2, gy + gh / 2
        await s.tap(cx, cy); await s.wait(0.15); await s.tap(cx, cy)      # double-tap: explore it
        await s.wait(0.8)
        await s.drag([(cx - 50, cy - 10), (cx, cy - 20), (cx + 60, cy - 40)], 1.1, ripple=True)
        await s.wait(0.6)
        await k.two_fingers((cx - 70, cy), (cx + 70, cy), (cx - 35, cy), (cx + 35, cy), 1.0)
        await s.wait(LOOK)
        await p.keyboard.press('Escape'); await s.wait(0.5)
        await k.art('art_plot.png')

        await k.ending()


if __name__ == '__main__':
    asyncio.run(main())
