/* Stroke geometry, painting, and shape recognition. */
(function () {
  'use strict';
  const WB = (window.WB = window.WB || {});
  const hyp = Math.hypot;

  /* A rounded rectangle with squircle corners (G2: the curvature eases in from the straight
     sides, no kink where they meet), for any sink with the canvas path interface. Each corner is
     two cubics meeting on the diagonal, fitted to a superellipse of exponent 4 — the same shape as
     CSS's corner-shape: squircle. r is the radius a circular corner would have; the squircle
     reaches 1.6 times as far along the sides so it reads as the same size. */
  WB.squircle = function (c, x, y, w, h, r) {
    const R = Math.max(0, Math.min(r * 1.6, w / 2, h / 2));
    if (!R) return c.rect(x, y, w, h);
    const a = R * 0.6, b = R * 0.68, m = R * 0.84;   // distances from the corner's end point, toward the corner
    const x1 = x + w, y1 = y + h;
    c.moveTo(x + R, y);
    c.lineTo(x1 - R, y);
    c.bezierCurveTo(x1 - R + a, y, x1 - R + b, y, x1 - R + m, y + R - m);
    c.bezierCurveTo(x1, y + R - b, x1, y + R - a, x1, y + R);
    c.lineTo(x1, y1 - R);
    c.bezierCurveTo(x1, y1 - R + a, x1, y1 - R + b, x1 - R + m, y1 - R + m);
    c.bezierCurveTo(x1 - R + b, y1, x1 - R + a, y1, x1 - R, y1);
    c.lineTo(x + R, y1);
    c.bezierCurveTo(x + R - a, y1, x + R - b, y1, x + R - m, y1 - R + m);
    c.bezierCurveTo(x, y1 - R + b, x, y1 - R + a, x, y1 - R);
    c.lineTo(x, y + R);
    c.bezierCurveTo(x, y + R - a, x, y + R - b, x + R - m, y + R - m);
    c.bezierCurveTo(x + R - b, y, x + R - a, y, x + R, y);
    c.closePath();
  };

  /* ---- Stroke paths --------------------------------------------------
     A stroke is { tool, color, width, opacity, points:[x0,y0,x1,y1,...], smooth, closed }.
     trace() walks it into any sink with the canvas path interface, so the same
     geometry feeds the screen, SVG and PDF. */
  WB.trace = function (s, k) {
    if (s.tool === 'text' || s.tool === 'image' || s.tool === 'plot') return;
    if (s.bez && s.bez.length >= 6 && WB.vec) return WB.vec.trace(s, k);   // a vector line: its own curves (js/vector.js)
    if (s.rings) {                      // a fill: closed outlines, holes included (even-odd)
      for (const r of s.rings) {
        k.moveTo(r[0], r[1]);
        for (let i = 2; i < r.length; i += 2) k.lineTo(r[i], r[i + 1]);
        k.closePath();
      }
      return;
    }
    const p = s.points, n = p.length >> 1;
    if (!n) return;
    if (n === 1) { k.moveTo(p[0], p[1]); k.lineTo(p[0] + 0.01, p[1]); return; }
    if (!s.smooth || n < 3) {
      k.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) k.lineTo(p[i], p[i + 1]);
      if (s.closed) k.closePath();
      return;
    }
    if (s.closed) {
      k.moveTo((p[2 * n - 2] + p[0]) / 2, (p[2 * n - 1] + p[1]) / 2);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        k.quadraticCurveTo(p[2 * i], p[2 * i + 1], (p[2 * i] + p[2 * j]) / 2, (p[2 * i + 1] + p[2 * j + 1]) / 2);
      }
      k.closePath();
      return;
    }
    k.moveTo(p[0], p[1]);
    for (let i = 1; i < n - 1; i++) {
      k.quadraticCurveTo(p[2 * i], p[2 * i + 1], (p[2 * i] + p[2 * i + 2]) / 2, (p[2 * i + 1] + p[2 * i + 3]) / 2);
    }
    k.lineTo(p[2 * n - 2], p[2 * n - 1]);
  };

  WB.pathOf = function (s) {
    if (!s._path) { s._path = new Path2D(); WB.trace(s, s._path); }
    return s._path;
  };

  /* ---- Pressure --------------------------------------------------------
     A pen stroke drawn with pressure on carries press: [0..1 per point]. Its width at each point is
     width × PRESS(p), so `width` stays the widest it can get (bounds and hit-testing need nothing new).
     Such a stroke is painted as a filled outline: the union of a disc at each point and the band
     joining neighbouring discs, all wound the same way so a nonzero fill merges them without seams
     and with no darker overlaps at partial opacity. Dashed strokes and highlighters ignore pressure. */
  WB.PRESS = (p) => 0.18 + 0.82 * Math.pow(p < 0 ? 0 : p > 1 ? 1 : p, 0.85);
  WB.hasPress = (s) => !!(s.press && s.points && s.tool === 'pen' && !s.hl && !WB.dashOf(s) && s.press.length === s.points.length >> 1 && s.press.length > 1);

  /* The stroke's centre line as points with a radius each, following the same curve as trace(). */
  function centerline(s) {
    const p = s.points, q = s.press, n = p.length >> 1, r = (i) => (s.width / 2) * WB.PRESS(q[(i + n) % n]);
    const P = [], R = [];
    const put = (x, y, rad) => { P.push(x, y); R.push(rad); };
    const quad = (ax, ay, ar, cx, cy, cr, bx, by, br) => {
      const len = hyp(cx - ax, cy - ay) + hyp(bx - cx, by - cy);
      const m = Math.max(2, Math.min(8, Math.ceil(len / Math.max(1e-6, Math.min(ar, br)))));
      for (let j = 1; j <= m; j++) {
        const t = j / m, u = 1 - t, a = u * u, b = 2 * u * t, c = t * t;
        put(a * ax + b * cx + c * bx, a * ay + b * cy + c * by, a * ar + b * cr + c * br);
      }
    };
    if (!s.smooth || n < 3) {
      for (let i = 0; i < n; i++) put(p[2 * i], p[2 * i + 1], r(i));
      if (s.closed && n > 2) put(p[0], p[1], r(0));
      return { P, R };
    }
    const mid = (i, j) => [(p[2 * i] + p[2 * j]) / 2, (p[2 * i + 1] + p[2 * j + 1]) / 2, (r(i) + r(j)) / 2];
    if (s.closed) {
      let a = mid(n - 1, 0);
      put(a[0], a[1], a[2]);
      for (let i = 0; i < n; i++) { const b = mid(i, (i + 1) % n); quad(a[0], a[1], a[2], p[2 * i], p[2 * i + 1], r(i), b[0], b[1], b[2]); a = b; }
      return { P, R };
    }
    let a = [p[0], p[1], r(0)];
    put(a[0], a[1], a[2]);
    for (let i = 1; i < n - 1; i++) { const b = mid(i, i + 1); quad(a[0], a[1], a[2], p[2 * i], p[2 * i + 1], r(i), b[0], b[1], b[2]); a = b; }
    put(p[2 * n - 2], p[2 * n - 1], r(n - 1));
    return { P, R };
  }
  const K8 = 1 / Math.cos(Math.PI / 8);
  function disc(k, x, y, r) {                 // eight quadratic arcs, clockwise on screen
    k.moveTo(x + r, y);
    for (let j = 1; j <= 8; j++) {
      const a = (j * Math.PI) / 4, m = a - Math.PI / 8;
      k.quadraticCurveTo(x + r * K8 * Math.cos(m), y + r * K8 * Math.sin(m), x + r * Math.cos(a), y + r * Math.sin(a));
    }
    k.closePath();
  }
  /* A four-cornered patch (flat x, y list), wound the same way as the discs and bands. */
  function patch(k, q) {
    let area = 0;
    for (let j = 0; j < 8; j += 2) { const n2 = (j + 2) % 8; area += q[j] * q[n2 + 1] - q[n2] * q[j + 1]; }
    if (area > 0) k.moveTo(q[0], q[1]), k.lineTo(q[2], q[3]), k.lineTo(q[4], q[5]), k.lineTo(q[6], q[7]);
    else k.moveTo(q[6], q[7]), k.lineTo(q[4], q[5]), k.lineTo(q[2], q[3]), k.lineTo(q[0], q[1]);
    k.closePath();
  }
  WB.traceVar = function (s, k) {
    const { P, R } = centerline(s);
    varPath(k, P, R);
  };
  /* Pieces i0..i1 of an open line, exactly as trace() (or traceVar(), with press) draws them, for
     painting a line in progress bit by bit (see paintLive in js/app.js). Piece i ends at point i
     (unsmoothed), or halfway between points i and i + 1 (smoothed; there the piece after the last
     whole one, n - 1, is the straight bit from that halfway point to the last point). */
  WB.tracePieces = function (s, k, i0, i1, press) {
    const p = s.points, n = p.length >> 1, q = s.press;
    const r = (i) => (s.width / 2) * WB.PRESS(q[i]);
    const mid = (i) => [(p[2 * i] + p[2 * i + 2]) / 2, (p[2 * i + 1] + p[2 * i + 3]) / 2];
    for (let i = Math.max(1, i0); i <= Math.min(i1, n - 1); i++) {
      let a, ar, b, br, c = null, cr = 0;
      if (!s.smooth || n < 3) { a = [p[2 * i - 2], p[2 * i - 1]]; b = [p[2 * i], p[2 * i + 1]]; if (press) { ar = r(i - 1); br = r(i); } }
      else if (i <= n - 2) {
        a = i === 1 ? [p[0], p[1]] : mid(i - 1); c = [p[2 * i], p[2 * i + 1]]; b = mid(i);
        if (press) { ar = i === 1 ? r(0) : (r(i - 1) + r(i)) / 2; cr = r(i); br = (r(i) + r(i + 1)) / 2; }
      } else {
        a = mid(n - 2); b = [p[2 * n - 2], p[2 * n - 1]];
        if (press) { ar = (r(n - 2) + r(n - 1)) / 2; br = r(n - 1); }
      }
      if (!press) {
        k.moveTo(a[0], a[1]);
        if (c) k.quadraticCurveTo(c[0], c[1], b[0], b[1]); else k.lineTo(b[0], b[1]);
        continue;
      }
      const P = [a[0], a[1]], R = [ar];
      if (c) {
        const len = hyp(c[0] - a[0], c[1] - a[1]) + hyp(b[0] - c[0], b[1] - c[1]);
        const m = Math.max(2, Math.min(8, Math.ceil(len / Math.max(1e-6, Math.min(ar, br)))));
        for (let j = 1; j <= m; j++) {
          const t = j / m, u = 1 - t, A = u * u, B = 2 * u * t, C = t * t;
          P.push(A * a[0] + B * c[0] + C * b[0], A * a[1] + B * c[1] + C * b[1]); R.push(A * ar + B * cr + C * br);
        }
      } else { P.push(b[0], b[1]); R.push(br); }
      varPath(k, P, R);
    }
  };
  function varPath(k, P, R) {
    const m = R.length;
    disc(k, P[0], P[1], R[0]);
    for (let i = 1; i < m; i++) {
      const x1 = P[2 * i - 2], y1 = P[2 * i - 1], x2 = P[2 * i], y2 = P[2 * i + 1], r1 = R[i - 1], r2 = R[i];
      const d = hyp(x2 - x1, y2 - y1);
      if (d <= Math.abs(r1 - r2) + 1e-9) { if (r2 > r1 || i === m - 1) disc(k, x2, y2, r2); continue; }   // one disc holds the other
      const th = Math.atan2(y2 - y1, x2 - x1), al = Math.acos((r1 - r2) / d);
      patch(k, [x1 + r1 * Math.cos(th + al), y1 + r1 * Math.sin(th + al), x2 + r2 * Math.cos(th + al), y2 + r2 * Math.sin(th + al),
        x2 + r2 * Math.cos(th - al), y2 + r2 * Math.sin(th - al), x1 + r1 * Math.cos(th - al), y1 + r1 * Math.sin(th - al)]);
      // Neighbouring bands end and start on different chords of the disc at their joint (when the
      // line turns or its width changes), so every joint gets its whole disc. Patching only the
      // sliver between the chords can fold over itself and cancel the band: dark tears.
      disc(k, x2, y2, r2);
    }
  };
  WB.outlineOf = function (s) {
    if (!s._opath) { s._opath = new Path2D(); WB.traceVar(s, s._opath); }
    return s._opath;
  };

  /* Paint one stroke. The context transform must already map world -> pixels. */
  /* ---- Text ----------------------------------------------------------
     A text object is { tool:'text', x, y, text, font, size, color }. (x, y) is the
     top-left of the first line; lines are left-aligned and split on "\n". */
  WB.FONTS = {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    mono: 'ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace',
    rounded: '"SF Pro Rounded", "Arial Rounded MT Bold", "Varela Round", system-ui, sans-serif',
    hand: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive',
  };
  WB.FONT_NAMES = { sans: 'Sans', serif: 'Serif', mono: 'Mono', rounded: 'Rounded', hand: 'Handwritten' };
  WB.LINE = 1.3;   // line height, as a multiple of the font size
  const mctx = document.createElement('canvas').getContext('2d');
  const family = (s) => WB.FONTS[s.font] || WB.FONTS.sans;

  /* Measured at 100px and scaled, so very small or very large sizes stay exact. */
  WB.textLayout = function (s) {
    if (s._t) return s._t;
    if (s.math && WB.mathLayout) return (s._t = WB.mathLayout(s));   // typeset maths (js/mathtype.js)
    mctx.font = '100px ' + family(s);
    const m = mctx.measureText('Mg'), k = s.size / 100;
    const asc = (m.fontBoundingBoxAscent || 80) * k, desc = (m.fontBoundingBoxDescent || 20) * k;
    const lines = s.text.split('\n'), lh = WB.LINE * s.size;
    const widths = lines.map((l) => mctx.measureText(l).width * k);
    return (s._t = { lines, widths, w: Math.max(0, ...widths), h: lines.length * lh, lh, base: (lh - asc - desc) / 2 + asc });
  };

  /* ---- Pictures -------------------------------------------------------
     A picture is { tool:'image', x, y, w, h, rot, opacity, src } with src a data: URL. (x, y, w, h)
     is the picture's box before rotation; rot (radians, clockwise) turns it about the box centre. The decoded image is cached on the object.
     Painting is synchronous, so a picture still decoding is skipped and the board is redrawn
     (WB.onImageReady) once it is ready; exports wait for every picture first (WB.loadImages). */
  WB.imageOf = function (s) {
    if (!s._img) {
      const img = (s._img = new Image());
      img.onload = () => { if (WB.onImageReady) WB.onImageReady(s); };
      img.src = s.src;
    }
    return s._img;
  };
  /* A point in the picture's own frame (origin at its centre, axes along its sides) and back. */
  WB.toLocal = function (s, x, y) {
    const c = Math.cos(s.rot || 0), n = Math.sin(s.rot || 0), dx = x - (s.x + s.w / 2), dy = y - (s.y + s.h / 2);
    return { x: dx * c + dy * n, y: -dx * n + dy * c };
  };
  WB.toWorld = function (s, lx, ly) {
    const c = Math.cos(s.rot || 0), n = Math.sin(s.rot || 0);
    return { x: s.x + s.w / 2 + lx * c - ly * n, y: s.y + s.h / 2 + lx * n + ly * c };
  };
  /* An object's box as a frame { x, y, w, h, rot }: the unturned box, turned by rot about its centre.
     A picture is already one. A text turns about its top-left corner (where typing starts), so
     its frame's centre is that corner plus half its turned size. */
  WB.frameOf = function (s) {
    if (s.tool !== 'text') return s;
    const L = WB.textLayout(s), r = s.rot || 0, c = Math.cos(r), n = Math.sin(r);
    const cx = s.x + (L.w / 2) * c - (L.h / 2) * n, cy = s.y + (L.w / 2) * n + (L.h / 2) * c;
    return { x: cx - L.w / 2, y: cy - L.h / 2, w: L.w, h: L.h, rot: r };
  };
  /* The four corners on the board: top-left, top-right, bottom-right, bottom-left, as x, y pairs. */
  WB.corners = function (s) {
    const F = WB.frameOf(s), out = [];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = WB.toWorld(F, a * F.w / 2, b * F.h / 2); out.push(p.x, p.y); }
    return out;
  };
  /* Resolves once the image has loaded (true) or failed (false). Waits for the load event rather
     than img.decode(), which browsers hold back while the page is in the background. */
  WB.imageReady = (img) => new Promise((res) => {
    if (img.complete) return res(img.naturalWidth > 0);
    img.addEventListener('load', () => res(true), { once: true });
    img.addEventListener('error', () => res(false), { once: true });
  });
  WB.loadImages = function (strokes, pages) {
    const all = strokes.filter((s) => s.tool === 'image').concat((pages || []).filter((p) => p.src));
    return Promise.all(all.map((s) => WB.imageReady(WB.imageOf(s))));
  };

  /* ---- Erasing ----------------------------------------------------------
     Erasing belongs to the objects it passed over: each one keeps the eraser strokes that touched
     it in s.erase ([{ tool:'eraser', width, opacity, smooth, points }], board coordinates). They
     move, turn, scale and get copied along with it, and only ever hide that object. Painting
     draws the object on its own layer, cuts the erasers out of that layer, and puts the layer down.
     (Boards from before this kept erasers as separate strokes that hid everything drawn before
     them; WB.adoptErasers hands those over to the objects they touch.) */
  let layer = null;
  WB.paint = function (c, s, path, over) {
    if (s.hier && s.tool === 'pen' && s.points) {      // a hierarchical item: filled, outlined, named (never erased)
      const P = WB.hierParts(s);
      paintPlain(c, P.area); paintPlain(c, s, path, over); paintPlain(c, P.label);
      return;
    }
    if (!(s.erase && s.erase.length && c.canvas && s.tool !== 'eraser')) return paintPlain(c, s, path, over);
    const t = c.getTransform(), b = WB.fullBounds(s), cv = c.canvas;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]]) {
      const px = t.a * x + t.c * y + t.e, py = t.b * x + t.d * y + t.f;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    x0 = Math.max(0, Math.floor(x0) - 2); y0 = Math.max(0, Math.floor(y0) - 2);
    x1 = Math.min(cv.width, Math.ceil(x1) + 2); y1 = Math.min(cv.height, Math.ceil(y1) + 2);
    const w = x1 - x0, h = y1 - y0;
    if (w <= 0 || h <= 0) return;
    if (!layer) layer = document.createElement('canvas');
    if (layer.width < w || layer.height < h) { layer.width = Math.max(layer.width, w); layer.height = Math.max(layer.height, h); }
    const g = layer.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.clearRect(0, 0, w, h);
    g.setTransform(t.a, t.b, t.c, t.d, t.e - x0, t.f - y0);
    g.lineCap = 'round'; g.lineJoin = 'round';
    paintPlain(g, s.tool === 'fill' && s.under ? { ...s, under: false } : s, path, true);
    g.globalCompositeOperation = 'destination-out';
    g.strokeStyle = '#000'; g.setLineDash(NO_DASH);
    for (const e of s.erase) { g.globalAlpha = e.opacity; g.lineWidth = e.width; g.stroke(WB.pathOf(e)); }
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    // Highlighters and "under" fills still slide beneath what is already there.
    c.globalCompositeOperation = (s.hl && !over) || (s.tool === 'fill' && s.under) ? 'destination-over' : 'source-over';
    c.drawImage(layer, 0, 0, w, h, x0, y0, w, h);
    c.restore();
  };
  /* Is board point (x, y) erased on this object? (Erasers at least half strong count.) `shrink`
     narrows each eraser, to ask whether a whole line width around the point is gone. */
  WB.covered = function (s, x, y, shrink) {
    if (!s.erase) return false;
    mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.lineCap = 'round'; mctx.lineJoin = 'round';
    for (const e of s.erase) {
      if (e.opacity < 0.5) continue;
      const w = e.width - (shrink || 0);
      if (w <= 0) continue;
      mctx.lineWidth = w;
      if (mctx.isPointInStroke(WB.pathOf(e), x, y)) return true;
    }
    return false;
  };
  /* Old boards: separate eraser strokes become part of the objects drawn before them that they touch. */
  WB.adoptErasers = function (strokes) {
    if (!strokes.some((s) => s.tool === 'eraser')) return strokes;
    const out = [];
    for (const s of strokes) {
      if (s.tool !== 'eraser') { out.push(s); continue; }
      const b = WB.boundsOf(s), pts = WB.resampleFlat(s.points, Math.max(2, Math.min(200, Math.ceil(pathLength(s.points) / Math.max(1e-6, s.width / 2)))));
      for (const o of out) {
        const q = WB.fullBounds(o);
        if (q.x1 < b.x0 || q.x0 > b.x1 || q.y1 < b.y0 || q.y0 > b.y1) continue;
        let touch = false;
        for (let k = 0; k < pts.length && !touch; k += 2) touch = WB.hit(o, pts[k], pts[k + 1], s.width / 2, true);
        if (!touch) continue;
        (o.erase || (o.erase = [])).push({ tool: 'eraser', width: s.width, opacity: s.opacity, smooth: !!s.smooth, points: s.points.slice() });
        delete o._b;
      }
    }
    strokes.length = 0;
    for (const s of out) strokes.push(s);
    return strokes;
  };
  function pathLength(p) { let l = 0; for (let i = 2; i < p.length; i += 2) l += hyp(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return l; }
  WB.pathLength = pathLength;

  /* over: paint a highlighter normally instead of beneath (the live stroke is drawn under the ink layer instead). */
  function paintPlain(c, s, path, over) {
    if (s.tool === 'plot') { WB.paintPlot(c, s); return; }
    if (s.tool === 'image') {
      const img = WB.imageOf(s);
      if (!img.complete || !img.naturalWidth) return;
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = s.opacity;
      c.imageSmoothingQuality = 'high';
      c.translate(s.x + s.w / 2, s.y + s.h / 2);
      if (s.rot) c.rotate(s.rot);
      c.drawImage(img, -s.w / 2, -s.h / 2, s.w, s.h);
      c.restore();
      return;
    }
    if (s.tool === 'text') {
      const L = WB.textLayout(s), k = s.size / 100;
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = s.opacity;
      c.fillStyle = s.color;
      c.translate(s.x, s.y); if (s.rot) c.rotate(s.rot);
      if (s.math) { WB.paintMath(c, s, L); c.restore(); return; }
      c.scale(k, k);
      c.font = '100px ' + family(s); c.textBaseline = 'alphabetic';
      for (let i = 0; i < L.lines.length; i++) if (L.lines[i]) c.fillText(L.lines[i], 0, (i * L.lh + L.base) / k);
      c.restore();
      return;
    }
    if (s.tool === 'fill') {
      // "under" fills slide beneath the existing ink, so they never cover the lines that bound them.
      c.globalCompositeOperation = s.under ? 'destination-over' : 'source-over';
      c.globalAlpha = s.opacity;
      c.fillStyle = s.color;
      c.fill(path || WB.pathOf(s), 'evenodd');
      return;
    }
    const erase = s.tool === 'eraser';
    if (!erase && WB.hasPress(s)) {
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = s.opacity;
      c.fillStyle = s.color;
      c.fill(path || WB.outlineOf(s), 'nonzero');
      return;
    }
    // A highlighter has a flat, square tip and slides beneath the ink already there, so the writing
    // it marks stays crisp on top, like with a real one (on light and dark boards alike).
    c.globalCompositeOperation = erase ? 'destination-out' : s.hl && !over ? 'destination-over' : 'source-over';
    c.globalAlpha = s.opacity;
    c.strokeStyle = erase ? '#000' : s.color;
    c.lineWidth = s.width;
    if (s.hl) c.lineCap = 'square';
    c.setLineDash((!erase && WB.dashOf(s)) || NO_DASH);
    c.stroke(path || WB.pathOf(s));
    c.setLineDash(NO_DASH);
    if (s.hl) c.lineCap = 'round';
  }

  /* ---- Hierarchical items --------------------------------------------------
     A closed pen line can hold a board of its own: s.hier = { id, kind: 'board' | 'sheet', name,
     fill, doc: { strokes, pages, view } } (an infinite board, or a sheet of set pages). On the
     board it lies on, it is drawn filled with its colour, outlined as before, with its name at the
     top inside it. hierParts gives those pieces as ordinary objects (a fill and a text), so every
     export draws them exactly like the screen. They are kept until the line's path changes (every
     change of shape drops s._path, so a new Path2D means new pieces). */
  WB.HIER_BAD = /[\/\\:*?"<>|\u0000-\u001f\u007f]/g;
  /* A name as it may be stored: none of / \ : * ? " < > | or control characters, not "." or "..". */
  WB.cleanHierName = function (t) {
    const v = String(t == null ? '' : t).replace(WB.HIER_BAD, '').replace(/\s+/g, ' ').trim().slice(0, 60);
    return v === '.' || v === '..' ? '' : v;
  };
  /* The outline as a polygon (flat x, y list), following the same curve as trace(). */
  function flatOutline(s) {
    const pts = [];
    let cx = 0, cy = 0;
    WB.trace({ ...s, closed: true }, {
      moveTo(x, y) { pts.push(x, y); cx = x; cy = y; },
      lineTo(x, y) { pts.push(x, y); cx = x; cy = y; },
      quadraticCurveTo(a, b, x, y) {
        for (let i = 1; i <= 6; i++) { const t = i / 6, u = 1 - t; pts.push(u * u * cx + 2 * u * t * a + t * t * x, u * u * cy + 2 * u * t * b + t * t * y); }
        cx = x; cy = y;
      },
      bezierCurveTo(a, b, c, d, x, y) {
        for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; pts.push(u * u * u * cx + 3 * u * u * t * a + 3 * u * t * t * c + t * t * t * x, u * u * u * cy + 3 * u * u * t * b + 3 * u * t * t * d + t * t * t * y); }
        cx = x; cy = y;
      },
      closePath() {},
    });
    return pts;
  }
  const darkColor = (hex) => { const n = parseInt(String(hex).slice(1), 16) || 0; return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 < 0.45; };
  /* { area (its fill), label (its name), poly (its outline as a polygon) } */
  WB.hierParts = function (s) {
    const path = WB.pathOf(s), h = s.hier, c = s._hp;
    if (c && c.path === path && c.name === h.name && c.color === h.fill && c.width === s.width) return c;
    const poly = flatOutline(s), n = poly.length >> 1;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < poly.length; i += 2) { x0 = Math.min(x0, poly[i]); x1 = Math.max(x1, poly[i]); y0 = Math.min(y0, poly[i + 1]); y1 = Math.max(y1, poly[i + 1]); }
    const size = Math.max(1, Math.min(28, Math.min(x1 - x0, y1 - y0) * 0.075)), mx = (x0 + x1) / 2;
    // The name sits just inside the top edge, where the upright line through the middle enters the shape.
    let top = Infinity;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, xa = poly[2 * i], ya = poly[2 * i + 1], xb = poly[2 * j], yb = poly[2 * j + 1];
      if ((xa <= mx) !== (xb <= mx)) top = Math.min(top, ya + ((mx - xa) / (xb - xa)) * (yb - ya));
    }
    if (top === Infinity) top = y0;
    const label = { tool: 'text', x: mx, y: top + s.width / 2 + size * 0.3, text: (h.name || '') + ' ›', font: 'sans', size,
      color: darkColor(h.fill) ? '#ffffff' : '#000000', opacity: 0.85, width: 0 };
    // Where the top is narrow (a point, a slanted edge), it goes down to the first place it fits across the shape.
    const L = WB.textLayout(label), span = (y) => {
      const xs = [];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, ya = poly[2 * i + 1], yb = poly[2 * j + 1];
        if ((ya <= y) !== (yb <= y)) xs.push(poly[2 * i] + ((y - ya) / (yb - ya)) * (poly[2 * j] - poly[2 * i]));
      }
      return xs.length >= 2 ? [Math.min(...xs), Math.max(...xs)] : null;
    };
    let cx = mx;
    for (let y = label.y, k = 0; y < y0 + (y1 - y0) * 0.6 && k < 80; y += size * 0.4, k++) {
      const a = span(y), b = span(y + L.h);
      if (!a || !b) continue;
      const l = Math.max(a[0], b[0]) + s.width / 2 + size * 0.3, r = Math.min(a[1], b[1]) - s.width / 2 - size * 0.3;
      if (r - l >= L.w) { label.y = y; cx = Math.min(Math.max(mx, l + L.w / 2), r - L.w / 2); break; }
    }
    label.x = cx - L.w / 2;
    return (s._hp = { path, name: h.name, color: h.fill, width: s.width, poly, label,
      area: { tool: 'fill', color: h.fill, opacity: 1, width: 0, rings: [poly] } });
  };
  /* What lies on the hierarchical items of a list: item id -> its objects in drawing order (or null if nothing does). */
  WB.hierGroups = function (strokes) {
    let att = null, n = 0;
    for (const s of strokes) if (s.hier && s.tool === 'pen') (att || (att = new Map())).set(s.hier.id, []);
    if (!att) return null;
    for (const s of strokes) if (s.on && !s.hier && att.has(s.on)) { att.get(s.on).push(s); n++; }
    return n ? att : null;
  };
  /* Paint an item with what lies on it. They are painted on a layer of their own: the item, then its
     objects on top of it. So a highlighter on it (which slides beneath the ink already there) slides
     beneath the writing on the item but stays above the item's own fill, like on paper. */
  let hlA = null, hlB = null;
  /* s may be null: only what lies on it, as one layer (painted over a fill being poured into the item). */
  WB.paintHier = function (c, s, list, skip) {
    const todo = list.filter((o) => !skip || !skip(o));
    if (!todo.length || !c.canvas) { if (s) WB.paint(c, s); for (const o of todo) WB.paint(c, o); return; }
    const t = c.getTransform(), cv = c.canvas;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const o of (s ? [s] : []).concat(todo)) {
      const b = WB.fullBounds(o);
      for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]]) {
        const px = t.a * x + t.c * y + t.e, py = t.b * x + t.d * y + t.f;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
    }
    x0 = Math.max(0, Math.floor(x0) - 2); y0 = Math.max(0, Math.floor(y0) - 2);
    x1 = Math.min(cv.width, Math.ceil(x1) + 2); y1 = Math.min(cv.height, Math.ceil(y1) + 2);
    const w = x1 - x0, h = y1 - y0;
    if (w <= 0 || h <= 0) return;
    if (!hlA) { hlA = document.createElement('canvas'); hlB = document.createElement('canvas'); }
    for (const L of [hlA, hlB]) if (L.width < w || L.height < h) { L.width = Math.max(L.width, w); L.height = Math.max(L.height, h); }
    const a = hlA.getContext('2d'), b = hlB.getContext('2d');
    for (const g of [a, b]) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.clearRect(0, 0, w, h);
      g.setTransform(t.a, t.b, t.c, t.d, t.e - x0, t.f - y0);
      g.lineCap = 'round'; g.lineJoin = 'round';
    }
    if (s) WB.paint(a, s);
    for (const o of todo) WB.paint(b, o);
    a.setTransform(1, 0, 0, 1, 0, 0);
    a.globalCompositeOperation = 'source-over'; a.globalAlpha = 1;
    a.drawImage(hlB, 0, 0, w, h, 0, 0, w, h);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.drawImage(hlA, 0, 0, w, h, x0, y0, w, h);
    c.restore();
  };

  /* ---- Sheets ------------------------------------------------------------
     A board may have pages: [{ x, y, w, h, src? }], fixed areas that exports are limited to (a paper
     size, or the pages of an opened PDF, whose picture is src). Drawing outside them still works;
     it just isn't exported. paintPages draws the paper (and the PDF pictures) beneath the ink. */
  WB.paintPages = function (c, pages, paper) {
    for (const p of pages) {
      c.save();
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      if (paper) { c.fillStyle = paper; c.fillRect(p.x, p.y, p.w, p.h); }
      if (p.src) {
        const img = WB.imageOf(p);
        if (img.complete && img.naturalWidth) { c.imageSmoothingQuality = 'high'; c.drawImage(img, p.x, p.y, p.w, p.h); }
      }
      c.restore();
    }
  };
  WB.pagesBounds = function (pages) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pages) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x + p.w); y1 = Math.max(y1, p.y + p.h); }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };

  /* ---- Line types -------------------------------------------------------
     A pen stroke may carry dash: 'dotted' | 'dashed' | 'long' | 'dashdot' (none = solid).
     Patterns are in multiples of the line width, so they keep their look at any thickness;
     round caps add half a width at each end, so a 0-length dash is a round dot. */
  const NO_DASH = [];
  WB.DASHES = { solid: null, dotted: [0, 2], dashed: [2, 2.5], long: [5, 3], dashdot: [4, 2.5, 0, 2.5] };
  WB.dashOf = (s) => { const d = s.dash && WB.DASHES[s.dash]; return d ? d.map((k) => k * s.width) : null; };

  /* The bounds of what is still visible: an erased part of a line no longer counts (the selection
     frame and what a lasso needs to take hug what is left). */
  WB.boundsOf = function (s) {
    if (s._b) return s._b;
    if (s.erase && s.erase.length && s.points && !s.rings) {
      const p = s.points;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < p.length; i += 2) {
        if (WB.covered(s, p[i], p[i + 1])) continue;
        if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i];
        if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1];
      }
      if (x0 !== Infinity) { const r = s.width * 0.75; return (s._b = { x0: x0 - r, y0: y0 - r, x1: x1 + r, y1: y1 + r }); }
    }
    return (s._b = WB.fullBounds(s));
  };
  /* The bounds of the whole object, erased parts included. */
  WB.fullBounds = function (s) {
    if (s._fb) return s._fb;
    if (s.tool === 'text' || s.tool === 'image' || s.tool === 'plot') {
      const q = WB.corners(s);
      return (s._fb = { x0: Math.min(q[0], q[2], q[4], q[6]), y0: Math.min(q[1], q[3], q[5], q[7]), x1: Math.max(q[0], q[2], q[4], q[6]), y1: Math.max(q[1], q[3], q[5], q[7]) });
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of s.rings || [s.points]) {
      for (let i = 0; i < p.length; i += 2) {
        if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i];
        if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1];
      }
    }
    const r = s.rings ? 0 : s.width / 2;
    return (s._fb = { x0: x0 - r, y0: y0 - r, x1: x1 + r, y1: y1 + r });
  };

  /* Bounds of everything visible (erasers never extend the drawing). */
  WB.contentBounds = function (strokes) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of strokes) {
      if (s.tool === 'eraser') continue;
      const b = WB.boundsOf(s);
      if (b.x0 < x0) x0 = b.x0; if (b.y0 < y0) y0 = b.y0;
      if (b.x1 > x1) x1 = b.x1; if (b.y1 > y1) y1 = b.y1;
    }
    return x0 === Infinity ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };

  /* ---- Selection hit-testing ----------------------------------------- */
  /* Is world point (x, y) on this object, within `tol`? Erasers are not objects. */
  WB.hit = function (s, x, y, tol, ignoreErase) {
    if (s.tool === 'eraser') return false;
    if (!ignoreErase && s.erase && WB.covered(s, x, y)) return false;   // an erased part is not there any more
    const b = WB.fullBounds(s);
    if (x < b.x0 - tol || x > b.x1 + tol || y < b.y0 - tol || y > b.y1 + tol) return false;
    if (s.tool === 'text' || s.tool === 'image' || s.tool === 'plot') { const F = WB.frameOf(s), p = WB.toLocal(F, x, y); return Math.abs(p.x) <= F.w / 2 + tol && Math.abs(p.y) <= F.h / 2 + tol; }
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    if (s.hier && s.points && mctx.isPointInPath(WB.pathOf(s), x, y)) return true;   // a hierarchical item is solid: anywhere inside it counts
    if (s.tool === 'fill') return mctx.isPointInPath(WB.pathOf(s), x, y, 'evenodd');
    mctx.lineWidth = s.width + 2 * tol; mctx.lineCap = 'round'; mctx.lineJoin = 'round';
    return mctx.isPointInStroke(WB.pathOf(s), x, y);
  };

  /* Is most of this object inside the lasso (a closed flat polygon)? */
  WB.inLasso = function (s, poly) {
    if (s.tool === 'eraser') return false;
    let pts;
    if (s.tool === 'image' || s.tool === 'text' || s.tool === 'plot') { const q = WB.corners(s); pts = [...q, (q[0] + q[4]) / 2, (q[1] + q[5]) / 2]; }
    else pts = s.rings ? s.rings[0] : s.points;
    const n = pts.length >> 1, step = Math.max(1, Math.floor(n / 64)), m = poly.length;
    let inside = 0, total = 0;
    for (let i = 0; i < n; i += step) {
      const x = pts[2 * i], y = pts[2 * i + 1];
      if (s.erase && WB.covered(s, x, y)) continue;   // only what is still visible has to be inside
      let c = false;
      for (let a = 0, b = m - 2; a < m; b = a, a += 2) {
        const ya = poly[a + 1], yb = poly[b + 1];
        if ((ya > y) !== (yb > y) && x < ((poly[b] - poly[a]) * (y - ya)) / (yb - ya) + poly[a]) c = !c;
      }
      total++; if (c) inside++;
    }
    return total > 0 && inside / total >= 0.6;
  };

  /* ---- Helpers ------------------------------------------------------- */
  function toPairs(flat) {
    const out = []; let lx = NaN, ly = NaN;
    for (let i = 0; i < flat.length; i += 2) {
      const x = flat[i], y = flat[i + 1];
      if (x !== lx || y !== ly) { out.push([x, y]); lx = x; ly = y; }
    }
    return out;
  }
  function toFlat(P) {
    const o = new Array(P.length * 2);
    for (let i = 0; i < P.length; i++) { o[2 * i] = P[i][0]; o[2 * i + 1] = P[i][1]; }
    return o;
  }
  const dist = (a, b) => hyp(a[0] - b[0], a[1] - b[1]);
  function pathLen(P) { let l = 0; for (let i = 1; i < P.length; i++) l += dist(P[i], P[i - 1]); return l; }

  /* n points evenly spaced by arc length, including both ends. */
  function resample(P, n) {
    const L = pathLen(P), last = P[P.length - 1];
    if (!(L > 0)) return Array.from({ length: n }, () => [P[0][0], P[0][1]]);
    const out = [[P[0][0], P[0][1]]], step = L / (n - 1);
    let acc = 0, target = step;
    for (let i = 1; i < P.length && out.length < n - 1; i++) {
      const a = P[i - 1], b = P[i], seg = dist(a, b);
      while (seg > 0 && acc + seg >= target && out.length < n - 1) {
        const t = (target - acc) / seg;
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        target += step;
      }
      acc += seg;
    }
    while (out.length < n) out.push([last[0], last[1]]);
    return out;
  }

  function segDist(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return hyp(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }

  /* Ramer-Douglas-Peucker simplification. */
  function rdp(P, eps) {
    const n = P.length;
    if (n < 3) return P.slice();
    const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
    const stack = [[0, n - 1]];
    while (stack.length) {
      const [a, b] = stack.pop();
      let md = 0, mi = -1;
      for (let i = a + 1; i < b; i++) { const d = segDist(P[i], P[a], P[b]); if (d > md) { md = d; mi = i; } }
      if (md > eps) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
    }
    return P.filter((_, i) => keep[i]);
  }

  function meanDistToPolyline(P, V, closed) {
    const m = closed ? V.length : V.length - 1;
    let sum = 0;
    for (const p of P) {
      let best = Infinity;
      for (let i = 0; i < m; i++) { const d = segDist(p, V[i], V[(i + 1) % V.length]); if (d < best) best = d; }
      sum += best;
    }
    return sum / P.length;
  }

  function cornerAngle(p, c, q) {
    const ax = p[0] - c[0], ay = p[1] - c[1], bx = q[0] - c[0], by = q[1] - c[1];
    const d = hyp(ax, ay) * hyp(bx, by);
    return d ? Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / d))) : Math.PI;
  }

  const DEG = Math.PI / 180;

  /* ---- Closed shapes ------------------------------------------------- */
  function loopVertices(C, diag) {
    const n = C.length;
    let cx = 0, cy = 0;
    for (const p of C) { cx += p[0]; cy += p[1]; }
    cx /= n; cy /= n;
    // Start the loop at an extreme point so the seam never lands mid-edge.
    let i0 = 0, md = -1;
    for (let i = 0; i < n; i++) { const d = hyp(C[i][0] - cx, C[i][1] - cy); if (d > md) { md = d; i0 = i; } }
    const R = C.slice(i0).concat(C.slice(0, i0));
    let i1 = 0; md = -1;
    for (let i = 0; i < n; i++) { const d = dist(R[i], R[0]); if (d > md) { md = d; i1 = i; } }
    const eps = 0.06 * diag;
    const A = rdp(R.slice(0, i1 + 1), eps), B = rdp(R.slice(i1).concat([R[0]]), eps);
    const V = A.slice(0, -1).concat(B.slice(0, -1));
    // Merge doubled-up corners and drop vertices that sit on a straight edge.
    let changed = true;
    while (changed && V.length > 3) {
      changed = false;
      for (let i = 0; i < V.length; i++) {
        const m = V.length, p = V[(i - 1 + m) % m], c = V[i], q = V[(i + 1) % m];
        if (dist(c, q) < 0.12 * diag) {
          V[i] = [(c[0] + q[0]) / 2, (c[1] + q[1]) / 2]; V.splice((i + 1) % m, 1); changed = true; break;
        }
        if (cornerAngle(p, c, q) > 155 * DEG) { V.splice(i, 1); changed = true; break; }
      }
    }
    return V;
  }

  function fitRect(V) {
    for (let i = 0; i < 4; i++) {
      const a = cornerAngle(V[(i + 3) % 4], V[i], V[(i + 1) % 4]);
      if (a < 62 * DEG || a > 118 * DEG) return null;
    }
    // Dominant edge direction modulo 90 degrees.
    let sx = 0, sy = 0, cx = 0, cy = 0;
    for (let i = 0; i < 4; i++) {
      const a = V[i], b = V[(i + 1) % 4], l = dist(a, b), phi = Math.atan2(b[1] - a[1], b[0] - a[0]);
      sx += l * Math.cos(4 * phi); sy += l * Math.sin(4 * phi);
      cx += a[0] / 4; cy += a[1] / 4;
    }
    let th = Math.atan2(sy, sx) / 4;
    const cos = Math.cos(-th), sin = Math.sin(-th);
    const xs = [], ys = [];
    for (const v of V) {
      const dx = v[0] - cx, dy = v[1] - cy;
      xs.push(dx * cos - dy * sin); ys.push(dx * sin + dy * cos);
    }
    xs.sort((a, b) => a - b); ys.sort((a, b) => a - b);
    const l = (xs[0] + xs[1]) / 2, r = (xs[2] + xs[3]) / 2, t = (ys[0] + ys[1]) / 2, b = (ys[2] + ys[3]) / 2;
    let w = r - l, h = b - t;
    const mx = (l + r) / 2, my = (t + b) / 2;
    let square = false;
    if (Math.abs(w - h) / Math.max(w, h) < 0.1) { w = h = (w + h) / 2; square = true; }
    // Rotate the rectangle's centre back, then snap near-level rectangles to the axes.
    const ccx = cx + mx * Math.cos(th) - my * Math.sin(th), ccy = cy + mx * Math.sin(th) + my * Math.cos(th);
    if (Math.abs(th) < 7 * DEG) th = 0;
    const c2 = Math.cos(th), s2 = Math.sin(th);
    const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]
      .map(([x, y]) => [ccx + x * c2 - y * s2, ccy + x * s2 + y * c2]);
    return { pts, square };
  }

  function fitEllipse(C) {
    const n = C.length;
    let cx = 0, cy = 0;
    for (const p of C) { cx += p[0]; cy += p[1]; }
    cx /= n; cy /= n;
    let sxx = 0, syy = 0, sxy = 0;
    for (const p of C) { const dx = p[0] - cx, dy = p[1] - cy; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    sxx /= n; syy /= n; sxy /= n;
    const tr = sxx + syy, df = Math.sqrt(Math.max(0, (sxx - syy) * (sxx - syy) / 4 + sxy * sxy));
    let a = Math.sqrt(Math.max(1e-9, 2 * (tr / 2 + df))), b = Math.sqrt(Math.max(1e-9, 2 * (tr / 2 - df)));
    let th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    const cos = Math.cos(th), sin = Math.sin(th);
    const radial = [];
    let mean = 0;
    for (const p of C) {
      const dx = p[0] - cx, dy = p[1] - cy;
      const u = dx * cos + dy * sin, v = -dx * sin + dy * cos;
      const r = hyp(u / a, v / b); radial.push(r); mean += r;
    }
    mean /= n; a *= mean; b *= mean;
    let err = 0;
    for (const r of radial) err += Math.abs(r / mean - 1);
    err = (err / n) * Math.sqrt(a * b);
    return { cx, cy, a, b, th, err };
  }

  function ellipsePoints(e, n) {
    const P = [], cos = Math.cos(e.th), sin = Math.sin(e.th);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * 2 * Math.PI, u = e.a * Math.cos(t), v = e.b * Math.sin(t);
      P.push([e.cx + u * cos - v * sin, e.cy + u * sin + v * cos]);
    }
    return P;
  }

  /* ---- Recognition ---------------------------------------------------
     Returns { type, label, points(flat), smooth, closed } or null. */
  WB.recognize = function (flat) {
    const P = toPairs(flat);
    if (P.length < 2) return null;
    const len = pathLen(P);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const diag = hyp(x1 - x0, y1 - y0);
    if (!(diag > 0)) return null;
    const first = P[0], last = P[P.length - 1], gap = dist(first, last);
    const make = (type, label, pts, smooth, closed) => ({ type, label, points: toFlat(pts), smooth, closed });

    if (P.length >= 8 && gap < 0.16 * len && gap < 0.45 * diag) {
      const C = resample(P.concat([first]), 97).slice(0, 96);
      const e = fitEllipse(C);
      const V = loopVertices(C, diag);
      if (V.length >= 3 && V.length <= 6) {
        const polyErr = meanDistToPolyline(C, V, true);
        if (polyErr < e.err * (V.length <= 4 ? 0.9 : 0.55)) {
          if (V.length === 3) return make('triangle', 'Triangle', V, false, true);
          if (V.length === 4) {
            const r = fitRect(V);
            if (r) return make(r.square ? 'square' : 'rectangle', r.square ? 'Square' : 'Rectangle', r.pts, false, true);
            return make('quadrilateral', 'Quadrilateral', V, false, true);
          }
          return make('polygon', V.length === 5 ? 'Pentagon' : 'Hexagon', V, false, true);
        }
      }
      let circle = false;
      if (e.b / e.a > 0.86) { e.a = e.b = (e.a + e.b) / 2; e.th = 0; circle = true; }
      else {
        const q = Math.round(e.th / (Math.PI / 2)) * (Math.PI / 2);
        if (Math.abs(e.th - q) < 7 * DEG) e.th = q;
      }
      return make(circle ? 'circle' : 'ellipse', circle ? 'Circle' : 'Ellipse', ellipsePoints(e, 72), true, true);
    }

    // Open strokes: straight line, polyline, or a cleaned-up curve.
    let dev = 0;
    for (const p of P) dev = Math.max(dev, segDist(p, first, last));
    if (gap > 0 && dev < 0.07 * gap) {
      let a = first, b = last;
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), q = Math.round(ang / (Math.PI / 2)) * (Math.PI / 2);
      if (Math.abs(ang - q) < 3 * DEG) {
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, h = gap / 2;
        a = [mx - Math.cos(q) * h, my - Math.sin(q) * h]; b = [mx + Math.cos(q) * h, my + Math.sin(q) * h];
      }
      return make('line', 'Line', [a, b], false, false);
    }
    const R = rdp(P, 0.05 * diag);
    if (R.length >= 3 && R.length <= 7) {
      let sharp = true;
      for (let i = 1; i < R.length - 1; i++) if (cornerAngle(R[i - 1], R[i], R[i + 1]) > 150 * DEG) sharp = false;
      if (sharp && meanDistToPolyline(P, R, false) < 0.016 * diag) return make('polyline', 'Polyline', R, false, false);
    }
    const m = Math.max(8, Math.min(48, Math.round((len / diag) * 10)));
    let S = resample(P, m);
    for (let pass = 0; pass < 2; pass++) {
      S = S.map((p, i) => (i === 0 || i === m - 1) ? p
        : [(S[i - 1][0] + 2 * p[0] + S[i + 1][0]) / 4, (S[i - 1][1] + 2 * p[1] + S[i + 1][1]) / 4]);
    }
    return make('curve', 'Curve', S, true, false);
  };

  WB.rdp = rdp;

  /* Area centroid of a closed outline (flat points); falls back to the vertex mean for degenerate shapes. */
  WB.centroid = function (p) {
    const n = p.length >> 1;
    let a = 0, cx = 0, cy = 0, mx = 0, my = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x0 = p[2 * i], y0 = p[2 * i + 1], x1 = p[2 * j], y1 = p[2 * j + 1], c = x0 * y1 - x1 * y0;
      a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c; mx += x0; my += y0;
    }
    return Math.abs(a) < 1e-9 ? [mx / n, my / n] : [cx / (3 * a), cy / (3 * a)];
  };

  /* ---- Morph support -------------------------------------------------
     Both return flat arrays of n points so a stroke can be interpolated
     point-for-point into its recognised shape. */
  WB.resampleFlat = (flat, n) => toFlat(resample(toPairs(flat), n));

  WB.morphTarget = function (shape, fromFlat, n) {
    let V = toPairs(shape.points);
    if (shape.closed && shape.smooth) V = V.concat([V[0]]);
    if (!shape.closed) {
      if (shape.smooth) { // flatten the curve the same way it is drawn
        const sink = { pts: [], moveTo(x, y) { this.pts.push([x, y]); this.c = [x, y]; }, lineTo(x, y) { this.pts.push([x, y]); this.c = [x, y]; },
          quadraticCurveTo(cx, cy, x, y) { const [ax, ay] = this.c; for (let i = 1; i <= 6; i++) { const t = i / 6, u = 1 - t; this.pts.push([u * u * ax + 2 * u * t * cx + t * t * x, u * u * ay + 2 * u * t * cy + t * t * y]); } this.c = [x, y]; }, closePath() {} };
        WB.trace(shape, sink); V = sink.pts;
      }
      return toFlat(resample(V, n));
    }
    // Closed: choose the starting vertex and winding that best match the hand-drawn stroke.
    const ring = shape.smooth ? V : V.concat([V[0]]);
    const dense = resample(ring, n + 1).slice(0, n);
    const F = toPairs(fromFlat);
    while (F.length < n) F.push(F[F.length - 1]);
    let best = null, bestCost = Infinity;
    for (let dir = 1; dir >= -1; dir -= 2) {
      for (let off = 0; off < n; off++) {
        let cost = 0;
        for (let i = 0; i < n; i += 4) {
          const q = dense[(((off + dir * i) % n) + n) % n];
          cost += hyp(F[i][0] - q[0], F[i][1] - q[1]);
          if (cost > bestCost) break;
        }
        if (cost < bestCost) { bestCost = cost; best = [off, dir]; }
      }
    }
    const out = [];
    for (let i = 0; i < n - 1; i++) out.push(dense[(((best[0] + best[1] * i) % n) + n) % n]);
    out.push(out[0]); // land back on the start so the loop closes
    return toFlat(out);
  };
})();
