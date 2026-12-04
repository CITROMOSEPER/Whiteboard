/* Built-in stickers: ready-made drawings that come with the app, in their own folder of the
   sticker gallery ("Built-in stickers"). They live in the app's code, not in the sticker folder,
   so they are always there (no folder needs choosing first) and cannot be renamed, moved or
   deleted. Each is made fresh when shown or placed, from real lines and texts (so it can be
   recoloured, erased and edited like anything drawn by hand), in the ink colour that suits the
   canvas, and sized to look right at 100 % zoom.

   WB.builtins.tree(ink) -> [{ key, items: [{ key, label, make() -> board text }] }] */
(function () {
  'use strict';
  const WB = (window.WB = window.WB || {});
  const tr = (k, v) => WB.t(k, v);

  /* ---- Drawing helpers (board units = screen pixels at 100 %) ----------------- */
  function kit(ink) {
    const out = [];
    const line = (pts, w = 2, op = 1, closed = false) => out.push({ tool: 'pen', color: ink, width: w, opacity: op, points: pts.flat(), smooth: false, closed });
    const seg = (x1, y1, x2, y2, w, op) => line([[x1, y1], [x2, y2]], w, op);
    const rect = (x, y, w, h, lw = 2) => line([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], lw, 1, true);
    function ellipse(cx, cy, rx, ry, rot = 0, w = 2.5) {
      const p = [], c = Math.cos(rot), s = Math.sin(rot);
      for (let i = 0; i < 120; i++) { const a = (i / 120) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry; p.push([cx + x * c - y * s, cy + x * s + y * c]); }
      out.push({ tool: 'pen', color: ink, width: w, opacity: 1, points: p.flat(), smooth: true, closed: true, shape: rx === ry ? 'circle' : 'ellipse' });
    }
    /* A text placed by an anchor: ax 'left' | 'center' | 'right', ay 'top' | 'middle' | 'bottom'. */
    function text(x, y, t, size = 14, ax = 'center', ay = 'middle', font = 'sans') {
      const L = WB.textLayout({ text: t, font, size });
      const left = ax === 'left' ? x : ax === 'right' ? x - L.w : x - L.w / 2;
      const top = ay === 'top' ? y : ay === 'bottom' ? y - L.h : y - L.h / 2;
      out.push({ tool: 'text', x: left, y: top, rot: 0, text: t, font, size, color: ink, opacity: 1, width: 0 });
    }
    function arrowHead(x, y, dx, dy, size = 9, w = 2) {
      const a = Math.atan2(dy, dx);
      line([[x - size * Math.cos(a - 0.42), y - size * Math.sin(a - 0.42)], [x, y], [x - size * Math.cos(a + 0.42), y - size * Math.sin(a + 0.42)]], w);
    }
    return { out, line, seg, rect, ellipse, text, arrowHead };
  }
  const board = (title, strokes) => WB.serialize({ title, created: 0, strokes, pages: [] }, { x: 0, y: 0, zoom: 1 });

  /* ---- Coordinate systems ------------------------------------------------------
     1 unit = 32 px (the canvas dot spacing). Q: the quarters shown, as 1–4 (counter-clockwise from
     the top right, as in maths). Grid only in those quarters; both axes, with arrows, ticks and
     numbers wherever a shown quarter touches them. */
  function axes(ink, Q, N) {
    const K = kit(ink), u = 32, has = (q) => Q.includes(q);
    const R = has(1) || has(4) ? N : 0, L = has(2) || has(3) ? N : 0, T = has(1) || has(2) ? N : 0, B = has(3) || has(4) ? N : 0;
    // Grid: each line covers the shown quarters it passes through, joined where they meet.
    const spans = (a, b) => (a && b ? [[-N, N]] : a ? [[0, N]] : b ? [[-N, 0]] : []);
    for (let k = -L; k <= R; k++) {
      if (!k) continue;
      for (const [a, b] of spans(k > 0 ? has(1) : has(2), k > 0 ? has(4) : has(3))) K.seg(k * u, -b * u, k * u, -a * u, 1, 0.22);
    }
    for (let k = -B; k <= T; k++) {
      if (!k) continue;
      for (const [a, b] of spans(k > 0 ? has(1) : has(4), k > 0 ? has(2) : has(3))) K.seg(a * u, -k * u, b * u, -k * u, 1, 0.22);
    }
    // Axes, reaching a little past the grid on the positive side, with arrows.
    const xr = (R + 0.8) * u, yt = -(T + 0.8) * u;
    K.seg(-L * u, 0, xr, 0, 2); K.arrowHead(xr, 0, 1, 0);
    K.seg(0, B * u, 0, yt, 2); K.arrowHead(0, yt, 0, -1);
    K.text(xr + 2, 6, 'x', 17, 'left', 'top', 'serif');
    K.text(8, yt - 2, 'y', 17, 'left', 'bottom', 'serif');
    // Ticks, left unnumbered: the scale is for whoever uses it to write in.
    for (let k = -L; k <= R; k++) if (k) K.seg(k * u, -4, k * u, 4, 1.5);
    for (let k = -B; k <= T; k++) if (k) K.seg(-4, -k * u, 4, -k * u, 1.5);
    return K.out;
  }

  /* ---- Venn diagrams --------------------------------------------------------- */
  function venn(ink, kind) {
    const K = kit(ink), S = 22;
    const universe = (x0, y0, x1, y1) => { K.rect(x0, y0, x1 - x0, y1 - y0, 2); K.text(x0 + 10, y0 + 8, 'U', 18, 'left', 'top'); };
    if (kind === 'two' || kind === 'twoU') {
      K.ellipse(-55, 0, 92, 92); K.ellipse(55, 0, 92, 92);
      K.text(-128, -78, 'A', S); K.text(128, -78, 'B', S);
      if (kind === 'twoU') universe(-185, -125, 185, 125);
    } else if (kind === 'three' || kind === 'threeU') {
      K.ellipse(-55, -32, 92, 92); K.ellipse(55, -32, 92, 92); K.ellipse(0, 63, 92, 92);
      K.text(-128, -110, 'A', S); K.text(128, -110, 'B', S); K.text(0, 180, 'C', S);
      if (kind === 'threeU') universe(-185, -160, 185, 205);
    } else if (kind === 'four') {
      // Four ellipses: every combination of the four sets has its own region (16 in all).
      const a = 150, b = 82, t = Math.PI / 4, E = [[-48, 28, t], [-8, -22, t], [8, -22, -t], [48, 28, -t]];
      const inside = ([cx, cy, r], x, y) => { const c = Math.cos(r), s = Math.sin(r), dx = x - cx, dy = y - cy, u = dx * c + dy * s, v = -dx * s + dy * c; return (u * u) / (a * a) + (v * v) / (b * b) < 1; };
      E.forEach(([cx, cy, r]) => K.ellipse(cx, cy, a, b, r));
      // Each letter goes just outside the part that belongs to its set alone, straight out from the middle.
      E.forEach((e, i) => {
        let sx = 0, sy = 0, n = 0;
        for (let x = -240; x <= 240; x += 6) for (let y = -200; y <= 200; y += 6) {
          if (inside(e, x, y) && E.every((o, j) => j === i || !inside(o, x, y))) { sx += x; sy += y; n++; }
        }
        let x = sx / n, y = sy / n;
        const d = Math.hypot(x, y) || 1, ux = x / d, uy = y / d;
        while (inside(e, x, y)) { x += ux * 3; y += uy * 3; }
        K.text(x + ux * 16, y + uy * 16, 'ABCD'[i], S);
      });
    } else if (kind === 'subset') {
      K.ellipse(0, 0, 115, 115); K.ellipse(28, 22, 50, 50);
      K.text(-70, -60, 'A', S); K.text(28, 22, 'B', S);
      universe(-150, -145, 150, 145);
    } else if (kind === 'disjoint') {
      K.ellipse(-82, 0, 66, 66); K.ellipse(82, 0, 66, 66);
      K.text(-82, 0, 'A', S); K.text(82, 0, 'B', S);
      universe(-175, -105, 175, 105);
    }
    return K.out;
  }

  /* ---- Karnaugh and Veitch maps ---------------------------------------------------
     rows / cols: the variables along each side (one or two each). The order of the cells is the
     Gray code (00 01 11 10), so neighbouring cells differ in one variable. Each cell shows its
     number in the corner: the minterm's (disjunctive) or the maxterm's (conjunctive, 2ⁿ−1−m).
     Karnaugh maps write the codes along the sides; Veitch maps mark, with a bracket, the rows and
     columns where each variable is 1. Both have the corner with the variables split by a diagonal. */
  const GRAY = { 1: [0, 1], 2: [0, 1, 3, 2] };
  const bin = (v, n) => v.toString(2).padStart(n, '0');
  function kmap(ink, rows, cols, veitch, conj) {
    const K = kit(ink), C = 56, nr = rows.length, nc = cols.length, R = GRAY[nr], Cc = GRAY[nc], W = Cc.length * C, H = R.length * C;
    const n = nr + nc, top = (1 << n) - 1;
    // Grid
    K.rect(0, 0, W, H, 2);
    for (let i = 1; i < Cc.length; i++) K.seg(i * C, 0, i * C, H, 2);
    for (let i = 1; i < R.length; i++) K.seg(0, i * C, W, i * C, 2);
    // Cell numbers, in the bottom right corner of each cell.
    R.forEach((rv, ri) => Cc.forEach((cv, ci) => {
      const m = (rv << nc) | cv;
      K.text((ci + 1) * C - 5, (ri + 1) * C - 4, String(conj ? top - m : m), 11, 'right', 'bottom');
    }));
    // The corner: row variables below the diagonal, column variables above it.
    K.seg(0, 0, -30, -36, 1.5);
    K.text(-30, -12, rows.join(''), 15, 'right', 'middle');
    K.text(-10, -38, cols.join(''), 15, 'left', 'bottom');
    if (!veitch) {
      Cc.forEach((cv, ci) => K.text(ci * C + C / 2, -8, bin(cv, nc), 15, 'center', 'bottom'));
      R.forEach((rv, ri) => K.text(-12, ri * C + C / 2, bin(rv, nr), 15, 'right', 'middle'));
      return K.out;
    }
    // Veitch: a bracket over the stretch of rows or columns where the variable is 1.
    const stretch = (codes, j, len) => {
      const on = codes.map((v, i) => ((v >> (len - 1 - j)) & 1 ? i : -1)).filter((i) => i >= 0);
      return [on[0], on[on.length - 1] + 1];
    };
    const D = 16, hook = 7, inset = 5, S = 19;
    cols.forEach((v, j) => {
      const [a, b] = stretch(Cc, j, nc), x0 = a * C + inset, x1 = b * C - inset, below = j === 1, y = below ? H + D : -D, hy = below ? y - hook : y + hook;
      K.line([[x0, hy], [x0, y], [x1, y], [x1, hy]], 2);
      K.text((x0 + x1) / 2, below ? y + 6 : y - 6, v, S, 'center', below ? 'top' : 'bottom');
    });
    rows.forEach((v, j) => {
      const [a, b] = stretch(R, j, nr), y0 = a * C + inset, y1 = b * C - inset, right = j === 1, x = right ? W + D : -D, hx = right ? x - hook : x + hook;
      K.line([[hx, y0], [x, y0], [x, y1], [hx, y1]], 2);
      K.text(right ? x + 8 : x - 8, (y0 + y1) / 2, v, S, right ? 'left' : 'right', 'middle');
    });
    return K.out;
  }

  /* ---- Truth tables ---------------------------------------------------------------
     Columns: the row's number counted disjunctively (0 at the top) and conjunctively (2ⁿ−1 at the
     top), then the variables, then F (empty, to be filled in), set off by a double line. */
  function truth(ink, n) {
    const K = kit(ink), vars = 'ABCD'.slice(0, n).split(''), rows = 1 << n;
    const IW = 34, VW = 30, FW = 42, RH = 24, HH = 30, GAP = 4;
    const xs = [0, IW, 2 * IW];
    for (let i = 1; i <= n; i++) xs.push(2 * IW + i * VW);
    const xF = xs[xs.length - 1], W = xF + GAP + FW, H = HH + rows * RH;
    K.rect(0, 0, W, H, 2);
    for (let i = 1; i < xs.length - 1; i++) K.seg(xs[i], 0, xs[i], H, i === 2 ? 2 : 1.5);
    K.seg(xF, 0, xF, H, 1.5); K.seg(xF + GAP, 0, xF + GAP, H, 1.5);
    K.seg(0, HH, W, HH, 2);
    for (let r = 1; r < rows; r++) K.seg(0, HH + r * RH, W, HH + r * RH, 1, 0.45);
    vars.forEach((v, i) => K.text(xs[2 + i] + VW / 2, HH / 2, v, 16));
    K.text(xF + GAP + FW / 2, HH / 2, 'F', 16);
    for (let r = 0; r < rows; r++) {
      const y = HH + r * RH + RH / 2;
      K.text(IW / 2, y, String(r), 13);
      K.text(IW + IW / 2, y, String(rows - 1 - r), 13);
      vars.forEach((_, i) => K.text(xs[2 + i] + VW / 2, y, String((r >> (n - 1 - i)) & 1), 13));
    }
    return K.out;
  }


  /* ---- Bode plots ----------------------------------------------------------------
     Straight-line (asymptotic) plots against ν = lg(ωτ) in decades, as drawn in class: the gain
     in dB, the phase in degrees. A first-order term's phase is taken as its tangent at the corner,
     about 66°/D, from ν = −⅔ to ⅔. The empty ones have a log grid to draw on. */
  const MINUS = '−';
  const num = (v) => (v < 0 ? MINUS + Math.abs(v) : String(v));
  function bodeAxes(K, kind, o) {
    const D = o.dec, sy = o.sy, x0 = o.from * D, x1 = o.to * D + 0.3 * D, top = -o.top * sy - 14, bottom = -o.bottom * sy + 10;
    K.seg(x0, 0, x1, 0, 2); K.arrowHead(x1, 0, 1, 0);
    K.seg(x0, bottom, x0, top, 2); K.arrowHead(x0, top, 0, -1);
    K.text(x1 + 6, 0, 'ν [D]', 15, 'left', 'middle', 'serif');
    K.text(x0 + 8, top - 2, kind === 'gain' ? 'Aᵥ [dB]' : 'φ [°]', 15, 'left', 'bottom', 'serif');
    for (const [v, label] of o.vt) {
      K.seg(v * D, -4, v * D, 4, 1.5);
      if (label !== null && v * D > x0 + 1) K.text(v * D, 8, label, 12, 'center', 'top');
    }
    for (const [v, label] of o.yt) {
      if (!v) continue;
      K.seg(x0 - 4, -v * sy, x0 + 4, -v * sy, 1.5);
      K.text(x0 - 8, -v * sy, label || num(v), 12, 'right', 'middle');
    }
    return { x0, x1, top, bottom };
  }
  function boxed(K, x, y, t, size) {           // the transfer function, top right, in a box (as in the notes)
    const L = WB.textLayout({ text: t, font: 'serif', size }), p = 5;
    K.text(x - p, y + p, t, size, 'right', 'top', 'serif');
    K.rect(x - L.w - 2 * p, y, L.w + 2 * p, L.h + 2 * p, 1.5);
  }
  const BODE = {
    k: { title: 'K', gain: () => 10, phase: () => 0, gainTick: [10, '20 lg K'] },
    s: { title: 'sτ', gain: (v) => 20 * v, phase: () => 90, slope: '+20 dB/D' },
    i: { title: '1 / sτ', gain: (v) => -20 * v, phase: () => -90, slope: MINUS + '20 dB/D' },
    z: { title: '1 + sτ', gain: (v) => Math.max(0, 20 * v), phase: (v) => Math.max(0, Math.min(90, 67.5 * (v + 2 / 3))), slope: '+20 dB/D', pslope: '66°/D', corner: true },
    p: { title: '1 / (1 + sτ)', gain: (v) => Math.min(0, -20 * v), phase: (v) => -Math.max(0, Math.min(90, 67.5 * (v + 2 / 3))), slope: MINUS + '20 dB/D', pslope: MINUS + '66°/D', corner: true },
  };
  function bode(ink, key, kind) {
    const K = kit(ink), B = BODE[key], D = 90, gain = kind === 'gain';
    const sy = gain ? 2.5 : 0.65, f = gain ? B.gain : B.phase;
    const vt = [[-1, num(-1)], [0, '0'], [1, '1']];
    if (!gain && B.corner) vt.push([-2 / 3, MINUS + '⅔'], [2 / 3, '⅔']);
    const yt = gain ? [[20, null], [-20, null]] : [[90, null], [-90, null]];
    if (gain && B.gainTick) yt.push(B.gainTick);
    const A = bodeAxes(K, kind, { dec: D, sy, from: -1.5, to: 1.5, top: gain ? 32 : 105, bottom: gain ? -32 : -105, vt, yt });
    // The plot: straight pieces between its corners.
    const vs = [-1.4];
    if (B.corner) vs.push(gain ? 0 : -2 / 3, ...(gain ? [] : [2 / 3]));
    vs.push(1.4);
    K.line(vs.map((v) => [v * D, -f(v) * sy]), 3);
    if (gain && B.slope) {
      const v = key === 'z' || key === 'p' ? 1 : 0.8, y = -f(v) * sy, up = f(v) > 0;
      K.text(v * D - 8, up ? y - 6 : y + 6, B.slope, 12, 'right', up ? 'bottom' : 'top');
    }
    if (!gain && B.pslope) { const up = key === 'z'; K.text(-12, up ? -40 : 40, B.pslope, 12, 'right', 'middle'); }
    boxed(K, A.x1 + 10, A.top - 26, B.title, 16);
    return K.out;
  }
  /* Empty: a semi-log grid (decades and the 2…9 lines between them) to draw on. */
  function bodeEmpty(ink, kind) {
    const K = kit(ink), gain = kind === 'gain', D = 80, sy = gain ? 1.6 : 0.36, from = -2, to = 2;
    const lo = gain ? -40 : -180, hi = gain ? 40 : 180, step = gain ? 10 : 45;
    for (let d = from; d < to; d++) for (let k = 1; k < 10; k++) {
      const x = (d + Math.log10(k)) * D;
      if (k === 1 && d === from) continue;
      K.seg(x, -hi * sy, x, -lo * sy, 1, k === 1 ? 0.3 : 0.14);
    }
    K.seg(to * D, -hi * sy, to * D, -lo * sy, 1, 0.3);
    for (let v = lo; v <= hi; v += step) if (v) K.seg(from * D, -v * sy, to * D, -v * sy, 1, (gain ? v % 20 : v % 90) ? 0.14 : 0.3);
    const vt = [];
    for (let d = from; d <= to; d++) vt.push([d, num(d)]);
    const yt = [];
    for (let v = lo; v <= hi; v += gain ? 20 : 90) yt.push([v, null]);
    bodeAxes(K, kind, { dec: D, sy, from, to, top: hi, bottom: lo, vt, yt });
    return K.out;
  }

  /* ---- Nyquist plots -----------------------------------------------------------------
     The frequency response on the complex plane, ω from 0 to ∞ (solid, with arrows the way ω
     grows) and its mirror image for negative ω (dashed). The critical point −1 is marked. */
  const NYQ = {
    empty: { u: 120, re: [-1.6, 1.6], im: [-1.3, 1.3] },
    p1: { title: '1 / (1 + sτ)', G: (w) => cdiv([1, 0], [1, w]),
      marks: [[0, 'ω = 0', 'left', 'bottom', 8, -6], [1, 'ω = 1/τ', 'left', 'top', 8, 6]], arrows: [0.45, 2.2], inf: [-8, -8, 'right', 'bottom'] },
    p2: { title: 'K / (1 + sτ)²', G: (w) => cdiv([1, 0], cmul([1, w], [1, w])),
      marks: [[0, 'K', 'left', 'bottom', 8, -6], [1, 'ω = 1/τ', 'left', 'bottom', 8, -6]], arrows: [0.45, 2.2], inf: [8, 8, 'left', 'top'] },
    p3: { title: 'K / (1 + sτ)³', G: (w) => cdiv([2, 0], cmul(cmul([1, w], [1, w]), [1, w])),
      marks: [[0, 'K', 'left', 'bottom', 6, -6], [Math.sqrt(3), MINUS + 'K/8', 'right', 'bottom', -12, -10]], arrows: [0.45, 1.25], inf: [8, -8, 'left', 'bottom'] },
    i1: { title: 'K / s(1 + sτ)', G: (w) => cdiv([1, 0], cmul([0, w], [1, w])), w0: 0.55,
      marks: [], asym: -1, arrows: [0.8, 2], inf: [8, -8, 'left', 'bottom'] },
  };
  const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const cdiv = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
  function nyquist(ink, key) {
    const K = kit(ink), N = { ...NYQ[key] };
    // ω spaced evenly on a log scale, and a frame that holds the curve (and the point −1).
    const ws = [];
    if (N.G) {
      const lo = Math.log10(N.w0 || 1e-3);
      if (!N.w0) ws.push(0);
      for (let i = 0; i <= 400; i++) ws.push(Math.pow(10, lo + (i / 400) * (3 - lo)));
      let r0 = -1.3, r1 = 1.2, m = 0.9;
      for (const w of ws) { const g = N.G(w); r0 = Math.min(r0, g[0] - 0.2); r1 = Math.max(r1, g[0] + 0.35); m = Math.max(m, Math.abs(g[1]) + 0.25); }
      N.re = [r0, r1]; N.im = [-m, m];
      N.u = Math.min(170, 380 / (r1 - r0), 360 / (2 * m));
    }
    const u = N.u, X = (re) => re * u, Y = (im) => -im * u;
    const dashed = (pts, w, op) => K.out.push({ tool: 'pen', color: ink, width: w, opacity: op, points: pts.flat(), smooth: false, closed: false, dash: 'dashed' });
    // Axes
    const x0 = X(N.re[0]), x1 = X(N.re[1]), y0 = Y(N.im[0]), y1 = Y(N.im[1]);
    K.seg(x0, 0, x1, 0, 2); K.arrowHead(x1, 0, 1, 0);
    K.seg(0, y0, 0, y1, 2); K.arrowHead(0, y1, 0, -1);
    K.text(x1 + 4, 6, 'Re', 15, 'left', 'top', 'serif');
    K.text(8, y1 - 2, 'Im', 15, 'left', 'bottom', 'serif');
    // The critical point −1 and the 1 on the real axis.
    const c = X(-1);
    K.seg(c - 5, -5, c + 5, 5, 2); K.seg(c - 5, 5, c + 5, -5, 2);
    K.text(c, 8, MINUS + '1', 12, 'center', 'top');
    if (N.re[1] > 1.1) { K.seg(X(1), -4, X(1), 4, 1.5); K.text(X(1), 8, '1', 12, 'center', 'top'); }
    if (key === 'empty') {
      K.seg(-4, Y(1), 4, Y(1), 1.5); K.text(-8, Y(1), 'j', 12, 'right', 'middle', 'serif');
      K.seg(-4, Y(-1), 4, Y(-1), 1.5); K.text(-8, Y(-1), MINUS + 'j', 12, 'right', 'middle', 'serif');
      const circ = [];
      for (let i = 0; i <= 120; i++) { const a = (i / 120) * 2 * Math.PI; circ.push([X(Math.cos(a)), Y(Math.sin(a))]); }
      dashed(circ, 1.25, 0.6);
      return K.out;
    }
    // The curve, and its mirror image for negative ω.
    const pts = [], mirror = [];
    for (const w of ws) { const g = N.G(w); pts.push([X(g[0]), Y(g[1])]); mirror.push([X(g[0]), Y(-g[1])]); }
    pts.push([0, 0]); mirror.push([0, 0]);
    dashed(mirror, 1.5, 0.55);
    K.line(pts, 3);
    if (N.asym !== undefined) dashed([[X(N.asym), Y(N.im[0])], [X(N.asym), Y(N.im[1])]], 1.25, 0.6);
    // Arrows the way ω grows, at two places along the curve.
    for (const w of N.arrows) {
      const a = N.G(w), b = N.G(w * 1.02);
      K.arrowHead(X(a[0]), Y(a[1]), X(b[0]) - X(a[0]), Y(b[1]) - Y(a[1]), 10, 2.5);
    }
    for (const [w, label, ax, ay, dx, dy] of N.marks) {
      const g = N.G(w);
      K.ellipse(X(g[0]), Y(g[1]), 3, 3, 0, 3);
      K.text(X(g[0]) + dx, Y(g[1]) + dy, label, 13, ax, ay, 'serif');
    }
    K.text(N.inf[0], N.inf[1], 'ω → ∞', 13, N.inf[2], N.inf[3], 'serif');
    if (key === 'i1') { const g = N.G(N.w0); K.text(X(g[0]) + 10, Y(g[1]), 'ω → 0', 13, 'left', 'middle', 'serif'); }
    boxed(K, x1 + 10, y1 - 26, N.title, 16);
    return K.out;
  }

  /* ---- Smith charts ---------------------------------------------------------------------
     The reflection coefficient's unit circle with circles of constant resistance and arcs of
     constant reactance (an impedance chart), the same turned half a turn (admittance: constant
     conductance and susceptance), or both, the admittance one fainter. Radius 200 px. */
  const SMITH_R = 200, SMITH_V = [0.2, 0.5, 1, 2, 5];
  function smithGrid(K, flip, op, labels) {
    const R = SMITH_R, f = flip ? -1 : 1, P = (gx, gy) => [f * gx * R, -f * gy * R];
    const lw = 1.25;
    for (const r of SMITH_V) {                     // constant resistance (conductance): whole circles
      const cx = r / (1 + r), rad = 1 / (1 + r), pts = [];
      for (let i = 0; i <= 144; i++) { const a = (i / 144) * 2 * Math.PI; pts.push(P(cx + rad * Math.cos(a), rad * Math.sin(a))); }
      K.line(pts, lw, op);
      if (labels) { const p = P((r - 1) / (r + 1), 0); K.text(p[0] + f * 3, p[1] - 3, String(r), 11, flip ? 'right' : 'left', 'bottom'); }
    }
    for (const x0 of SMITH_V) for (const x of [x0, -x0]) {   // constant reactance (susceptance): arcs from the open end to the rim
      const cy = 1 / x, rad = 1 / Math.abs(x), rim = [(x * x - 1) / (x * x + 1), (2 * x) / (x * x + 1)];
      let a1 = Math.atan2(0 - cy, 1 - 1), a2 = Math.atan2(rim[1] - cy, rim[0] - 1);
      let d = a2 - a1;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      const pts = [];
      for (let i = 0; i <= 96; i++) { const a = a1 + (d * i) / 96; pts.push(P(1 + rad * Math.cos(a), cy + rad * Math.sin(a))); }
      K.line(pts, lw, op);
      if (labels) {
        const q = P(rim[0] * 1.075, rim[1] * 1.075), t = (x < 0 ? MINUS : '+') + 'j' + Math.abs(x);
        K.text(q[0], q[1], t, 11, 'center', 'middle');
      }
    }
    if (labels) {
      const a = P(-1, 0), b = P(1, 0);
      K.text(a[0] - f * 6, a[1], '0', 12, flip ? 'left' : 'right', 'middle');
      K.text(b[0] + f * 6, b[1], '∞', 14, flip ? 'right' : 'left', 'middle');
    }
  }
  function smith(ink, kind) {
    const K = kit(ink), R = SMITH_R;
    if (kind === 'zy') smithGrid(K, true, 0.35, false);
    smithGrid(K, kind === 'y', 0.85, true);
    const rim = [];
    for (let i = 0; i <= 180; i++) { const a = (i / 180) * 2 * Math.PI; rim.push([R * Math.cos(a), R * Math.sin(a)]); }
    K.line(rim, 2.5);
    K.seg(-R, 0, R, 0, 1.5);
    K.ellipse(0, 0, 3, 3, 0, 3);
    K.text(-R, -R, kind === 'y' ? 'Y' : kind === 'zy' ? 'Z / Y' : 'Z', 18, 'left', 'top', 'serif');
    return K.out;
  }

  /* ---- Graphs ----------------------------------------------------------------------- */
  const graph = (fns) => [{ tool: 'plot', x: 0, y: 0, w: 480, h: 340, rot: 0, opacity: 1, width: 0, cx: 0, cy: 0, span: 16,
    fns: fns.map((src, i) => ({ src, color: WB.PLOT_COLORS[i % WB.PLOT_COLORS.length] })) }];

  /* ---- Basic shapes ------------------------------------------------------------------
     Each one closed line, so it can be filled, or made a hierarchical item, straight away. */
  function shape(ink, kind) {
    const K = kit(ink), W = 3;
    const poly = (pts) => K.out.push({ tool: 'pen', color: ink, width: W, opacity: 1, points: pts.flat(), smooth: false, closed: true });
    if (kind === 'rectangle') poly([[0, 0], [240, 0], [240, 150], [0, 150]]);
    else if (kind === 'square') poly([[0, 0], [180, 0], [180, 180], [0, 180]]);
    else if (kind === 'circle') K.ellipse(90, 90, 90, 90, 0, W);
    else if (kind === 'oval') K.ellipse(120, 75, 120, 75, 0, W);
    else if (kind === 'diamond') poly([[70, 0], [140, 100], [70, 200], [0, 100]]);
    else if (kind === 'star') {
      const p = [];
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 40 : 100; p.push([100 + r * Math.cos(a), 100 + r * Math.sin(a)]); }
      poly(p);
    }
    return K.out;
  }

  /* ---- The folder ---------------------------------------------------------------------- */
  const ROMAN = ['', 'I', 'II', 'III', 'IV'];
  WB.builtins = {
    tree(ink) {
      const item = (key, label, strokes) => ({ key, label, make: () => board(label, strokes()) });
      const quad = (Q) => {
        const name = Q.length === 4 ? tr('bAllQuadrants') : Q.length === 1 ? tr('bQuadrant', { q: ROMAN[Q[0]] }) : tr('bQuadrants', { q: Q.map((q) => ROMAN[q]).join(' + ') });
        return item('axes' + Q.join(''), name, () => axes(ink, Q, Q.length === 1 ? 10 : 8));
      };
      const sizes = [[['A'], ['B'], '2×2'], [['A'], ['B', 'C'], '2×4'], [['A', 'B'], ['C'], '4×2'], [['A', 'B'], ['C', 'D'], '4×4']];
      const maps = (veitch) => sizes.flatMap(([r, c, dim]) => [false, true].map((conj) =>
        item((veitch ? 'veitch' : 'karnaugh') + dim + (conj ? 'c' : 'd'), `${dim} · ${tr(conj ? 'bConj' : 'bDisj')}`, () => kmap(ink, r, c, veitch, conj))));
      return [
        { key: 'bShapes', items: [['rectangle', 'sRectangle'], ['square', 'sSquare'], ['circle', 'sCircle'], ['oval', 'bOval'], ['star', 'bStar'], ['diamond', 'bDiamond']]
          .map(([k, l]) => item('shape-' + k, tr(l), () => shape(ink, k))) },
        { key: 'bGraphs', items: [
          item('graph0', tr('bGraphEmpty'), () => graph([])),
          item('graphSq', tr('bGraphOf', { f: 'x²' }), () => graph(['f(x) = x^2'])),
          item('graphSin', tr('bGraphOf', { f: 'sin x' }), () => graph(['f(x) = sin(x)'])),
        ] },
        { key: 'bAxes', items: [[1, 2, 3, 4], [1], [2], [3], [4], [1, 2], [3, 4], [1, 4], [2, 3], [1, 3], [2, 4]].map(quad) },
        { key: 'bVenn', items: [
          item('venn2', tr('bVennTwo'), () => venn(ink, 'two')),
          item('venn3', tr('bVennThree'), () => venn(ink, 'three')),
          item('venn4', tr('bVennFour'), () => venn(ink, 'four')),
          item('venn2u', tr('bVennTwoU'), () => venn(ink, 'twoU')),
          item('venn3u', tr('bVennThreeU'), () => venn(ink, 'threeU')),
          item('vennSub', tr('bVennSubset'), () => venn(ink, 'subset')),
          item('vennDis', tr('bVennDisjoint'), () => venn(ink, 'disjoint')),
        ] },
        { key: 'bKarnaugh', items: maps(false) },
        { key: 'bVeitch', items: maps(true) },
        { key: 'bTruth', items: [2, 3, 4].map((n) => item('truth' + n, tr('bTruthVars', { n }), () => truth(ink, n))) },
        { key: 'bBode', items: [
          item('bodeEmptyGain', tr('bBodeEmptyGain'), () => bodeEmpty(ink, 'gain')),
          item('bodeEmptyPhase', tr('bBodeEmptyPhase'), () => bodeEmpty(ink, 'phase')),
          ...['k', 's', 'i', 'z', 'p'].flatMap((k) => ['gain', 'phase'].map((kind) =>
            item('bode-' + k + '-' + kind, tr(kind === 'gain' ? 'bBodeGain' : 'bBodePhase', { f: BODE[k].title }), () => bode(ink, k, kind)))),
        ] },
        { key: 'bNyquist', items: [
          item('nyqEmpty', tr('bNyqEmpty'), () => nyquist(ink, 'empty')),
          ...['p1', 'p2', 'p3', 'i1'].map((k) => item('nyq-' + k, NYQ[k].title, () => nyquist(ink, k))),
        ] },
        { key: 'bSmith', items: [['z', 'bSmithZ'], ['y', 'bSmithY'], ['zy', 'bSmithZY']].map(([k, l]) => item('smith-' + k, tr(l), () => smith(ink, k))) },
      ];
    },
    /* The ink colour that reads on a canvas colour: white on dark canvases, near-black on light ones. */
    inkFor(bg) {
      const m = /^#?([0-9a-f]{6})$/i.exec(String(bg || '').trim());
      if (!m) return '#111111';
      const v = parseInt(m[1], 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255;
      return 0.299 * r + 0.587 * g + 0.114 * b < 128 ? '#ffffff' : '#111111';
    },
  };
})();
