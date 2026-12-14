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

## Making video 3 ("Ready in one tap": stickers)

The built-in stickers (a graph and a Venn diagram, placed, resized and moved), then a sticker of your own (a sun: drawn, lassoed, grouped, saved, named, placed twice on a new board), then the sticker gallery's folders. The first video in the calmer format: it opens on a title card in the end card's style (no time-lapse), and each step has time to be read.

```powershell
cd promo/video3
python record.py          # about 80 s
python make.py            # out/stickers.mp4 and out/thumbnail.png
python endcard_check.py
```

## Videos 4–12 (the series of nine, 2026-12-14)

Gestures, the dock, sheets and boards, live boards, AI basics, Nova, import and export, PDFs and LaTeX, cloud sync. Each folder works the same way:

```powershell
cd promo/video4
python record.py              # drives the app (videos 7 and 12 drive two phones)
python make.py                # out/<name>.mp4 and out/thumbnail.png
python ../lib/review.py . <name>   # contact sheet, QR code, loudness, colour
```

The AI and Google Drive answers in videos 8, 9, 11 and 12 come from `lib/mock.py` (no real key or account); video 11's LaTeX is compiled for real by YtoTech's free service, so it needs the internet.

## How it works

- `lib/stage.py`: the app in headless Chrome at 432 × 768 CSS px × 2.5. Its top bar and dock are pulled inside the area the platforms leave uncovered. Input is real touch events, so no cursor is ever drawn. Frames come from Chrome's screencast with their timestamps.
- `lib/overlay.js`: what's added to the page while recording: the step captions, a soft ripple where a finger taps, the opening card and the end card (doodles drawing themselves, the logo; the end card's rounded QR code to the app).
- `lib/encode.py`: turns the timestamped frames into a steady 30 fps video.
- `lib/title.html`: the cover (and, for videos 1 and 2, the title over their opening time-lapse).
- `lib/music.py`: the backing track, synthesized from scratch, so it's ours to use: a 120 BPM pop beat in F major, plus a pop for each caption, a chime on the opening and end cards, and a calm start without drums that swells into the beat (videos 1 and 2: a whoosh at the cut instead).

For a new video, copy `video3/` and change the scenes and the title words in `record.py`.
