"""Video 10: getting things in and out. Records the demo's frames into build/ (see make.py).

Export (PNG, JPEG, WebP, BMP, SVG, PDF; 1×, 2×, 4×; light, dark, the board's colour or transparent;
the canvas pattern), the exported picture opened again as the editable board (every export carries
it), importing a picture and a PDF's pages, Save as… a .whtbd file, a share link that carries the
board, and a backup of the whole gallery.

The recording behaves like a phone without a share sheet: what the app saves goes to Downloads, and
a card shows each file that landed there (the real file, from the download)."""
import asyncio, base64, math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from stage import Stage, circle
from kit import Kit, APP_URL, READ, LOOK, PHONE, CAP_CSS, FULL_MENU, hide_tools

HERE = Path(__file__).parent
BUILD = HERE / 'build'
WORDS = {'kicker': 'Import & export', 'title': 'In and out,', 'mark': 'any format.'}
CSS = hide_tools('highlighter', 'eraser', 'text', 'sticker', 'hand', 'laser') + '\n' + CAP_CSS + '\n' + FULL_MENU + '''
@media (max-width: 600px) { #gallery.scrim { padding-top: 168px; padding-bottom: calc(var(--bottom) - 6px); } #gallery .sheet.wide { height: 100%; } }'''
NOSHARE = "try { Object.defineProperty(navigator, 'share', { value: undefined }); Object.defineProperty(navigator, 'canShare', { value: undefined }); } catch (e) {}"


def make_photo(path):
    """A picture to import: a sunset over hills (drawn here, so it's ours)."""
    from PIL import Image, ImageDraw, ImageFilter
    W, H = 900, 620
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    for y in range(H):
        k = y / H
        d.line([(0, y), (W, y)], fill=(int(255 - 60 * k), int(150 - 70 * k), int(90 + 80 * k)))
    d.ellipse([560, 170, 720, 330], fill=(255, 226, 140))
    d.polygon([(0, 430), (180, 330), (380, 420), (560, 300), (760, 410), (900, 350), (900, 620), (0, 620)], fill=(70, 40, 90))
    d.polygon([(0, 520), (260, 430), (520, 520), (760, 450), (900, 500), (900, 620), (0, 620)], fill=(40, 22, 60))
    im.filter(ImageFilter.SMOOTH).save(path)


async def make_pdf(browser, path):
    """A two-page worksheet to import (made by Chrome from a little page)."""
    pg = await browser.new_page()
    await pg.set_content("""<html><body style="font-family: Segoe UI, sans-serif; margin: 0">
      <div style="height: 1040px; padding: 60px"><h1 style="font-size: 44px">Worksheet: Waves</h1>
      <p style="font-size: 22px">1. A wave has a period of 2 s. What is its frequency?</p>
      <p style="font-size: 22px; margin-top: 160px">2. Sketch two periods of y = sin(x).</p></div>
      <div style="padding: 60px"><h1 style="font-size: 44px">Page 2</h1><p style="font-size: 22px">3. Explain the difference between amplitude and wavelength.</p></div>
      </body></html>""")
    await pg.pdf(path=str(path), format='A4')
    await pg.close()


async def main():
    s = Stage(BUILD, CSS, init=PHONE + NOSHARE)
    async with s:
        p = s.page; k = Kit(s)
        make_photo(BUILD / 'sunset.png')
        await make_pdf(s.browser, BUILD / 'worksheet.pdf')
        await p.wait_for_function('window.WB && WB.app && WB.app.view', timeout=15000)
        await s.tap_el('#doc-title', ripple=False)
        await p.keyboard.press('Control+A'); await p.keyboard.type('Waves'); await p.keyboard.press('Enter')
        # Something on the board to export, drawn before the video starts.
        await k.pick('#ff9500')
        await s.drag([(80 + 26 * i, 300 - 60 * math.sin(i / 10 * math.pi * 2)) for i in range(11)], 0.6)
        await k.pick('#007aff')
        await s.drag([(80 + 26 * i, 300 - 30 * math.sin(i / 10 * math.pi * 4)) for i in range(11)], 0.6)
        await k.pick('#ffffff')
        await k.write('waves', 70, 432, 38)
        await s.wait(0.5)
        await k.opening(WORDS)

        async def saved(trigger, name=None, picture=False, sub='Saved to Downloads'):
            async with p.expect_download() as dl:
                await trigger()
            d = await dl.value
            f = BUILD / (name or d.suggested_filename); await d.save_as(str(f))
            src = ('data:image/png;base64,' + base64.b64encode(f.read_bytes()).decode()) if picture else ''
            await p.evaluate("([n, s, src]) => PROMO.file(n, s, src)", [d.suggested_filename, sub, src])
            return f

        async def choose(trigger, path):
            async with p.expect_file_chooser() as fc:
                await trigger()
            await (await fc.value).set_files(str(path))

        # 1. Export: every common format
        await k.step(1, 'Export…', 'PNG, JPEG, SVG, PDF…')
        await k.menu('export'); await s.wait(0.9)
        for f in ('svg', 'pdf', 'jpeg', 'png'):
            await s.tap_el(f'#export [data-seg="format"] [data-value="{f}"]'); await s.wait(0.7)
        await s.wait(LOOK - 0.8)

        # 2. Size and background
        await k.step(2, 'Any size, any background', 'even transparent')
        await s.tap_el('#export [data-seg="scale"] [data-value="4"]'); await s.wait(0.7)
        await s.tap_el('#export [data-seg="bg"] [data-value="light"]'); await s.wait(0.9)
        await s.tap_el('#export [data-seg="bg"] [data-value="none"]'); await s.wait(0.9)
        await k.scroll_to('#export .sheet', '#btn-export', 0.8, pad=300); await s.wait(0.6)
        if await p.evaluate("!document.querySelector('#exp-halo-block').hidden"):
            await s.tap_el('#exp-halo'); await s.wait(0.8)
        await s.wait(LOOK - 0.8)

        # 3. Export: the picture lands in Downloads
        await k.step(3, 'Export', 'there it is')
        png = await saved(lambda: s.tap_el('#btn-export'), picture=True)
        await s.wait(3.0)

        # 4. Every export carries its board: Open from… gives it back, editable
        await k.step(4, 'Open it again', 'still editable', read=0.8)
        await k.menu('new'); await s.wait(1.2)
        await choose(lambda: k.menu('open'), png)
        await s.wait(1.4)
        if await p.evaluate("document.querySelector('#confirm').classList.contains('open')"):
            await s.tap_el('#confirm-ok'); await s.wait(1.0)
        await k.tool('select'); await s.tap(150, 300 - 60 * math.sin(2 / 10 * math.pi * 2)); await s.wait(0.6)
        await p.evaluate("PROMO.captionLow(true)")
        await s.wait(LOOK)
        await k.deselect(); await k.tool('pen', ripple=False)

        # 5. Import a picture: it arrives selected, ready to move and resize
        await k.step(5, 'Import a picture', 'draw right over it', read=0.8)
        await choose(lambda: k.menu('import'), BUILD / 'sunset.png')
        await s.wait(1.2)
        await p.evaluate("PROMO.captionLow(true)")
        x, y, w, h = await k.sel_box()
        await s.drag([(x + w, y + h), (x + w - 30, y + h - 20), (x + w * 0.42, y + h * 0.42)], 1.0, ripple=True, settle=0.2)
        await s.wait(0.4)
        x, y, w, h = await k.sel_box()
        await s.drag([(x + w / 2, y + h / 2), (x + w / 2 + 20, y + h / 2 + 30), (300, 462)], 0.9, ripple=True, settle=0.2)
        await k.deselect(); await k.tool('pen', ripple=False)
        await k.pick('#ffcc00')
        x, y, w, h = await p.evaluate("""() => { const A = WB.app, v = A.view, s = A.doc.strokes.find(o => o.tool === 'image'); const F = WB.frameOf(s);
            return [F.x * v.zoom + v.x, F.y * v.zoom + v.y, F.w * v.zoom, F.h * v.zoom]; }""")
        await s.drag(circle(x + w * 0.7, y + h * 0.4, w * 0.16, n=20), 0.8)
        await s.wait(LOOK - 0.4)
        await k.art('art.png')

        # 6. A PDF: its pages arrive as pictures
        await k.step(6, 'Import a PDF', 'its pages, as pictures', read=0.8)
        await choose(lambda: k.menu('import'), BUILD / 'worksheet.pdf')
        await s.wait(2.4)
        await p.evaluate("PROMO.captionLow(true)")
        await s.wait(LOOK)
        await k.deselect()
        await p.keyboard.press('Control+z'); await s.wait(0.6)

        # 7. Save as…: the board as a file of its own
        await k.step(7, 'Save as…', 'a .whtbd file, anywhere')
        await saved(lambda: k.menu('save-to'))
        await s.wait(3.0)

        # 8. A share link carries a copy of the board in the link itself
        await k.step(8, 'Share link', 'the board, inside a link')
        await k.menu('share'); await s.wait(1.6)
        await s.tap_el('#share-copy'); await s.wait(1.4)
        await s.tap_el('#live-stop'); await s.wait(0.6)
        await s.tap_el('#share [data-close]'); await s.wait(LOOK - 0.6)

        # 9. The whole gallery in one backup file
        await k.step(9, 'Back up everything', 'the gallery, one file')
        await k.menu('save-gallery'); await s.wait(1.4)
        if await k.is_open('#gallery'): pass
        else:
            await k.menu('gallery'); await s.wait(1.2)
        await k.until("document.querySelector('#gallery').classList.contains('open')", 6, 'the gallery')
        await s.wait(0.6)
        await p.evaluate("() => { const b = [...document.querySelectorAll('#g-foot button')].find(e => /^Back up/.test(e.textContent.trim())); if (b) b.setAttribute('data-pick', 'bk'); }")
        await saved(lambda: s.tap_el('#g-foot [data-pick="bk"]'))
        await s.wait(3.0)
        await s.tap_el('#gallery [data-close]'); await s.wait(0.6)

        await k.ending()


if __name__ == '__main__':
    asyncio.run(main())
