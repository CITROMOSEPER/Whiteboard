"""Renders just the end card and checks that its QR code reads (ZXing, at several sizes)."""
import asyncio, sys
from pathlib import Path
import cv2, zxingcpp
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
from stage import Stage
from record import CSS
from kit import APP_URL

OUT = Path(__file__).parent / 'build' / 'endcard.png'


async def main():
    async with Stage(Path(__file__).parent / 'build_check', CSS) as s:
        await s.page.evaluate("([u]) => PROMO.endCard(u, 'Whiteboard', 'Free. No download, no account.', 'Scan to start drawing')", [APP_URL])
        await s.wait(2.5)
        await s.page.screenshot(path=str(OUT))
    # ZXing (the engine behind many phone scanners), at several sizes: every one must read it.
    im = Image.open(OUT); ok = True
    for sc in (1, 0.5, 0.3, 0.2, 0.15):
        s = im.resize((int(im.width * sc), int(im.height * sc)), Image.LANCZOS)
        got = [r.text for r in zxingcpp.read_barcodes(s)]
        print(sc, got); ok = ok and got == [APP_URL]
    if not ok: raise SystemExit('QR code not read at every size')

if __name__ == '__main__':
    asyncio.run(main())
