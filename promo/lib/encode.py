"""Turning a recorded stage (frames.json + frames/*.jpg) into video.

timeline(build, fps)          -> list of frame files, one per output frame, holding the last frame seen
write_video(files, out, fps)  -> H.264 MP4 (no audio), 1080 x 1920
contact(build, times, out)    -> a sheet of stills at the given seconds, for review"""
import json, subprocess, bisect
from pathlib import Path
import imageio_ffmpeg
from PIL import Image

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def load(build):
    d = json.loads((Path(build) / 'frames.json').read_text())
    t0 = d['frames'][0][0]
    frames = [(t - t0, Path(build) / 'frames' / n) for t, n in d['frames']]
    marks = {k: v - t0 for k, v in d['marks'].items()}
    return frames, marks


def timeline(build, fps=30, start=0.0, end=None, speed=1.0):
    frames, marks = load(build)
    ts = [t for t, _ in frames]
    end = end if end is not None else marks.get('stop', ts[-1])
    out, t = [], start
    while t < end:
        i = max(0, bisect.bisect_right(ts, t) - 1)
        out.append(frames[i][1])
        t += speed / fps
    return out


def write_video(files, out, fps=30, crf=17):
    p = subprocess.Popen([FFMPEG, '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', str(fps), '-c:v', 'mjpeg', '-i', '-',
                          '-c:v', 'libx264', '-preset', 'slow', '-crf', str(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(out)],
                         stdin=subprocess.PIPE)
    last = None
    for f in files:
        if f != last: data = Path(f).read_bytes(); last = f
        p.stdin.write(data)
    p.stdin.close(); p.wait()
    if p.returncode: raise SystemExit('ffmpeg failed')


def contact(build, times, out, cols=5, w=270):
    frames, _ = load(build)
    ts = [t for t, _ in frames]
    ims = []
    for t in times:
        i = max(0, bisect.bisect_right(ts, t) - 1)
        im = Image.open(frames[i][1]); im.thumbnail((w, w * 2)); ims.append(im)
    h = ims[0].height; rows = (len(ims) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * w, rows * h), (0, 0, 0))
    for k, im in enumerate(ims): sheet.paste(im, ((k % cols) * w, (k // cols) * h))
    sheet.save(out)
