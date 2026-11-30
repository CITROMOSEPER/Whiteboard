/* Vector lines: cubic Bézier paths that can be edited point by point.

   A vector line is an ordinary pen line that also carries
     bez: [ax, ay, ix, iy, ox, oy, ...]   per node: the anchor, its incoming handle, its outgoing handle
     brk: [0 | 1, ...]                    per node: 1 when its two handles point their own ways (a corner)
   plus closed (the last node joins the first). Its points are kept as the path flattened into a
   polyline (smooth: false), so everything that only knows points (bounds, hit-testing, the lasso,
   filling, older versions of the app, the board viewer) keeps working; drawing and exports trace
   the curves themselves (WB.trace). Moving, resizing and turning map the nodes with the same map
   as the points (an affine map of a Bézier is the Bézier of the mapped nodes), so both stay in step.

   Snapped shapes become vector lines; any line can be made one (fitted) or made plain again. */
(function () {
  'use strict';
  const WB = (window.WB = window.WB || {});
  const hyp = Math.hypot;
  const K = 0.5522847498;            // handle length of a quarter ellipse, as a fraction of its radius

  const count = (s) => (s.bez ? (s.bez.length / 6) | 0 : 0);
  const nodeOf = (b, i) => ({ ax: b[6 * i], ay: b[6 * i + 1], ix: b[6 * i + 2], iy: b[6 * i + 3], ox: b[6 * i + 4], oy: b[6 * i + 5] });
  const segCount = (n, closed) => (closed ? n : n - 1);
  /* The four control points of segment k, as [x0, y0, x1, y1, x2, y2, x3, y3]. */
  function seg(b, n, k) {
    const j = (k + 1) % n;
    return [b[6 * k], b[6 * k + 1], b[6 * k + 4], b[6 * k + 5], b[6 * j + 2], b[6 * j + 3], b[6 * j], b[6 * j + 1]];
  }
  function at(P, t) {
    const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * P[0] + b * P[2] + c * P[4] + d * P[6], a * P[1] + b * P[3] + c * P[5] + d * P[7]];
  }
  /* A segment is straight when both handles lie on its chord. */
  function straight(P) {
    const dx = P[6] - P[0], dy = P[7] - P[1], L = hyp(dx, dy);
    if (L < 1e-9) return hyp(P[2] - P[0], P[3] - P[1]) < 1e-9 && hyp(P[4] - P[6], P[5] - P[7]) < 1e-9;
    const off = (x, y) => Math.abs((x - P[0]) * dy - (y - P[1]) * dx) / L;
    const along = (x, y) => ((x - P[0]) * dx + (y - P[1]) * dy) / (L * L);
    const a = along(P[2], P[3]), b = along(P[4], P[5]);
    return off(P[2], P[3]) < 1e-6 * L + 1e-9 && off(P[4], P[5]) < 1e-6 * L + 1e-9 && a >= -1e-9 && a <= 1 + 1e-9 && b >= -1e-9 && b <= 1 + 1e-9;
  }
  const ctrlLen = (P) => hyp(P[2] - P[0], P[3] - P[1]) + hyp(P[4] - P[2], P[5] - P[3]) + hyp(P[6] - P[4], P[7] - P[5]);
  /* De Casteljau: the part of segment P between t0 and t1. */
  function splitAt(P, t) {
    const l = (a, b) => [P[a] + (P[b] - P[a]) * t, P[a + 1] + (P[b + 1] - P[a + 1]) * t];
    const q0 = l(0, 2), q1 = l(2, 4), q2 = l(4, 6);
    const r0 = [q0[0] + (q1[0] - q0[0]) * t, q0[1] + (q1[1] - q0[1]) * t], r1 = [q1[0] + (q2[0] - q1[0]) * t, q1[1] + (q2[1] - q1[1]) * t];
    const s = [r0[0] + (r1[0] - r0[0]) * t, r0[1] + (r1[1] - r0[1]) * t];
    return { left: [P[0], P[1], q0[0], q0[1], r0[0], r0[1], s[0], s[1]], right: [s[0], s[1], r1[0], r1[1], q2[0], q2[1], P[6], P[7]] };
  }
  function part(P, t0, t1) {
    if (t0 <= 0 && t1 >= 1) return P.slice();
    let Q = t1 < 1 ? splitAt(P, t1).left : P;
    if (t0 > 0) Q = splitAt(Q, t0 / t1).right;
    return Q;
  }

  /* ---- Flattening and tracing ------------------------------------------------ */
  function flatten(b, closed) {
    const n = (b.length / 6) | 0, out = [];
    if (!n) return out;
    out.push(b[0], b[1]);
    for (let k = 0; k < segCount(n, closed); k++) {
      const P = seg(b, n, k), last = closed && k === n - 1;
      if (straight(P)) { if (!last) out.push(P[6], P[7]); continue; }
      const m = Math.max(6, Math.min(48, Math.ceil(ctrlLen(P) / 6)));
      for (let j = 1; j <= (last ? m - 1 : m); j++) { const q = at(P, j / m); out.push(q[0], q[1]); }
    }
    if (out.length === 2) out.push(b[0] + 0.01, b[1]);
    return out;
  }
  function trace(s, k) {
    const b = s.bez, n = count(s);
    k.moveTo(b[0], b[1]);
    if (n === 1) { k.lineTo(b[0] + 0.01, b[1]); return; }
    for (let i = 0; i < segCount(n, s.closed); i++) {
      const P = seg(b, n, i);
      if (k.bezierCurveTo) k.bezierCurveTo(P[2], P[3], P[4], P[5], P[6], P[7]);
      else for (let j = 1; j <= 16; j++) { const q = at(P, j / 16); k.lineTo(q[0], q[1]); }
    }
    if (s.closed) k.closePath();
  }

  /* Give s this path: nodes, corners, and the points that follow from them. */
  function set(s, bez, brk, closed) {
    s.bez = bez; s.brk = brk;
    if (closed !== undefined) s.closed = !!closed;
    s.points = flatten(bez, s.closed);
    s.smooth = false;
    delete s.press;
    delete s._path; delete s._opath; delete s._b; delete s._fb;
    return s;
  }
  /* Just the points again, after the nodes were changed in place. */
  function refresh(s) { s.points = flatten(s.bez, s.closed); delete s._path; delete s._opath; delete s._b; delete s._fb; }

  /* ---- Fitting (Schneider's algorithm) -----------------------------------------
     Cubic segments through a list of [x, y] points, each within `err` of them. */
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const mul = (a, k) => [a[0] * k, a[1] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const unit = (a) => { const l = hyp(a[0], a[1]); return l > 1e-12 ? [a[0] / l, a[1] / l] : [0, 0]; };
  const bz = (B, t) => { const u = 1 - t; return add(add(mul(B[0], u * u * u), mul(B[1], 3 * u * u * t)), add(mul(B[2], 3 * u * t * t), mul(B[3], t * t * t))); };
  const bz1 = (B, t) => { const u = 1 - t; return add(add(mul(sub(B[1], B[0]), 3 * u * u), mul(sub(B[2], B[1]), 6 * u * t)), mul(sub(B[3], B[2]), 3 * t * t)); };
  const bz2 = (B, t) => add(mul(add(sub(B[2], mul(B[1], 2)), B[0]), 6 * (1 - t)), mul(add(sub(B[3], mul(B[2], 2)), B[1]), 6 * t));

  function chordParams(P, a, b) {
    const u = [0];
    for (let i = a + 1; i <= b; i++) u.push(u[u.length - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = u[u.length - 1] || 1;
    return u.map((v) => v / L);
  }
  function generate(P, a, b, u, t1, t2) {
    const p0 = P[a], p3 = P[b];
    let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0;
    for (let i = 0; i < u.length; i++) {
      const t = u[i], s = 1 - t, b0 = s * s * s, b1 = 3 * s * s * t, b2 = 3 * s * t * t, b3 = t * t * t;
      const A1 = mul(t1, b1), A2 = mul(t2, b2);
      c00 += dot(A1, A1); c01 += dot(A1, A2); c11 += dot(A2, A2);
      const tmp = sub(P[a + i], add(mul(p0, b0 + b1), mul(p3, b2 + b3)));
      x0 += dot(A1, tmp); x1 += dot(A2, tmp);
    }
    const det = c00 * c11 - c01 * c01, segLen = hyp(p3[0] - p0[0], p3[1] - p0[1]);
    let al = 0, ar = 0;
    if (Math.abs(det) > 1e-12) { al = (x0 * c11 - x1 * c01) / det; ar = (c00 * x1 - c01 * x0) / det; }
    const eps = 1e-6 * segLen;
    if (!(al > eps && ar > eps) || al > segLen * 3 || ar > segLen * 3) al = ar = segLen / 3;   // a poor fit: the plain chord-third handles
    return [p0, add(p0, mul(t1, al)), add(p3, mul(t2, ar)), p3];
  }
  function maxError(P, a, b, B, u) {
    let md = 0, mi = ((a + b) / 2) | 0;
    for (let i = a + 1; i < b; i++) {
      const q = bz(B, u[i - a]), d = (q[0] - P[i][0]) ** 2 + (q[1] - P[i][1]) ** 2;
      if (d >= md) { md = d; mi = i; }
    }
    return [md, mi];
  }
  function reparam(P, a, b, u, B) {
    return u.map((t, i) => {
      const p = P[a + i], d = sub(bz(B, t), p), q1 = bz1(B, t), q2 = bz2(B, t);
      const den = dot(q1, q1) + dot(d, q2);
      const r = Math.abs(den) < 1e-12 ? t : t - dot(d, q1) / den;
      return r < 0 ? 0 : r > 1 ? 1 : r;
    });
  }
  function fitSpan(P, a, b, t1, t2, err, out) {
    if (b - a === 1) {
      const d = hyp(P[b][0] - P[a][0], P[b][1] - P[a][1]) / 3;
      out.push([P[a], add(P[a], mul(t1, d)), add(P[b], mul(t2, d)), P[b]]);
      return;
    }
    let u = chordParams(P, a, b), B = generate(P, a, b, u, t1, t2), [e, split] = maxError(P, a, b, B, u);
    const e2 = err * err;
    if (e < e2) { out.push(B); return; }
    if (e < e2 * 16) {
      for (let k = 0; k < 6; k++) {
        u = reparam(P, a, b, u, B); B = generate(P, a, b, u, t1, t2); [e, split] = maxError(P, a, b, B, u);
        if (e < e2) { out.push(B); return; }
      }
    }
    split = Math.max(a + 1, Math.min(b - 1, split));
    let tc = unit(sub(P[split - 1], P[split + 1]));
    if (!tc[0] && !tc[1]) tc = unit([-(P[split][1] - P[a][1]), P[split][0] - P[a][0]]);
    fitSpan(P, a, split, t1, tc, err, out);
    fitSpan(P, split, b, mul(tc, -1), t2, err, out);
  }
  /* Tangent at the start of P[a..] heading forward, looking a little way along so jitter doesn't steer it. */
  function tangentFrom(P, i, dir, reach) {
    let j = i + dir, d = 0;
    while (j > 0 && j < P.length - 1 && d < reach) { d = hyp(P[j][0] - P[i][0], P[j][1] - P[i][1]); if (d >= reach) break; j += dir; }
    j = Math.max(0, Math.min(P.length - 1, j));
    return unit(sub(P[j], P[i]));
  }

  /* Points evenly spaced along a flat polyline. */
  function even(flat, step, closed) {
    const P = [];
    for (let i = 0; i < flat.length; i += 2) { const x = flat[i], y = flat[i + 1], l = P[P.length - 1]; if (!l || l[0] !== x || l[1] !== y) P.push([x, y]); }
    if (closed && P.length > 2) P.push([P[0][0], P[0][1]]);
    if (P.length < 2) return P;
    const out = [P[0]];
    let acc = 0;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], L = hyp(b[0] - a[0], b[1] - a[1]);
      let t = step - acc;
      while (t <= L) { out.push([a[0] + (b[0] - a[0]) * (t / L), a[1] + (b[1] - a[1]) * (t / L)]); t += step; }
      acc = L - (t - step);
    }
    const last = P[P.length - 1], ol = out[out.length - 1];
    if (hyp(last[0] - ol[0], last[1] - ol[1]) > step * 0.35) out.push(last); else out[out.length - 1] = last;
    return out;
  }
  /* Where the line turns sharply: indices of corners in P (evenly spaced points). */
  function corners(P, win, closed) {
    const n = P.length, out = [], ang = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      if (!closed && (i < win || i >= n - win)) continue;
      const a = P[(i - win + n) % n], c = P[(i + win) % n], p = P[i];
      const v1 = unit(sub(p, a)), v2 = unit(sub(c, p));
      ang[i] = Math.acos(Math.max(-1, Math.min(1, dot(v1, v2))));
    }
    for (let i = 0; i < n; i++) {
      if (ang[i] < 1.05) continue;                         // turning by over 60°
      let peak = true;
      for (let k = 1; k <= win && peak; k++) { if (ang[(i + k) % n] > ang[i] || ang[(i - k + n) % n] > ang[i]) peak = false; }
      if (peak && (!out.length || i - out[out.length - 1] > win)) out.push(i);
    }
    return out;
  }

  /* Fit a vector path to a flat polyline. { bez, brk } */
  function fit(flat, closed, width) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < flat.length; i += 2) { x0 = Math.min(x0, flat[i]); x1 = Math.max(x1, flat[i]); y0 = Math.min(y0, flat[i + 1]); y1 = Math.max(y1, flat[i + 1]); }
    const diag = hyp(x1 - x0, y1 - y0) || 1;
    const step = Math.max(diag / 160, 0.25);
    let P = even(flat, step, closed);
    if (P.length < 2) {
      const x = flat[0] || 0, y = flat[1] || 0;
      return { bez: [x, y, x, y, x, y], brk: [0] };
    }
    if (closed) P.pop();                                   // the ring, without the repeated first point
    const err = Math.max(diag * 0.012, (width || 1) * 0.3);
    const win = Math.max(2, Math.round(diag * 0.04 / step));
    let C = corners(P, win, closed);
    // A closed path starts at a corner if it has one, so the seam is a true corner too.
    if (closed) {
      const s0 = C.length ? C[0] : 0;
      P = P.slice(s0).concat(P.slice(0, s0), [P[s0]]);
      C = C.map((c) => (c - s0 + P.length - 1) % (P.length - 1));
      if (!C.length || C[0] !== 0) C.unshift(0);
      C.push(P.length - 1);
    } else C = [0].concat(C, [P.length - 1]);
    C = [...new Set(C)].sort((a, b) => a - b);
    const reach = Math.max(step * 3, diag * 0.02), segs = [], cornerAt = new Set();
    for (let k = 0; k < C.length - 1; k++) {
      const a = C[k], b = C[k + 1];
      if (b - a < 1) continue;
      let t1, t2;
      if (closed && C.length === 2) {                      // no corners at all: the seam is smooth
        const n = P.length - 1, tc = unit(sub(P[1], P[n - 1]));
        t1 = tc; t2 = mul(tc, -1);
      } else { t1 = tangentFrom(P, a, 1, reach); t2 = tangentFrom(P, b, -1, reach); }
      const before = segs.length;
      fitSpan(P, a, b, t1, t2, err, segs);
      if (k > 0 || (closed && C.length > 2)) cornerAt.add(before);
    }
    // Nodes: the start of each segment (plus the end of the last one when open).
    const bez = [], brk = [];
    for (let i = 0; i < segs.length; i++) {
      const S = segs[i], prev = segs[i - 1] || (closed ? segs[segs.length - 1] : null);
      const inH = prev ? prev[2] : S[0];
      bez.push(S[0][0], S[0][1], inH[0], inH[1], S[1][0], S[1][1]);
      brk.push(cornerAt.has(i) ? 1 : 0);
    }
    if (!closed) { const L = segs[segs.length - 1]; bez.push(L[3][0], L[3][1], L[2][0], L[2][1], L[3][0], L[3][1]); brk.push(0); }
    return { bez, brk };
  }

  /* ---- From a line as drawn ---------------------------------------------------- */
  /* Its centre line as a dense polyline (the curve it is drawn as, not just its points). */
  function drawn(s) {
    const pts = [];
    let cx = 0, cy = 0;
    WB.trace({ ...s, bez: undefined, erase: undefined }, {
      moveTo(x, y) { pts.push(x, y); cx = x; cy = y; },
      lineTo(x, y) { pts.push(x, y); cx = x; cy = y; },
      quadraticCurveTo(a, b, x, y) { for (let i = 1; i <= 6; i++) { const t = i / 6, u = 1 - t; pts.push(u * u * cx + 2 * u * t * a + t * t * x, u * u * cy + 2 * u * t * b + t * t * y); } cx = x; cy = y; },
      bezierCurveTo() {}, closePath() {},
    });
    return pts;
  }
  /* A polygon or polyline: a node at each corner, straight sides with their handles a third of the way along. */
  function polygon(p, closed) {
    const n = p.length >> 1, bez = [], brk = [];
    for (let i = 0; i < n; i++) {
      const x = p[2 * i], y = p[2 * i + 1];
      const pi = closed ? (i - 1 + n) % n : i - 1, ni = closed ? (i + 1) % n : i + 1;
      const ix = pi >= 0 ? x + (p[2 * pi] - x) / 3 : x, iy = pi >= 0 ? y + (p[2 * pi + 1] - y) / 3 : y;
      const ox = ni < n ? x + (p[2 * ni] - x) / 3 : x, oy = ni < n ? y + (p[2 * ni + 1] - y) / 3 : y;
      bez.push(x, y, ix, iy, ox, oy);
      // A corner, unless the line runs straight through (then the handles stay in line).
      const a = unit([x - ix, y - iy]), b = unit([ox - x, oy - y]);
      brk.push(pi >= 0 && ni < n && dot(a, b) < 0.9999 ? 1 : 0);
    }
    return { bez, brk };
  }
  /* An ellipse drawn as n points evenly round it (as the shape snapper and the built-ins make them): four nodes on its axes. */
  function ellipse(p) {
    const n = p.length >> 1;
    if (n < 8 || n % 4) return null;
    const P = (i) => [p[2 * i], p[2 * i + 1]];
    const C = mul(add(P(0), P(n / 2)), 0.5), A = sub(P(0), C), B = sub(P(n / 4), C);
    // Only if the points really are on that ellipse.
    for (let i = 0; i < n; i += Math.max(1, n >> 4)) {
      const t = (i / n) * 2 * Math.PI, q = add(C, add(mul(A, Math.cos(t)), mul(B, Math.sin(t))));
      if (hyp(q[0] - p[2 * i], q[1] - p[2 * i + 1]) > 0.02 * (hyp(A[0], A[1]) + hyp(B[0], B[1]))) return null;
    }
    const bez = [], brk = [];
    for (let k = 0; k < 4; k++) {
      const t = (k * Math.PI) / 2, pos = add(C, add(mul(A, Math.cos(t)), mul(B, Math.sin(t))));
      const T = add(mul(A, -Math.sin(t) * K), mul(B, Math.cos(t) * K));
      bez.push(pos[0], pos[1], pos[0] - T[0], pos[1] - T[1], pos[0] + T[0], pos[1] + T[1]);
      brk.push(0);
    }
    return { bez, brk };
  }
  /* The vector path for a line: exact for snapped shapes, fitted for anything drawn by hand. */
  function fromStroke(s) {
    if (s.bez) return { bez: s.bez.slice(), brk: (s.brk || []).slice() };
    const p = s.points;
    if (!p || p.length < 2) return null;
    if (s.shape && !s.smooth) return polygon(p, !!s.closed);
    if ((s.shape === 'circle' || s.shape === 'ellipse') && s.closed) { const e = ellipse(p); if (e) return e; }
    return fit(drawn(s), !!s.closed, s.width);
  }

  /* ---- Nodes ----------------------------------------------------------------------- */
  /* The nearest point on the path to (x, y): { k (segment), t, x, y, d }. */
  function nearest(s, x, y) {
    const b = s.bez, n = count(s);
    let best = null;
    for (let k = 0; k < segCount(n, s.closed); k++) {
      const P = seg(b, n, k), m = 40;
      let bt = 0, bd = Infinity;
      for (let j = 0; j <= m; j++) { const q = at(P, j / m), d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; bt = j / m; } }
      let lo = Math.max(0, bt - 1 / m), hi = Math.min(1, bt + 1 / m);
      for (let it = 0; it < 24; it++) {
        const a = lo + (hi - lo) / 3, c = hi - (hi - lo) / 3, qa = at(P, a), qc = at(P, c);
        if ((qa[0] - x) ** 2 + (qa[1] - y) ** 2 < (qc[0] - x) ** 2 + (qc[1] - y) ** 2) hi = c; else lo = a;
      }
      const t = (lo + hi) / 2, q = at(P, t), d = hyp(q[0] - x, q[1] - y);
      if (!best || d < best.d) best = { k, t, x: q[0], y: q[1], d };
    }
    return best;
  }
  /* A new node on segment k at t, leaving the path exactly as it was. Returns the new node's index. */
  function insert(s, k, t) {
    const b = s.bez.slice(), n = count(s), P = seg(b, n, k), { left, right } = splitAt(P, t), j = (k + 1) % n;
    b[6 * k + 4] = left[2]; b[6 * k + 5] = left[3];
    b[6 * j + 2] = right[4]; b[6 * j + 3] = right[5];
    const node = [left[6], left[7], left[4], left[5], right[2], right[3]];
    const at6 = 6 * (k + 1);
    b.splice(at6, 0, ...node);
    const brk = (s.brk || new Array(n).fill(0)).slice();
    brk.splice(k + 1, 0, 0);
    return { bez: b, brk, index: k + 1 };
  }
  /* Take node i away. The two segments that met there become one, fitted to keep the path's
     shape as well as one cubic can (the neighbours keep their handles' directions). */
  function remove(s, i) {
    const b = s.bez, n = count(s), closed = !!s.closed;
    if (n <= 2) return null;
    const brk = (s.brk || new Array(n).fill(0)).slice();
    if (!closed && (i === 0 || i === n - 1)) {
      const out = b.slice();
      out.splice(6 * i, 6); brk.splice(i, 1);
      const e = i === 0 ? 0 : n - 2;                      // the new end has no outer handle
      if (i === 0) { out[2] = out[0]; out[3] = out[1]; } else { out[6 * e + 4] = out[6 * e]; out[6 * e + 5] = out[6 * e + 1]; }
      brk[e] = 0;
      return { bez: out, brk };
    }
    const p = (i - 1 + n) % n, q = (i + 1) % n;
    const S1 = seg(b, n, p), S2 = seg(b, n, i), pts = [];
    for (let j = 0; j <= 24; j++) pts.push(at(S1, j / 24));
    for (let j = 1; j <= 24; j++) pts.push(at(S2, j / 24));
    let t1 = unit([S1[2] - S1[0], S1[3] - S1[1]]), t2 = unit([S2[4] - S2[6], S2[5] - S2[7]]);
    if (!t1[0] && !t1[1]) t1 = unit(sub(pts[1], pts[0]));
    if (!t2[0] && !t2[1]) t2 = unit(sub(pts[pts.length - 2], pts[pts.length - 1]));
    let u = chordParams(pts, 0, pts.length - 1), B = generate(pts, 0, pts.length - 1, u, t1, t2);
    for (let k = 0; k < 8; k++) { u = reparam(pts, 0, pts.length - 1, u, B); B = generate(pts, 0, pts.length - 1, u, t1, t2); }
    const out = b.slice();
    out[6 * p + 4] = B[1][0]; out[6 * p + 5] = B[1][1];
    out[6 * q + 2] = B[2][0]; out[6 * q + 3] = B[2][1];
    out.splice(6 * i, 6); brk.splice(i, 1);
    return { bez: out, brk };
  }

  /* ---- Erasing ---------------------------------------------------------------------
     An eraser cuts a vector line instead of hiding part of it: what it passed over is gone, and
     what is left is one or more vector lines that can still be edited. Returns the pieces as
     [{ bez, brk }] (open paths), [] when nothing is left, or null when the eraser missed it.
     A point on the centre line counts as erased when it lies under the eraser widened by a
     quarter of the line's width, so the round ends of what is left stop near the eraser's edge. */
  function cut(s, erasers) {
    const n = count(s), closed = !!s.closed, segs = segCount(n, closed), b = s.bez;
    if (!segs) return null;
    const test = { erase: erasers }, grow = -(s.width || 0) / 2;
    const gone = (k, t) => { const q = at(seg(b, n, k), t); return WB.covered(test, q[0], q[1], grow); };
    // Sample every segment; u = k + t runs along the whole path.
    const M = 48, samples = [];
    for (let k = 0; k < segs; k++) for (let j = 0; j < M; j++) samples.push({ u: k + j / M, g: gone(k, j / M) });
    if (!closed) samples.push({ u: segs, g: gone(segs - 1, 1) });
    if (!samples.some((x) => x.g)) return null;
    if (samples.every((x) => x.g)) return [];
    const total = segs;
    const isGone = (u) => {
      u = closed ? ((u % total) + total) % total : Math.max(0, Math.min(total, u));
      let k = Math.floor(u); if (k >= segs) k = segs - 1;
      return gone(k, u - k);
    };
    const edge = (u0, u1) => {                            // u0 kept, u1 erased (or the other way): the boundary between
      const g0 = isGone(u0);
      for (let it = 0; it < 14; it++) { const m = (u0 + u1) / 2; if (isGone(m) === g0) u0 = m; else u1 = m; }
      return (u0 + u1) / 2;
    };
    // Runs that are kept, as [u0, u1].
    const runs = [], L = samples.length;
    let start = null;
    for (let i = 0; i < L; i++) {
      const c = samples[i], p = samples[i - 1];
      if (!c.g && start === null) start = i === 0 ? c.u : edge(c.u, p.u);
      if (c.g && start !== null) { runs.push([start, edge(p.u, c.u)]); start = null; }
    }
    if (start !== null) {
      if (!closed) runs.push([start, total]);
      else if (runs.length && runs[0][0] === 0) runs[0][0] = start - total;      // across the seam: one piece
      else runs.push([start, edge(samples[L - 1].u, total)]);
    }
    const pieces = [];
    for (const [u0, u1] of runs) {
      if (u1 - u0 < 1e-6) continue;
      const parts = [];
      let u = u0;
      while (u < u1 - 1e-9) {
        const kk = Math.floor(u + 1e-9), k = ((kk % total) + total) % total, t0 = u - kk, t1 = Math.min(1, u1 - kk);
        parts.push({ k, P: part(seg(b, n, k), t0, t1), whole: t1 >= 1 - 1e-9 });
        u = kk + t1;
        if (t1 >= 1 - 1e-9) u = kk + 1;
      }
      if (!parts.length) continue;
      let len = 0;
      for (const p of parts) len += ctrlLen(p.P);
      if (len < (s.width || 1) * 0.6) continue;            // a speck: gone too
      const bez = [], brk = [];
      parts.forEach((p, j) => {
        const inH = j ? parts[j - 1].P : null;
        bez.push(p.P[0], p.P[1], inH ? inH[4] : p.P[0], inH ? inH[5] : p.P[1], p.P[2], p.P[3]);
        brk.push(j && s.brk ? s.brk[p.k] || 0 : 0);
      });
      const l = parts[parts.length - 1].P;
      bez.push(l[6], l[7], l[4], l[5], l[6], l[7]); brk.push(0);
      pieces.push({ bez, brk });
    }
    return pieces;
  }

  WB.vec = { count, nodeOf, seg, at, set, refresh, flatten, trace, fit, fromStroke, nearest, insert, remove, cut, segCount: (s) => segCount(count(s), !!s.closed) };
})();
