/* Promo overlay, injected into the app while a demo is recorded (promo/video1/record.py).
   window.PROMO.caption(n, text)  a step caption at the top (n: its number, or '' for none)
   window.PROMO.tap(x, y)         a soft ripple where a finger taps (no cursor is ever shown)
   window.PROMO.endCard(url)      the closing card: doodles drawing themselves, the logo and name, a rounded QR code
   window.PROMO.intro(k, t, m)    the opening card, in the end card's style: on screen at once (call before recording starts)
   window.PROMO.introPlay()       ...then its doodles draw themselves and the logo, kicker and title come in, calmly
   window.PROMO.introHide()       ...and it fades away to the board
   window.PROMO.captionLow(on)    the caption sits lower, under the app's selection bar (which takes its usual place)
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
  #promo-cap.low { top: calc(var(--top) + 122px); }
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

  /* The opening card: the end card's board, glow and doodles; the logo, the kicker, the title and its highlighted line. */
  #promo-intro { position: fixed; inset: 0; z-index: 100; pointer-events: none; transition: opacity 650ms ease;
    background-color: #1c1c1e; background-image: radial-gradient(circle, rgba(255,255,255,0.13) 1.1px, transparent 1.6px); background-size: 20px 20px; }
  #promo-intro.gone { opacity: 0; }
  #promo-intro .glow { position: absolute; left: 50%; top: 42%; width: 560px; height: 560px; margin: -280px 0 0 -280px; border-radius: 50%;
    background: radial-gradient(circle, rgba(26,107,255,0.26), rgba(26,107,255,0) 65%); opacity: 0; transition: opacity 1200ms ease; }
  #promo-intro.on .glow { opacity: 1; }
  #promo-intro svg.doodles { position: absolute; inset: 0; width: 100%; height: 100%; }
  #promo-intro .ink { fill: none; stroke-linecap: round; stroke-linejoin: round; }
  #promo-intro .draw { stroke-dasharray: var(--len); stroke-dashoffset: var(--len); }
  #promo-intro.on .draw { animation: promo-draw 1300ms cubic-bezier(.45,.1,.25,1) forwards; animation-delay: var(--d, 0ms); }
  #promo-intro .center { position: absolute; left: 0; right: 0; top: calc(var(--top) + 118px); display: flex; flex-direction: column; align-items: center; text-align: center; }
  #promo-intro .logo { width: 76px; height: 76px; filter: drop-shadow(0 10px 18px rgba(0,0,0,0.5)); transform: scale(0.7); opacity: 0;
    transition: transform 800ms cubic-bezier(.2,.9,.25,1.15) 250ms, opacity 500ms ease 250ms; }
  #promo-intro .kicker { margin-top: 22px; display: inline-flex; align-items: center; gap: 8px; padding: 7px 15px 7px 8px; border-radius: 999px; background: #1a6bff;
    font: 700 16px/1 "Segoe UI Variable Display", "Segoe UI", sans-serif; color: #fff; letter-spacing: 0.8px; text-transform: uppercase; box-shadow: 0 8px 20px rgba(26,107,255,0.35);
    opacity: 0; transform: translateY(10px); transition: transform 700ms cubic-bezier(.2,.8,.25,1) 650ms, opacity 500ms ease 650ms; }
  #promo-intro .kicker i { width: 22px; height: 22px; border-radius: 50%; background: #fff; display: grid; place-items: center; }
  #promo-intro .kicker i svg { width: 14px; height: 14px; fill: none; stroke: #1a6bff; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
  #promo-intro h1 { margin: 18px 0 0; font: 800 52px/1.02 "Segoe UI Variable Display", "Segoe UI", sans-serif; letter-spacing: -1.8px; color: #fff;
    opacity: 0; transform: translateY(12px); transition: transform 800ms cubic-bezier(.2,.8,.25,1) 950ms, opacity 600ms ease 950ms; }
  #promo-intro .mark { position: relative; display: inline-block; margin-top: 8px; font: 800 50px/1.06 "Segoe UI Variable Display", "Segoe UI", sans-serif; letter-spacing: -1.6px; color: #fff;
    opacity: 0; transition: opacity 600ms ease 1250ms; }
  #promo-intro .mark svg { position: absolute; left: -16px; top: 24%; width: calc(100% + 32px); height: 74%; z-index: -1; overflow: visible; }
  #promo-intro .mark path { stroke-dasharray: 1000; stroke-dashoffset: 1000; }
  #promo-intro.on .mark path { animation: promo-draw 800ms cubic-bezier(.45,.1,.25,1) 1500ms forwards; }
  #promo-intro.on .logo, #promo-intro.on .kicker, #promo-intro.on h1 { transform: none; opacity: 1; }
  #promo-intro.on .mark { opacity: 1; }
  /* A file the app just saved (an export, a backup): what landed in Downloads, with a picture of it. */
  #promo-file { position: fixed; left: 50%; bottom: calc(var(--bottom) + 84px); z-index: 96; width: 300px; transform: translate(-50%, 24px) scale(0.94); opacity: 0;
    display: flex; align-items: center; gap: 12px; padding: 10px 14px 10px 10px; border-radius: 22px; pointer-events: none;
    background: rgba(44, 44, 46, 0.96); box-shadow: 0 18px 40px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.10);
    transition: transform 380ms cubic-bezier(.2,.9,.25,1.2), opacity 220ms ease; font-family: "Segoe UI Variable Text", "Segoe UI", sans-serif; }
  #promo-file.on { transform: translate(-50%, 0) scale(1); opacity: 1; }
  #promo-file .thumb { width: 72px; height: 72px; border-radius: 12px; flex: none; display: grid; place-items: center; overflow: hidden;
    background: repeating-conic-gradient(#3a3a3c 0 25%, #2c2c2e 0 50%) 0 0 / 12px 12px; }
  #promo-file .thumb img { max-width: 100%; max-height: 100%; display: block; }
  #promo-file .thumb b { font: 800 15px/1 "Segoe UI Variable Display", "Segoe UI", sans-serif; color: #fff; background: #1a6bff; padding: 6px 8px; border-radius: 8px; }
  #promo-file .t { min-width: 0; }
  #promo-file .n { font: 700 16px/1.2 "Segoe UI Variable Display", "Segoe UI", sans-serif; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #promo-file .s { margin-top: 3px; font-size: 13px; color: #a1a1a6; }
  #promo-file .s i { font-style: normal; color: #34c759; }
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
  /* The opening card: put up before recording starts, so the video opens on it; introPlay() then brings
     everything in, slowly, and introHide() fades it away to the board. */
  function intro(kicker, title, mark) {
    const W = innerWidth, H = innerHeight, el = document.createElement('div'); el.id = 'promo-intro';
    const d = (path, color, w, delay, extra) => `<path class="ink draw" pathLength="1000" style="--len:1000;--d:${delay}ms" d="${path}" stroke="${color}" stroke-width="${w}" ${extra || ''}/>`;
    // the end card's doodles, mirrored round the other way, so the two cards rhyme without repeating
    const doodles = `<svg class="doodles" viewBox="0 0 ${W} ${H}">
      ${d(`M${W - 86} ${H * 0.52} a30 30 0 1 0 60 0 a30 30 0 1 0 -60 0`, '#ff9500', 5, 300)}
      ${d(`M70 116 l9 19 21 3 -15 15 4 21 -19 -10 -19 10 4 -21 -15 -15 21 -3 z`, '#ffcc00', 4, 500)}
      ${d(`M${W - 34} 178 C ${W - 52} 138, ${W - 70} 138, ${W - 80} 158 C ${W - 90} 178, ${W - 96} 208, ${W - 108} 218 C ${W - 120} 228, ${W - 134} 214, ${W - 140} 194`, '#0a84ff', 4.5, 700)}
      ${d(`M44 ${H * 0.70} l34 -56 34 56 z`, '#34c759', 4.5, 900)}
      ${d(`M${W - 196} ${H * 0.86} C ${W - 156} ${H * 0.83}, ${W - 116} ${H * 0.89}, ${W - 66} ${H * 0.85}`, '#ff3b30', 4.5, 1100)}
    </svg>`;
    const PEN = '<svg viewBox="0 0 24 24"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>';
    el.innerHTML = `<div class="glow"></div>${doodles}<div class="center">${LOGO}<div class="kicker"><i>${PEN}</i><span></span></div><h1></h1>
      <div class="mark"><svg viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M2 14 C 30 11, 70 15, 98 11" fill="none" stroke="#ffee00" stroke-opacity="0.55" stroke-width="9" pathLength="1000"/></svg><span></span></div></div>`;
    el.querySelector('.kicker span').textContent = kicker;
    el.querySelector('h1').textContent = title;
    el.querySelector('.mark span').textContent = mark;
    document.body.appendChild(el);
  }
  const introPlay = () => document.querySelector('#promo-intro').classList.add('on');
  function introHide() {
    const el = document.querySelector('#promo-intro');
    el.classList.add('gone'); setTimeout(() => el.remove(), 900);
  }
  const captionLow = (on) => cap.classList.toggle('low', !!on);
  let fileTimer = 0;
  function file(name, sub, src, badge) {
    let el = document.querySelector('#promo-file');
    if (!el) { el = document.createElement('div'); el.id = 'promo-file'; document.body.appendChild(el); }
    el.innerHTML = `<div class="thumb">${src ? `<img src="${src}">` : `<b></b>`}</div><div class="t"><div class="n"></div><div class="s"><i>✓</i> <span></span></div></div>`;
    if (!src) el.querySelector('b').textContent = badge || name.split('.').pop().toUpperCase();
    el.querySelector('.n').textContent = name; el.querySelector('.s span').textContent = sub;
    clearTimeout(fileTimer);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    fileTimer = setTimeout(() => el.classList.remove('on'), 3200);
  }
  window.PROMO = { caption, hideCaption, tap, endCard, qrSvg, intro, introPlay, introHide, captionLow, file };
})();
