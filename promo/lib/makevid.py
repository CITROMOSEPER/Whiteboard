"""Putting a recorded video together, the same way for every video from video 4 on (as video3/make.py):

  0.0 s  the opening card (recorded with the demo): the music fades in without drums, a chime as the
         title comes in, a soft swell into the beat as the card fades to the board
  ~4 s   the demo, step by step (a pop at each step's caption)
  ...    the end card with the QR code (a chime), the music fading out

build(here, name, words, arts): build/ (from record.py) -> out/<name>.mp4 and out/thumbnail.png.
arts: the cover's pictures (files in build/), placed under the title, side by side or one above
the other. inset: optional (frames dir, marks) of a second screen shown as a small phone in a corner."""
import asyncio, subprocess, io
from pathlib import Path
from urllib.parse import urlencode
from PIL import Image, ImageDraw, ImageFilter
from playwright.async_api import async_playwright
import encode, music

TITLE = Path(__file__).parent / 'title.html'
FPS = 30


async def _render_cover(out, words, bg):
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome')
        pg = await b.new_page(viewport={'width': 1080, 'height': 1920})
        await pg.goto(TITLE.as_uri() + '?' + urlencode({**words, 'bg': bg.as_uri()}) + '#thumb'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=str(out / 'thumbnail.png'))
        await b.close()


def _soft(im, r=40):
    """Fades a picture's edges into the board (screenshots; drawn art has a clear background already)."""
    im = im.convert('RGBA')
    m = Image.new('L', im.size, 0); d = ImageDraw.Draw(m)
    d.rounded_rectangle([r // 2, r // 2, im.width - r // 2, im.height - r // 2], radius=r, fill=255)
    m = m.filter(ImageFilter.GaussianBlur(r / 2.5))
    im.putalpha(Image.composite(im.getchannel('A'), Image.new('L', im.size, 0), m))
    return im


def cover(build, out, words, arts, soft=()):
    W, H = 1080, 1920
    bg = Image.new('RGB', (W, H), (28, 28, 30))
    ims = [_soft(Image.open(build / a), 46) if a in soft else Image.open(build / a).convert('RGBA') for a in arts]
    top, bottom, gap = 900, H - 70, 40
    if len(ims) == 1:
        im = ims[0]; im.thumbnail((W - 120, bottom - top), Image.LANCZOS)
        bg.paste(im, ((W - im.width) // 2, top + (bottom - top - im.height) // 2), im)
    else:
        # side by side when they are tall, one above the other when they are wide
        wide = sum(i.width / i.height for i in ims) > 2.4
        if not wide:
            cw = (W - 100 - gap * (len(ims) - 1)) // len(ims)
            for im in ims: im.thumbnail((cw, bottom - top), Image.LANCZOS)
            x = (W - sum(i.width for i in ims) - gap * (len(ims) - 1)) // 2
            for im in ims:
                bg.paste(im, (x, top + (bottom - top - im.height) // 2), im); x += im.width + gap
        else:
            ch = (bottom - top - gap * (len(ims) - 1)) // len(ims)
            for im in ims: im.thumbnail((W - 120, ch), Image.LANCZOS)
            y = top + (bottom - top - sum(i.height for i in ims) - gap * (len(ims) - 1)) // 2
            for im in ims:
                bg.paste(im, ((W - im.width) // 2, y), im); y += im.height + gap
    bg.save(build / 'thumb_bg.jpg', quality=95)
    asyncio.run(_render_cover(out, words, build / 'thumb_bg.jpg'))


def build(here, name, words, arts, soft=(), inset=None):
    here = Path(here); BUILD, OUT = here / 'build', here / 'out'
    OUT.mkdir(exist_ok=True)
    frames, m = encode.load(BUILD)
    cover(BUILD, OUT, words, arts, soft)

    start = m['intro'] - 0.05
    video = encode.timeline(BUILD, FPS, start=start, end=m['stop'])
    at = lambda k: m[k] - start
    total = len(video) / FPS

    silent = BUILD / 'video.mp4'
    p = subprocess.Popen([encode.FFMPEG, '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-',
                          '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
                          '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
                          '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', str(silent)], stdin=subprocess.PIPE)
    last, data = None, None
    ins = inset(start, FPS, len(video)) if inset else None      # per output frame: a picture to lay over it, or None
    for i, f in enumerate(video):
        over = ins[i] if ins else None
        if over is not None:
            im = Image.open(f).convert('RGB'); im = over(im) or im
            b = io.BytesIO(); im.save(b, 'JPEG', quality=94); p.stdin.write(b.getvalue()); last = None
            continue
        if f != last: data = Path(f).read_bytes(); last = f
        p.stdin.write(data)
    p.stdin.close(); p.wait()

    beat_in = round((at('reveal') + 0.3) / music.BEAT) * music.BEAT
    pops = [at(k) + 0.02 for k in sorted((k for k in m if k[0] == 's' and k[1:].isdigit()), key=lambda k: int(k[1:]))]
    audio = music.track(total, pops=pops, chimes=[at('intro') + 0.95, at('end') + 0.15], swells=[beat_in], intro=beat_in, fade_out=1.4)
    music.write_wav(BUILD / 'audio.wav', audio)
    out = OUT / f'{name}.mp4'
    subprocess.run([encode.FFMPEG, '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(BUILD / 'audio.wav'),
                    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.72:level=false', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
                    '-shortest', '-movflags', '+faststart', str(out)], check=True)
    print(f'{out}  {total:.1f} s   beat in at {beat_in:.2f} s')
    for k in sorted(m, key=m.get): print(f'  {k:6s} {at(k):6.2f}')
    return out, at
