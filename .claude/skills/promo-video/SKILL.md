---
name: promo-video
description: Make a short vertical promo/tutorial video of the Whiteboard app for the channel (TikTok, Instagram Reels, YouTube Shorts) in the established house format, with its cover, and draft it in Buffer. Use whenever the user asks for a new video, a "next video", a short, a reel, a TikTok, or a video about an app feature.
---

# Promo videos for the Whiteboard channel

The channel posts short vertical videos that show the app's features. Video 1, "Your first drawing", set the format; the user approved it and published it on 2026-12-07. Make every new video in exactly this format, unless the user asks for a change. The user describes only what the video is about (which features, in what order). Everything below is already decided: don't ask about it again.

The pipeline is in `promo/` (see `promo/README.md`), with video 1 as the working example in `promo/video1/`. For a new video, copy that folder to `promo/videoN/`, rewrite the scenes in `record.py` and the words in `make.py`, then run it.

## The format (fixed)

**Frame:** 1080 × 1920, 30 fps, H.264 `yuv420p`, TV range, BT.709. AAC audio at 48 kHz, normalised to −14 LUFS (true peak −1). Length about 30–40 s.

**Look:** always **dark mode**. The app runs at 432 × 768 CSS px × 2.5 (phone layout). Its top bars and dock are pulled into the platforms' safe area with `--top: 62px` and `--bottom: 190px`. Keep anything that matters out of the right ~56 CSS px between y 230 and 560 (the platforms' buttons) and out of the bottom ~190 CSS px.

**Structure:**
1. **Hook, 0–2.0 s** (one bar of the music): a time-lapse of the whole demo, from the first drawing step to the end card, squeezed into 2 s. Over it, the title from `lib/title.html#hook`: a blue pill kicker (e.g. "The basics"), a big white title line, and a second line under the app's yellow highlighter stroke. The title must grab attention and say what the viewer gets.
2. **Hard cut with a whoosh** into the real-speed demo, starting from the board a moment before the first caption.
3. **Numbered steps.** Each one shows a caption pill (blue numbered badge, bold white text, optional grey hint in `<small>`) with a soft pop, then the action. Roughly 2.5–4 s per step. Steps show only what the video is about.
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
- Original only. `lib/music.py` synthesizes a 120 BPM pop beat in F major (I–V–vi–IV, claps, plucks, marimba hook), plus pops, whooshes and chimes at given times. Reuse it.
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

1. `cd promo/videoN`, then `python record.py` (about 40 s). It drives the app in headless Chrome and saves timestamped frames to `build/`. Each step calls `s.mark('sK')`, plus `end` and `stop`.
2. `python make.py` builds `out/<name>.mp4` and `out/thumbnail.png`.
3. `python endcard_check.py` must read the QR code at every size.
4. **Review before showing the user:**
   - a contact sheet of frames from the final MP4 (`encode.contact`, or ffmpeg at chosen times);
   - the cover at full size;
   - a decode of the QR code from a frame of the final video (zxing-cpp);
   - loudness close to −14 LUFS;
   - `ffprobe` showing `yuv420p(tv, bt709)`;
   - fix and re-record until every step reads clearly: right colours, captions not covered by app UI, nothing clipped.
5. Send the MP4 and the cover with SendUserFile. Explain the hook, the steps and the end card. Say what you couldn't check (the sound).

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
5. Stickers (their own video).
6. The laser pointer together with live sharing.
7. Later: gestures, double taps and the like (snapping shapes, drag-a-colour fill, scratch-out, hold to select, pinch...).

## Lessons from video 1 (already handled in the code; keep them)

- Headless Chrome needs `--force-device-scale-factor=2.5`, or screencast frames come at the CSS size (432 × 768) and the video is a blurry upscale.
- Screencast frames arrive only when something changes. `encode.timeline` holds the last frame to make a steady 30 fps.
- A selection brings up the app's selection bar where the caption sits, so hide the caption (`PROMO.hideCaption()`) once something is selected.
- Board names longer than about 10 characters get an ellipsis on the phone layout ("My first dra…"): keep names short.
- QR code: the white card's padding is the quiet zone and must be about 4 modules (padding 26 px on a 220 px card). Round dots and rounded eyes read fine with ZXing. OpenCV's QR reader fails on dot-style codes, so don't judge by it.
- MJPEG frames are full range: convert to TV range and BT.709 in the encode (done in `make.py`), or apps show the contrast slightly off.
- `record.py` must keep `if __name__ == '__main__':`, because `endcard_check.py` imports from it.
