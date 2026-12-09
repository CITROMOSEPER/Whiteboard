"""An original backing track for the promo videos, synthesized from scratch (no samples, nothing
borrowed): a bright, bouncy pop beat at 120 BPM in F major, I-V-vi-IV, with four-on-the-floor
kick, claps, hats, a pumping bass, offbeat plucked chords and a marimba-like hook. Plus sound
effects at given moments: a soft pop when a caption appears, a whoosh at a cut, a chime at the end.

track(duration, pops=[], whooshes=[], chimes=[], fade_out=1.2) -> float32 stereo array at SR"""
import numpy as np

SR = 48000
BPM = 120
BEAT = 60 / BPM
rng = np.random.default_rng(7)


def midi(n): return 440.0 * 2 ** ((n - 69) / 12)


def env_exp(n, tau):
    return np.exp(-np.arange(n) / (tau * SR))


def onepole_lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); acc = 0.0
    for i in range(len(x)):  # short buffers only
        acc = (1 - a) * x[i] + a * acc; y[i] = acc
    return y


def hp(x, fc):
    return x - onepole_lp(x, fc)


def add(buf, sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= len(buf): return
    sig = sig[: len(buf) - i]
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i:i + len(sig), 0] += sig * gain * l * 1.414
    buf[i:i + len(sig), 1] += sig * gain * r * 1.414


# ---- instruments ----------------------------------------------------------------------
def kick():
    n = int(0.32 * SR); t = np.arange(n) / SR
    f = 48 + 110 * np.exp(-t / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * env_exp(n, 0.11) + 0.25 * np.sin(ph * 2) * env_exp(n, 0.02)


def clap():
    n = int(0.22 * SR); out = np.zeros(n)
    for k, d in enumerate((0, 0.009, 0.018)):
        i = int(d * SR); m = n - i
        out[i:] += rng.standard_normal(m) * env_exp(m, 0.012 if k < 2 else 0.07)
    out = hp(out, 900) ; out = out - onepole_lp(out, 4500) * 0.3
    return out * 0.5


def hat(open_=False):
    n = int((0.12 if open_ else 0.035) * SR)
    x = rng.standard_normal(n)
    return hp(hp(x, 7000), 7000) * env_exp(n, 0.04 if open_ else 0.008)


def bass(note, dur):
    n = int(dur * SR); t = np.arange(n) / SR; f = midi(note)
    x = np.sin(2 * np.pi * f * t) + 0.18 * np.sin(4 * np.pi * f * t) + 0.08 * np.sign(np.sin(2 * np.pi * f * t))
    a = np.minimum(1, t / 0.006) * env_exp(n, 0.22)
    return x * a


def pluck(notes, dur=0.32):
    n = int(dur * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for k, note in enumerate(notes):
        f = midi(note) * (1 + 0.0015 * (k - 1))
        x += 2 * (t * f % 1) - 1                                     # saw
    x = onepole_lp(x, 2600) * env_exp(n, 0.10) * np.minimum(1, t / 0.003)
    return x / len(notes)


def marimba(note, dur=0.5):
    n = int(dur * SR); t = np.arange(n) / SR; f = midi(note)
    x = np.sin(2 * np.pi * f * t) * env_exp(n, 0.18) + 0.35 * np.sin(2 * np.pi * f * 4 * t) * env_exp(n, 0.03) + 0.12 * np.sin(2 * np.pi * f * 10 * t) * env_exp(n, 0.008)
    return x * np.minimum(1, t / 0.002)


# ---- sound effects -------------------------------------------------------------------
def pop():
    n = int(0.09 * SR); t = np.arange(n) / SR
    f = 600 + 900 * (1 - np.exp(-t / 0.02))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(n, 0.025) * np.minimum(1, t / 0.002)


def whoosh(length=0.55):
    n = int(length * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n)
    # a sweep of filtered noise, rising then cut at the hit
    out = np.zeros(n); acc = 0.0
    for i in range(n):
        fc = 300 + 5000 * (t[i] / length) ** 2
        a = np.exp(-2 * np.pi * fc / SR); acc = (1 - a) * x[i] + a * acc; out[i] = acc
    return out * (t / length) ** 1.6 * 2.2


def chime():
    n = int(1.6 * SR); out = np.zeros(n)
    for k, note in enumerate((77, 81, 84, 89)):
        i = int(k * 0.07 * SR); m = n - i; t = np.arange(m) / SR
        out[i:] += (np.sin(2 * np.pi * midi(note) * t) + 0.3 * np.sin(2 * np.pi * midi(note) * 3.01 * t)) * env_exp(m, 0.45) * 0.5
    return out


# ---- the arrangement ------------------------------------------------------------------
CHORDS = [  # F, C, Dm, Bb: (bass root, chord notes)
    (41, (65, 69, 72)), (36, (64, 67, 72)), (38, (62, 65, 69)), (34, (62, 65, 70)),
]
HOOK = [  # (beat within the 4-bar loop, note): F major pentatonic, bouncy
    (0, 77), (0.75, 79), (1.5, 81), (2.5, 84), (3, 81),
    (4, 79), (4.75, 81), (5.5, 79), (6.5, 76), (7, 72),
    (8, 77), (8.75, 79), (9.5, 81), (10.5, 84), (11, 86),
    (12, 84), (12.75, 81), (13.5, 79), (14, 77),
]


def swell(length=1.4):
    """A soft rising breath of filtered noise, ending where the beat comes in (gentler than a whoosh)."""
    n = int(length * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n); out = np.zeros(n); acc = 0.0
    for i in range(n):
        fc = 200 + 2600 * (t[i] / length) ** 2.2
        a = np.exp(-2 * np.pi * fc / SR); acc = (1 - a) * x[i] + a * acc; out[i] = acc
    return out * (t / length) ** 2.4 * np.minimum(1, (length - t) / 0.05) * 1.6


def track(duration, pops=(), whooshes=(), chimes=(), fade_out=1.2, intro=0.0, swells=()):
    """intro: seconds of calm opening before the beat comes in: the plucks and the marimba alone,
    fading in, no drums or bass (the opening card plays over it); the full beat from `intro` on."""
    n = int(duration * SR) + SR
    drums = np.zeros((n, 2)); music = np.zeros((n, 2)); fx = np.zeros((n, 2))
    K, C, Hc, Ho = kick(), clap(), hat(), hat(True)
    P = {notes: pluck(notes) for _, notes in CHORDS}
    M = {note: marimba(note) for _, note in HOOK}
    beats = int(duration / BEAT) + 1
    duck = np.ones(n)
    for b in range(beats):
        t = b * BEAT
        add(drums, K, t, 0.95)
        i = int(t * SR); m = min(n - i, int(0.22 * SR))
        if m > 0: duck[i:i + m] = np.minimum(duck[i:i + m], 1 - 0.55 * np.exp(-np.arange(m) / (0.07 * SR)))
        if b % 2 == 1: add(drums, C, t, 0.55)
        add(drums, Hc, t + BEAT / 2, 0.22, 0.3)
        add(drums, Hc, t + BEAT * 0.25, 0.08, -0.3); add(drums, Hc, t + BEAT * 0.75, 0.08, -0.3)
        if b % 4 == 3: add(drums, Ho, t + BEAT / 2, 0.16, 0.2)
        root, notes = CHORDS[(b // 4) % 4]
        if t >= intro - 1e-6:                                   # the bass comes in with the drums
            add(music, bass(root, BEAT / 2 * 0.95), t + BEAT / 2, 0.55)
            add(music, bass(root + 12, BEAT / 2 * 0.9), t + BEAT * 0.75, 0.18)
        add(music, P[notes], t + BEAT / 2, 0.42, -0.25)
        add(music, P[notes], t + BEAT / 2 + 0.012, 0.32, 0.25)
    loop = 16 * BEAT
    for k in range(int(duration / loop) + 1):
        for bb, note in HOOK:
            t = k * loop + bb * BEAT
            if t < duration:
                add(music, M[note], t, 0.30, 0.15)
                add(music, M[note] * 0.5, t + BEAT * 0.75, 0.12, -0.4)    # a little echo
    music *= duck[:, None]
    if intro > 0:
        i0 = int(intro * SR); k = np.arange(min(i0, n)) / SR
        drums[:i0] = 0
        calm = np.clip(k / (intro * 0.45), 0, 1) ** 1.5 * 0.75             # fades in over the first half of the card
        music[:len(k)] *= calm[:, None]
        music[:len(k)] /= np.maximum(duck[:len(k)], 1e-3)[:, None]       # no kick there, so no pumping either
    for t in swells:
        w = swell(); add(fx, w, t - len(w) / SR, 0.30)
    for t in pops: add(fx, pop(), t, 0.22)
    for t in whooshes:
        w = whoosh(); add(fx, w, t - len(w) / SR, 0.35)
    for t in chimes: add(fx, chime(), t, 0.30)
    mix = drums * 0.9 + music * 0.75 + fx
    mix = np.tanh(mix * 1.2) / np.tanh(1.2)            # gentle glue
    total = int(duration * SR); mix = mix[:total]
    f = int(fade_out * SR); mix[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
    return (mix / (np.abs(mix).max() + 1e-9) * 0.89).astype(np.float32)


def write_wav(path, x):
    import wave
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
