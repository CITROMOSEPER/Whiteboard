"""Video 11: PDFs, and LaTeX. Records the demo's frames into build/ (see make.py).

A worksheet PDF becomes a sheet to write on (New sheet… → Choose PDF…): highlighting, an answer and
a sketch written on it; Export as PDF gives the annotated document back; Export → LaTeX typesets
the page (the handwriting read by the AI, the sketch redrawn as a textbook graph) and its compiled
pages show beside the sheet's; a page drawn on after that is marked Changed; the .tex comes too.

The AI's reading comes from lib/mock.py (no real key); the LaTeX is compiled for real by the free
LaTeX service the app uses."""
import asyncio, base64, json, math, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from stage import Stage, circle
from kit import Kit, APP_URL, READ, LOOK, PHONE, CAP_CSS, FULL_MENU, hide_tools
import mock

HERE = Path(__file__).parent
BUILD = HERE / 'build'
WORDS = {'kicker': 'PDF & LaTeX', 'title': 'Write on', 'mark': 'any PDF.'}
CSS = hide_tools('eraser', 'text', 'sticker', 'hand', 'laser') + '\n' + CAP_CSS + '\n' + FULL_MENU
NOSHARE = "try { Object.defineProperty(navigator, 'share', { value: undefined }); Object.defineProperty(navigator, 'canShare', { value: undefined }); } catch (e) {}"
# The brush panel on the right: the pages' handles go left, out of the platforms' buttons.
SET = """(() => { try { const s = JSON.parse(localStorage.getItem('wb.settings')) || {}; Object.assign(s, { sideEdge: 'right' });
  localStorage.setItem('wb.settings', JSON.stringify(s));
  localStorage.setItem('wb.ai', JSON.stringify({ provider: 'gemini', keys: { gemini: '%s' }, models: {}, baseUrl: '' })); } catch (e) {} })();""" % mock.FAKE_KEY

ROWS = ['$f = \\frac{1}{T} = 0.5\\,\\text{Hz}$']


def answer(text, system, body):
    """The AI's reading of the marks on a page: rows of writing, labels, drawings."""
    marks = re.findall(r'^([RLD])(\d+): (.*)$', text.split('The marks:')[-1], re.M) if 'The marks:' in text else []
    out, rows = ['%%BEGIN'], iter(ROWS)
    for kind, n, what in marks:
        out.append(f'%%{kind} {n}')
        if kind == 'R': out.append(next(rows, 'DRAW'))
        elif kind == 'L': out.append('$x$' if 'x' in what else 'DRAW')
        else: out.append('y = sin(x)')
    out.append('%%END')
    return '\n'.join(out)


async def make_pdf(browser, path):
    pg = await browser.new_page()
    await pg.set_content("""<html><body style="font-family: Segoe UI, sans-serif; margin: 0">
      <div style="padding: 60px 70px"><h1 style="font-size: 46px; margin: 0 0 30px">Worksheet: Waves</h1>
      <p style="font-size: 26px">1. A wave has a period of 2 s. What is its frequency?</p>
      <p style="font-size: 26px; margin-top: 250px">2. Sketch two periods of y = sin(x).</p></div>
      </body></html>""")
    await pg.pdf(path=str(path), format='A4')
    await pg.close()


async def main():
    s = Stage(BUILD, CSS, init=PHONE + NOSHARE + SET)
    async with s:
        p = s.page; k = Kit(s)
        await make_pdf(s.browser, BUILD / 'worksheet.pdf')
        p.on('console', lambda m: print('console', m.type, m.text[:300]) if m.type in ('error', 'warning') else None)
        p.on('requestfailed', lambda r: print('failed', r.url[:100], r.failure))
        await mock.gemini(p, answer, delay=1.2)
        await p.wait_for_function('window.WB && WB.app && WB.app.view', timeout=15000)
        await k.opening(WORDS)

        async def saved(trigger, sub='Saved to Downloads'):
            async with p.expect_download(timeout=60000) as dl:
                await trigger()
            d = await dl.value
            f = BUILD / d.suggested_filename; await d.save_as(str(f))
            await p.evaluate("([n, s]) => PROMO.file(n, s, '')", [d.suggested_filename, sub])
            return f

        def page_box(i=0):
            return p.evaluate("(i) => { const v = WB.app.view, q = WB.app.doc.pages.slice().sort((a, b) => a.y - b.y)[i]; return [q.x * v.zoom + v.x, q.y * v.zoom + v.y, q.w * v.zoom, q.h * v.zoom]; }", i)

        # 1. Any PDF becomes a sheet to write on
        await k.step(1, 'Write on a PDF', 'New sheet → Choose PDF')
        await k.menu('sheet'); await s.wait(1.0)
        async with p.expect_file_chooser() as fc:
            await s.tap_el('#sheet-pdf')
        await (await fc.value).set_files(str(BUILD / 'worksheet.pdf'))
        await s.wait(1.2)
        if await k.is_open('#confirm'): await s.tap_el('#confirm-ok')
        await k.until("WB.app.doc.pages.length > 0", 15, 'the PDF sheet')
        await s.wait(1.2)
        await s.tap_el('#doc-title', ripple=False)
        await p.keyboard.press('Control+A'); await p.keyboard.type('Waves'); await p.keyboard.press('Enter')
        await s.wait(LOOK - 0.6)
        # closer: the page's width fills the screen, its top half in view
        px, py, pw, ph = await page_box()
        await p.evaluate("""([W]) => { const A = WB.app, v = A.view, q = A.doc.pages[0], z = W / q.w; v.zoom = z; v.x = (innerWidth - W) / 2 - q.x * z + 18; v.y = 150 - q.y * z; A.invalidate(); }""", [372])
        await s.wait(0.6)
        px, py, pw, ph = await page_box()
        u = pw / 794                                           # CSS px of the PDF page, on screen

        # 2. Highlight and write, with every tool
        await k.step(2, 'Highlight, write, sketch', 'every tool works', read=0.8)
        await k.tool('highlighter')
        await s.drag([(px + 70 * u, py + 162 * u), (px + 400 * u, py + 162 * u), (px + 700 * u, py + 163 * u)], 0.9)
        await k.tool('pen', ripple=False)
        await k.pick('#007aff')
        await k.write('f=1/T=0.5', px + 90 * u, py + 290 * u, 30)
        # the sketch: axes and two periods of a sine
        ax0, ay = px + 100 * u, py + 560 * u
        await s.drag([(ax0, ay), (ax0 + 560 * u, ay)], 0.5)
        await s.drag([(ax0 + 20 * u, ay + 90 * u), (ax0 + 20 * u, ay - 100 * u)], 0.4)
        await s.drag([(ax0 + 20 * u + 500 * u * i / 24, ay - 70 * u * math.sin(i / 24 * 4 * math.pi)) for i in range(25)], 1.1)
        await s.wait(LOOK)
        await k.shot('shot.png', [px + 2, 128, min(pw, 372 - 50), 330])

        # 3. Export as PDF: the annotated document
        await k.step(3, 'Export as PDF', 'your notes on the page')
        await k.menu('export'); await s.wait(0.9)
        await s.tap_el('#export [data-seg="format"] [data-value="pdf"]'); await s.wait(0.9)
        await saved(lambda: s.tap_el('#btn-export'))
        await s.wait(3.0)

        # 4. Export → LaTeX: typeset, one to one, compiled beside the sheet
        await k.step(4, 'Export → LaTeX', 'typeset like a textbook')
        await k.menu('export'); await s.wait(0.9)
        await s.tap_el('#export [data-seg="format"] [data-value="latex"]'); await s.wait(0.9)
        await s.tap_el('#export [data-seg="latexOut"] [data-value="pdf"]'); await s.wait(0.7)
        await s.tap_el('#btn-export')
        for _ in range(90):
            if await p.evaluate("WB.app.doc.pages.some(q => q.prev)"): break
            await s.wait(1)
            print('toast:', await p.evaluate("document.querySelector('#toast').classList.contains('on') ? document.querySelector('#toast-text').textContent : ''"))
        else: raise SystemExit('no LaTeX pages')
        await s.wait(1.5)
        await s.tap_el('#btn-zoom'); await s.wait(0.6)
        await s.tap_el('#zoom-menu [data-act="zoom-fit"]'); await s.wait(1.4)
        await k.two_fingers((150, 300), (300, 300), (110, 300), (340, 300), 1.0)
        await s.wait(LOOK + 1.0)

        # 5. Side by side: the lock keeps both in the middle
        await k.step(5, 'Read them side by side', 'your page and its LaTeX')
        await s.tap_el('#btn-hlock'); await s.wait(0.8)
        if await k.is_open('#hlock-menu'):
            await s.tap_el('#hlock-menu [data-hl="both"]'); await s.wait(1.0)
        await k.two_fingers((150, 470), (300, 470), (150, 300), (300, 300), 1.0)
        await s.wait(LOOK)

        # 6. The .tex too (a .zip with the pictures), for Overleaf
        await k.step(6, 'The .tex, too', 'open it in Overleaf')
        await k.menu('export'); await s.wait(0.9)
        await s.tap_el('#export [data-seg="format"] [data-value="latex"]'); await s.wait(0.6)
        await s.tap_el('#export [data-seg="latexOut"] [data-value="tex"]'); await s.wait(0.8)
        await saved(lambda: s.tap_el('#btn-export'))
        await s.wait(3.0)

        await k.ending()


if __name__ == '__main__':
    asyncio.run(main())
