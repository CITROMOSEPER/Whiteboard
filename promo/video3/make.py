"""Video 3, put together: build/ (from record.py) -> out/stickers.mp4 and out/thumbnail.png.

  0.0 s  the opening card (recorded with the demo): the music fades in without drums, a chime as the
         title comes in, a soft swell into the beat as the card fades to the board
  ~4 s   the demo, step by step (a pop at each step's caption), at an easy pace
  ...    the end card with the QR code (a chime), the music fading out"""
import asyncio, subprocess, sys
from pathlib import Path
from urllib.parse import urlencode
from PIL import Image
from playwright.async_api import async_playwright
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib'))
import encode, music
from record import WORDS

HERE = Path(__file__).parent
BUILD, OUT = HERE / 'build', HERE / 'out'
TITLE = HERE.parent / 'lib' / 'title.html'
FPS = 30


async def render_cover(bg):
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome')
        pg = await b.new_page(viewport={'width': 1080, 'height': 1920})
        await pg.goto(TITLE.as_uri() + '?' + urlencode({**WORDS, 'bg': bg.as_uri()}) + '#thumb'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=str(OUT / 'thumbnail.png'))
        await b.close()


def cover():
    # The built-in graph and Venn diagram, with the home-made sun beside them, on the dark board.
    W, H = 1080, 1920
    bg = Image.new('RGB', (W, H), (28, 28, 30))
    a = Image.open(BUILD / 'art_builtin.png').convert('RGBA'); sun = Image.open(BUILD / 'art_sun.png').convert('RGBA')
    a.thumbnail((640, 820), Image.LANCZOS); sun.thumbnail((380, 380), Image.LANCZOS)
    top = 930                                            # below the title band's fade
    bg.paste(a, (70, top), a)
    bg.paste(sun, (W - sun.width - 40, top + (a.height - sun.height) // 2), sun)
    bg.save(BUILD / 'thumb_bg.jpg', quality=95)
    asyncio.run(render_cover(BUILD / 'thumb_bg.jpg'))


def main():
    OUT.mkdir(exist_ok=True)
    frames, m = encode.load(BUILD)
    cover()

    start = m['intro'] - 0.05
    video = encode.timeline(BUILD, FPS, start=start, end=m['stop'])
    at = lambda k: m[k] - start                           # a recorded moment, on the final timeline
    total = len(video) / FPS

    silent = BUILD / 'video.mp4'
    p = subprocess.Popen([encode.FFMPEG, '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-',
                          '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',      # standard video range, BT.709
                          '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
                          '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', str(silent)], stdin=subprocess.PIPE)
    last, data = None, None
    for f in video:
        if f != last: data = Path(f).read_bytes(); last = f
        p.stdin.write(data)
    p.stdin.close(); p.wait()

    # The beat comes in on the beat nearest the middle of the card's fade (it takes about 0.65 s).
    beat_in = round((at('reveal') + 0.3) / music.BEAT) * music.BEAT
    pops = [at(k) + 0.02 for k in sorted((k for k in m if k[0] == 's' and k[1:].isdigit()), key=lambda k: int(k[1:]))]
    audio = music.track(total, pops=pops, chimes=[at('intro') + 0.95, at('end') + 0.15], swells=[beat_in], intro=beat_in, fade_out=1.4)
    music.write_wav(BUILD / 'audio.wav', audio)
    out = OUT / 'stickers.mp4'
    subprocess.run([encode.FFMPEG, '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(BUILD / 'audio.wav'),
                    '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
                    '-shortest', '-movflags', '+faststart', str(out)], check=True)
    print(f'{out}  {total:.1f} s   beat in at {beat_in:.2f} s')
    for k in sorted(m, key=m.get): print(f'  {k:6s} {at(k):6.2f}')


if __name__ == '__main__':
    main()
