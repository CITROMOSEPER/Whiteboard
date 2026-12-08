"""Video 2, put together: build/ (from record.py) -> out/saving-gallery.mp4 and out/thumbnail.png.

  0.0 s  the hook: the whole demo as a time-lapse (one bar of the music), under the question it answers
  2.0 s  the demo itself, step by step (a whoosh into it, a pop at each step's caption)
  ...    the end card with the QR code (a chime), the music fading out"""
import asyncio, io, subprocess, sys
from pathlib import Path
from urllib.parse import urlencode
from PIL import Image
from playwright.async_api import async_playwright
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import encode, music

HERE = Path(__file__).parent
BUILD, OUT = HERE / 'build', HERE / 'out'
TITLE = HERE.parent / 'lib' / 'title.html'
FPS, HOOK = 30, 2.0                         # the hook lasts one bar at 120 BPM
WORDS = {'kicker': 'Saving', 'title': 'But how do I', 'mark': 'save this?'}


async def render_titles(bg):
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome')
        pg = await b.new_page(viewport={'width': 1080, 'height': 1920})
        await pg.goto(TITLE.as_uri() + '?' + urlencode(WORDS) + '#hook'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(BUILD / 'hook_title.png'), omit_background=True)
        await pg.goto(TITLE.as_uri() + '?' + urlencode({**WORDS, 'bg': bg.as_uri()}) + '#thumb'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=str(OUT / 'thumbnail.png'))
        await b.close()


def main():
    OUT.mkdir(exist_ok=True)
    frames, m = encode.load(BUILD)
    # The cover: the gallery, open on the folder with its boards (record.py's still), below the title.
    im = Image.open(BUILD / 'final.png').convert('RGB'); k = im.width / 432     # (device px per CSS px)
    art = im.crop((int(8 * k), int(196 * k), im.width - int(8 * k), int(420 * k)))   # CSS y 196-420: the gallery's head, the folder's path and its three boards
    art = art.resize((int(art.width * 1.04), int(art.height * 1.04)), Image.LANCZOS)
    fade = Image.new('L', art.size, 255); edge = 40                               # its top and bottom edges fade into the board
    for y in range(edge):
        a = int(255 * (y / edge) ** 1.5); fade.paste(a, (0, y, art.width, y + 1)); fade.paste(a, (0, art.height - 1 - y, art.width, art.height - y))
    bg = Image.new('RGB', im.size, (28, 28, 30)); bg.paste(art, ((im.width - art.width) // 2, int(im.height * 0.41)), fade); bg.save(BUILD / 'thumb_bg.jpg', quality=95)
    asyncio.run(render_titles(BUILD / 'thumb_bg.jpg'))

    demo_start = m['s1'] - 0.35
    hook = encode.timeline(BUILD, FPS, start=m['s1'], end=m['end'], speed=(m['end'] - m['s1']) / HOOK)[:int(HOOK * FPS)]
    demo = encode.timeline(BUILD, FPS, start=demo_start, end=m['stop'])
    title = Image.open(BUILD / 'hook_title.png').convert('RGBA')
    at = lambda k: HOOK + (m[k] - demo_start)            # a recorded moment, on the final timeline
    total = (len(hook) + len(demo)) / FPS

    silent = BUILD / 'video.mp4'
    p = subprocess.Popen([encode.FFMPEG, '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-',
                          '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',      # standard video range, BT.709
                          '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
                          '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', str(silent)], stdin=subprocess.PIPE)
    for f in hook:
        im = Image.open(f).convert('RGBA'); im.alpha_composite(title)
        buf = io.BytesIO(); im.convert('RGB').save(buf, 'JPEG', quality=95); p.stdin.write(buf.getvalue())
    last, data = None, None
    for f in demo:
        if f != last: data = Path(f).read_bytes(); last = f
        p.stdin.write(data)
    p.stdin.close(); p.wait()

    pops = [at(k) + 0.02 for k in sorted((k for k in m if k[0] == 's' and k[1:].isdigit()), key=lambda k: int(k[1:]))]
    audio = music.track(total, pops=pops, whooshes=[HOOK], chimes=[at('end') + 0.15], fade_out=1.4)
    music.write_wav(BUILD / 'audio.wav', audio)
    out = OUT / 'saving-gallery.mp4'
    subprocess.run([encode.FFMPEG, '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(BUILD / 'audio.wav'),
                    '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
                    '-shortest', '-movflags', '+faststart', str(out)], check=True)
    print(f'{out}  {total:.1f} s')


if __name__ == '__main__':
    main()
