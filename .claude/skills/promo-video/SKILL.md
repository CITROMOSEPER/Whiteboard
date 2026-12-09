---
name: promo-video
description: Make a short vertical promo/tutorial video of the Whiteboard app for the channel (TikTok, Instagram Reels, YouTube Shorts) in the established house format, with its cover, and draft it in Buffer. Use whenever the user asks for a new video, a "next video", a short, a reel, a TikTok, or a video about an app feature.
---

# Promo videos for the Whiteboard channel

The channel posts short vertical videos that show the app's features. Video 1, "Your first drawing", set the format; the user approved it and published it on 2026-12-07. On 2026-12-09 the user changed two things, from video 3 (stickers) on: **a calmer pace** and **a calm opening card instead of the time-lapse hook** (both below). Make every new video in exactly this format, unless the user asks for a change. The user describes only what the video is about (which features, in what order). Everything below is already decided: don't ask about it again.

The pipeline is in `promo/` (see `promo/README.md`). **Video 3 (`promo/video3/`) is the working example** of the current format: opening card, pace, captions under the selection bar. For a new video, copy that folder to `promo/videoN/`, rewrite the scenes in `record.py` (its `WORDS` hold the title), then run it. (Videos 1 and 2 still use the old time-lapse hook; don't copy their `make.py`.)

## The format (fixed)

**Frame:** 1080 × 1920, 30 fps, H.264 `yuv420p`, TV range, BT.709. AAC audio at 48 kHz, normalised to −14 LUFS (true peak −1). Length about 50–75 s: the slower pace makes them longer than video 1, and that's fine. Show fewer things rather than rush them.

**Look:** always **dark mode**. The app runs at 432 × 768 CSS px × 2.5 (phone layout). Its top bars and dock are pulled into the platforms' safe area with `--top: 62px` and `--bottom: 190px`. Keep anything that matters out of the right ~56 CSS px between y 230 and 560 (the platforms' buttons) and out of the bottom ~190 CSS px.

**Structure:**
1. **Opening card, about 4 s** (no time-lapse: the user dropped it as too hectic). It mirrors the end card: the dark board with its dot grid and blue glow, doodles drawing themselves slowly, then the logo, the blue kicker pill (e.g. "Stickers"), a big white title line and a second line that the app's yellow highlighter stroke draws itself under. Everything comes in one after another, unhurried. It is `PROMO.intro(kicker, title, mark)`, put up *before* `s.start()` so the video opens on it, then `PROMO.introPlay()` (mark `intro`), about 3.5 s later `PROMO.introHide()` (mark `reveal`), a 0.65 s fade to the board. The title must grab attention and say what the viewer gets, and stay short (each line about 10 characters or fewer: "Ready in / one tap.").
   **Its sound matches the end card's:** the music fades in with only the plucks and the marimba (no drums, no bass), the same chime as the end card plays as the title comes in (`at('intro') + 0.95`), and a soft swell (`swells=[…]`, not the whoosh) leads into the full beat, which starts on the beat nearest the middle of the fade (`music.track(…, intro=beat_in)`). See `video3/make.py`.
2. **The demo, at real speed**, from the board as the card fades.
3. **Numbered steps, at an easy pace.** Each one shows a caption pill (blue numbered badge, bold white text, optional grey hint in `<small>`) with a soft pop. Then let it be read: about **1.1 s** before the action starts (`READ`). Do the action at a hand's natural speed (drags about 1 s, not 0.3 s). Leave the result on screen about **1.6 s** (`LOOK`) before the next caption. That comes to roughly **5–7 s per step**, more for steps with several actions. The viewer must be able to follow every step on first viewing. Steps show only what the video is about.
4. **End card, about 4 s:** dark board with the dot grid and a blue glow, and doodles (orange circle, yellow star, blue wave, green triangle, red arrow, purple dots) that draw themselves. Then the logo, "Whiteboard", "Free. No download, no account.", the rounded QR code to `https://citromoseper.github.io/Whiteboard/`, "Scan to start drawing" and the short URL. A chime plays, and the music fades out.

**Input:**
- No cursor, ever. Input is real touch events.
- A tap shows a soft white ripple (`PROMO.tap`); strokes, sliders and drags show by their own effect.
- Every movement plays out in real time and smoothly: no jumps.
- Draw with `stage.drag(...)`, which follows a smooth curve by default. Pass `corners=True` for straight-edged shapes (walls, roofs, boxes), or the corners come out rounded.
- Pick colours with the self-checking `pick()` helper from `video1/record.py`: a tap on a swatch occasionally doesn't take.

**Design system** (shared by the banner, captions, title, cover and end card):
- dark board `#1c1c1e` with a white dot grid at about 13 % opacity;
- blue logo `#1a6bff` with its orange dot `#ff9500`; accent `#0a84ff`;
- the dock's colours `#ff3b30 #ff9500 #ffcc00 #34c759 #007aff #af52de`; highlighter yellow `#ffee00`;
- type: Segoe UI Variable Display/Text in bold, Segoe Print for handwriting.

**Music:**
- Original only. `lib/music.py` synthesizes a 120 BPM pop beat in F major (I–V–vi–IV, claps, plucks, marimba hook), plus pops, whooshes, swells and chimes at given times, and a calm drum-less opening (`intro=`). Reuse it.
- Never use or download trending or copyrighted sounds.
- Tell the user they can add a trending sound in the TikTok app themselves.
- You can't hear the result: say so, and check the levels with ffmpeg's `ebur128` instead.

**Cover:** `lib/title.html#thumb`, 1080 × 1920:
- the logo, the kicker pill, the title with its highlighted second line, and doodles (a blue wave top left, a yellow star top right);
- below them, a clean still of the finished result, cropped to the drawing only. Take it in `record.py` with the caption hidden, just before the end card, and crop out the app's bars and dock.
- fade the crop's edges into the board without cutting into the art.

**Dock:** hide dock buttons that belong to a different video, so there's room for colours. Video 1 hid Sticker and Laser (`#btn-sticker`, `[data-tool="laser"]`). Don't hide the feature the video is about.

**Settings in the recording:**
- set by `stage.py`: theme dark, language English, snap/scratch/holdSelect/doubleSelect off, Nova off, home tip seen;
- turn back on only the setting the video is about (e.g. snapping for a shape-snapping video).

## Steps

1. `cd promo/videoN`, then `python record.py` (about as long as the video; run it in the background). It drives the app in headless Chrome and saves timestamped frames to `build/`. Each step calls `s.mark('sK')`, plus `end` and `stop`.
2. `python make.py` builds `out/<name>.mp4` and `out/thumbnail.png`.
3. `python endcard_check.py` must read the QR code at every size.
4. **Review before showing the user:**
   - a contact sheet of frames from the final MP4 (`encode.contact`, or ffmpeg at chosen times);
   - the cover at full size;
   - a decode of the QR code from a frame of the final video (zxing-cpp);
   - loudness close to −14 LUFS;
   - `ffprobe` showing `yuv420p(tv, bt709)`;
   - fix and re-record until every step reads clearly: right colours, captions not covered by app UI, nothing clipped.
5. Send the MP4 and the cover with SendUserFile. Explain the opening card, the steps and the end card. Say what you couldn't check (the sound).

## Publishing (only on the user's go-ahead, each time)

- **Hosting:** Buffer needs a public URL. Copy the MP4 and cover into the site repo, `../Whiteboard site/media/<name>.mp4` and `<name>-cover.png`, then commit and push to `main`. That repo is GitHub Pages: `https://citromoseper.github.io/Whiteboard-site/media/...`. Wait until the URL returns 200 `video/mp4` with the local file's size. The app repo is not used for this, so no version bump.
- **Buffer:** organization "My organization" (`6b15d60cf3a4903bccb4cc06`), timezone Europe/Budapest. Channels:
  - YouTube "Whiteboard" `6b16bee45ead0a865d455982`;
  - TikTok `whiteboard.citromoseper` `6b16becb5ead0a865d455800`;
  - Instagram Business `whiteboard.citromoseper` `6b16beae5ead0a865d455642`.

  Always create **drafts** (`saveToDraft: true`, `schedulingType: automatic`), one per channel. The user publishes them. The plan allows 10 scheduled posts.
- **Captions:**
  - TikTok: `metadata.tiktok.title` (short, with an emoji) and a text of 1–2 sentences listing what's shown. End with "Free, in your browser, no account. Link in bio 🔗" and 4–5 hashtags (`#whiteboard #drawing #studytok #notetaking #freeapp`, adjusted to the topic).
  - Instagram: the same text with `#studygram` instead of `#studytok`; `metadata.instagram = {type: "reel", shouldShareToFeed: true}`.
  - YouTube: `type: "short"`, a title like "<Hook> ✏️ | Whiteboard <topic>", `categoryId: "27"` (Education), `madeForKids: false`, privacy public. The description lists what's shown, has the app link `https://citromoseper.github.io/Whiteboard/`, and ends with hashtags including `#shorts`.
  - `isAiGenerated: false` on all three.

## Planned videos (the user's list)

1. Your first drawing: the basics (done, published 2026-12-07).
2. Saving and opening: the gallery in detail, Save as… / Open from… (`promo/video2/`, made 2026-12-08). It starts from video 1's house. Exports and cloud sync are left for later videos.
3. Exports (their own video).
4. Cloud sync (their own video).
5. Stickers (`promo/video3/`, made 2026-12-09): the built-in stickers, making your own, the sticker gallery's folders. First video in the calm format.
6. The laser pointer together with live sharing.
7. Later: gestures, double taps and the like (snapping shapes, drag-a-colour fill, scratch-out, hold to select, pinch...).

## Lessons from video 1 (already handled in the code; keep them)

- Headless Chrome needs `--force-device-scale-factor=2.5`, or screencast frames come at the CSS size (432 × 768) and the video is a blurry upscale.
- Screencast frames arrive only when something changes. `encode.timeline` holds the last frame to make a steady 30 fps.
- A selection brings up the app's selection bar where the caption sits. Don't hide the caption: move it under the bar with `PROMO.captionLow(true)` while something is selected, and back with `captionLow(false)` before a gallery or menu opens.
- Clear a selection with Escape (`deselect()` in `video3/record.py`), not a tap on the board: a tap can land on an object and open its panel.
- Drags must start and end on the board, above the dock (CSS y < about 510). A drag that starts on a panel moves the panel. A sticker or object bigger than the phone screen has corners out of reach: zoom the board out first (before recording, in JS), as video 3 does at 50 %.
- The dock at phone width has room for only a few colours. Hide the tools the video doesn't use, so the colours it picks are there (`pick()` fails loudly otherwise).
- Cover art without app UI: render the board with the app's own renderer (`art()` in `video3/record.py`: `WB.renderToCanvas` to a PNG) instead of cropping a screenshot.
- Board names longer than about 10 characters get an ellipsis on the phone layout ("My first dra…"): keep names short.
- QR code: the white card's padding is the quiet zone and must be about 4 modules (padding 26 px on a 220 px card). Round dots and rounded eyes read fine with ZXing. OpenCV's QR reader fails on dot-style codes, so don't judge by it.
- MJPEG frames are full range: convert to TV range and BT.709 in the encode (done in `make.py`), or apps show the contrast slightly off.
- `record.py` must keep `if __name__ == '__main__':`, because `endcard_check.py` imports from it.
