# Promo videos

Short vertical videos of the app (1080 × 1920, 30 fps) for TikTok, Reels and Shorts, recorded from the real app with scripted touch input. Everything is in dark mode and shares one design: the dark board with its dot grid, the blue logo, the dock's colours, Segoe UI (Segoe Print for handwriting). The channel banner (`youtube-banner.html`) uses the same design.

## Setup (once)

```powershell
python -m pip install playwright imageio-ffmpeg zxing-cpp numpy pillow
```

Recording uses the installed Google Chrome. ffmpeg comes with `imageio-ffmpeg`.

## Making video 1 ("Your first drawing")

```powershell
cd promo/video1
python record.py          # drives the app, saves the frames into build/ (about 40 s)
python make.py            # out/first-drawing.mp4 and out/thumbnail.png
python endcard_check.py   # checks that the end card's QR code reads (ZXing)
```

## Making video 2 ("But how do I save this?")

Saving and opening: the gallery in detail (save, folders, colours, dragging boards in, the ⋯ menu, backups, choosing where a new board goes, switching boards), then Save as… and Open from…. It starts from video 1's house, drawn before the recording starts. The recording behaves like a phone: no folder or file dialogs, so the gallery lives in the browser and Save as… goes to Downloads.

```powershell
cd promo/video2
python record.py          # about 50 s
python make.py            # out/saving-gallery.mp4 and out/thumbnail.png
python endcard_check.py
```

## How it works

- `lib/stage.py`: the app in headless Chrome at 432 × 768 CSS px × 2.5. Its top bar and dock are pulled inside the area the platforms leave uncovered. Input is real touch events, so no cursor is ever drawn. Frames come from Chrome's screencast with their timestamps.
- `lib/overlay.js`: what's added to the page while recording: the step captions, a soft ripple where a finger taps, and the end card (doodles drawing themselves, the logo, a rounded QR code to the app).
- `lib/encode.py`: turns the timestamped frames into a steady 30 fps video.
- `lib/title.html`: the title over the opening time-lapse, and the cover.
- `lib/music.py`: the backing track, synthesized from scratch, so it's ours to use: a 120 BPM pop beat in F major, plus a pop for each caption, a whoosh at the cut and a chime on the end card.

For a new video, copy `video1/`, change the scenes in `record.py` and the words in `make.py`.
