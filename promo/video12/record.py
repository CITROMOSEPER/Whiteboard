"""Video 12: cloud sync. Records two phones into build/ and build/b/ (see make.py, which puts them
side by side once the second one comes in).

Settings → Sync: Dropbox or Google Drive. Connecting Google Drive (signing in), saving a board to
the gallery (it goes up by itself), the same account connected on another device (the board is in
its gallery), a change made there, and the first phone picking it up.

Google's sign-in and Drive are stood in for by lib/mock.py (a token after a moment; Drive's API on
an in-memory store both phones share): Google's own sign-in window isn't shown, and no real account
is used. The app's side, its requests and its syncing, is the real thing."""
import asyncio, json, math, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from stage import Stage, circle
from kit import Kit, APP_URL, READ, LOOK, PHONE, CAP_CSS, FULL_MENU, hide_tools
import mock

HERE = Path(__file__).parent
WORDS = {'kicker': 'Cloud sync', 'title': 'Every device,', 'mark': 'in sync.'}
CSS = hide_tools('highlighter', 'eraser', 'text', 'sticker', 'hand', 'laser') + '\n' + CAP_CSS + '\n' + FULL_MENU + '''
#promo-cap { visibility: hidden !important; }
@media (max-width: 600px) { #gallery.scrim { padding-top: 168px; padding-bottom: calc(var(--bottom) - 6px); } #gallery .sheet.wide { height: 100%; } }'''


async def main():
    s = Stage(HERE / 'build', CSS, init=PHONE)
    caps = []
    drive = mock.Drive()
    async with s:
        p = s.page; k = Kit(s)
        real_caption = s.caption

        async def caption(n, text, sub=''):
            caps.append([time.time(), n, text, sub])
            await real_caption(n, text, sub)
        s.caption = caption
        await drive.install(p)
        await p.wait_for_function('window.WB && WB.app && WB.app.view', timeout=15000)
        await s.tap_el('#doc-title', ripple=False)
        await p.keyboard.press('Control+A'); await p.keyboard.type('Lesson 1'); await p.keyboard.press('Enter')
        await k.pick('#ff9500')
        await s.drag(circle(150, 300, 50, start=-80, sweep=352, n=24, wobble=0.05), 1.0)
        await k.pick('#ffffff')
        await k.write('cells', 110, 420, 40)
        await s.wait(0.4)
        await k.opening(WORDS)

        async def connect(kk, ss):
            await kk.menu('settings'); await ss.wait(0.8)
            await kk.scroll_to('#settings .sheet', '#sync-group', 1.0, pad=170); await ss.wait(0.6)
            await ss.tap_el('#sync-btns .sync-btn.provider:nth-child(2)')
            await kk.until("!!document.querySelector('#sync-status.sync-account')", 15, 'the Drive connection')
            await ss.wait(2.0)

        async def to_gallery(kk, ss):
            await kk.menu('save-gallery'); await ss.wait(1.2)

        # 1. Settings → Sync
        await k.step(1, 'Settings → Sync', 'Dropbox or Google Drive')
        await k.menu('settings'); await s.wait(0.8)
        await k.scroll_to('#settings .sheet', '#sync-group', 1.2, pad=170)
        await s.wait(LOOK)

        # 2. Connect Google Drive: sign in, allow its own folder
        await k.step(2, 'Connect Google Drive', 'sign in with your account')
        await s.tap_el('#sync-btns .sync-btn.provider:nth-child(2)')
        await k.until("!!document.querySelector('#sync-status.sync-account')", 15, 'the Drive connection')
        await s.wait(2.2)
        await k.close_settings(); await s.wait(LOOK - 0.6)

        # 3. Save to the gallery: it goes up by itself
        await k.step(3, 'Save to the gallery', 'it syncs by itself')
        await to_gallery(k, s)
        await k.until("Object.values({}).length === 0 && document.querySelector('#sync-cloud') && !document.querySelector('#sync-cloud').hidden", 10, 'the cloud by the name')
        for _ in range(40):
            if any(f['name'].endswith('.whtbd') for f in drive.files.values()): break
            await s.wait(0.25)
        await s.wait(2.0)

        # 4. Another device, the same account: the board is there
        await k.step(4, 'On your other device', 'the same account')
        b = await s.peer(HERE / 'build' / 'b')
        kb = Kit(b)
        await drive.install(b.page)
        await b.start()
        s.mark('split')
        await s.wait(1.0)
        await connect(kb, b)
        await kb.close_settings(); await s.wait(0.4)
        await kb.menu('gallery'); await s.wait(1.0)
        await kb.until("!!document.querySelector('#g-grid .g-icon[aria-label=\"Open: Lesson 1\"]')", 20, 'the board in the second gallery')
        await s.wait(1.2)
        await b.tap_el('#g-grid .g-icon[aria-label="Open: Lesson 1"]'); await s.wait(1.6)
        if await kb.is_open('#gallery'): await b.tap_el('#gallery [data-close]'); await s.wait(0.6)
        await s.wait(LOOK - 0.6)

        # 5. Change it there: it comes back here
        await k.step(5, 'Change it anywhere', 'it comes back here')
        await kb.pick('#34c759')
        cx, cy, r = await b.page.evaluate("""() => { const v = WB.app.view, q = WB.boundsOf(WB.app.doc.strokes[0]);
            return [(q.x0 + q.x1) / 2 * v.zoom + v.x, (q.y0 + q.y1) / 2 * v.zoom + v.y, (q.x1 - q.x0) / 2 * v.zoom]; }""")
        await b.drag(circle(cx - r * 0.3, cy, r * 0.16, n=16, wobble=0.05), 0.6)
        await kb.write('nucleus', cx - r * 0.45, cy + r * 0.5, 24)
        await s.wait(0.5)
        md5 = lambda: [f.get('md5Checksum') for f in drive.files.values() if f['name'] == 'Lesson 1.whtbd']
        before = md5()
        await to_gallery(kb, b)
        for _ in range(60):                                # B's change reaches the cloud (it syncs a moment after a save)
            if md5() != before: break
            await s.wait(0.25)
        else: raise SystemExit('the change never reached the cloud')
        await s.wait(1.0)
        await s.tap_el('#sync-cloud')                     # (or wait: it checks by itself)
        await s.wait(1.5)
        await s.wait(1.0)
        if await p.evaluate("WB.app.doc.strokes.length") < 9:
            # not reloaded by itself: open it from the gallery
            await k.menu('gallery'); await s.wait(1.2)
            await s.tap_el('#g-grid .g-icon[aria-label="Open: Lesson 1"]'); await s.wait(1.4)
            if await k.is_open('#confirm'): await s.tap_el('#confirm-ok'); await s.wait(1.0)
            if await k.is_open('#gallery'): await s.tap_el('#gallery [data-close]'); await s.wait(0.6)
        await s.wait(LOOK + 0.8)
        await k.art('art.png')

        await b.stop()
        (HERE / 'build' / 'caps.json').write_text(json.dumps(caps))
        await k.ending()


if __name__ == '__main__':
    asyncio.run(main())
