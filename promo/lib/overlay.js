/* Promo overlay, injected into the app while a demo is recorded (promo/video1/record.py).
   window.PROMO.caption(n, text)  a step caption at the top (n: its number, or '' for none)
   window.PROMO.tap(x, y)         a soft ripple where a finger taps (no cursor is ever shown)
   window.PROMO.endCard(url)      the closing card: doodles drawing themselves, the logo and name, a rounded QR code
   Design shared with the channel banner (promo/youtube-banner.html): the dark board, dot grid, the
   app's blue logo and palette, Segoe UI for type and Segoe Print for handwriting. */
(function () {
  const css = `
  #promo-cap { position: fixed; left: 50%; top: calc(var(--top) + 58px); z-index: 90; transform: translate(-50%, -8px) scale(0.92); opacity: 0;
    display: flex; align-items: center; gap: 10px; padding: 8px 16px 8px 8px; border-radius: 999px; white-space: nowrap;
    background: rgba(28, 28, 30, 0.88); -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px);
    box-shadow: 0 10px 30px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.10);
    font: 700 19px/1.1 "Segoe UI Variable Display", "Segoe UI", sans-serif; color: #fff; letter-spacing: -0.2px;
    transition: transform 320ms cubic-bezier(.2,.9,.25,1.25), opacity 200ms ease; pointer-events: none; }
  #promo-cap.on { transform: translate(-50%, 0) scale(1); opacity: 1; }
  #promo-cap b { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: #1a6bff; font-size: 16px; }
  #promo-cap b:empty { display: none; }
  #promo-cap small { font-weight: 500; color: #a1a1a6; font-size: 15px; margin-left: 2px; }
  .promo-tap { position: fixed; z-index: 95; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%; pointer-events: none;
    background: radial-gradient(circle, rgba(255,255,255,0.38) 0 34%, rgba(255,255,255,0.14) 35% 100%);
    animation: promo-tap 520ms cubic-bezier(.2,.7,.3,1) forwards; }
  @keyframes promo-tap { 0% { transform: scale(0.35); opacity: 0.95; } 100% { transform: scale(1.35); opacity: 0; } }

  #promo-end { position: fixed; inset: 0; z-index: 100; opacity: 0; transition: opacity 380ms ease; pointer-events: none;
    background-color: #1c1c1e; background-image: radial-gradient(circle, rgba(255,255,255,0.13) 1.1px, transparent 1.6px); background-size: 20px 20px; }
  #promo-end.on { opacity: 1; }
  #promo-end .glow { position: absolute; left: 50%; top: 46%; width: 560px; height: 560px; margin: -280px 0 0 -280px; border-radius: 50%;
    background: radial-gradient(circle, rgba(26,107,255,0.28), rgba(26,107,255,0) 65%); }
  #promo-end svg.doodles { position: absolute; inset: 0; width: 100%; height: 100%; }
  #promo-end .ink { fill: none; stroke-linecap: round; stroke-linejoin: round; }
  #promo-end .draw { stroke-dasharray: var(--len); stroke-dashoffset: var(--len); }
  #promo-end.on .draw { animation: promo-draw 900ms cubic-bezier(.45,.1,.25,1) forwards; animation-delay: var(--d, 0ms); }
  @keyframes promo-draw { to { stroke-dashoffset: 0; } }
  #promo-end .center { position: absolute; left: 0; right: 0; top: calc(var(--top) + 46px); display: flex; flex-direction: column; align-items: center; text-align: center; }
  #promo-end .logo { width: 84px; height: 84px; filter: drop-shadow(0 10px 18px rgba(0,0,0,0.5)); transform: scale(0.6); opacity: 0;
    transition: transform 520ms cubic-bezier(.2,.9,.25,1.3) 120ms, opacity 240ms ease 120ms; }
  #promo-end.on .logo { transform: none; opacity: 1; }
  #promo-end h1 { margin: 12px 0 0; font: 700 50px/1 "Segoe UI Variable Display", "Segoe UI", sans-serif; letter-spacing: -1.6px; color: #fff; }
  #promo-end p { margin: 10px 0 0; font: 500 17px/1.35 "Segoe UI Variable Text", "Segoe UI", sans-serif; color: #a1a1a6; }
  #promo-end .qr { margin-top: 20px; width: 220px; height: 220px; padding: 26px;   /* padding: the QR quiet zone, about 4.5 modules */ box-sizing: border-box; border-radius: 30px; background: #fff;
    box-shadow: 0 16px 40px rgba(0,0,0,0.5); transform: translateY(18px) scale(0.92); opacity: 0;
    transition: transform 560ms cubic-bezier(.2,.9,.25,1.2) 380ms, opacity 300ms ease 380ms; }
  #promo-end.on .qr { transform: none; opacity: 1; }
  #promo-end .qr svg { display: block; width: 100%; height: 100%; }
  #promo-end .scan { margin-top: 14px; font: 700 19px/1.2 "Segoe UI Variable Display", "Segoe UI", sans-serif; color: #fff; }
  #promo-end .url { margin-top: 4px; font: 600 15px/1.2 "Segoe UI Variable Text", "Segoe UI", sans-serif; color: #0a84ff; }
  #promo-end .scan, #promo-end .url { opacity: 0; transition: opacity 300ms ease 700ms; }
  #promo-end.on .scan, #promo-end.on .url { opacity: 1; }
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const cap = document.createElement('div'); cap.id = 'promo-cap'; cap.innerHTML = '<b></b><span></span>';
  document.body.appendChild(cap);
  let capTimer = 0;
  function caption(n, text, sub) {
    clearTimeout(capTimer);
    const show = () => {
      cap.querySelector('b').textContent = n === '' || n == null ? '' : String(n);
      cap.querySelector('span').innerHTML = text + (sub ? ' <small>' + sub + '</small>' : '');
      cap.classList.add('on');
    };
    if (cap.classList.contains('on')) { cap.classList.remove('on'); capTimer = setTimeout(show, 170); } else show();
  }
  const hideCaption = () => cap.classList.remove('on');
  function tap(x, y) {
    const d = document.createElement('div'); d.className = 'promo-tap';
    d.style.left = x + 'px'; d.style.top = y + 'px';
    document.body.appendChild(d); setTimeout(() => d.remove(), 600);
  }

  /* A QR code with round dots and rounded eyes, dark on white. */
  function qrSvg(text) {
    const q = window.WB.qr(text), n = q.size, ink = '#1c1c1e', parts = [];
    const eye = (x, y) => x < 7 && y < 7 || x >= n - 7 && y < 7 || x < 7 && y >= n - 7;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!eye(x, y) && q.dark(x, y)) parts.push(`<circle cx="${x + 0.5}" cy="${y + 0.5}" r="0.43"/>`);
    for (const [ex, ey] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      // Rounded eyes; checked to read with ZXing (the engine behind many phone scanners) by video1/endcard_check.py.
      parts.push(`<rect x="${ex}" y="${ey}" width="7" height="7" rx="2.2"/>`);
      parts.push(`<rect x="${ex + 1}" y="${ey + 1}" width="5" height="5" rx="1.3" fill="#fff"/>`);
      parts.push(`<rect x="${ex + 2}" y="${ey + 2}" width="3" height="3" rx="1.05"/>`);
    }
    return `<svg viewBox="-0.2 -0.2 ${n + 0.4} ${n + 0.4}" xmlns="http://www.w3.org/2000/svg" fill="${ink}">${parts.join('')}</svg>`;
  }
  const LOGO = `<svg class="logo" viewBox="0 0 512 512"><defs><pattern id="pl" width="64" height="64" patternUnits="userSpaceOnUse"><circle cx="32" cy="32" r="4" fill="#fff" fill-opacity="0.16"/></pattern></defs>
    <rect width="512" height="512" rx="114" fill="#1a6bff"/><rect width="512" height="512" rx="114" fill="url(#pl)"/>
    <path d="M118 190 C136 290 156 352 184 352 C214 352 230 246 256 246 C282 246 298 352 328 352 C356 352 376 290 394 190" fill="none" stroke="#fff" stroke-width="46" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="394" cy="190" r="32" fill="#ff9500"/></svg>`;
  function endCard(url, title, sub, scan) {
    const W = innerWidth, H = innerHeight;
    const el = document.createElement('div'); el.id = 'promo-end';
    // Doodles round the edges, as on the banner, drawing themselves in turn.
    const d = (path, color, w, delay, extra) => `<path class="ink draw" pathLength="1000" style="--len:1000;--d:${delay}ms" d="${path}" stroke="${color}" stroke-width="${w}" ${extra || ''}/>`;
    const doodles = `<svg class="doodles" viewBox="0 0 ${W} ${H}">
      ${d(`M26 ${H * 0.55} a30 30 0 1 0 60 0 a30 30 0 1 0 -60 0`, '#ff9500', 5, 200)}
      ${d(`M${W - 92} 120 l9 19 21 3 -15 15 4 21 -19 -10 -19 10 4 -21 -15 -15 21 -3 z`, '#ffcc00', 4, 350)}
      ${d(`M34 160 C 52 120, 70 120, 80 140 C 90 160, 96 190, 108 200 C 120 210, 134 196, 140 176`, '#0a84ff', 4.5, 500)}
      ${d(`M${W - 110} ${H * 0.66} l34 -56 34 56 z`, '#34c759', 4.5, 650)}
      ${d(`M60 ${H * 0.86} C 100 ${H * 0.83}, 140 ${H * 0.89}, 190 ${H * 0.85} l-10 -6 m10 6 l-7 9`, '#ff3b30', 4.5, 800)}
      ${d(`M${W - 150} ${H * 0.85} C ${W - 120} ${H * 0.82}, ${W - 90} ${H * 0.88}, ${W - 60} ${H * 0.84}`, '#af52de', 4.5, 950, 'stroke-dasharray="1 14"')}
    </svg>`;
    el.innerHTML = `<div class="glow"></div>${doodles}<div class="center">${LOGO}<h1>${title}</h1><p>${sub}</p>
      <div class="qr">${qrSvg(url)}</div><div class="scan">${scan}</div><div class="url">${url.replace(/^https:\/\//, '').replace(/\/$/, '')}</div></div>`;
    document.body.appendChild(el);
    // the dotted one keeps its dots once drawn
    el.querySelectorAll('path[stroke-dasharray="1 14"]').forEach((p) => { p.classList.remove('draw'); p.style.opacity = '0'; p.style.transition = 'opacity 400ms ease 950ms'; });
    requestAnimationFrame(() => requestAnimationFrame(() => { el.classList.add('on'); el.querySelectorAll('path[stroke-dasharray="1 14"]').forEach((p) => (p.style.opacity = '1')); }));
  }
  window.PROMO = { caption, hideCaption, tap, endCard, qrSvg };
})();
