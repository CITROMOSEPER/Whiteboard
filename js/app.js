/* Whiteboard: canvas engine, input, and UI. */
(function () {
  'use strict';
  const WB = window.WB;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const hyp = Math.hypot;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  const root = document.documentElement;
  const board = $('#board'), canvas = $('#canvas'), cursorEl = $('#brush-cursor');
  /* The pointer is shown only for a mouse. A stylus (hovering or touching) or a finger hides it
     everywhere in the app: its tip already shows where it is, and a pointer that jumps about or
     turns into a hand next to it only gets in the way. Moving the mouse brings it back. */
  for (const ev of ['pointerdown', 'pointermove', 'pointerover']) {
    window.addEventListener(ev, (e) => {
      if (e.pointerType === 'mouse') { if (ev === 'pointerdown' || e.movementX || e.movementY) root.classList.remove('no-cursor'); }
      else if (e.pointerType) root.classList.add('no-cursor');
    }, { capture: true, passive: true });
  }
  const ctx = canvas.getContext('2d', { desynchronized: true });
  const base = document.createElement('canvas'), bctx = base.getContext('2d');
  const scratch = document.createElement('canvas'), sctx = scratch.getContext('2d');   // compositing space for the fill animation
  const sheet = document.createElement('canvas'), shctx = sheet.getContext('2d');     // a sheet's pages, edges and the tint around them, under the ink
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // iPhone and iPad (an iPad's Safari says it is a Mac, but has touch).
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const darkMq = matchMedia('(prefers-color-scheme: dark)');

  const holdMs = () => clamp(+settings.snapDelay || 1, 0.2, 10) * 1000;   // hold still this long to snap a stroke into a shape
  const selectMs = () => clamp(+settings.selectDelay || 1, 0.2, 10) * 1000;   // press and hold still this long to start a lasso
  const scratchMs = () => clamp(+settings.scratchDelay || 0.5, 0.1, 10) * 1000;   // hold still this long at the end of a scribble to scratch out
  const ZOOM_MIN = 0.02, ZOOM_MAX = 64;
  const PALETTE = ['#111111', '#ffffff', '#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#007aff', '#af52de'];
  const HL_PALETTE = ['#ffee00', '#b8ff1f', '#2bff88', '#1fe0ff', '#4d9dff', '#c56bff', '#ff4fd8', '#ff8c1a'];   // neon, like highlighter pens
  const SIZE = { pen: [1, 60], eraser: [4, 200], highlighter: [4, 160] };

  /* ---- State --------------------------------------------------------- */
  const store = {
    get(k, def) { try { return Object.assign(def, JSON.parse(localStorage.getItem(k)) || {}); } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const settings = store.get('wb.settings', { theme: 'system', smoothing: 5, snap: true, fingerDraw: true, scratch: true, pressure: false, filesCopy: false, grid: 'dots', canvas: 'theme', canvasCustom: '#f4f1e8', snapDelay: 1, holdSelect: true, selectDelay: 1, doubleSelect: true, scratchDelay: 0.5,
    dockEdge: 'bottom', sideEdge: 'left',      // where the dock and the pen's sliders are docked (see "Docked panels")
    lang: null });                              // interface language (null = follow the system)
  const tr = WB.t;
  WB.setLang(settings.lang || WB.systemLang());
  const resolvedTheme = () => (settings.theme === 'system' ? (darkMq.matches ? 'dark' : 'light') : settings.theme);
  const ink0 = resolvedTheme() === 'dark' ? '#ffffff' : '#111111';
  const tools = store.get('wb.tools', {
    tool: 'pen',
    pen: { color: ink0, width: 4, opacity: 1 },
    eraser: { width: 28, opacity: 1 },
    highlighter: { color: '#ffee00', width: 24, opacity: 0.5 },
    text: { font: 'sans', size: 24, color: ink0 },
    custom: '#ff2d55',              // last colour mixed in the picker
  });

  const doc = { title: 'Untitled', created: Date.now(), strokes: [], pages: [] };   // pages: a sheet's fixed areas (see WB.paintPages)
  const view = { x: 0, y: 0, zoom: 1 };   // screen = world * zoom + (x, y), in CSS pixels
  let fileHandle = null, restored = false;
  const undoStack = [], redoStack = [];
  /* The boards above the one shown, when a hierarchical item was entered (see "Hierarchical boards
     and sheets"): [{ item, strokes, pages, view, undo, redo }], the top board first. */
  const nav = [];

  /* ---- Rendering -----------------------------------------------------
     `base` holds every committed stroke rendered for `baseView`. Each frame the
     visible canvas is base + the stroke in progress, so drawing never re-renders
     the board. While panning a heavy board, base is reprojected and re-rendered
     once the motion settles. */
  let W = 0, H = 0, dpr = 1, raf = 0, lastFrame = 0;
  let baseDirty = true, renderCost = 0;
  const baseView = { x: 0, y: 0, zoom: 1 };

  function requestFrame() { if (!raf) raf = requestAnimationFrame(frame); }
  /* invalidate: the board's content changed (redraw, and look again at where everything lies).
     invalidateView: only the view moved (panning, zooming): what lies where is still known. */
  function invalidate() { baseDirty = true; indexOk = false; requestFrame(); }
  function invalidateView() { baseDirty = true; requestFrame(); }

  /* ---- Where things lie: a grid index -----------------------------------
     Drawing the board only looks at what is in view. The board is cut into square cells and each
     object is listed in the cells its bounds touch, so a redraw asks the cells in view instead of
     testing every object: panning across a whole semester of notes costs as much as what is on
     screen. The index is made again (once) after any change to the board, and kept while only the
     view moves. Hierarchical items are listed with what lies on them (drawn together). */
  const CELL = 256;                 // board units per cell
  let index = null, indexOk = false, stamp = 0;
  function buildIndex() {
    const strokes = doc.strokes, n = strokes.length, groups = WB.hierGroups(strokes);
    const cells = new Map(), big = [], boxes = new Array(n);
    for (let i = 0; i < n; i++) {
      const s = strokes[i];
      if (groups && s.on && !s.hier && groups.has(s.on)) continue;        // painted with the item it lies on
      const list = groups && s.hier ? groups.get(s.hier.id) : null;
      let b = WB.boundsOf(s);
      if (list && list.length) { const u = WB.contentBounds(list); if (u) b = { x0: Math.min(b.x0, u.x), y0: Math.min(b.y0, u.y), x1: Math.max(b.x1, u.x + u.w), y1: Math.max(b.y1, u.y + u.h) }; }
      if (!(b.x1 >= b.x0 && b.y1 >= b.y0)) continue;                      // nothing to draw (an empty object)
      boxes[i] = b;
      const cx0 = Math.floor(b.x0 / CELL), cy0 = Math.floor(b.y0 / CELL), cx1 = Math.floor(b.x1 / CELL), cy1 = Math.floor(b.y1 / CELL);
      if ((cx1 - cx0 + 1) * (cy1 - cy0 + 1) > 64) { big.push(i); continue; }   // very large: always looked at
      for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
        const k = cx + ':' + cy, c = cells.get(k);
        if (c) c.push(i); else cells.set(k, [i]);
      }
    }
    index = { strokes, n, groups, cells, big, boxes, seen: new Uint32Array(n) };
    indexOk = true;
  }
  /* The objects that may be in the board rectangle x0..x1, y0..y1, in drawing order (as indices). */
  function inView(x0, y0, x1, y1) {
    if (!indexOk || !index || index.strokes !== doc.strokes || index.n !== doc.strokes.length) buildIndex();
    const { n, cells, big, boxes, seen } = index;
    const cx0 = Math.floor(x0 / CELL), cy0 = Math.floor(y0 / CELL), cx1 = Math.floor(x1 / CELL), cy1 = Math.floor(y1 / CELL);
    const out = [];
    if ((cx1 - cx0 + 1) * (cy1 - cy0 + 1) > cells.size) {               // zoomed far out: every cell is in view anyway
      for (let i = 0; i < n; i++) if (boxes[i]) out.push(i);
      return out;
    }
    if (++stamp > 4e9) { stamp = 1; seen.fill(0); }
    for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
      const c = cells.get(cx + ':' + cy);
      if (c) for (const i of c) if (seen[i] !== stamp) { seen[i] = stamp; out.push(i); }
    }
    for (const i of big) if (seen[i] !== stamp) { seen[i] = stamp; out.push(i); }
    return out.sort((a, b) => a - b);
  }
  function worldTransform(c) {
    const k = dpr * view.zoom;
    c.setTransform(k, 0, 0, k, dpr * view.x, dpr * view.y);
    c.lineCap = 'round'; c.lineJoin = 'round';
  }

  function resize() {
    const w = board.clientWidth, h = board.clientHeight, d = Math.min(window.devicePixelRatio || 1, 3);
    if (w === W && h === H && d === dpr) return;
    W = w; H = h; dpr = d;
    canvas.width = base.width = scratch.width = sheet.width = Math.max(1, Math.round(W * dpr));
    canvas.height = base.height = scratch.height = sheet.height = Math.max(1, Math.round(H * dpr));
    baseDirty = true;
    frame(performance.now()); // paint synchronously so a resize never flashes empty
  }

  function renderBase() {
    const t0 = performance.now();
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.globalCompositeOperation = 'source-over';
    bctx.clearRect(0, 0, base.width, base.height);
    worldTransform(bctx);
    const x0 = -view.x / view.zoom, y0 = -view.y / view.zoom, x1 = (W - view.x) / view.zoom, y1 = (H - view.y) / view.zoom;
    const skip = (s) => (fillAnim && (fillAnim.s === s || fillAnim.hide === s)) || (edit && edit.s === s) || (lifted && lifted.set.has(s));
    const near = inView(x0, y0, x1, y1), { groups, boxes } = index, strokes = doc.strokes;
    for (const i of near) {
      const s = strokes[i], b = boxes[i];
      if (lifted && lifted.set.has(s)) continue;                       // being dragged: drawn on top each frame instead
      if (b.x1 < x0 || b.x0 > x1 || b.y1 < y0 || b.y0 > y1 || skip(s)) continue;
      const list = groups && s.hier ? groups.get(s.hier.id) : null;
      if (list && list.length) WB.paintHier(bctx, s, list, skip); else WB.paint(bctx, s);
    }
    renderSheet(x0, y0, x1, y1);
    baseView.x = view.x; baseView.y = view.y; baseView.zoom = view.zoom;
    baseDirty = false;
    renderCost = performance.now() - t0;
  }
  /* A sheet: what lies outside the pages is tinted (it is never exported), each page has a clear
     edge, and an opened PDF's page pictures lie beneath the ink. */
  function renderSheet(x0, y0, x1, y1) {
    shctx.setTransform(1, 0, 0, 1, 0, 0);
    shctx.clearRect(0, 0, sheet.width, sheet.height);
    if (!doc.pages.length) return;
    worldTransform(shctx);
    const seen = doc.pages.filter((p) => p.x < x1 && p.x + p.w > x0 && p.y < y1 && p.y + p.h > y0);
    // A decoded page picture takes about 17 MB; a long PDF scrolled through would keep them all.
    // Pages more than a screen away from the view let theirs go (decoded again when they return).
    const mx = x1 - x0, my = y1 - y0;
    for (const p of doc.pages) {
      if (p._img && !p._lent && !(p.x < x1 + mx && p.x + p.w > x0 - mx && p.y < y1 + my && p.y + p.h > y0 - my)) { p._img.onload = null; p._img.src = ''; delete p._img; }
    }
    shctx.beginPath();
    shctx.rect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
    for (const p of doc.pages) shctx.rect(p.x, p.y, p.w, p.h);
    shctx.fillStyle = isDark(canvasColor()) ? 'rgba(0, 0, 0, 0.32)' : 'rgba(96, 96, 104, 0.13)';
    shctx.fill('evenodd');
    WB.paintPages(shctx, seen, null);
    shctx.lineWidth = 1 / view.zoom;
    shctx.strokeStyle = isDark(canvasColor()) ? 'rgba(255, 255, 255, 0.28)' : 'rgba(0, 0, 0, 0.22)';
    for (const p of seen) shctx.strokeRect(p.x, p.y, p.w, p.h);
    paintPreviews(shctx, x0, y0, x1, y1);
  }

  /* Dragging a selection: the board is drawn once without what is being dragged, and only the dragged
     objects are drawn over it each frame, so a move costs as much as the selection, not the whole
     board. (They are drawn on top while they move, and back in their place when they land.) */
  let lifted = null;          // { set, plan: [{ s, list }] } while a selection is being dragged
  function lift() {
    const set = new Set(selection), groups = WB.hierGroups(doc.strokes), plan = [];
    const items = new Map();
    for (const s of doc.strokes) if (s.hier) items.set(s.hier.id, s);
    for (const s of doc.strokes) {
      if (!set.has(s)) continue;
      if (groups && s.on && !s.hier && groups.has(s.on) && set.has(items.get(s.on))) continue;   // drawn with its item
      const list = groups && s.hier ? (groups.get(s.hier.id) || []).filter((o) => set.has(o)) : null;
      plan.push({ s, list });
    }
    lifted = { set, plan };
    invalidate();
  }
  function paintLifted() {
    worldTransform(ctx);
    for (const { s, list } of lifted.plan) { if (list && list.length) WB.paintHier(ctx, s, list); else WB.paint(ctx, s); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function frame(now) {
    raf = 0;
    const dt = clamp(now - lastFrame, 1, 64); lastFrame = now;
    if (lifted && !(selDrag && selDrag.moved)) { lifted = null; invalidate(); }   // landed (or the drag was cancelled): moved, so look again
    stepMotion(now, dt);
    scrollPageDrag(now);
    holdSheetCentre();
    if (live) stepLive(now, dt);

    if (fillAnim && now - fillAnim.t0 >= fillAnim.dur) finishFill();
    const moving = mode === 'pan' || mode === 'pinch' || motion;
    if (baseDirty && (!moving || renderCost < 7)) renderBase();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (baseDirty) {
      const k = view.zoom / baseView.zoom;
      ctx.setTransform(k, 0, 0, k, (view.x - baseView.x * k) * dpr, (view.y - baseView.y * k) * dpr);
    }
    if (doc.pages.length) ctx.drawImage(sheet, 0, 0);
    if (live && live.hl && !live.onHier) {    // a highlighter in progress lies between the paper and the ink
      const t = ctx.getTransform();
      paintLive(); ctx.setTransform(t);
    }
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (lifted) paintLifted();
    if (fillAnim) drawFillAnim(now);
    if (selection.size || (selDrag && selDrag.lasso)) drawSelection();
    if (plotActive) drawPlotActive();
    placePlotBar();
    if (live && (!live.hl || live.onHier)) paintLive();   // (on a hierarchical item, over it: beneath, its fill would hide it)
    if (live && live.tool === 'eraser') keepItems();
    if (WB.live.on()) { paintGhosts(); drawHeld(); }
    if (laser.trail.length) drawLaser(now);
    if (pointers.size) drawPointers(now);
    if (pageDrag) drawPageDrag();
    syncView();
    placePageButtons();
    placeHandles();
  }

  /* ---- Holding a sheet in the middle ------------------------------------------
     On a sheet, the button beside undo and redo locks sideways movement, for a calmer, PDF-like
     feel: the sheet (with its LaTeX pages beside it, if it has any) stays centred across the
     screen, scrolling only goes up and down, and zooming still works (about the middle). */
  const hlockBtn = $('#btn-hlock');
  let hlockRoom = true;      // false: no room for the button beside undo (a phone held upright), and then no lock either
  const hLocked = () => !!settings.hLock && doc.pages.length > 0 && hlockRoom;
  const hasPreviews = () => doc.pages.some((p) => p.prev && p.prev.length);
  /* What is kept in the middle: with LaTeX pages, the sheet, the LaTeX pages or both (settings.hCentre). */
  function sheetSpan(what) {
    what = what || settings.hCentre || 'both';
    let x0 = Infinity, x1 = -Infinity, l0 = Infinity, l1 = -Infinity;
    for (const p of doc.pages) {
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x + p.w);
      for (const r of previewRects(p)) { l0 = Math.min(l0, r.x); l1 = Math.max(l1, r.x + r.w); }
    }
    if (l0 === Infinity || what === 'sheet') return { x0, x1 };
    if (what === 'latex') return { x0: l0, x1: l1 };
    return { x0: Math.min(x0, l0), x1: Math.max(x1, l1) };
  }
  function holdSheetCentre() {
    if (!hLocked() || !W) return;
    const s = sheetSpan(), x = W / 2 - ((s.x0 + s.x1) / 2) * view.zoom;
    if (Math.abs(x - view.x) > 0.01) { view.x = x; baseDirty = true; }
    if (motion && motion.type === 'glide') motion.vx = 0;
  }
  /* The button shows on a sheet, where the undo bar has room for it without running into the
     board's name; a screen too narrow for it is one where sideways scrolling hardly matters. */
  function refreshHLock() {
    const sheet = doc.pages.length > 0;
    hlockBtn.hidden = $('#hlock-sep').hidden = !sheet;
    let fits = true;
    if (sheet) {
      const f = $('#bar-file').getBoundingClientRect(), v = $('#bar-view').getBoundingClientRect();
      fits = v.left >= f.right + 8 || v.top >= f.bottom || f.top >= v.bottom;
      if (!fits) hlockBtn.hidden = $('#hlock-sep').hidden = true;
    }
    if (fits !== hlockRoom) { hlockRoom = fits; if (fits) holdSheetCentre(); }
    hlockBtn.setAttribute('aria-pressed', String(!!settings.hLock && sheet && fits));
  }
  addEventListener('resize', () => refreshHLock());
  function setHLock(on, what) {
    const was = !!settings.hLock;
    settings.hLock = on;
    if (what) settings.hCentre = what;
    saveSettings(); refreshHLock();
    if (on) { const s = sheetSpan(); animateView((s.x0 + s.x1) / 2, (H / 2 - view.y) / view.zoom, view.zoom); }
    if (on !== was) toast(tr(on ? 'tHLockOn' : 'tHLockOff'));
  }
  // With LaTeX pages beside the sheet, the button asks what to keep in the middle; without, it just toggles.
  const hlockMenu = $('#hlock-menu');
  hlockBtn.addEventListener('click', () => {
    if (!hasPreviews()) { hlockMenu.classList.remove('open'); return setHLock(!settings.hLock); }
    const open = !hlockMenu.classList.contains('open');
    closePopovers();
    for (const b of hlockMenu.querySelectorAll('[data-hl]')) if (b.dataset.hl !== 'off') b.setAttribute('aria-checked', String(!!settings.hLock && (settings.hCentre || 'both') === b.dataset.hl));
    hlockMenu.querySelector('[data-hl="off"]').hidden = !settings.hLock;
    hlockMenu.classList.toggle('open', open);
    hlockBtn.setAttribute('aria-expanded', String(open));
  });
  hlockMenu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-hl]');
    if (!b) return;
    closePopovers();
    if (b.dataset.hl === 'off') setHLock(false);
    else setHLock(true, b.dataset.hl);
  });

  /* ---- Adding pages to a sheet --------------------------------------------
     A "+" button sits just above the top page and just below the bottom one. They move and scale
     with the board, like part of the sheet, and add a page of the same size there (undoable). */
  /* Next to it, while the end page is empty (nothing drawn on it, not a PDF page) and isn't the
     only one, a delete button; the two then sit side by side, centred together. */
  const pageBtns = { top: $('#page-add-top'), bottom: $('#page-add-bottom') };
  const delBtns = { top: $('#page-del-top'), bottom: $('#page-del-bottom') };
  let pageKey = '', emptyKey = '', empty = { top: false, bottom: false }, docRev = 0;
  const ends = () => ({
    top: doc.pages.reduce((a, p) => (p.y < a.y ? p : a)),
    bottom: doc.pages.reduce((a, p) => (p.y + p.h > a.y + a.h ? p : a)),
  });
  function pageEmpty(p) {
    if (p.src || doc.pages.length < 2) return false;
    return !doc.strokes.some((s) => {
      if (s.tool === 'eraser') return false;
      const b = WB.boundsOf(s);
      return b.x1 > p.x && b.x0 < p.x + p.w && b.y1 > p.y && b.y0 < p.y + p.h;
    });
  }
  function placePageButtons() {
    if (!doc.pages.length) {
      if (pageKey) { for (const b of [pageBtns.top, pageBtns.bottom, delBtns.top, delBtns.bottom]) b.classList.remove('on'); pageKey = ''; }
      return;
    }
    const E = ends();
    const ek = docRev + ':' + doc.pages.length + ':' + doc.strokes.length;
    if (ek !== emptyKey) { emptyKey = ek; empty = { top: pageEmpty(E.top), bottom: E.bottom !== E.top && pageEmpty(E.bottom) }; }
    const z = view.zoom, k = clamp(z, 0.45, 1.6), gap = 32 * k, half = 26 * k;
    const at = { top: [view.x + (E.top.x + E.top.w / 2) * z, view.y + E.top.y * z - gap], bottom: [view.x + (E.bottom.x + E.bottom.w / 2) * z, view.y + (E.bottom.y + E.bottom.h) * z + gap] };
    const key = [at.top, at.bottom, k, empty.top, empty.bottom].join();
    if (key === pageKey) return;
    pageKey = key;
    for (const w of ['top', 'bottom']) {
      const [x, y] = at[w], d = empty[w] ? half : 0;
      pageBtns[w].style.transform = `translate(${x - d}px, ${y}px) translate(-50%, -50%) scale(${k})`;
      delBtns[w].style.transform = `translate(${x + d}px, ${y}px) translate(-50%, -50%) scale(${k})`;
      pageBtns[w].classList.add('on');
      delBtns[w].classList.toggle('on', empty[w]);
    }
  }
  function deletePage(where) {
    commitPending();
    const p = ends()[where];
    if (!pageEmpty(p)) return;
    const before = snapshot();
    doc.pages = doc.pages.filter((q) => q !== p);
    record({ type: 'replace', before, after: snapshot() });
    invalidate();
    toast(tr('tPageDeleted'), tr('undo'), undo);
  }
  delBtns.top.addEventListener('click', () => deletePage('top'));
  delBtns.bottom.addEventListener('click', () => deletePage('bottom'));
  /* quiet: for the study buddy, which adds a page to write on when the sheet is full (and moves the view itself). */
  function addPage(where, quiet) {
    commitPending();
    const pages = doc.pages.slice().sort((a, b) => a.y - b.y);
    const ref = where === 'top' ? pages[0] : pages[pages.length - 1], gap = 40;
    const p = { x: onGrid(ref.x, 0), y: where === 'top' ? onGrid(ref.y - gap - ref.h, -1) : onGrid(ref.y + ref.h + gap, 1), w: ref.w, h: ref.h };
    const before = snapshot();
    doc.pages = where === 'top' ? [p, ...pages] : [...pages, p];
    record({ type: 'replace', before, after: snapshot() });
    invalidate();
    if (quiet) return p;
    animateView(p.x + p.w / 2, p.y + p.h / 2, view.zoom);       // glide to the new page
    toast(tr('tPageAdded'), tr('undo'), undo);
  }
  pageBtns.top.addEventListener('click', () => addPage('top'));
  pageBtns.bottom.addEventListener('click', () => addPage('bottom'));

  /* ---- A page's own handle ------------------------------------------------------
     Beside each page of a sheet: a grip to drag the page (with everything on it) up or down to
     another place in the sheet, and buttons to delete it or to put a new page above or below it.
     The pages then close up (or make room) in their usual stack, everything on them moving along,
     and the LaTeX pages beside them go with them. A line that runs off a page that moves is cut at
     the page's edge: the part on the page goes with it, the part off it is removed (like a line
     drawn across a hierarchical item's edge, but here what is off the page has nowhere to go).
     One undo step each. The handles sit on the side of the pages with the fewest panels docked
     beside it (the dock, the brush sliders, the study buddy), so they stay out of the way. */
  const PAGE_GAP = 40, PREV_GAP = 160;
  const pageTools = $('#page-tools'), handles = [];
  let handleKey = '', pageDrag = null;
  const sortedPages = () => doc.pages.slice().sort((a, b) => a.y - b.y);
  function handleSide() {
    const count = (edge) => [settings.dockEdge, settings.sideEdge].filter((e) => e === edge).length + (WB.buddy.side && WB.buddy.side() === edge ? 0.5 : 0);
    return count('right') > count('left') ? 'left' : 'right';
  }
  function handleFor(i) {
    if (handles[i]) return handles[i];
    const el = document.createElement('div');
    el.className = 'glass page-handle';
    el.innerHTML =
      '<button class="ph-grip"><svg viewBox="0 0 24 24"><path d="M12 3v18M8.5 6.5 12 3l3.5 3.5M8.5 17.5 12 21l3.5-3.5"/></svg></button>' +
      '<button class="ph-del"><svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6M18.5 6l-.8 13a2 2 0 0 1-2 1.9H8.3a2 2 0 0 1-2-1.9L5.5 6M10 11v6M14 11v6"/></svg></button>' +
      '<button class="ph-above"><svg viewBox="0 0 24 24"><rect x="5" y="12" width="14" height="9" rx="1.5"/><path d="M12 2.5v7M8.5 6h7"/></svg></button>' +
      '<button class="ph-below"><svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="9" rx="1.5"/><path d="M12 14.5v7M8.5 18h7"/></svg></button>';
    const [grip, del, above, below] = el.children;
    const label = (b, k) => { b.dataset.k = k; };
    label(grip, 'pageMove'); label(del, 'pageDelete'); label(above, 'pageAbove'); label(below, 'pageBelow');
    del.addEventListener('click', () => { if (el._p) deletePageAt(el._p); });
    above.addEventListener('click', () => { if (el._p) insertPage(el._p, 0); });
    below.addEventListener('click', () => { if (el._p) insertPage(el._p, 1); });
    grip.addEventListener('pointerdown', (e) => beginPageDrag(e, el));
    grip.addEventListener('pointermove', movePageDrag);
    grip.addEventListener('pointerup', endPageDrag);
    grip.addEventListener('pointercancel', endPageDrag);
    pageTools.appendChild(el);
    handles[i] = el;
    labelHandles();
    return el;
  }
  function labelHandles() {
    for (const el of handles) for (const b of el.children) { b.setAttribute('aria-label', tr(b.dataset.k)); b.title = tr(b.dataset.k); }
  }
  function placeHandles() {
    // Scaled with the zoom like the buttons above and below the sheet (see placePageButtons).
    const z = view.zoom, k = clamp(z, 0.45, 1.6), side = handleSide(), list = [], HH = 178 * k;
    for (const p of doc.pages) {
      const sx0 = view.x + p.x * z, sx1 = view.x + (p.x + p.w) * z, sy0 = view.y + p.y * z, sy1 = view.y + (p.y + p.h) * z, my = (sy0 + sy1) / 2;
      if (my + HH / 2 < 0 || my - HH / 2 > H || sx1 < -80 || sx0 > W + 80 || (sy1 - sy0) < HH + 16 * k) continue;
      list.push({ p, sx0, sx1, sy0, sy1 });
    }
    const key = list.map((q) => [q.sx0, q.sx1, q.sy0, q.sy1].map(Math.round).join(',') + (q.p.prev ? 'p' : '')).join(';') + side + k + (pageDrag ? 'd' : '') + doc.pages.length;
    if (key === handleKey) return;
    handleKey = key;
    list.forEach((q, i) => {
      const el = handleFor(i);
      el._p = q.p;
      el.classList.add('on');
      const hh = el.offsetHeight || 170, hw = el.offsetWidth || 48;
      el.classList.toggle('dragging', !!(pageDrag && pageDrag.p === q.p));
      el.querySelector('.ph-del').disabled = el.querySelector('.ph-grip').disabled = doc.pages.length < 2;
      // Halfway down its page, always: it scrolls with the page, out of view and back.
      const y = (q.sy0 + q.sy1) / 2 - hh * k / 2;
      // (On the right, the gap to the page's LaTeX pages may be too narrow for it: then it goes left.)
      const right = side === 'right' && !(q.p.prev && q.p.prev.length && PREV_GAP * z < (hw + 28) * k);
      const x = right ? q.sx1 + 14 * k : q.sx0 - (14 + hw) * k;
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(${k})`;
    });
    for (let i = list.length; i < handles.length; i++) { handles[i].classList.remove('on'); handles[i]._p = null; }
  }

  /* Dragging a page: a picture of it follows the pointer up and down (the page itself stays put
     until it is let go), and a line shows where it will go. */
  function beginPageDrag(e, el) {
    const p = el._p;
    if (!p || doc.pages.length < 2 || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); e.stopPropagation();
    commitPending(); closePopovers(); clearSelection();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
    // The page as it is on screen now (paper, ink and all), to drag around.
    const z = view.zoom, r = { x: view.x + p.x * z, y: view.y + p.y * z, w: p.w * z, h: p.h * z };
    const shot = document.createElement('canvas');
    shot.width = Math.max(1, Math.round(r.w * dpr)); shot.height = Math.max(1, Math.round(r.h * dpr));
    const g = shot.getContext('2d');
    g.fillStyle = canvasColor(); g.fillRect(0, 0, shot.width, shot.height);
    g.drawImage(canvas, -r.x * dpr, -r.y * dpr);
    pageDrag = { p, id: e.pointerId, y0: e.clientY, cy: e.clientY, dy: 0, shot, r, to: null };
    handleKey = '';
    requestFrame();
  }
  function movePageDrag(e) {
    const d = pageDrag;
    if (!d || e.pointerId !== d.id) return;
    d.cy = e.clientY;
    pageDragTarget(d);
    requestFrame();
  }
  /* Where it would go: before the first page whose middle is below the pointer. */
  function pageDragTarget(d) {
    d.dy = d.cy - d.y0;
    const y = (d.cy - view.y) / view.zoom, rest = sortedPages().filter((q) => q !== d.p);
    let at = rest.findIndex((q) => q.y + q.h / 2 > y);
    if (at < 0) at = rest.length;
    d.to = at;
  }
  /* Held near the top or bottom of the screen, the board scrolls along (each frame, while it is held there). */
  function scrollPageDrag(now) {
    const d = pageDrag, edge = 70;
    if (!d || d.cy == null || (d.cy > edge && d.cy < H - edge)) return;
    const v = (d.cy < edge ? 1 : -1) * Math.min(18, 4 + (edge - Math.min(d.cy, H - d.cy)) * 0.25);
    view.y += v; d.y0 += v;
    pageDragTarget(d);
    invalidateView();
  }
  function endPageDrag(e) {
    const d = pageDrag;
    if (!d || e.pointerId !== d.id) return;
    pageDrag = null; handleKey = '';
    requestFrame();
    if (e.type === 'pointercancel' || d.to === null || Math.abs(d.dy) < 6) return;
    const order = sortedPages().filter((q) => q !== d.p);
    order.splice(d.to, 0, d.p);
    if (order.every((q, i) => q === sortedPages()[i])) return;
    restack(order, null, 'tPageMoved');
  }
  function drawPageDrag() {
    const d = pageDrag, z = view.zoom;
    if (!d) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = { x: view.x + d.p.x * z, y: view.y + d.p.y * z, w: d.p.w * z, h: d.p.h * z };
    // Where it will land: a line in the gap.
    if (d.to !== null) {
      const rest = sortedPages().filter((q) => q !== d.p);
      const ly = d.to < rest.length ? view.y + rest[d.to].y * z - (PAGE_GAP / 2) * z : view.y + (rest[rest.length - 1].y + rest[rest.length - 1].h) * z + (PAGE_GAP / 2) * z;
      ctx.fillStyle = getComputedStyle(root).getPropertyValue('--accent').trim() || '#007aff';
      ctx.beginPath(); WB.squircle(ctx, r.x - 12, ly - 2.5, r.w + 24, 5, 2.5); ctx.fill();
    }
    ctx.globalAlpha = 0.5; ctx.fillStyle = canvasColor(); ctx.fillRect(r.x, r.y, r.w, r.h);   // its old place, faded
    ctx.globalAlpha = 0.92;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    ctx.drawImage(d.shot, r.x, r.y + d.dy, r.w, r.h);
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (d.cy < 70 || d.cy > H - 70) requestFrame();         // (keeps scrolling while held at the edge)
  }
  function deletePageAt(p) {
    if (doc.pages.length < 2) return;
    restack(sortedPages().filter((q) => q !== p), p, 'tPageDeleted');
  }
  function insertPage(ref, below) {
    const fresh = { x: ref.x, y: ref.y, w: ref.w, h: ref.h, _new: true };
    const order = sortedPages(), i = order.indexOf(ref);
    order.splice(i + (below ? 1 : 0), 0, fresh);
    const pages = restack(order, null, 'tPageAdded');
    const np = pages && pages.find((q) => q._made);
    if (np) { delete np._made; animateView(np.x + np.w / 2, np.y + np.h / 2, view.zoom); }
  }
  /* Lay the pages out again in this order, one under the other from where the first one starts
     (`gone`: a page taken out), and move everything on them along. Returns the new pages. */
  function restack(order, gone, msg) {
    commitPending();
    if (live) endStroke(true);
    clearSelection();
    const old = sortedPages(), top = old[0].y, next = [], dyOf = new Map();
    let y = top;
    for (const p of order) {
      const q = { ...p, y };
      if (p._new) { delete q._new; q._made = true; q.x = onGrid(q.x, 0); } else dyOf.set(p, y - p.y);
      next.push(q);
      y = onGrid(y + p.h + PAGE_GAP, 1);
    }
    if (gone) dyOf.set(gone, null);                    // null: what is on it goes
    // Which page each point lies on (by where the pages are now): the page itself, or one of its LaTeX
    // pages beside it (what is drawn there goes with the page too). An area: { pg, x, y, w, h }.
    const areas = [];
    for (const p of old) { areas.push({ pg: p, x: p.x, y: p.y, w: p.w, h: p.h }); for (const r of previewRects(p)) areas.push({ pg: p, x: r.x, y: r.y, w: r.w, h: r.h }); }
    const pageAt = (x, y) => { for (const a of areas) if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) return a; return null; };
    const moving = (a) => !!a && dyOf.has(a.pg) && dyOf.get(a.pg) !== 0;
    const list = [], moves = new Map(), removed = [];
    const moveBy = (s, dy) => { if (!dy) return; if (!moves.has(dy)) moves.set(dy, []); moves.get(dy).push(s); };
    const centre = (s) => { const b = WB.boundsOf(s); return pageAt((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2); };
    const strokes = doc.strokes.slice(), byItem = new Map();
    for (const s of strokes) if (s.hier) byItem.set(s.hier.id, s);
    for (const s of strokes) {
      if (s.tool === 'eraser' || WB.live.heldByOther(s)) continue;
      if (s.on && byItem.has(s.on)) continue;           // goes with the item it lies on (below)
      const isLine = s.tool === 'pen' && s.points && !s.hier && s.points.length >= 4;
      const owners = isLine ? lineRuns(s, pageAt) : null;
      if (!isLine || owners.length === 1) {
        const p = isLine ? owners[0].p : centre(s);
        if (!moving(p)) continue;
        const dy = dyOf.get(p.pg), group = [s].concat(s.hier ? strokes.filter((o) => o.on === s.hier.id) : []);
        if (dy === null) for (const o of group) removed.push(o);
        else for (const o of group) moveBy(o, dy);
        continue;
      }
      if (!owners.some((r) => moving(r.p))) continue;   // it crosses between pages that stay where they are
      // Cut where it crosses a page edge: pieces on a page that stays, stay; on a page that moves, move;
      // on the page that goes, or off every page, are removed.
      const pieces = [];
      for (const r of owners) {
        if (!r.p || dyOf.get(r.p.pg) === null) continue;
        const c = { ...s, points: r.pts, smooth: s.smooth };
        delete c.bez; delete c.brk; delete c.shape; delete c.id; delete c._path; delete c._opath; delete c._b; delete c._fb;
        if (s.press) c.press = r.press; else delete c.press;
        if (s.erase) c.erase = s.erase.map((e) => ({ ...e, points: e.points.slice(), _path: undefined }));
        pieces.push(c);
        moveBy(c, dyOf.has(r.p.pg) ? dyOf.get(r.p.pg) : 0);
      }
      list.push({ type: 'split', s, pieces });
    }
    // Apply: pieces in place of their lines, removals, then the moves; the pages last.
    for (const a of list) { const i = doc.strokes.indexOf(a.s); if (i >= 0) doc.strokes.splice(i, 1, ...a.pieces); }
    const items = removed.map((s) => ({ i: doc.strokes.indexOf(s), s })).filter((it) => it.i >= 0).sort((a, b) => a.i - b.i);
    for (let k = items.length - 1; k >= 0; k--) doc.strokes.splice(items[k].i, 1);
    if (items.length) list.push({ type: 'remove', items });
    for (const [dy, its] of moves) { translate(its, 0, dy); list.push({ type: 'move', items: its, dx: 0, dy }); }
    list.unshift({ type: 'pages', before: doc.pages, after: next });
    doc.pages = next;
    record({ type: 'batch', list });
    invalidate();
    toast(tr(msg), tr('undo'), undo);
    return next;
  }
  /* A line as runs of points by the page they lie on (null: off every page), cut exactly at the
     page edges (the cut point belongs to both runs, so the pieces still meet). */
  function lineRuns(s, pageAt) {
    const p = s.points, n = p.length >> 1, q = s.press, runs = [];
    let cur = null;
    for (let i = 0; i < n; i++) {
      const x = p[2 * i], y = p[2 * i + 1], pg = pageAt(x, y);
      if (!cur || cur.p !== pg) {
        if (cur) {                                         // the crossing point, on the edge of whichever page is involved
          const px = p[2 * i - 2], py = p[2 * i - 1], box = cur.p || pg;
          const t = edgeT(px, py, x, y, box, !!cur.p), cx = px + (x - px) * t, cy = py + (y - py) * t;
          const cp = q ? q[i - 1] + (q[i] - q[i - 1]) * t : 0;
          cur.pts.push(cx, cy); if (q) cur.press.push(cp);
          cur = { p: pg, pts: [cx, cy], press: q ? [cp] : null };
        } else cur = { p: pg, pts: [], press: q ? [] : null };
        runs.push(cur);
      }
      cur.pts.push(x, y); if (q) cur.press.push(q[i]);
    }
    // A run of a single point grazing an edge is not a piece of its own.
    return runs.filter((r) => r.pts.length >= 4 || runs.length === 1);
  }
  /* Where the segment (ax, ay) → (bx, by) leaves (out) or enters the box, as a fraction along it. */
  function edgeT(ax, ay, bx, by, b, out) {
    let lo = 0, hi = 1;
    const inside = (t) => { const x = ax + (bx - ax) * t, y = ay + (by - ay) * t; return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; };
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (inside(m) === out) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }

  /* ---- LaTeX pages beside a sheet ------------------------------------------------
     A sheet exported as LaTeX (see "LaTeX") keeps, on each page, its LaTeX (p.tex), a fingerprint
     of what was on the page when it was read (p.fp), and the compiled page(s) as pictures
     (p.prev: [{ w, h, src }]). Those show to the right of the page, to read side by side. They can
     be drawn on (notes on the result), but only the sheet's pages are ever read for LaTeX, and they
     are not part of the sheet's exports. A page drawn on since shows its LaTeX page faded, until
     the next export reads it again. */
  function previewRects(p) {
    if (!p.prev || !p.prev.length) return [];
    let x = p.x + p.w + PREV_GAP;
    return p.prev.map((q) => { const w = (q.w * p.h) / q.h, r = { x, y: p.y, w, h: p.h, q }; x += w + PAGE_GAP; return r; });
  }
  /* What is on a page, as a short fingerprint (positions relative to the page, so moving the page doesn't change it). */
  function pageFingerprint(p) {
    if (p._fpRev === docRev && p._fpN === doc.strokes.length) return p._fp;
    // Numbers as a board file keeps them (2 decimals), so the fingerprint is the same after saving and opening again.
    const R2 = (v) => +(+v).toFixed(2), X = (v) => (R2(v) - R2(p.x)).toFixed(2), Y = (v) => (R2(v) - R2(p.y)).toFixed(2);
    const parts = [R2(p.w), R2(p.h), p.src ? p.src.length : 0];
    for (const s of doc.strokes) {
      if (s.tool === 'eraser') continue;
      const b = WB.boundsOf(s);
      if (!(b.x1 > p.x && b.x0 < p.x + p.w && b.y1 > p.y && b.y0 < p.y + p.h)) continue;
      const q = s.points || (s.rings && s.rings[0]) || [s.x, s.y], n = q.length;
      // (Plain ink's colour doesn't count: black, white or grey is black in the document, so the ink changing with the board's colour changes nothing.)
      if (texColour(s.color)) parts.push(texColour(s.color));
      parts.push(s.tool, (+(s.width || 0)).toFixed(3), s.text || '', s.src ? s.src.length : '', s.w ? R2(s.w) + 'x' + R2(s.h) : '',
        n + ':' + X(q[0]) + ',' + Y(q[1]) + ',' + X(q[n - 2]) + ',' + Y(q[n - 1]), s.erase ? s.erase.length : 0);
    }
    p._fp = fingerprint(parts.join('|')); p._fpRev = docRev; p._fpN = doc.strokes.length;
    return p._fp;
  }
  WB.pageFingerprint = pageFingerprint;
  /* On a dark board the LaTeX pages show dark too (light text on black, colours kept), so the ink drawn on
     them, which is light there (see "Ink that suits the board"), shows. Made once per picture. */
  const inverted = new WeakMap();
  /* keep: where the page's pictures are (corner lists, as fractions of the page): they stay as they
     are, a photo shown inverted would look wrong. */
  function invertedOf(img, keep) {
    const key = keep.map((q) => q.map((v) => v.toFixed(3)).join(',')).join(';'), had = inverted.get(img);
    if (had && had.key === key) return had.cv;
    const cv = document.createElement('canvas');
    cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const g = cv.getContext('2d');
    g.drawImage(img, 0, 0);
    try {
      const d = g.getImageData(0, 0, cv.width, cv.height), a = d.data;
      let m = null;
      if (keep.length) {
        const mc = document.createElement('canvas'); mc.width = cv.width; mc.height = cv.height;
        const mg = mc.getContext('2d');
        mg.fillStyle = '#000';
        for (const q of keep) { mg.beginPath(); for (let i = 0; i < q.length; i += 2) mg.lineTo(q[i] * cv.width, q[i + 1] * cv.height); mg.fill(); }
        m = mg.getImageData(0, 0, cv.width, cv.height).data;
      }
      // Lightness turned over, hue and saturation kept: black ↔ white, and red stays red.
      for (let i = 0; i < a.length; i += 4) {
        if (m && m[i + 3] > 127) continue;
        const r = a[i], g = a[i + 1], b = a[i + 2], k = 255 - Math.max(r, g, b) - Math.min(r, g, b);
        a[i] = r + k; a[i + 1] = g + k; a[i + 2] = b + k;
      }
      g.putImageData(d, 0, 0);
    } catch (e) { return img; }
    inverted.set(img, { key, cv });
    return cv;
  }
  /* Where a page's pictures (and graphs) are, as corner lists in fractions of the page (see invertedOf). */
  function picturesOn(p) {
    const out = [];
    for (const s of doc.strokes) {
      if (s.tool !== 'image' && s.tool !== 'plot') continue;
      const b = WB.boundsOf(s);
      if (!(b.x1 > p.x && b.x0 < p.x + p.w && b.y1 > p.y && b.y0 < p.y + p.h)) continue;
      const c = WB.corners(s);
      out.push(c.map((v, i) => (i % 2 ? (v - p.y) / p.h : (v - p.x) / p.w)));
    }
    return out;
  }
  function paintPreviews(c, x0, y0, x1, y1) {
    const z = view.zoom, dark = isDark(canvasColor());
    for (const p of doc.pages) {
      const rs = previewRects(p);
      if (!rs.length) continue;
      const stale = !!p.fp && pageFingerprint(p) !== p.fp.replace(/^v\d+:/, '');
      for (const r of rs) {
        if (r.x > x1 || r.x + r.w < x0 || r.y > y1 || r.y + r.h < y0) continue;
        const img = WB.imageOf(r.q);
        c.fillStyle = dark ? '#000000' : '#ffffff'; c.globalAlpha = 1;
        c.fillRect(r.x, r.y, r.w, r.h);
        if (img.complete && img.naturalWidth) { c.globalAlpha = stale ? 0.35 : 1; c.drawImage(dark ? invertedOf(img, picturesOn(p)) : img, r.x, r.y, r.w, r.h); c.globalAlpha = 1; }
        c.lineWidth = 1 / z; c.strokeStyle = dark ? 'rgba(255, 255, 255, 0.28)' : 'rgba(0, 0, 0, 0.22)';
        c.strokeRect(r.x, r.y, r.w, r.h);
        // A small tag above it: "LaTeX", or that the page was changed since.
        const fs = 12 / z;
        c.font = `600 ${fs}px system-ui, sans-serif`; c.textBaseline = 'bottom';
        c.fillStyle = stale ? '#ff9500' : dark ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.5)';
        c.fillText(tr(stale ? 'latexStale' : 'latexTag'), r.x, r.y - 6 / z);
      }
    }
  }

  /* On a live board: send my line in progress, and draw the others' lines in progress. */
  function paintGhosts() {
    WB.live.streamInk(live);
    const gs = WB.live.inkGhosts();
    if (!gs.length) return;
    worldTransform(ctx);
    for (const g of gs) { const p = new Path2D(); WB.trace(g, p); WB.paint(ctx, g, p, true); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  /* What others are working on (moving, resizing, editing): a dashed frame in their colour. */
  function drawHeld() {
    const list = WB.live.held();
    if (!list.length) return;
    const z = view.zoom, pad = 6 / z;
    worldTransform(ctx);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.lineWidth = 2 / z; ctx.setLineDash([7 / z, 5 / z]);
    for (const h of list) {
      const b = WB.contentBounds(h.list);
      if (!b) continue;
      ctx.strokeStyle = h.color;
      ctx.beginPath();
      WB.squircle(ctx, b.x - pad, b.y - pad, b.w + 2 * pad, b.h + 2 * pad, 6 / z);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  /* While erasing, the stroke so far cuts through everything on screen; the hierarchical items it
     passes over are put back beneath it, since only what lies on them is erased. */
  let itemLayer = null;
  function keepItems() {
    const items = doc.strokes.filter((h) => h.hier);
    if (!items.length) return;
    if (!itemLayer) itemLayer = document.createElement('canvas');
    if (itemLayer.width !== canvas.width || itemLayer.height !== canvas.height) { itemLayer.width = canvas.width; itemLayer.height = canvas.height; }
    const g = itemLayer.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.clearRect(0, 0, itemLayer.width, itemLayer.height);
    worldTransform(g);
    for (const h of items) WB.paint(g, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-over';
    ctx.drawImage(itemLayer, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }
  /* The line in progress. Re-tracing and stroking the whole line every frame costs more the longer
     it gets, until a long line drawn quickly makes frames late (the line stutters behind the pen).
     So an ordinary pen line (fully opaque, not dashed, not a snapped shape) is painted bit by bit
     onto its own layer: each frame adds only the new pieces, whose shape no later point changes
     (with smoothing, each piece ends halfway to the next point). Only the short piece from there to
     the newest point is drawn afresh each frame. The finished line is then painted whole as usual. */
  const liveLayer = document.createElement('canvas'), llctx = liveLayer.getContext('2d');
  let liveKey = null;                 // { L, x, y, zoom, done }: what the layer holds
  const incremental = (L) => L.tool === 'pen' && !L.hl && !L.dash && !L.snapped && !L.morph && L.opacity >= 1 && L.points.length >= 6;
  function paintLive() {
    if (!incremental(live)) {
      liveKey = null;
      worldTransform(ctx);
      const p = new Path2D(); (WB.hasPress(live) ? WB.traceVar : WB.trace)(live, p);
      WB.paint(ctx, live, p, true);
      return;
    }
    const L = live, k = liveKey;
    if (liveLayer.width !== canvas.width || liveLayer.height !== canvas.height) { liveLayer.width = canvas.width; liveLayer.height = canvas.height; liveKey = null; }
    if (!k || k.L !== L || k.x !== view.x || k.y !== view.y || k.zoom !== view.zoom) {
      llctx.setTransform(1, 0, 0, 1, 0, 0);
      llctx.clearRect(0, 0, liveLayer.width, liveLayer.height);
      liveKey = { L, x: view.x, y: view.y, zoom: view.zoom, done: 0 };
    }
    const K = liveKey, n = L.points.length >> 1, press = WB.hasPress(L);
    const last = L.smooth && n >= 3 ? n - 2 : n - 1;          // the last piece that will not change any more
    worldTransform(llctx);
    if (last > K.done) {
      const p = new Path2D();
      WB.tracePieces(L, p, K.done + 1, last, press);
      paintPiece(llctx, L, p, press);
      K.done = last;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(liveLayer, 0, 0);
    if (L.smooth && n >= 3) {                                  // the newest bit, to the pen
      worldTransform(ctx);
      const p = new Path2D();
      WB.tracePieces(L, p, n - 1, n - 1, press);
      paintPiece(ctx, L, p, press);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
  }
  function paintPiece(c, L, p, press) {
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (press) { c.fillStyle = L.color; c.fill(p, 'nonzero'); return; }
    c.strokeStyle = L.color; c.lineWidth = L.width; c.lineCap = 'round'; c.lineJoin = 'round';
    c.stroke(p);
  }

  /* ---- Laser pointer -----------------------------------------------------
     A red dot with a glow follows the pen, finger or mouse (the #laser element), trailing a short
     fading streak. Dragging moves the board, as with the hand tool. Nothing is drawn on the board. */
  const laser = { el: $('#laser'), trail: [] };
  function laserAt(x, y) {
    laser.el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    laser.el.classList.add('on');
    if (WB.live.on()) {
      laser.el.style.setProperty('--lc', WB.live.myColor());
      const g = plotActive && doc.strokes.includes(plotActive) && inPlot(plotActive, x, y) ? plotActive : null;
      if (g) { const L = plotLocal(g, x, y), u = g.w / g.span; WB.live.pointer({ g, mx: g.cx + L.x / u, my: g.cy - L.y / u }); }
      else WB.live.pointer({ x: (x - view.x) / view.zoom, y: (y - view.y) / view.zoom });
    }
    // Dragging the board: the dot is held still over the board, so it leaves no streak.
    if (mode === 'pan') { laser.trail.length = 0; requestFrame(); return; }
    const t = performance.now(), l = laser.trail[laser.trail.length - 1];
    if (!l || l.x !== x || l.y !== y) laser.trail.push({ x, y, t });
    requestFrame();
  }
  function laserOff() { laser.el.classList.remove('on'); WB.live.pointer(null); }
  /* Others' laser pointers on a live board: a dot each, in their colour, with its streak. They are
     kept in board coordinates, so they stay on the right spot while the board is moved or zoomed.
     Their moves come ~30 times a second and the network delivers them unevenly (some late, some
     bunched up), so they are not shown as they come: each is put on its own timeline, by when it
     was sent, and played back a little behind, along a smooth curve through them. How far behind
     follows how late their messages have lately been (PTR_DELAY when that can't be told). */
  const pointers = new Map();     // peer -> { el, trail: [{ x, y, t }], buf: [{ x, y, t }], color, x, y }
  const PTR_DELAY = 110;
  function remotePointer(id, p) {
    let q = pointers.get(id);
    if (!p) { if (q) { q.el.remove(); pointers.delete(id); requestFrame(); } return; }
    if (!q) {
      q = { el: document.createElement('div'), trail: [] };
      q.el.className = 'laser on'; q.el.setAttribute('aria-hidden', 'true');
      laser.el.after(q.el);
      pointers.set(id, q);
      q.local = id === '~buddy';
    }
    if ((p.plot || null) !== (q.plot || null)) { q.trail = []; q.buf = []; }   // moved onto a graph or off it (its coordinates change)
    q.color = p.color; q.plot = p.plot || null; q.buddy = !!p.buddy;
    q.el.classList.toggle('buddy', q.buddy);
    // A study buddy writing or drawing shows a pen instead of its laser dot (and leaves no streak).
    if (q.buddy && !q.el.firstChild) q.el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>';
    if (!!p.pen !== !!q.pen) q.trail = [];
    q.pen = !!p.pen;
    q.el.classList.toggle('pen', q.pen);
    q.el.style.setProperty('--lc', p.color);
    if (p.name) q.el.dataset.name = p.name; else delete q.el.dataset.name;
    const x = q.plot ? p.mx : p.x, y = q.plot ? p.my : p.y, now = performance.now();
    // When it was sent, on my clock: the sender's time plus the smallest difference seen lately
    // (the message that came quickest). That difference creeps up again slowly, so a clock that
    // drifts or one lucky message doesn't leave everything later looking late.
    let t = now;
    if (p.t != null) {
      const off = now - p.t;
      q.off = q.off == null || off < q.off ? off : q.off + Math.min(off - q.off, (now - q.got) * 0.02);
      t = p.t + q.off;
      q.late = Math.max(off - q.off, (q.late || 0) * 0.97);      // how late they come, forgotten slowly
    }
    q.got = now;
    const buf = q.buf || (q.buf = []), last = buf[buf.length - 1];
    if (!last) { q.x = x; q.y = y; }
    else if (t - last.t > 250) buf.push({ x: last.x, y: last.y, t: Math.max(last.t, t - 33) });   // it was resting: it sets off now, not slowly since then
    if (buf.length && t <= buf[buf.length - 1].t) t = buf[buf.length - 1].t + 1;
    buf.push({ x, y, t });
    if (buf.length > 60) buf.splice(0, buf.length - 60);
    requestFrame();
  }
  /* Where a pointer is shown at this moment: PTR_DELAY behind, between the moves around then. */
  function playPointer(q, now) {
    const b = q.buf, ph = q.local ? now : now - (q.late == null ? PTR_DELAY : Math.min(300, 45 + q.late));   // (my own study buddy's comes without delay)
    if (!b || !b.length) return false;
    while (b.length > 3 && b[2].t <= ph) b.shift();
    let i = 0;
    while (i < b.length - 1 && b[i + 1].t <= ph) i++;
    let x, y;
    if (i >= b.length - 1 || ph <= b[0].t) { const e = ph <= b[0].t ? b[0] : b[b.length - 1]; x = e.x; y = e.y; }
    else {
      // Catmull-Rom through the moves either side: smooth, and through every one of them.
      const p0 = b[Math.max(0, i - 1)], p1 = b[i], p2 = b[i + 1], p3 = b[Math.min(b.length - 1, i + 2)];
      const u = (ph - p1.t) / (p2.t - p1.t), u2 = u * u, u3 = u2 * u;
      const cr = (a, c, d, e) => 0.5 * (2 * c + (d - a) * u + (2 * a - 5 * c + 4 * d - e) * u2 + (3 * c - a - 3 * d + e) * u3);
      x = cr(p0.x, p1.x, p2.x, p3.x); y = cr(p0.y, p1.y, p2.y, p3.y);
    }
    q.x = x; q.y = y;
    const l = q.trail[q.trail.length - 1];
    if (!l || l.x !== x || l.y !== y) q.trail.push({ x, y, t: now });
    return ph < b[b.length - 1].t;     // still on its way
  }
  /* A point of a pointer -> screen, or null where it can't be seen (off its graph's view). */
  function pointerScreen(q, p) {
    if (!q.plot) return { x: p.x * view.zoom + view.x, y: p.y * view.zoom + view.y, t: p.t };
    const s = q.plot;
    if (!doc.strokes.includes(s)) return null;
    const u = s.w / s.span, lx = (p.x - s.cx) * u, ly = -(p.y - s.cy) * u;
    if (Math.abs(lx) > s.w / 2 || Math.abs(ly) > s.h / 2) return null;
    const w = WB.toWorld(s, lx, ly);
    return { x: w.x * view.zoom + view.x, y: w.y * view.zoom + view.y, t: p.t };
  }
  function drawPointers(now) {
    let moving = false;
    for (const q of pointers.values()) {
      if (playPointer(q, now)) moving = true;
      const at = pointerScreen(q, q);
      q.el.classList.toggle('on', !!at);
      if (!at) continue;
      q.el.style.transform = `translate3d(${at.x}px, ${at.y}px, 0)`;
      if (q.pen) q.trail.length = 0;
      else if (q.trail.length) drawTrail(q.trail, q.color, now, (p) => pointerScreen(q, p), q.buddy ? 650 : 175);
    }
    if (moving) requestFrame();
  }
  /* My study buddy's pointer (js/buddy.js): drawn like the others', and sent to them on a live board. */
  function buddyPointer(p, name) {
    if (!p) { remotePointer('~buddy', null); WB.live.buddyPointer(null); return; }
    // Its pointer: red like mine on a board of my own; on a live board, a lighter shade of my colour (told apart from mine).
    remotePointer('~buddy', { x: p.x, y: p.y, color: WB.live.on() ? WB.buddyTint(myLaserColor()) : myLaserColor(), name, buddy: true, pen: !!p.pen });
    WB.live.buddyPointer(p);
  }
  const myLaserColor = () => (WB.live.on() ? WB.live.myColor() : '#ff2a2a');
  function clearPointers() { for (const id of [...pointers.keys()]) remotePointer(id, null); }
  /* The streak is one tapered ribbon, filled once: narrow and old at the tail, widest at the dot.
     (Drawn as separate overlapping pieces it showed brighter dots wherever the pieces met.) */
  function drawLaser(now) { drawTrail(laser.trail, myLaserColor(), now, null); }
  function drawTrail(tr0, color, now, toScreen, T = 175) {
    while (tr0.length && now - tr0[0].t > T) tr0.shift();
    const P = [];
    for (const p0 of tr0) { const p = toScreen ? toScreen(p0) : p0, l = P[P.length - 1]; if (p && (!l || Math.hypot(p.x - l.x, p.y - l.y) > 0.75)) P.push(p); }
    if (P.length < 2) { if (tr0.length) requestFrame(); return; }
    const n = P.length, L = [], Rt = [];
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
      const k = Math.max(0, 1 - (now - P[i].t) / T), hw = 0.2 + 1.8 * k * (0.35 + 0.65 * i / (n - 1));
      L.push(P[i].x + nx * hw, P[i].y + ny * hw); Rt.push(P[i].x - nx * hw, P[i].y - ny * hw);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.7;
    const c = parseInt(color.slice(1), 16);
    ctx.shadowColor = `rgba(${c >> 16}, ${(c >> 8) & 255}, ${c & 255}, 0.75)`; ctx.shadowBlur = 6;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(L[0], L[1]);
    for (let i = 2; i < L.length; i += 2) ctx.lineTo(L[i], L[i + 1]);
    for (let i = Rt.length - 2; i >= 0; i -= 2) ctx.lineTo(Rt[i], Rt[i + 1]);
    ctx.closePath();
    ctx.fill('nonzero');
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    requestFrame();
  }

  const synced = { x: NaN, y: NaN, zoom: NaN };
  function syncView() {
    if (synced.x === view.x && synced.y === view.y && synced.zoom === view.zoom) return;
    synced.x = view.x; synced.y = view.y; synced.zoom = view.zoom;
    let g = 32 * view.zoom;
    while (g < 18) g *= 2;
    while (g > 72) g /= 2;
    board.style.setProperty('--gs', g + 'px');
    board.style.backgroundPosition = `${(((view.x - 1) % g) + g) % g}px ${(((view.y - 1) % g) + g) % g}px`;
    $('#btn-zoom').textContent = Math.round(view.zoom * 100) + '%';
    if (edit) layoutEdit();
  }

  /* ---- View motion --------------------------------------------------- */
  let motion = null;
  function stopMotion() { if (motion) { motion = null; requestFrame(); } }

  function stepMotion(now, dt) {
    if (!motion) return;
    if (motion.type === 'glide') {            // momentum after a flick, exponential decay like native scrolling
      view.x += motion.vx * dt; view.y += motion.vy * dt;
      const d = Math.pow(0.988, dt);
      motion.vx *= d; motion.vy *= d;
      if (hyp(motion.vx, motion.vy) < 0.02) motion = null;
    } else {                                   // critically damped spring toward a target view
      const t = Math.max(0, (now - motion.t0) / 1000), w = (2 * Math.PI) / 0.4;
      const k = t > 0.75 ? 1 : 1 - (1 + w * t) * Math.exp(-w * t);
      const z = motion.z0 * Math.pow(motion.z1 / motion.z0, k);
      view.zoom = z;
      view.x = W / 2 - (motion.cx0 + (motion.cx1 - motion.cx0) * k) * z;
      view.y = H / 2 - (motion.cy0 + (motion.cy1 - motion.cy0) * k) * z;
      if (k === 1) motion = null;
    }
    baseDirty = true;
    requestFrame();
  }

  /* Move the view so world point (cx, cy) sits at the screen centre at `zoom`. */
  function animateView(cx, cy, zoom, instant) {
    zoom = clamp(zoom, ZOOM_MIN, ZOOM_MAX);
    if (instant || reduceMotion.matches) {
      motion = null; view.zoom = zoom; view.x = W / 2 - cx * zoom; view.y = H / 2 - cy * zoom;
      invalidate(); return;
    }
    motion = { type: 'spring', t0: performance.now(), z0: view.zoom, z1: zoom,
      cx0: (W / 2 - view.x) / view.zoom, cy0: (H / 2 - view.y) / view.zoom, cx1: cx, cy1: cy };
    requestFrame();
  }
  /* Zoom lock (the zoom menu): the zoom stays where it is. Pinching only moves the board, the wheel
     scrolls, and zoom in, zoom out, actual size and fit are off until it is unlocked. */
  const zoomLocked = () => !!settings.zoomLock;
  function setZoomLock(on) {
    settings.zoomLock = !!on; saveSettings(); syncZoomLock();
  }
  function syncZoomLock() {
    const on = zoomLocked();
    $('#btn-zoom').classList.toggle('locked', on);
    for (const m of document.querySelectorAll('#zoom-menu [data-act]')) {
      if (m.dataset.act === 'zoom-lock') m.setAttribute('aria-checked', String(on));
      else m.disabled = on;
    }
  }
  function zoomAt(sx, sy, zoom) {
    if (zoomLocked()) return;
    zoom = clamp(zoom, ZOOM_MIN, ZOOM_MAX);
    const k = zoom / view.zoom;
    view.x = sx - (sx - view.x) * k; view.y = sy - (sy - view.y) * k; view.zoom = zoom;
    invalidateView();
  }
  function zoomStep(factor) {
    if (zoomLocked()) return;
    const target = motion && motion.type === 'spring' ? motion.z1 : view.zoom;
    animateView((W / 2 - view.x) / view.zoom, (H / 2 - view.y) / view.zoom, target * factor);
  }
  function fitView(instant) {
    const b = doc.pages.length ? WB.pagesBounds(doc.pages) : WB.contentBounds(doc.strokes);   // a sheet fits its pages
    if (!b) return animateView(W / 2, H / 2, 1, instant);
    if (doc.pages.length) { const s = sheetSpan('both'); b.w = Math.max(b.w, s.x1 - b.x); }   // (and the LaTeX pages beside them)
    const z = Math.min((W - 150) / b.w, (H - 210) / b.h, 2);
    animateView(b.x + b.w / 2, b.y + b.h / 2, Math.max(z, ZOOM_MIN), instant);
  }

  /* ---- Drawing ------------------------------------------------------- */
  let mode = null;      // 'draw' | 'pan' | 'pinch'
  let live = null;      // stroke in progress
  let holdTimer = 0;

  /* ---- Press and hold to select ------------------------------------------
     With the pen or highlighter, pressing and keeping still (roughly in one place) for a moment
     starts a lasso instead of a dot: draw round what to select. Meanwhile the select tool is
     chosen, so what is selected can be moved, resized and styled; once nothing is selected any
     more (a tap on an empty spot, or a lasso that caught nothing), the pen comes back. */
  let lassoTimer = 0, quickSel = null;   // quickSel: the tool to go back to
  function startQuickLasso() {
    const L = live;
    if (!L || mode !== 'draw' || !L.still || L.snapped || L.tool === 'eraser') return;
    const prev = tools.tool, z = view.zoom;
    endStroke(true);
    setTool('select');
    quickSel = prev;
    mode = 'select';
    selDrag = { id: L.id, x: L.cx0, y: L.cy0, add: false, lasso: [(L.cx0 - view.x) / z, (L.cy0 - view.y) / z],
      move: false, moved: false, lx: L.cx0, ly: L.cy0, dx: 0, dy: 0 };
    try { if (navigator.vibrate) navigator.vibrate(10); } catch (e) {}
    requestFrame();
  }

  function beginStroke(e, tool) {
    mode = 'draw';
    const t = tools[tool], z = view.zoom, now = performance.now();
    const x = (e.clientX - view.x) / z, y = (e.clientY - view.y) / z;
    const hl = tool === 'highlighter';
    // A highlighter is wide with a square tip: raw pointer jitter (a diagonal mouse drag comes in
    // as a staircase) would make its edges wobble and its tip flip, so it is always smoothed a little.
    const sm = hl ? Math.max(settings.smoothing / 100, 0.3) : settings.smoothing / 100;
    // Pressure, when it is on: only from a stylus, and only for the pen (not the highlighter or eraser).
    const pr = settings.pressure && e.pointerType === 'pen' && tool === 'pen' && !WB.DASHES[tools.pen.dash] ? (e.pressure > 0 ? e.pressure : 0.5) : null;
    live = {
      id: e.pointerId, ptype: e.pointerType, t0: now,
      tool: hl ? 'pen' : tool, hl: hl || undefined, color: hl ? tools.highlighter.color : tools.pen.color, width: t.width / z, opacity: t.opacity,
      dash: tool === 'pen' && WB.DASHES[tools.pen.dash] ? tools.pen.dash : undefined,
      press: pr === null ? undefined : [pr], tp: pr,
      points: [x, y], smooth: sm > 0, closed: false,
      tau: sm * 140, sx: x, sy: y, tx: x, ty: y,
      hold: { x: e.clientX, y: e.clientY, t: now, tol: e.pointerType === 'mouse' ? 3 : 7 },
      rest: { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: now, path: 0 },   // where the pen last came to rest (see checkScratch)
      snapped: false, morph: null, final: null,
      still: true, cx0: e.clientX, cy0: e.clientY, trav: 0, tvx: e.clientX, tvy: e.clientY,
    };
    if (hl) live.onHier = !!hierAt(e.clientX, e.clientY);
    WB.buddy.inking(true);
    scheduleHold(holdMs());
    if (tool === 'pen' && settings.scratch) scheduleScratch(scratchMs());
    clearTimeout(lassoTimer);
    if (settings.holdSelect && (tool === 'pen' || tool === 'highlighter')) lassoTimer = setTimeout(startQuickLasso, selectMs());
    requestFrame();
  }

  function addPoint(cx, cy, pressure) {
    const L = live, h = L.hold;
    if (L.still && hyp(cx - L.cx0, cy - L.cy0) > Math.max(10, h.tol * 3)) L.still = false;
    // Nor is ink scribbled round and round on the spot (a blob, a junction dot): count how far the
    // pen travels, in steps of a few pixels so the jitter of a hand holding still adds nothing.
    const tv = hyp(cx - L.tvx, cy - L.tvy);
    if (tv > 3) { L.trav += tv; L.tvx = cx; L.tvy = cy; if (L.trav > 40) L.still = false; }   // it moved away: a stroke, not a press to select (a little wander while waiting is fine; its ink goes when the lasso starts)
    if (L.press && pressure > 0) L.tp += (pressure - L.tp) * 0.6;   // a little smoothing: raw pressure jitters
    const x = (cx - view.x) / view.zoom, y = (cy - view.y) / view.zoom;
    if (L.snapped) {
      // The shape stays in hand until the pen lifts: the pen swings it around its pivot
      // (start point for open shapes, centre for closed ones) and resizes it by its distance from that pivot.
      const X = L.xf;
      if (!X.active) {
        if (hyp(cx - X.cx, cy - X.cy) < h.tol) return;      // ignore jitter while holding still
        X.active = true; X.ax = x; X.ay = y;                // anchor here so the shape doesn't jump
      }
      const d0 = hyp(X.ax - X.px, X.ay - X.py), d1 = hyp(x - X.px, y - X.py);
      if (Math.min(d0, d1) * view.zoom < 6) return;         // too close to the pivot to steer
      X.sc = d1 / d0;                                       // pulling away from the pivot grows the shape, pushing in shrinks it
      X.ang = Math.atan2(y - X.py, x - X.px) - Math.atan2(X.ay - X.py, X.ax - X.px);
      if (!L.morph) applyXf(L);
      requestFrame();
      return;
    }
    if (hyp(cx - h.x, cy - h.y) > h.tol) { h.x = cx; h.y = cy; h.t = performance.now(); }
    // Resting, for scratching out: not just staying near one spot (a small blob scribbled on the
    // spot does that) but hardly moving at all, so the way the pen travels counts too.
    const r = L.rest;
    r.path += hyp(cx - r.lx, cy - r.ly); r.lx = cx; r.ly = cy;
    if (hyp(cx - r.x, cy - r.y) > h.tol || r.path > h.tol * 2) { r.x = cx; r.y = cy; r.t = performance.now(); r.path = 0; }
    L.tx = x; L.ty = y;
    if (L.tau > 0) return;                    // smoothing on: the frame loop pulls the stroke toward the pointer
    const p = L.points, n = p.length;
    if (p[n - 2] !== x || p[n - 1] !== y) { p.push(x, y); if (L.press) L.press.push(L.tp); }
  }

  function stepLive(now, dt) {
    const L = live;
    if (L.morph) {                            // spring the hand-drawn stroke into its clean shape
      const m = L.morph, t = Math.max(0, (now - m.t0) / 1000), w = (2 * Math.PI) / 0.32;
      if (t > 0.55) applyFinal(L);
      else {
        const k = 1 - (1 + w * t) * Math.exp(-w * t), p = L.base;
        for (let i = 0; i < p.length; i++) p[i] = m.from[i] + (m.to[i] - m.from[i]) * k;
        applyXf(L);
        requestFrame();
      }
    } else if (L.tau > 0 && !L.snapped) {
      const dx = L.tx - L.sx, dy = L.ty - L.sy;
      if (hyp(dx, dy) * view.zoom > 0.25) {
        const a = 1 - Math.exp(-dt / L.tau);
        L.sx += dx * a; L.sy += dy * a;
        L.points.push(L.sx, L.sy);
        if (L.press) L.press.push(L.tp);
        requestFrame();
      }
    }
  }

  const SHAPE_KEYS = { line: 'sLine', polyline: 'sPolyline', curve: 'sCurve', triangle: 'sTriangle', rectangle: 'sRectangle',
    square: 'sSquare', quadrilateral: 'sQuad', circle: 'sCircle', ellipse: 'sEllipse' };
  function scheduleHold(ms) {
    clearTimeout(holdTimer);
    if (settings.snap) holdTimer = setTimeout(checkHold, ms);
  }
  function checkHold() {
    if (!live || live.snapped || mode !== 'draw') return;
    const el = performance.now() - live.hold.t, wait = holdMs();
    if (el < wait - 4) return scheduleHold(wait - el);
    if (!trySnap()) { live.hold.t = performance.now(); scheduleHold(wait); }
  }
  function trySnap() {
    const L = live, p = L.points;
    if (L.tau > 0) p.push(L.tx, L.ty);
    let len = 0;
    for (let i = 2; i < p.length; i += 2) len += hyp(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    if (len * view.zoom < 24) return false;
    if (L.still && settings.holdSelect && L.tool !== 'eraser') return false;   // a wobble on the spot while pressing to select: the lasso comes, not a shape
    {                                                     // a blob (ink gone round and round in a spot a few pen widths across) is not a shape
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
      const size = Math.max(x1 - x0, y1 - y0);
      if (len > size * 4 && (size * view.zoom < 20 || size < L.width * 5)) return false;
    }
    if (L.tau > 0 && L.press) L.press.push(L.tp);
    const res = WB.recognize(p);
    if (!res) { if (L.tau > 0) { p.length -= 2; if (L.press) L.press.length--; } return false; }
    L.snapped = true; L.final = res; L.press = undefined;      // a clean shape has an even line
    const pivot = res.closed ? WB.centroid(res.points) : [res.points[0], res.points[1]];
    L.xf = { px: pivot[0], py: pivot[1], cx: L.hold.x, cy: L.hold.y, ax: 0, ay: 0, ang: 0, sc: 1, active: false };
    L.theta0 = shapeAngle(res); L.extra = new Set(); L.shift = false;
    if (reduceMotion.matches) applyFinal(L);
    else {
      const from = WB.resampleFlat(p, 96);
      L.morph = { from, to: WB.morphTarget(res, from, 96), t0: performance.now() };
      L.base = from.slice(); L.points = from.slice(); L.smooth = false; L.closed = false;
    }
    toast(tr(SHAPE_KEYS[res.type] || (res.points.length === 10 ? 'sPentagon' : 'sHexagon')));
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) {}
    requestFrame();
    return true;
  }
  function applyFinal(L) {
    L.base = L.final.points; L.points = new Array(L.base.length);
    L.smooth = L.final.smooth; L.closed = L.final.closed; L.shape = L.final.type;
    L.morph = null; L.final = null;
    applyXf(L);
  }
  /* The angle a snapped shape is measured by: from its start to its end for open shapes (line,
     polyline, curve), its longest side for polygons, its long axis for an ellipse. A circle has none. */
  function shapeAngle(res) {
    const p = res.points, n = p.length >> 1;
    if (res.type === 'circle' || n < 2) return null;
    if (!res.closed) return Math.atan2(p[2 * n - 1] - p[1], p[2 * n - 2] - p[0]);
    if (res.type === 'ellipse') {
      const c = WB.centroid(p);
      let far = 0, a = 0;
      for (let i = 0; i < n; i++) { const d = hyp(p[2 * i] - c[0], p[2 * i + 1] - c[1]); if (d > far) { far = d; a = Math.atan2(p[2 * i + 1] - c[1], p[2 * i] - c[0]); } }
      return a;
    }
    let long = 0, a = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, dx = p[2 * j] - p[2 * i], dy = p[2 * j + 1] - p[2 * i + 1], d = hyp(dx, dy);
      if (d > long) { long = d; a = Math.atan2(dy, dx); }
    }
    return a;
  }
  /* Another finger on the screen (put down after the shape snapped) or Shift snaps the shape's
     angle to 45° steps, like turning a selection; lifting it lets the shape turn freely again. */
  const snap45 = (L) => L.theta0 != null && (L.shift || (L.extra && L.extra.size > 0));
  function resnap() {
    const L = live;
    if (!L || !L.snapped) return;
    if (!L.morph) applyXf(L);
    requestFrame();
  }
  /* points = base rotated and scaled about the pivot. */
  function applyXf(L) {
    const X = L.xf, b = L.base, p = L.points;
    let ang = X.ang;
    if (snap45(L)) { const q = Math.PI / 4, t = L.theta0 + ang; ang += Math.round(t / q) * q - t; }
    const c = Math.cos(ang) * X.sc, s = Math.sin(ang) * X.sc;
    for (let i = 0; i < b.length; i += 2) {
      const dx = b[i] - X.px, dy = b[i + 1] - X.py;
      p[i] = X.px + dx * c - dy * s; p[i + 1] = X.py + dx * s + dy * c;
    }
  }

  function endStroke(cancel) {
    clearTimeout(holdTimer); clearTimeout(lassoTimer); clearTimeout(scratchTimer);
    WB.buddy.inking(false);
    const L = live;
    live = null; mode = null;
    requestFrame();
    // Only a tap can be the first half of a double tap (see doubleOnText). Writing quickly starts
    // strokes close together (π: the top bar, then both legs from it), and a real stroke followed
    // by a press near where it began must not pick what is there.
    if (L && lastDown && lastDown.type === L.ptype) {
      const p = L.points, z = view.zoom;
      let far = hyp(L.tx - p[0], L.ty - p[1]) * z;               // (with smoothing, the points lag behind the pen)
      for (let i = 0; i < p.length && far < 4; i += 2) far = Math.max(far, hyp(p[i] - p[0], p[i + 1] - p[1]) * z);
      if (far >= 4 || performance.now() - L.t0 > 250 || L.snapped) lastDown = null;
    }
    if (L) inkEndAt = performance.now();
    if (cancel || !L) return updateChrome();
    if (L.deselect && performance.now() - L.t0 < 350) {          // the tap that deselected: not a dot
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < L.points.length; i += 2) { x0 = Math.min(x0, L.points[i]); x1 = Math.max(x1, L.points[i]); y0 = Math.min(y0, L.points[i + 1]); y1 = Math.max(y1, L.points[i + 1]); }
      if (Math.max(x1 - x0, y1 - y0) * view.zoom < 6) return updateChrome();
    }
    if (L.final) applyFinal(L);
    else if (L.tau > 0 && !L.snapped) { L.points.push(L.tx, L.ty); if (L.press) L.press.push(L.tp); }   // smoothing lags the pen: finish at the pen (never on a snapped shape)
    if (L.tool === 'eraser') { applyEraser(L); return updateChrome(); }
    const s = { tool: L.tool, color: L.color, width: L.width, opacity: L.opacity, points: L.points, smooth: L.smooth, closed: L.closed };
    if (L.shape) s.shape = L.shape;
    if (L.dash) s.dash = L.dash;
    if (L.hl) {
      s.hl = true;
      // Settle the finished line: drop the small wiggles and draw it as a smooth curve.
      if (!s.shape && s.points.length > 4) {
        const pairs = [];
        for (let i = 0; i < s.points.length; i += 2) pairs.push([s.points[i], s.points[i + 1]]);
        const kept = WB.rdp(pairs, s.width * 0.06);
        s.points = kept.flat(); s.smooth = true;
      }
    }
    if (L.press && L.press.length === s.points.length >> 1) s.press = L.press.map((v) => Math.round(v * 100) / 100);
    if (s.shape && s.tool === 'pen') { const v = WB.vec.fromStroke(s); if (v) WB.vec.set(s, v.bez, v.brk); }   // a snapped shape is a vector line, editable point by point
    const pieces = !s.shape ? splitOnItems(s) : null;
    if (pieces) {                               // across a hierarchical item's edge: the part on it lies on it, the rest stays on the board
      const now = performance.now();
      for (const p of pieces) { p._at = now; doc.strokes.push(p); }
      record({ type: 'batch', list: pieces.map((p) => ({ type: 'add', stroke: p })) });
      return invalidate();
    }
    s._at = performance.now();
    doc.strokes.push(s);
    if (!baseDirty) { worldTransform(bctx); WB.paint(bctx, s); }
    record({ type: 'add', stroke: s });
    if (s.on) invalidate();                   // it lies on a hierarchical item: drawn with it (see WB.paintHier)
  }

  /* ---- Erasing ------------------------------------------------------------
     An eraser stroke becomes part of every object it passes over (see WB.paint), so it moves,
     turns and gets copied with them. A line erased away completely is removed instead, and an
     eraser that touched nothing leaves nothing behind. One undo step.
     A vector line is cut instead (an eraser at least half strong): what the eraser passed over is
     gone, and what is left stays vector lines, still editable point by point (see WB.vec.cut). */
  function applyEraser(L) {
    const E = { tool: 'eraser', width: L.width, opacity: L.opacity, smooth: !!L.smooth, points: L.points.slice() };
    const len = WB.pathLength(E.points), eb = WB.boundsOf(E);
    const pts = WB.resampleFlat(E.points, Math.max(2, Math.min(400, Math.ceil(len / Math.max(1e-6, E.width / 3)) + 1)));
    const edits = [], gone = [], splits = [];
    doc.strokes.forEach((o, i) => {
      if (o.tool === 'eraser' || o.hier || WB.live.heldByOther(o)) return;   // (a hierarchical item is never erased, only what lies on it)
      const b = WB.boundsOf(o);
      if (b.x1 < eb.x0 || b.x0 > eb.x1 || b.y1 < eb.y0 || b.y0 > eb.y1) return;
      let touch = false;
      for (let k = 0; k < pts.length && !touch; k += 2) touch = WB.hit(o, pts[k], pts[k + 1], E.width / 2);
      if (!touch) return;
      if (o.bez && o.tool === 'pen' && E.opacity >= 0.5) {
        const pieces = WB.vec.cut(o, [plainEraser(E)]);
        if (pieces === null) return;                    // it only grazed the line's edge
        if (!pieces.length) gone.push({ i, s: o });
        else splits.push({ i, s: o, pieces: pieces.map((pc) => vecPiece(o, pc)) });
        return;
      }
      const after = (o.erase || []).map((e) => e).concat(plainEraser(E));
      if (E.opacity >= 0.5 && erasedAway(o, after)) gone.push({ i, s: o });
      else edits.push({ type: 'edit', s: o, before: { erase: o.erase }, after: { erase: after } });
    });
    if (!edits.length && !gone.length && !splits.length) return;
    for (const a of edits) retext(a.s, a.after);
    const ops = gone.concat(splits).sort((a, b) => b.i - a.i);
    for (const op of ops) {
      if (op.pieces) { doc.strokes.splice(op.i, 1, ...op.pieces); if (selection.delete(op.s)) for (const c of op.pieces) selection.add(c); }
      else { doc.strokes.splice(op.i, 1); selection.delete(op.s); }
    }
    record({ type: 'batch', list: edits.concat(gone.length ? [{ type: 'remove', items: gone }] : [], splits.map((x) => ({ type: 'split', s: x.s, pieces: x.pieces }))) });
    invalidate();
    if (selection.size) selectionChanged();
  }
  /* A piece of vector line s (a path from WB.vec.cut): a new line like it, with that path. */
  function vecPiece(s, pc, keep) {
    const c = cloneObject(s);
    delete c.shape; delete c.press;
    if (keep && keep.length) c.erase = keep.map(plainEraser); else delete c.erase;
    return WB.vec.set(c, pc.bez, pc.brk, false);
  }
  /* Is all of this line covered by its erasing (its whole width, along its whole length)? */
  function erasedAway(o, erase) {
    if (!o.points || o.rings || o.tool !== 'pen') return false;
    const test = { erase }, len = WB.pathLength(o.points);
    const pts = o.points.length > 2 ? WB.resampleFlat(o.points, Math.max(2, Math.min(800, Math.ceil(len / Math.max(1e-6, o.width / 2)) + 1))) : o.points;
    for (let k = 0; k < pts.length; k += 2) if (!WB.covered(test, pts[k], pts[k + 1], o.width * 0.8)) return false;
    return true;
  }

  /* ---- Scratching out ---------------------------------------------------
     A tight back-and-forth scribble over something, like crossing out a mistake on paper, then
     the pen held still for a moment (Settings: scratch-out hold, 0.5 s to start with), deletes
     what it covers instead of being drawn. Without the hold it stays an ordinary line, so quick
     shading is never mistaken for it. The scribble has to reverse direction sharply at least
     twice and go back and forth over its area (its length well over its size). Only objects it
     really covers go: it has to pass over them (a closed shape anywhere inside it too) more than
     once and cover a fair part of their extent. Hierarchical items are never scratched out (like
     erasing, it only takes what lies on them). Undo brings everything back. */
  let scratchTimer = 0;
  function scheduleScratch(ms) { clearTimeout(scratchTimer); scratchTimer = setTimeout(checkScratch, ms); }
  function checkScratch() {
    const L = live;
    if (!L || mode !== 'draw' || L.snapped || L.tool !== 'pen' || L.hl || !settings.scratch) return;
    const wait = scratchMs(), el = performance.now() - L.rest.t;
    if (el < wait - 4) return scheduleScratch(wait - el);
    if (!L.still && L.scratchTried !== L.rest.t) {          // (the same scribble held on is not checked again)
      L.scratchTried = L.rest.t;
      const pts = L.tau > 0 ? L.points.concat(L.tx, L.ty) : L.points;
      if (scratchOut({ points: pts, width: L.width }, L.rest.t - L.t0)) return endStroke(true);
    }
    scheduleScratch(wait);
  }
  const scratchCtx = document.createElement('canvas').getContext('2d');
  /* A closed shape, or a line drawn round to where it started (a hand-drawn loop). */
  function loopLike(o) {
    if (o.closed) return true;
    const p = o.points, n = p.length;
    if (n < 8) return false;
    const b = WB.fullBounds(o), size = Math.max(b.x1 - b.x0, b.y1 - b.y0);
    return hyp(p[0] - p[n - 2], p[1] - p[n - 1]) < 0.2 * size;
  }
  const closedPath = (o) => { const q = new Path2D(); WB.trace({ ...o, closed: true, _path: undefined }, q); return q; };
  function scratchOut(s, ms) {
    if (ms > 12000) return false;
    const p = s.points, n = p.length >> 1;
    if (n < 10) return false;
    let len = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = p[2 * i], y = p[2 * i + 1];
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      if (i) len += hyp(x - p[2 * i - 2], y - p[2 * i - 1]);
    }
    const size = Math.max(x1 - x0, y1 - y0);
    // A blob (a junction dot, a filled-in full stop) is ink packed into a spot a few pen widths
    // across: that is drawing, never crossing out, whatever lies under it.
    if (size * view.zoom < 20 || size < s.width * 5 || len < size * 2) return false;
    // Sharp reversals, counted along the path resampled at an even spacing (so jitter doesn't count).
    const R = WB.resampleFlat(p, Math.min(400, Math.max(24, Math.round(len * view.zoom / 4))));
    let turns = 0, lastTurn = -9;
    for (let i = 2; i < R.length / 2 - 2; i++) {
      const ax = R[2 * i] - R[2 * i - 4], ay = R[2 * i + 1] - R[2 * i - 3], bx = R[2 * i + 4] - R[2 * i], by = R[2 * i + 5] - R[2 * i + 1];
      const la = hyp(ax, ay), lb = hyp(bx, by);
      if (!la || !lb) continue;
      if ((ax * bx + ay * by) / (la * lb) < -0.3 && i - lastTurn > 2) { turns++; lastTurn = i; }   // turned by more than about 107°
    }
    if (turns < 2) return false;
    // What it covers: the scribble passes over it often, and spans a good part of it.
    const tol = Math.max(s.width * 1.5, 8 / view.zoom), victims = [];
    // Only what lies near the scribble is looked at (the grid index; what lies on an item comes with it),
    // so pausing the pen on a big board doesn't hold up the line.
    const near = new Set();
    for (const i of inView(x0 - tol, y0 - tol, x1 + tol, y1 + tol)) {
      const o = doc.strokes[i];
      near.add(o);
      if (o.hier && index.groups) for (const m of index.groups.get(o.hier.id) || []) near.add(m);
    }
    for (let i = 0; i < doc.strokes.length; i++) {
      const o = doc.strokes[i];
      if (!near.has(o) || o.tool === 'eraser' || o.hier || WB.live.heldByOther(o)) continue;
      // On its line, or (for a closed shape) anywhere inside it: a big shape is scratched out over its middle.
      const inside = o.tool === 'pen' && !o.hl && loopLike(o), path = inside && (o.closed ? WB.pathOf(o) : closedPath(o));
      let hits = 0;
      for (let k = 0; k < R.length; k += 2) if (WB.hit(o, R[k], R[k + 1], tol) || (inside && scratchCtx.isPointInPath(path, R[k], R[k + 1]))) hits++;
      if (hits < 2) continue;
      const b = WB.boundsOf(o), ow = b.x1 - b.x0, oh = b.y1 - b.y0;
      const cw = Math.max(0, Math.min(b.x1, x1 + tol) - Math.max(b.x0, x0 - tol)), ch = Math.max(0, Math.min(b.y1, y1 + tol) - Math.max(b.y0, y0 - tol));
      // Much of it along one side and some of it along the other (a scribble across a long line or a tall shape).
      const fx = ow < 1e-6 ? 1 : cw / ow, fy = oh < 1e-6 ? 1 : ch / oh;
      const covered = Math.max(fx, fy) >= 0.45 && Math.min(fx, fy) >= 0.3;
      if (covered) victims.push({ i, s: o });
    }
    if (!victims.length) return false;
    for (let k = victims.length - 1; k >= 0; k--) { doc.strokes.splice(victims[k].i, 1); selection.delete(victims[k].s); }
    record({ type: 'remove', items: victims });
    invalidate(); selectionChanged();
    toast(tr('tScratched'), tr('undo'), undo);
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {}
    return true;
  }

  /* ---- Flood fill ----------------------------------------------------
     Fill the closed shape under a screen point. If nothing encloses the point
     the fill is cancelled rather than flooding the canvas. */
  function fillAt(cx, cy, color) {
    if (live) return;
    const z = view.zoom, wx = (cx - view.x) / z, wy = (cy - view.y) / z;
    // Dropped on a line, a text or an earlier fill: that object takes the colour (and a dashed
    // line stays dashed), rather than a filled copy of its shape being laid over it.
    const target = objectAtWorld(wx, wy, 3 / z);
    if (target && target.hier) return pourInto(target, wx, wy, color);
    if (target && target.tool === 'fill' && target.color !== color && !reduceMotion.matches && repour(target, wx, wy, color)) return;
    if (target) {
      if (target.color !== color) { const before = { color: target.color }; retext(target, { color }); record({ type: 'edit', s: target, before, after: { color } }); invalidate(); }
      return;
    }
    const cb = WB.contentBounds(doc.strokes), none = () => toast(tr('tNoShape'));
    if (!cb) return none();
    const m = 6 / z, full = { x: cb.x - m, y: cb.y - m, w: cb.w + 2 * m, h: cb.h + 2 * m };
    if (wx < full.x || wy < full.y || wx > full.x + full.w || wy > full.y + full.h) return none();
    // Look around the drop point at screen resolution first. If the shape runs off that area,
    // look again in a wider area, and so on until the whole drawing is covered. The resolution
    // only drops when an area gets too big to check at screen resolution, so a small shape
    // drawn while zoomed far in is filled as finely as it was drawn.
    const scaleFor = (b) => Math.min(z * dpr, Math.sqrt(16e6 / (b.w * b.h)));
    const clip = (hw, hh) => {
      const x0 = Math.max(full.x, wx - hw), y0 = Math.max(full.y, wy - hh), x1 = Math.min(full.x + full.w, wx + hw), y1 = Math.min(full.y + full.h, wy + hh);
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    };
    let hw = (W * 0.75) / z, hh = (H * 0.75) / z, res;
    for (;;) {
      const r = clip(hw, hh), whole = r.w >= full.w - 1e-6 && r.h >= full.h - 1e-6;
      res = WB.flood(doc.strokes, r, scaleFor(r), wx, wy);
      if (res.status !== 'open' || whole) break;
      hw *= 3; hh *= 3;
    }
    if (res.status !== 'ok') return none();
    const s = { tool: 'fill', color, width: 0, opacity: 1, under: res.under, rings: res.rings };
    finishFill();
    doc.strokes.push(s);
    if (reduceMotion.matches) { if (!baseDirty) { worldTransform(bctx); WB.paint(bctx, s); } }
    else startPour(s, res.flow);
    record({ type: 'add', stroke: s });
    if (s.on) invalidate();
    requestFrame();
  }
  /* A colour dropped on an earlier fill: the new paint runs out from the drop point over the old one,
     like a fresh fill, and the fill takes the colour when it has spread. False when the flood finds no
     enclosed area around the point (the colour is then simply applied). */
  function repour(f, wx, wy, color) {
    const z = view.zoom, others = doc.strokes.filter((o) => o !== f), b = WB.boundsOf(f), m = 6 / z;
    const r = { x: b.x0 - m, y: b.y0 - m, w: b.x1 - b.x0 + 2 * m, h: b.y1 - b.y0 + 2 * m };
    const res = WB.flood(others, r, Math.min(z * dpr, Math.sqrt(16e6 / (r.w * r.h))), wx, wy);
    if (res.status !== 'ok') return false;
    finishFill();
    const apply = () => {
      if (doc.strokes.includes(f) && f.color !== color) { const before = { color: f.color }; retext(f, { color }); record({ type: 'edit', s: f, before, after: { color } }); }
      invalidate();
    };
    startPour({ ...f, color, _path: undefined }, res.flow, { apply, hide: f, old: f });
    invalidate();
    return true;
  }
  /* Pour it: the paint runs outward from the drop point along the flow field worked out during the flood. */
  function startPour(s, fl, extra) {
    const img = document.createElement('canvas');
    img.width = fl.gw; img.height = fl.gh;
    const reach = fl.max * fl.cw * view.zoom;     // how far the paint travels, in screen pixels
    fillAnim = { s, flow: fl, img, ictx: img.getContext('2d'), px: new ImageData(fl.gw, fl.gh), t0: performance.now(), dur: clamp(380 + reach * 0.8, 460, 1000), ...extra };
  }
  /* A colour dropped on a hierarchical item. Over the item's own area it fills the item anew: the
     paint runs out from the drop point like any fill, under what lies on the item, and the item
     takes the colour when it has spread. Dropped inside a shape drawn on the item, that shape is
     filled, like on paper (the fill lies on the item). */
  function pourInto(h, wx, wy, color) {
    const z = view.zoom, on = doc.strokes.filter((o) => o.on === h.hier.id), P = WB.hierParts(h);
    const line = { ...h, _path: undefined, _hp: undefined };
    delete line.hier;
    const b = WB.boundsOf(h), m = 6 / z, r = { x: b.x0 - m, y: b.y0 - m, w: b.x1 - b.x0 + 2 * m, h: b.y1 - b.y0 + 2 * m };
    const res = WB.flood([line].concat(on), r, Math.min(z * dpr, Math.sqrt(16e6 / (r.w * r.h))), wx, wy);
    finishFill();
    let own = res.status !== 'ok';
    if (!own) {                                 // the flood spread across nearly all of the item: its own area
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const q of res.rings) for (let i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); y0 = Math.min(y0, q[i + 1]); y1 = Math.max(y1, q[i + 1]); }
      own = x1 - x0 >= 0.85 * (b.x1 - b.x0 - 2 * h.width) && y1 - y0 >= 0.85 * (b.y1 - b.y0 - 2 * h.width);
    }
    if (own) {
      if (h.hier.fill === color) return;
      const apply = () => {
        if (!doc.strokes.includes(h) || h.hier.fill === color) return invalidate();
        const before = { hier: h.hier }, after = { hier: { ...h.hier, fill: color } };
        retext(h, after); record({ type: 'edit', s: h, before, after }); invalidate();
      };
      if (reduceMotion.matches || res.status !== 'ok') return apply();
      startPour({ tool: 'fill', color, width: 0, opacity: 1, rings: [P.poly] }, res.flow, { apply, top: [line, P.label].concat(on) });
      return requestFrame();
    }
    const s = { tool: 'fill', color, width: 0, opacity: 1, under: res.under, rings: res.rings };
    doc.strokes.push(s);
    if (!reduceMotion.matches) startPour(s, res.flow);
    record({ type: 'add', stroke: s });
    invalidate();
  }
  /* The topmost line, text or fill at a board point (pictures and erasers don't count). */
  function objectAtWorld(x, y, tol) {
    for (let i = doc.strokes.length - 1; i >= 0; i--) {
      const s = doc.strokes[i];
      if ((s.tool === 'pen' || s.tool === 'text' || s.tool === 'fill') && !WB.live.heldByOther(s) && WB.hit(s, x, y, tol)) return s;
    }
    return null;
  }
  /* The fill that is still spreading. It stays out of `base` until it has finished. */
  let fillAnim = null;
  function finishFill() {
    const a = fillAnim;
    if (!a) return;
    fillAnim = null;
    if (a.apply) return a.apply();               // a hierarchical item filled anew (see pourInto)
    indexOk = false;                             // (a new object on the board)
    if (!baseDirty && doc.strokes[doc.strokes.length - 1] === a.s && !a.s.on) { worldTransform(bctx); WB.paint(bctx, a.s); }
    else baseDirty = true;
  }
  function drawFillAnim(now) {
    const a = fillAnim, f = a.flow, t = clamp((now - a.t0) / a.dur, 0, 1);
    // Thick paint: one smooth, even swell out of the drop point that eases gently to rest at the outline.
    const u = Math.min(1, t / 0.2), ease = (1 - Math.pow(1 - t, 2.2)) * u * (2 - u);   // soft start, long smooth settle
    const front = (f.max + 5) * ease, d = f.dist, px = a.px.data;
    for (let i = 0, o = 3; i < d.length; i++, o += 4) {
      const v = (front - d[i]) * 0.4;              // a rounded edge about two and a half cells wide
      px[o] = v <= 0 ? 0 : v >= 1 ? 255 : v * 255;
    }
    a.ictx.putImageData(a.px, 0, 0);
    // Paint the finished fill, keep only the part the liquid has reached, then lay it on the board.
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.globalCompositeOperation = 'source-over'; sctx.globalAlpha = 1;
    sctx.clearRect(0, 0, scratch.width, scratch.height);
    worldTransform(sctx);
    sctx.fillStyle = a.s.color; sctx.globalAlpha = a.s.opacity;
    sctx.fill(WB.pathOf(a.s), 'evenodd');
    sctx.globalAlpha = 1; sctx.globalCompositeOperation = 'destination-in';
    sctx.imageSmoothingEnabled = true; sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(a.img, f.x, f.y, f.gw * f.cw, f.gh * f.ch);
    if (a.old) {                                 // recolouring a fill: the old colour shows where the new one hasn't reached yet
      sctx.globalCompositeOperation = 'destination-over'; sctx.fillStyle = a.old.color; sctx.globalAlpha = a.old.opacity;
      sctx.fill(WB.pathOf(a.old), 'evenodd'); sctx.globalAlpha = 1;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = a.s.under ? 'destination-over' : 'source-over';
    ctx.drawImage(scratch, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    if (a.top) { worldTransform(ctx); WB.paintHier(ctx, null, a.top); ctx.setTransform(1, 0, 0, 1, 0, 0); }   // its outline, name and ink stay on top of the paint
    requestFrame();
  }

  /* Drag a colour out of the dock and drop it on the canvas to fill. A plain tap still just picks the colour. */
  function dragToFill(el, getColor) {
    const blob = $('#drop-blob');
    let d = null, suppress = false;
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      d = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false };
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
    });
    el.addEventListener('pointermove', (e) => {
      if (!d || e.pointerId !== d.id) return;
      if (!d.on) {
        if (hyp(e.clientX - d.x, e.clientY - d.y) < 8) return;
        d.on = true; closePopovers();
        blob.style.setProperty('--c', getColor()); blob.classList.add('on');
      }
      blob.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    });
    const end = (e) => {
      if (!d || e.pointerId !== d.id) return;
      const was = d; d = null;
      if (!was.on) return;
      blob.classList.remove('on');
      suppress = true; setTimeout(() => { suppress = false; }, 80);
      if (e.type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY) === canvas) fillAt(e.clientX, e.clientY, getColor());
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('click', (e) => { if (suppress) { suppress = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  }

  /* ---- Selection -----------------------------------------------------
     A click selects the object under the pointer, a drag draws a lasso.
     With Ctrl/Cmd held a click toggles one object and a lasso adds to the selection. */
  const selection = new Set();
  let selDrag = null;
  let plotActive = null, plotDrag = null;   // the graph open for exploring, and the pointers dragging inside it (see "Graphs")   // { id, x, y, add, lasso: [world points] | null }

  /* The object under a screen point: the topmost wins; fills poured beneath the ink count as
     below everything else. skip: one object to look through. */
  function objectAt(cx, cy, skip) {
    const z = view.zoom, x = (cx - view.x) / z, y = (cy - view.y) / z;
    let hit = null, under = null;
    for (let i = doc.strokes.length - 1; i >= 0 && !hit; i--) {
      const s = doc.strokes[i];
      if (s === skip || WB.live.heldByOther(s) || !WB.hit(s, x, y, 6 / z)) continue;   // (someone else is working on it)
      if (s.tool === 'fill' && s.under) under = under || s; else hit = s;
    }
    return hit || under;
  }
  /* What a double tap picks at a screen point: the object there, or else the group whose box holds
     the point (a group is picked by tapping anywhere within it, not only on its ink). */
  function pickAt(cx, cy, skip) {
    const hit = objectAt(cx, cy, skip);
    if (hit) return hit;
    const z = view.zoom, x = (cx - view.x) / z, y = (cy - view.y) / z, pad = 6 / z, boxes = new Map();
    for (const s of doc.strokes) {
      const g = outer(s);
      if (!g || s === skip || s.tool === 'eraser') continue;
      const b = WB.boundsOf(s), q = boxes.get(g);
      if (!q) boxes.set(g, { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, top: s });
      else { q.x0 = Math.min(q.x0, b.x0); q.y0 = Math.min(q.y0, b.y0); q.x1 = Math.max(q.x1, b.x1); q.y1 = Math.max(q.y1, b.y1); q.top = s; }
    }
    let best = null, bi = -1;
    for (const q of boxes.values()) {
      if (x < q.x0 - pad || x > q.x1 + pad || y < q.y0 - pad || y > q.y1 + pad || WB.live.heldByOther(q.top)) continue;
      const i = doc.strokes.indexOf(q.top);           // the group drawn last wins
      if (i > bi) { bi = i; best = q.top; }
    }
    return best;
  }
  function selectAt(cx, cy, add, dbl) {
    const hit = objectAt(cx, cy) || (dbl ? pickAt(cx, cy) : null);
    const all = hit ? members(hit) : [];                  // a group is picked (and let go) as a whole
    if (add) { if (hit && selection.has(hit)) for (const m of all) selection.delete(m); else for (const m of all) selection.add(m); }
    else { selection.clear(); for (const m of all) selection.add(m); }
    selectionChanged();
  }
  function selectLasso(poly, add) {
    if (!add) selection.clear();
    if (poly.length >= 6) for (const s of doc.strokes) if (!WB.live.heldByOther(s) && WB.inLasso(s, poly)) selection.add(s);
    selectionChanged();
  }
  function clearSelection() { if (selection.size) { selection.clear(); selectionChanged(); } }
  /* Is this tap with the select tool the second of a double tap? */
  let selTap = null;
  function selDouble(x, y, type) {
    const p = selTap, now = performance.now();
    selTap = { x, y, t: now, type };
    return !!p && now - p.t < 450 && p.type === type && hyp(x - p.x, y - p.y) < (type === 'touch' ? 26 : 12);
  }

  /* Is this screen point on the highlight box of something already selected? (Pressing there drags the selection.) */
  function onSelection(cx, cy) {
    const z = view.zoom, x = (cx - view.x) / z, y = (cy - view.y) / z, pad = 6 / z, F = selFrame();
    if (!F) return false;
    const L = WB.toLocal(F, x, y);
    return Math.abs(L.x) <= F.w / 2 + pad && Math.abs(L.y) <= F.h / 2 + pad;
  }
  function translate(items, dx, dy) {
    for (const s of items) {
      if (s.tool === 'text' || s.tool === 'image' || s.tool === 'plot') { s.x += dx; s.y += dy; }
      else for (const p of s.rings || (s.bez ? [s.points, s.bez] : [s.points])) for (let i = 0; i < p.length; i += 2) { p[i] += dx; p[i + 1] += dy; }
      if (s.erase) for (const e of s.erase) { const p = e.points; for (let i = 0; i < p.length; i += 2) { p[i] += dx; p[i + 1] += dy; } delete e._path; }   // its erasing goes with it
      delete s._path; delete s._opath; delete s._b; delete s._fb;
    }
    // Only lifted objects moved (see lift): the board beneath stays as it is.
    if (lifted && [...items].every((s) => lifted.set.has(s))) requestFrame();
    else invalidate();
  }
  /* Abandon a lasso or move in progress, putting moved objects back. */
  function cancelSelDrag() {
    const d = selDrag;
    selDrag = null;
    if (d && d.moved) { translate(selection, -d.dx, -d.dy); WB.live.release(); }
    requestFrame();
  }
  function selectionChanged() {
    if (quickSel && !selection.size && !selDrag) { const t = quickSel; quickSel = null; setTool(t); }   // (see "Press and hold to select")
    if (vsel && !(selection.size === 1 && selection.has(vsel.s))) vsel = null;
    for (const s of [...selection]) if (outer(s) || s.hier) for (const m of members(s)) selection.add(m);   // never part of a group (nor an item without what lies on it)
    for (const s of [...selection]) if (WB.live.heldByOther(s)) selection.delete(s);
    const n = units(selection).length;
    $('#sel-bar').classList.toggle('on', n > 0);
    if (n) $('#sel-count').textContent = tr('selected', { n });
    fitSelBar();
    showStyleBar();
    requestFrame();
  }
  async function deleteSelection() {
    // A hierarchical item with anything inside: everything inside it goes too, so ask first.
    const full = selItems().filter((s) => s.hier && (s.hier.doc.strokes.length || s.hier.doc.pages.some((p) => p.src)));
    if (full.length && !(await ask(tr('hierDeleteAsk', { t: full.map((s) => '“' + s.hier.name + '”').join(', ') }), tr('delete')))) return;
    const items = [...selection].map((s) => ({ i: doc.strokes.indexOf(s), s })).filter((it) => it.i >= 0).sort((a, b) => a.i - b.i);
    if (!items.length) return;
    for (let k = items.length - 1; k >= 0; k--) doc.strokes.splice(items[k].i, 1);
    clearSelection();
    record({ type: 'remove', items });
    invalidate();
    toast(tr('deleted'), tr('undo'), undo);
  }
  function drawSelection() {
    const z = view.zoom, accent = getComputedStyle(root).getPropertyValue('--accent').trim() || '#007aff';
    worldTransform(ctx);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = ctx.fillStyle = accent; ctx.lineWidth = 1.5 / z;
    const pad = 5 / z, F = !(selDrag && selDrag.lasso) && selFrame();
    if (F) drawHandles(F, accent);
    const vs = vecTarget();
    if (vs) drawVector(vs, accent);
    placeStyleBar();
    const parts = units(selection);
    for (const u of parts) {
      if (parts.length === 1) break;              // one object or group: its frame says it all
      const c = WB.contentBounds(u);
      if (!c) continue;
      const b = { x0: c.x, y0: c.y, x1: c.x + c.w, y1: c.y + c.h };
      ctx.beginPath();
      WB.squircle(ctx, b.x0 - pad, b.y0 - pad, b.x1 - b.x0 + 2 * pad, b.y1 - b.y0 + 2 * pad, 6 / z);
      ctx.globalAlpha = 0.08; ctx.fill();
      ctx.globalAlpha = 1; ctx.stroke();
    }
    const l = selDrag && selDrag.lasso;
    if (l && l.length >= 4) {
      ctx.beginPath(); ctx.moveTo(l[0], l[1]);
      for (let i = 2; i < l.length; i += 2) ctx.lineTo(l[i], l[i + 1]);
      ctx.closePath();
      ctx.globalAlpha = 0.1; ctx.fill();
      ctx.globalAlpha = 1; ctx.setLineDash([6 / z, 5 / z]); ctx.stroke(); ctx.setLineDash([]);
    }
  }

  /* ---- Selection handles -----------------------------------------------
     Whatever is selected gets a frame with handles: the corners scale it keeping its shape,
     the side handles stretch it, and the knob above the frame's top edge turns it. A single
     picture or text has its own (turned) box as the frame; anything else has the box around
     the selection. Another finger on the screen while resizing makes it grow from the middle
     instead of from the opposite side; while turning, it snaps the angle to 45° steps. With a
     mouse, Alt and Shift do the same. Everything is worked out from the state at the start of
     the drag, so a finger can be put down and lifted again freely.

     The drag maps the old frame onto the new one, and every selected object follows: stroke
     and fill points are mapped exactly, line widths and text sizes scale with the frame's
     area, and pictures and texts keep their own box, moved, resized and turned with it. */
  const HANDLES = { nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0] };
  const ROT_GAP = 30;   // screen px between the top edge and the turning knob
  let xf = null;        // the drag in progress: { id, k (handle), items, start, cur, extra (other pointers), last, keys, off | a0 }

  /* The frame of the selection: { x, y, w, h, rot } (the unturned box, turned by rot about its centre). */
  function selFrame() {
    if (xf) return xf.cur;
    const items = [...selection].filter((s) => doc.strokes.includes(s));
    if (!items.length) return null;
    if (items.length === 1 && (items[0].tool === 'image' || items[0].tool === 'text' || items[0].tool === 'plot')) {
      const F = WB.frameOf(items[0]);
      return { x: F.x, y: F.y, w: F.w, h: F.h, rot: F.rot || 0 };
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of items) {
      const b = WB.boundsOf(s);
      x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1);
    }
    return { x: x0, y: y0, w: Math.max(x1 - x0, 1e-6), h: Math.max(y1 - y0, 1e-6), rot: 0 };
  }
  function handlePoints(F) {
    const out = [];
    for (const k in HANDLES) { const [a, b] = HANDLES[k]; out.push({ k, ...WB.toWorld(F, (a * F.w) / 2, (b * F.h) / 2) }); }
    out.push({ k: 'rot', ...WB.toWorld(F, 0, -F.h / 2 - ROT_GAP / view.zoom) });
    return out;
  }
  /* The handle under a screen point, or null. Fingers get a bigger target than a mouse or pen. */
  function handleAt(cx, cy, touch) {
    if (tools.tool !== 'select' || !selection.size) return null;
    const F = selFrame();
    if (!F) return null;
    const z = view.zoom, r = touch ? 24 : 12;
    let best = null, bd = Infinity;
    const sides = !vecTarget();               // a vector line being edited has its nodes there instead
    for (const h of handlePoints(F)) {
      if (!sides && h.k.length === 1) continue;
      const d = hyp(h.x * z + view.x - cx, h.y * z + view.y - cy);
      if (d <= r && d < bd) { best = h.k; bd = d; }
    }
    return best;
  }
  /* The resize cursor pointing the way a handle pulls, turned with the frame. */
  function handleCursor(k) {
    if (!k) return '';
    if (k === 'rot') return 'grab';
    const [a, b] = HANDLES[k], F = selFrame();
    const ang = Math.atan2(b * F.h, a * F.w) + (F.rot || 0);
    return ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][((Math.round(ang / (Math.PI / 4)) % 4) + 4) % 4];
  }
  function drawHandles(F, accent) {
    const z = view.zoom, q = WB.corners(F), faint = !!vecTarget();   // a vector line being edited: its nodes come first
    ctx.beginPath(); ctx.moveTo(q[0], q[1]);
    for (let i = 2; i < 8; i += 2) ctx.lineTo(q[i], q[i + 1]);
    ctx.closePath();
    ctx.globalAlpha = faint ? 0.03 : 0.06; ctx.fill();
    ctx.globalAlpha = faint ? 0.45 : 1; ctx.stroke();
    const top = WB.toWorld(F, 0, -F.h / 2), pts = handlePoints(F), knob = pts[pts.length - 1];
    ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(knob.x, knob.y); ctx.stroke();
    const sides = !vecTarget();               // (see handleAt)
    for (const h of pts) {
      if (!sides && h.k.length === 1) continue;
      ctx.beginPath(); ctx.arc(h.x, h.y, (h.k === 'rot' ? 6.5 : 5) / z, 0, 2 * Math.PI);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = accent;
  }

  /* The geometry of an object, copied, so it can be put back or worked from. */
  function geometry(s) {
    const g = {};
    for (const k of ['x', 'y', 'w', 'h', 'rot', 'size', 'width']) if (s[k] !== undefined) g[k] = s[k];
    if (s.tool === 'image' || s.tool === 'text' || s.tool === 'plot') g.rot = s.rot || 0;   // so putting it back also un-turns it
    if (s.points) g.points = s.points.slice();
    if (s.bez) g.bez = s.bez.slice();
    if (s.rings) g.rings = s.rings.map((r) => r.slice());
    if (s.erase) g.erase = s.erase.map(plainEraser);
    return g;
  }
  /* Give object s (whose geometry was g) the shape it has when frame A becomes frame B. */
  function mapObject(s, g, A, B) {
    const sx = B.w / A.w, sy = B.h / A.h, area = Math.sqrt(Math.abs(sx * sy));
    const pt = (x, y) => { const L = WB.toLocal(A, x, y); return WB.toWorld(B, L.x * sx, L.y * sy); };
    const ca = Math.cos(A.rot || 0), sa = Math.sin(A.rot || 0), cb = Math.cos(B.rot || 0), sb = Math.sin(B.rot || 0);
    const vec = (x, y) => { const lx = (x * ca + y * sa) * sx, ly = (-x * sa + y * ca) * sy; return { x: lx * cb - ly * sb, y: lx * sb + ly * cb }; };
    const flat = (p) => { const out = new Array(p.length); for (let i = 0; i < p.length; i += 2) { const q = pt(p[i], p[i + 1]); out[i] = q.x; out[i + 1] = q.y; } return out; };
    if (g.points) { s.points = flat(g.points); s.width = g.width * area; }
    if (g.bez) s.bez = flat(g.bez);                 // a vector line's nodes follow the same map as its points
    if (g.rings) s.rings = g.rings.map(flat);
    if (g.erase) s.erase = g.erase.map((e) => ({ ...e, width: e.width * area, points: flat(e.points) }));   // erasing is resized and turned with it
    if (s.tool === 'image' || s.tool === 'text' || s.tool === 'plot') {
      const r = g.rot || 0, u = vec(Math.cos(r), Math.sin(r)), v = vec(-Math.sin(r), Math.cos(r));
      const lu = hyp(u.x, u.y), lv = hyp(v.x, v.y);
      s.rot = Math.atan2(u.y, u.x);
      if (s.tool === 'image' || s.tool === 'plot') {
        const c = pt(g.x + g.w / 2, g.y + g.h / 2);
        s.w = g.w * lu; s.h = g.h * lv; s.x = c.x - s.w / 2; s.y = c.y - s.h / 2;
      } else {
        const a = pt(g.x, g.y);
        s.x = a.x; s.y = a.y; s.size = g.size * Math.sqrt(lu * lv);
      }
    }
    delete s._path; delete s._opath; delete s._b; delete s._fb; delete s._t;
  }
  /* An eraser stroke without its drawing caches, safe to copy and to store. */
  const plainEraser = (e) => ({ tool: 'eraser', width: e.width, opacity: e.opacity, smooth: !!e.smooth, points: e.points.slice() });
  function beginXform(e, k) {
    const F = selFrame(), z = view.zoom;
    const px = (e.clientX - view.x) / z, py = (e.clientY - view.y) / z;
    const items = [...selection].filter((s) => doc.strokes.includes(s));
    if (!WB.live.hold(items)) return toast(tr('tLiveBusy'));
    mode = 'xform';
    xf = { id: e.pointerId, k, items, starts: items.map(geometry), start: F, cur: { ...F },
      extra: new Set(), last: { x: e.clientX, y: e.clientY }, keys: { alt: e.altKey, shift: e.shiftKey } };
    if (k === 'rot') xf.a0 = Math.atan2(py - (F.y + F.h / 2), px - (F.x + F.w / 2));
    else {
      // Where on the handle it was grabbed, so the edge does not jump to the pointer.
      const [a, b] = HANDLES[k], L = WB.toLocal(F, px, py);
      xf.off = { x: (a * F.w) / 2 - L.x, y: (b * F.h) / 2 - L.y };
    }
    finishFill();
    hideStyleBar();
  }
  function applyXform() {
    const d = xf, st = d.start, z = view.zoom;
    const px = (d.last.x - view.x) / z, py = (d.last.y - view.y) / z, more = d.extra.size > 0;
    let F;
    if (d.k === 'rot') {
      let rot = st.rot + Math.atan2(py - (st.y + st.h / 2), px - (st.x + st.w / 2)) - d.a0;
      if (more || d.keys.shift) rot = Math.round(rot / (Math.PI / 4)) * (Math.PI / 4);
      F = { ...st, rot: Math.atan2(Math.sin(rot), Math.cos(rot)) };
    } else {
      const [ex, ey] = HANDLES[d.k], L = WB.toLocal(st, px, py), lx = L.x + d.off.x, ly = L.y + d.off.y;
      const centred = more || d.keys.alt, min = 8 / z;
      let w = st.w, h = st.h, cx = 0, cy = 0;     // new size, and the new centre in the old frame
      if (ex && ey) {
        // A corner: one scale factor, measured along the diagonal from the fixed point (opposite corner, or the centre).
        const ax = centred ? 0 : (-ex * st.w) / 2, ay = centred ? 0 : (-ey * st.h) / 2;
        const dx = (ex * st.w) / 2 - ax, dy = (ey * st.h) / 2 - ay;
        const k = Math.max(((lx - ax) * dx + (ly - ay) * dy) / (dx * dx + dy * dy), min / Math.max(Math.min(st.w, st.h), 1e-6));
        w = st.w * k; h = st.h * k;
        if (!centred) { cx = ax + (ex * w) / 2; cy = ay + (ey * h) / 2; }
      } else if (ex) {
        const ax = centred ? 0 : (-ex * st.w) / 2;
        w = Math.max(min, (centred ? 2 : 1) * ex * (lx - ax));
        if (!centred) cx = ax + (ex * w) / 2;
      } else {
        const ay = centred ? 0 : (-ey * st.h) / 2;
        h = Math.max(min, (centred ? 2 : 1) * ey * (ly - ay));
        if (!centred) cy = ay + (ey * h) / 2;
      }
      const c = WB.toWorld(st, cx, cy);
      F = { x: c.x - w / 2, y: c.y - h / 2, w, h, rot: st.rot };
    }
    d.cur = F;
    d.items.forEach((s, i) => mapObject(s, d.starts[i], st, F));
    WB.live.editHeld();
    invalidate();
  }
  for (const type of ['keydown', 'keyup']) {
    window.addEventListener(type, (e) => {
      if (live && live.snapped && live.shift !== e.shiftKey) { live.shift = e.shiftKey; resnap(); }
      if (vd) {
        if (e.key === 'Escape') { e.stopImmediatePropagation(); return endVecDrag(true); }
        if (vd.alt !== e.altKey || vd.shift !== e.shiftKey) { vd.alt = e.altKey; vd.shift = e.shiftKey; applyVecDrag(); }
        if (e.key === 'Alt') e.preventDefault();
        return;
      }
      if (!xf) return;
      if (e.key === 'Escape') { e.stopImmediatePropagation(); return endXform(true); }
      xf.keys = { alt: e.altKey, shift: e.shiftKey }; applyXform();
    }, true);
  }
  function endXform(cancel) {
    const d = xf;
    xf = null; mode = null; canvas.style.cursor = '';
    if (cancel) { d.items.forEach((s, i) => retext(s, d.starts[i])); WB.live.release(); invalidate(); showStyleBar(); return; }
    const list = d.items.map((s, i) => ({ type: 'edit', s, before: d.starts[i], after: geometry(s) }));
    if (d.cur.x !== d.start.x || d.cur.y !== d.start.y || d.cur.w !== d.start.w || d.cur.h !== d.start.h || d.cur.rot !== d.start.rot) record({ type: 'batch', list: list.concat(attachEdits(d.items)) });
    WB.live.release();
    showStyleBar();
  }

  /* ---- Editing vector lines -----------------------------------------------
     When the one thing selected is a vector line (a snapped shape, or a line made one), its path
     shows over it: a thin spine along the curve, a diamond on each node and, on lines from each
     node, a round handle for each side (the ends of an open path have just the one). A node or
     handle is white until it is picked or dragged, then filled.
       Dragging a node moves it with its handles. Dragging a handle turns and stretches that side of
     the curve; the other handle stays opposite it (keeping its own length) unless the node is a
     corner. Another finger on the screen (or Shift, or Alt) while dragging a handle flips that: a smooth node
     breaks into a corner, a corner joins back up. Lift that finger first and it flips back; let go
     of the handle first and the node stays the new way.
       Double-tapping the spine adds a node there without changing the curve. A picked node can be deleted
     (the Delete key, or the button under the selection); handles cannot. Each change is one undo step.
     With more than one object selected (a group too), nothing of this shows. */
  let vsel = null;      // { s, i }: the node picked
  let vd = null;        // a node or handle being dragged
  function vecTarget() {
    if (tools.tool !== 'select' || xf || (selDrag && (selDrag.moved || selDrag.lasso))) return null;
    if (selection.size !== 1) return null;
    const s = [...selection][0];
    return s.bez && s.tool === 'pen' && doc.strokes.includes(s) && !WB.live.heldByOther(s) ? s : null;
  }
  /* Which handles node i shows: an open path's ends have only their inner one. */
  const hasIn = (s, i) => s.closed || i > 0, hasOut = (s, i) => s.closed || i < WB.vec.count(s) - 1;
  /* The node or handle under a screen point: { kind: 'node' | 'in' | 'out', i }, or null. */
  function vecHitAt(cx, cy, touch) {
    const s = vecTarget();
    if (!s) return null;
    const z = view.zoom, r = touch ? 22 : 10, b = s.bez, n = WB.vec.count(s);
    let best = null, bd = Infinity;
    const consider = (kind, i, x, y, bias) => {
      const d = hyp(x * z + view.x - cx, y * z + view.y - cy) + bias;
      if (d <= r + bias && d < bd) { bd = d; best = { kind, i }; }
    };
    for (let i = 0; i < n; i++) {
      const ax = b[6 * i], ay = b[6 * i + 1];
      consider('node', i, ax, ay, 0);
      // A handle sitting on its node can't be told apart from it: the node wins there.
      if (hasIn(s, i) && hyp(b[6 * i + 2] - ax, b[6 * i + 3] - ay) * z > 3) consider('in', i, b[6 * i + 2], b[6 * i + 3], 0.5);
      if (hasOut(s, i) && hyp(b[6 * i + 4] - ax, b[6 * i + 5] - ay) * z > 3) consider('out', i, b[6 * i + 4], b[6 * i + 5], 0.5);
    }
    return best;
  }
  const vecState = (s) => ({ bez: s.bez ? s.bez.slice() : undefined, brk: s.brk ? s.brk.slice() : undefined, points: s.points.slice(), smooth: s.smooth, closed: s.closed, press: s.press });
  function beginVecDrag(e, h) {
    const s = vecTarget();
    if (!WB.live.hold([s])) return toast(tr('tLiveBusy'));
    const z = view.zoom;
    mode = 'vedit';
    if (!s.brk || s.brk.length !== WB.vec.count(s)) s.brk = new Array(WB.vec.count(s)).fill(0); else s.brk = s.brk.slice();
    vd = { id: e.pointerId, s, h, touch: e.pointerType === 'touch', before: vecState(s), b0: s.bez.slice(), brk0: s.brk[h.i] ? 1 : 0,
      sx: e.clientX, sy: e.clientY, wx: (e.clientX - view.x) / z, wy: (e.clientY - view.y) / z, last: { x: e.clientX, y: e.clientY },
      extra: new Set(), alt: e.altKey, shift: e.shiftKey, moved: false };
    vsel = { s, i: h.i };
    finishFill();
    hideStyleBar();
    requestFrame();
  }
  function applyVecDrag() {
    const d = vd, s = d.s, z = view.zoom, i = d.h.i, b = d.b0.slice();
    if (!d.moved && hyp(d.last.x - d.sx, d.last.y - d.sy) > (d.touch ? 6 : 3)) d.moved = true;
    const dx = d.moved ? (d.last.x - view.x) / z - d.wx : 0, dy = d.moved ? (d.last.y - view.y) / z - d.wy : 0;
    let brk = d.brk0;
    if (d.h.kind === 'node') for (let k = 0; k < 6; k += 2) { b[6 * i + k] += dx; b[6 * i + k + 1] += dy; }
    else {
      const me = d.h.kind === 'in' ? 2 : 4, other = me === 2 ? 4 : 2, ax = b[6 * i], ay = b[6 * i + 1];
      b[6 * i + me] += dx; b[6 * i + me + 1] += dy;
      brk = d.brk0 ^ (d.extra.size > 0 || d.shift || d.alt ? 1 : 0);
      const otherShown = other === 2 ? hasIn(s, i) : hasOut(s, i);
      if (!brk && otherShown) {                       // joined: the other handle stays opposite, at its own length
        const L = hyp(d.b0[6 * i + other] - ax, d.b0[6 * i + other + 1] - ay);
        const vx = b[6 * i + me] - ax, vy = b[6 * i + me + 1] - ay, l = hyp(vx, vy);
        if (l > 1e-9) { b[6 * i + other] = ax - (vx / l) * L; b[6 * i + other + 1] = ay - (vy / l) * L; }
      }
    }
    s.bez = b; s.brk[i] = brk;
    WB.vec.refresh(s);
    WB.live.editHeld();
    invalidate();
  }
  function endVecDrag(cancel) {
    const d = vd;
    vd = null; mode = null;
    if (cancel) retext(d.s, d.before);
    else {
      const after = vecState(d.s);
      if (d.moved || after.brk[d.h.i] !== (d.before.brk ? d.before.brk[d.h.i] || 0 : 0)) record({ type: 'edit', s: d.s, before: d.before, after });
    }
    WB.live.release();
    invalidate(); showStyleBar();
  }
  /* A double tap on the spine of the vector line being edited adds a node there (the first tap
     only selects, as usual). True if it did. */
  let spineTap = null;
  function vecSpineTap(cx, cy, touch) {
    const p = spineTap, now = performance.now();
    spineTap = { t: now, x: cx, y: cy };
    if (!p || now - p.t > 450 || hyp(cx - p.x, cy - p.y) > (touch ? 26 : 12)) return false;
    spineTap = null;
    const s = vecTarget();
    if (!s) return false;
    const z = view.zoom, x = (cx - view.x) / z, y = (cy - view.y) / z, q = WB.vec.nearest(s, x, y);
    if (!q || q.d * z > Math.max(touch ? 16 : 8, (s.width * z) / 2 + 3)) return false;
    // Right next to a node (on screen): that node is picked instead of a new one made.
    const b = s.bez;
    for (let i = 0; i < WB.vec.count(s); i++) if (hyp(b[6 * i] - q.x, b[6 * i + 1] - q.y) * z < 10) { vsel = { s, i }; showStyleBar(); requestFrame(); return true; }
    if (!WB.live.hold([s])) { toast(tr('tLiveBusy')); return true; }
    const before = vecState(s), r = WB.vec.insert(s, q.k, q.t);
    WB.vec.set(s, r.bez, r.brk);
    record({ type: 'edit', s, before, after: vecState(s) });
    WB.live.release();
    vsel = { s, i: r.index };
    invalidate(); showStyleBar();
    return true;
  }
  const canDeleteNode = () => !!(vsel && vecTarget() === vsel.s && WB.vec.count(vsel.s) > 2);
  function deleteVecNode() {
    if (!canDeleteNode()) return false;
    const s = vsel.s;
    if (!WB.live.hold([s])) { toast(tr('tLiveBusy')); return true; }
    const before = vecState(s), r = WB.vec.remove(s, vsel.i);
    if (r) { WB.vec.set(s, r.bez, r.brk); record({ type: 'edit', s, before, after: vecState(s) }); }
    WB.live.release();
    vsel = null;
    invalidate(); showStyleBar();
    return true;
  }
  /* The path, its nodes and handles, in screen-sized marks. */
  function drawVector(s, accent) {
    const z = view.zoom, b = s.bez, n = WB.vec.count(s);
    const pk = vd && vd.s === s ? vd.h : null;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = accent; ctx.lineWidth = 1.25 / z; ctx.setLineDash([]);
    const spine = new Path2D(); WB.vec.trace(s, spine); ctx.stroke(spine);
    ctx.lineWidth = 1 / z;
    const dot = (x, y, on) => { ctx.beginPath(); ctx.arc(x, y, 4 / z, 0, 2 * Math.PI); ctx.fillStyle = on ? accent : '#ffffff'; ctx.fill(); ctx.stroke(); };
    for (let i = 0; i < n; i++) {
      const ax = b[6 * i], ay = b[6 * i + 1];
      for (const [kind, k, shown] of [['in', 2, hasIn(s, i)], ['out', 4, hasOut(s, i)]]) {
        if (!shown) continue;
        const hx = b[6 * i + k], hy = b[6 * i + k + 1];
        if (hyp(hx - ax, hy - ay) * z < 0.5) continue;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(hx, hy); ctx.stroke();
        dot(hx, hy, !!(pk && pk.i === i && pk.kind === kind));
      }
    }
    const r = 5.5 / z;
    for (let i = 0; i < n; i++) {
      const ax = b[6 * i], ay = b[6 * i + 1], on = !!((vsel && vsel.s === s && vsel.i === i) || (pk && pk.kind === 'node' && pk.i === i));
      ctx.beginPath(); ctx.moveTo(ax, ay - r); ctx.lineTo(ax + r, ay); ctx.lineTo(ax, ay + r); ctx.lineTo(ax - r, ay); ctx.closePath();
      ctx.fillStyle = on ? accent : '#ffffff'; ctx.lineWidth = 1.25 / z; ctx.fill(); ctx.stroke(); ctx.lineWidth = 1 / z;
    }
    ctx.restore();
  }
  /* The vector path for a line. A hand-drawn one becomes what it would have snapped to had the pen
     been held still at its end (a circle, a rectangle, a line, a smoothed curve...), only without
     turning or resizing it; a snapped shape keeps its exact shape. { bez, brk, closed, shape } */
  function vecOf(s) {
    if (!s.shape) {
      const res = WB.recognize(s.points);
      if (res) {
        const v = WB.vec.fromStroke({ ...s, points: res.points, smooth: res.smooth, closed: res.closed, shape: res.type });
        if (v) return { ...v, closed: res.closed, shape: res.type };
      }
    }
    const v = WB.vec.fromStroke(s);
    return v && { ...v, closed: !!s.closed, shape: s.shape };
  }
  /* Make the selected lines vector lines, or (when they all are already) plain lines again. One undo step. */
  const isLine = (s) => s.tool === 'pen' && s.points && !s.rings;
  function vectorizeSelection() {
    const items = selItems().filter(isLine);
    if (!items.length) return;
    styleRun = null; vsel = null;
    if (items.every((s) => s.bez)) {
      // A plain line again, as if drawn by hand: vectorizing it again recognizes its shape afresh
      // (its points are now the flattened path, which no longer say what shape it was).
      restyle((s) => (isLine(s) && s.bez ? { bez: undefined, brk: undefined, shape: undefined } : null));
      return showStyleBar();
    }
    if (!WB.live.hold(items)) return toast(tr('tLiveBusy'));
    const list = [];
    for (const s of items.sort((a, b) => doc.strokes.indexOf(b) - doc.strokes.indexOf(a))) {
      if (s.bez) continue;
      const v = vecOf(s);
      if (!v) continue;
      // Erasing on it (at least half strong) is cut away, so what is left is vector lines too; fainter erasing stays.
      const hard = (s.erase || []).filter((e) => e.opacity >= 0.5), soft = (s.erase || []).filter((e) => e.opacity < 0.5);
      const tmp = WB.vec.set({ ...s, erase: undefined }, v.bez, v.brk, v.closed);
      const pieces = hard.length ? WB.vec.cut(tmp, hard) : null;
      if (pieces === null) {
        const before = { ...vecState(s), erase: s.erase, shape: s.shape };
        const after = { bez: tmp.bez, brk: tmp.brk, points: tmp.points, smooth: false, closed: tmp.closed, press: undefined, shape: v.shape, erase: hard.length ? (soft.length ? soft.map(plainEraser) : undefined) : s.erase };
        retext(s, after);
        list.push({ type: 'edit', s, before, after });
        continue;
      }
      const i = doc.strokes.indexOf(s), made = pieces.map((pc) => vecPiece(s, pc, soft));
      if (!made.length) { doc.strokes.splice(i, 1); selection.delete(s); list.push({ type: 'remove', items: [{ i, s }] }); continue; }
      doc.strokes.splice(i, 1, ...made);
      selection.delete(s); for (const c of made) selection.add(c);
      list.push({ type: 'split', s, pieces: made });
    }
    WB.live.release();
    if (list.length) record({ type: 'batch', list });
    invalidate(); selectionChanged();
  }

  /* ---- Style of the selection ------------------------------------------
     A small bar under the selection changes the colour of
     everything selected that has one (lines, texts, fills), and the thickness and line type of
     the lines. Each change is one undo step; dragging around the colour mixer stays one step. */
  const styleBar = $('#sel-style'), nameEl = $('#ss-name');
  const selItems = () => [...selection].filter((s) => doc.strokes.includes(s));
  const COLORED = new Set(['pen', 'text', 'fill']);
  let styleRun = null;   // { key, action }: the last style change, so a picker drag can keep extending it
  /* A hierarchical item selected on its own (with what lies on it): the style bar is about the item. */
  function hierSel() {
    const items = selItems(), hs = items.filter((s) => s.hier);
    return hs.length === 1 && items.every((s) => s === hs[0] || s.on === hs[0].hier.id) ? hs[0] : null;
  }
  const styleTargets = () => { const h = hierSel(); return h ? [h] : selItems(); };
  function showStyleBar() {
    refreshPlotBar();
    const items = styleTargets(), hs = hierSel(), lines = items.some((s) => s.tool === 'pen'), colors = items.some((s) => COLORED.has(s.tool)), g = groupAction();
    const on = (lines || colors || !!g || !!hs) && tools.tool === 'select' && !xf && !vd && !(selDrag && selDrag.moved);
    styleBar.classList.toggle('on', on);
    if (!on) return;
    // Vectorize (or make plain again) the lines; delete the picked node of a vector line; make a closed shape hierarchical.
    const vecLines = items.filter((s) => isLine(s) && !s.hier), delpt = canDeleteNode(), one = selItems(), mk = !hs && ((one.length === 1 && canHier(one[0])) || !!loopOf(one));
    styleBar.classList.toggle('no-vec', !vecLines.length && !delpt && !mk);
    styleBar.classList.toggle('no-mkhier', !mk);
    styleBar.classList.toggle('no-hier', !hs);
    if (hs && document.activeElement !== nameEl) nameEl.value = hs.hier.name;
    styleBar.classList.toggle('no-vec-btn', !vecLines.length);
    styleBar.classList.toggle('no-delpt', !delpt);
    styleBar.classList.toggle('vec-off', vecLines.length > 0 && vecLines.every((s) => s.bez));
    styleBar.classList.toggle('no-line', !lines);
    styleBar.classList.toggle('no-color', !colors);
    styleBar.classList.toggle('no-group', !g);
    styleBar.classList.toggle('ungroup', g === 'ungroup');
    $('#ss-group').setAttribute('aria-label', tr(g === 'ungroup' ? 'ungroup' : 'group'));
    refreshStyleBar();
    placeStyleBar();
  }
  function hideStyleBar() { styleBar.classList.remove('on'); hidePlotBar(); }
  function refreshStyleBar() {
    const items = styleTargets(), pen = items.find((s) => s.tool === 'pen'), col = items.find((s) => COLORED.has(s.tool));
    const c = col ? col.color : null, inPalette = PALETTE.includes(c);
    $$('#ss-colors .swatch[data-color]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.color === c)));
    const cu = $('#ss-custom');
    cu.setAttribute('aria-checked', String(!!c && !inPalette));
    cu.style.setProperty('--c', c && !inPalette ? c : tools.custom);
    if (pen) $('#ss-width').textContent = String(Math.round(pen.width * view.zoom * 10) / 10);
    const dash = pen && WB.DASHES[pen.dash] ? pen.dash : 'solid';
    $$('#ss-dashes [data-dash]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.dash === dash)));
  }
  /* Under the selection's frame, or above it when there is no room below (the dock lives there). */
  function placeStyleBar() {
    if (!styleBar.classList.contains('on')) return;
    const F = selFrame();
    if (!F) return;
    const q = WB.corners(F), z = view.zoom;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i += 2) { const x = q[i] * z + view.x, y = q[i + 1] * z + view.y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = styleBar.offsetWidth, h = styleBar.offsetHeight;
    let y = y1 + 18;
    if (y + h > H - 96) y = y0 - ROT_GAP - 24 - h;
    styleBar.style.transform = `translate(${clamp((x0 + x1) / 2 - w / 2, 8, Math.max(8, W - w - 8))}px, ${clamp(y, 8, Math.max(8, H - h - 8))}px)`;
  }
  /* Apply fn(object) -> changed properties (or null) to every selected object, as one undo step.
     With a key, a change right after another one of the same key extends that step instead. */
  function restyle(fn, key) {
    const top = undoStack[undoStack.length - 1];
    const extend = key && styleRun && styleRun.key === key && top === styleRun.action;
    const list = extend ? top.list : [];
    for (const s of styleTargets()) {
      const after = fn(s);
      if (!after) continue;
      const old = extend && list.find((a) => a.s === s);
      if (old) { old.after = after; retext(s, after); continue; }
      const before = {};
      for (const k in after) before[k] = s[k];
      retext(s, after);
      list.push({ type: 'edit', s, before, after });
    }
    if (!extend && list.length) { const action = { type: 'batch', list }; record(action); styleRun = { key, action }; }
    else if (extend) { WB.live.touch(list.map((a) => a.s)); changed(); }
    invalidate(); refreshStyleBar();
  }
  // (A hierarchical item's outline takes the colour; it is filled anew by dropping a colour on it.)
  const recolor = (c, key) => restyle((s) => (COLORED.has(s.tool) ? { color: c } : null), key);
  function initStyleBar() {
    const box = $('#ss-colors');
    for (const c of PALETTE) {
      const b = document.createElement('button');
      b.className = 'swatch'; b.dataset.color = c; b.style.setProperty('--c', c); b.setAttribute('role', 'radio'); b.setAttribute('aria-label', c);
      b.addEventListener('click', () => recolor(c));
      box.appendChild(b);
    }
    const cu = document.createElement('button');
    cu.className = 'swatch custom'; cu.id = 'ss-custom'; cu.setAttribute('aria-label', tr('customColor'));
    cu.addEventListener('click', () => {
      const col = styleTargets().find((s) => COLORED.has(s.tool)), run = {};    // one undo step per opening of the mixer
      WB.picker.toggle({ anchor: cu, color: col ? col.color : tools.custom, onChange: (c) => { tools.custom = c; recolor(c, run); } });
    });
    box.appendChild(cu);
    const step = (f) => restyle((s) => (s.tool === 'pen' ? { width: clamp(s.width * f, 0.5 / view.zoom, 400 / view.zoom) } : null));
    $('#ss-thinner').addEventListener('click', () => step(0.8));
    $('#ss-thicker').addEventListener('click', () => step(1.25));
    const dashes = $('#ss-dashes');
    for (const k of Object.keys(WB.DASHES)) {
      const b = document.createElement('button');
      b.className = 'ibtn'; b.dataset.dash = k; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', tr('dash_' + k)); b.title = tr('dash_' + k);
      b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 12h18"${DASH_ICON[k] !== 'none' ? ` stroke-dasharray="${DASH_ICON[k]}"` : ''}/></svg>`;
      b.addEventListener('click', () => restyle((s) => (s.tool === 'pen' ? { dash: k === 'solid' ? undefined : k } : null)));
      dashes.appendChild(b);
    }
    $('#ss-vector').addEventListener('click', vectorizeSelection);
    $('#ss-delpt').addEventListener('click', deleteVecNode);
    $('#ss-group').addEventListener('click', () => { const g = groupAction(); if (g === 'group') groupSelection(); else if (g === 'ungroup') ungroupSelection(); });
    $('#ss-mkhier').addEventListener('click', addHierPrompt);
    $('#ss-enter').addEventListener('click', () => enterHier(hierSel()));
    // The name: characters a path can't hold are refused as they are typed; it is stored on Enter or leaving the field (one undo step).
    nameEl.addEventListener('input', () => {
      const v = nameEl.value, c = v.replace(WB.HIER_BAD, '');
      if (c !== v) { const at = Math.max(0, nameEl.selectionStart - (v.length - c.length)); nameEl.value = c; nameEl.setSelectionRange(at, at); toast(tr('hierBadName'), null, null, 3500); }
    });
    nameEl.addEventListener('change', () => {
      const h = hierSel();
      if (!h) return;
      if (!renameHier(h, nameEl.value)) { if (nameEl.value.trim() && WB.cleanHierName(nameEl.value) !== h.hier.name) toast(tr('hierBadName'), null, null, 3500); nameEl.value = h.hier.name; }
    });
    nameEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); nameEl.blur(); }
      else if (e.key === 'Escape') { const h = hierSel(); if (h) nameEl.value = h.hier.name; }
    });
    styleBar.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  /* ---- Groups -----------------------------------------------------------
     Objects in a group carry s.group: the ids of the groups they are in, outermost first (whole
     numbers, unique on the board). They stay ordinary objects in the drawing order, so drawing,
     erasing and exporting need nothing new; selecting picks the whole outermost group, so a group
     is moved, resized, turned, styled, copied and deleted as one. Grouping puts the selection
     (loose objects and groups alike) into a new outer group, so groups can hold groups; ungrouping
     takes that outer one away again, leaving the groups that were inside it. */
  const outer = (s) => (s.group && s.group.length ? s.group[0] : 0);
  /* What is picked with s: its outermost group, and with a hierarchical item, what lies on it. */
  function members(s) {
    const g = outer(s), base = g ? doc.strokes.filter((o) => outer(o) === g) : [s];
    const ids = new Set(base.filter((o) => o.hier).map((o) => o.hier.id));
    if (!ids.size) return base;
    const out = new Set(base);
    for (const o of doc.strokes) if (o.on && ids.has(o.on)) out.add(o);
    return [...out];
  }
  /* The selection as what it is made of: each loose object alone, each group as its objects
     together, each hierarchical item with what lies on it. */
  function units(items) {
    items = [...items];
    const hk = new Map(), out = [], by = new Map();
    for (const s of items) if (s.hier) hk.set(s.hier.id, outer(s) ? 'g' + outer(s) : 'h' + s.hier.id);
    for (const s of items) {
      const k = outer(s) ? 'g' + outer(s) : s.hier ? hk.get(s.hier.id) : s.on && hk.has(s.on) ? hk.get(s.on) : null;
      if (!k) { out.push([s]); continue; }
      if (!by.has(k)) { by.set(k, []); out.push(by.get(k)); }
      by.get(k).push(s);
    }
    return out;
  }
  /* 'ungroup' when the selection is one group, 'group' when it is two or more things, else null. */
  function groupAction() {
    const items = selItems();
    if (!items.length) return null;
    if (units(items).length === 1) return outer(items[0]) ? 'ungroup' : null;
    return 'group';
  }
  const nextGroupId = () => { if (WB.live.on()) return WB.live.groupId(); let m = 0; for (const s of doc.strokes) if (s.group) for (const g of s.group) m = Math.max(m, g); return m + 1; };
  function groupSelection() {
    const id = nextGroupId();
    styleRun = null;
    restyle((s) => ({ group: [id].concat(s.group || []) }));
    selectionChanged();
  }
  function ungroupSelection() {
    styleRun = null;
    restyle((s) => (s.group && s.group.length ? { group: s.group.length > 1 ? s.group.slice(1) : undefined } : null));
    selectionChanged();
  }
  /* Copies put on the board (duplicates, stickers) get group ids of their own, so they are not
     part of the groups they were copied from. Returns the next free id. */
  function freshGroups(items) {
    const map = new Map();
    let id = nextGroupId();
    for (const s of items) if (s.group) s.group = s.group.map((g) => (map.has(g) ? map.get(g) : (map.set(g, id), id++)));
    return id;
  }

  /* ---- Hierarchical boards and sheets -----------------------------------------
     A closed shape (one, selected) can be made a hierarchical item ("Add hierarchical…" in its
     style bar): it then holds a board of its own, an infinite board or a sheet of set pages (a
     paper size, or a PDF's pages), chosen in a window like New sheet. On the board it lies on, it
     is filled with a colour and shows its name; it behaves like a note stuck on the board: what is
     drawn or written on it lies on it (s.on = its id) and moves, turns and resizes with it. It
     cannot be erased or scratched out, only what lies on it; dragging a colour onto it, or a colour
     in its style bar, fills it anew. Tapping anywhere on it picks it with what lies on it, like a
     group. Its name is set in its style bar.
       "Enter" in its style bar, or three taps on it, opens the board inside it: the board shown is
     swapped for that one (doc.strokes and doc.pages), with the boards above kept in `nav`, each
     with its view and its own undo history. A button group at the top right goes up a level, or
     lists every board in the file as a tree to go to any of them. The file, autosave, gallery,
     share links and exports always take the whole file from the top board down (rootDoc). */
  const hierOf = (id) => (id ? doc.strokes.find((o) => o.hier && o.hier.id === id) : null);
  const newHierId = () => 1 + Math.floor(Math.random() * (2 ** 31 - 2));
  const canHier = (s) => !!s && s.tool === 'pen' && !s.hl && !s.hier && !!s.points && (s.closed || (!s.bez && loopLike(s))) && !WB.live.heldByOther(s);
  /* Does o lie on item h (most of it inside its outline)? */
  const liesOn = (o, h) => o !== h && !o.hier && o.tool !== 'eraser' && WB.inLasso(o, WB.hierParts(h).poly);
  /* The topmost item that o lies on, if any. */
  function itemFor(o, items) {
    for (let k = items.length - 1; k >= 0; k--) if (liesOn(o, items[k])) return items[k];
    return null;
  }
  /* New objects lie on the item under them (copies of an item and what lay on it stay together). */
  function attachAdded(a) {
    const adds = [];
    (function walk(x) { if (!x) return; if (x.type === 'add') adds.push(x.stroke); else if (x.type === 'batch') x.list.forEach(walk); })(a);
    if (!adds.length) return;
    const items = doc.strokes.filter((h) => h.hier);
    for (const o of adds) {
      if ('_on' in o) { if (o._on) o.on = o._on; else delete o.on; delete o._on; continue; }   // a piece of a line split at an item's edge
      if (o.hier || o.tool === 'eraser' || (o.on && adds.some((h) => h.hier && h.hier.id === o.on))) continue;
      const to = items.length ? itemFor(o, items) : null;
      if (to) o.on = to.hier.id; else delete o.on;
    }
  }
  /* After objects were moved or resized: each lies on the item it is over now, or on none (edits, for the same undo step). */
  function attachEdits(moved) {
    const items = doc.strokes.filter((h) => h.hier), set = new Set(moved), list = [];
    if (!items.length && !moved.some((o) => o.on)) return list;
    for (const o of moved) {
      if (o.hier || o.tool === 'eraser' || !doc.strokes.includes(o)) continue;
      const cur = hierOf(o.on);
      if (cur && set.has(cur)) continue;                        // moved together with its item
      const to = itemFor(o, items.filter((h) => !set.has(h))), id = to ? to.hier.id : undefined;
      if ((o.on || undefined) === id) continue;
      list.push({ type: 'edit', s: o, before: { on: o.on }, after: { on: id } });
      o.on = id;
      const i = doc.strokes.indexOf(o), j = to ? doc.strokes.indexOf(to) : -1;
      if (to && i < j) { doc.strokes.splice(i, 1); doc.strokes.splice(j, 0, o); }   // put on it: above it
    }
    return list;
  }
  /* A line drawn across the edge of hierarchical items, cut where it crosses: each piece lies on
     the item it was drawn on, or on the board. Pieces share their end points, so the line looks
     unbroken until the item is moved. Null when the whole line is on one of them, or on none. */
  const inPoly = (q, x, y) => {
    let c = false;
    for (let a = 0, b = q.length - 2; a < q.length; b = a, a += 2) if ((q[a + 1] > y) !== (q[b + 1] > y) && x < ((q[b] - q[a]) * (y - q[a + 1])) / (q[b + 1] - q[a + 1]) + q[a]) c = !c;
    return c;
  };
  function splitOnItems(s) {
    if (s.tool !== 'pen' || !s.points || s.points.length < 6) return null;
    const items = doc.strokes.filter((h) => h.hier);
    if (!items.length) return null;
    const polys = items.map((h) => WB.hierParts(h).poly), p = s.points, n = p.length >> 1;
    const owner = (i) => { for (let k = items.length - 1; k >= 0; k--) if (inPoly(polys[k], p[2 * i], p[2 * i + 1])) return items[k].hier.id; return 0; };
    const runs = [];
    for (let i = 0; i < n; i++) { const id = owner(i), r = runs[runs.length - 1]; if (r && r.id === id) r.b = i; else runs.push({ id, a: i, b: i }); }
    // A run of a single point (grazing an edge) joins its neighbour; neighbours on the same item join up.
    for (let again = true; again;) {
      again = false;
      for (let k = 0; k < runs.length && runs.length > 1; k++) {
        const r = runs[k];
        if (r.b === r.a || (k > 0 && runs[k - 1].id === r.id)) {
          if (k > 0) runs[k - 1].b = r.b; else runs[1].a = r.a;
          runs.splice(k, 1); again = true; break;
        }
      }
    }
    if (runs.length < 2) return null;
    return runs.map((r) => {
      const e = Math.min(r.b + 1, n - 1), c = { ...s, points: p.slice(2 * r.a, 2 * e + 2), _on: r.id || null };
      if (s.press) c.press = s.press.slice(r.a, e + 1);
      return c;
    });
  }
  /* Copies put on the board get item ids of their own; what lay on a copied item lies on its copy. */
  function freshHier(items) {
    const map = new Map();
    for (const s of items) if (s.hier) { const id = newHierId(); map.set(s.hier.id, id); s.hier = { ...s.hier, id }; }
    for (const s of items) if (s.on && map.has(s.on)) s.on = map.get(s.on);
  }
  /* The item at a screen point: one there, or the one that what is there lies on. */
  function hierAt(cx, cy) {
    const z = view.zoom, x = (cx - view.x) / z, y = (cy - view.y) / z;
    for (let i = doc.strokes.length - 1; i >= 0; i--) {
      const s = doc.strokes[i];
      if (!(s.hier || s.on) || !WB.hit(s, x, y, 6 / z)) continue;
      const h = s.hier ? s : hierOf(s.on);
      if (h) return h;
    }
    return null;
  }
  /* Three taps on an item that the first two picked: it opens. */
  let tapRun = null;
  function tripleEnter(e, now) {
    const p = tapRun, near = p && now - p.t < 450 && p.type === e.pointerType && hyp(e.clientX - p.x, e.clientY - p.y) < 30;
    tapRun = { t: now, x: e.clientX, y: e.clientY, type: e.pointerType, n: near ? p.n + 1 : 1 };
    if (tapRun.n < 3 || (e.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32)))) return false;
    const h = hierAt(e.clientX, e.clientY);
    if (!h || !selection.has(h)) return false;
    tapRun = null;
    lastDown = null;
    enterHier(h);
    return true;
  }
  function defaultHierName(kind) {
    const used = new Set(doc.strokes.filter((o) => o.hier).map((o) => o.hier.name));
    for (let n = 1; ; n++) { const t = WB.cleanHierName(tr(kind === 'sheet' ? 'hierDefSheet' : 'hierDefBoard', { n })); if (!used.has(t)) return t; }
  }
  /* "Add hierarchical…": the New sheet window, with an infinite board as one more choice. */
  let sheetMode = 'new', hierTarget = null;
  function prepSheets(mode) {
    sheetMode = mode;
    const h = mode === 'hier';
    $('#sheets-title').textContent = tr(h ? 'hierTitle' : 'sheetTitle');
    $('#sheets-note').textContent = tr(h ? 'hierNote' : 'sheetNote');
    $('#sheet-board-block').hidden = !h;
  }
  function addHierPrompt() {
    const one = selItems();
    if (!(one.length === 1 && canHier(one[0])) && !loopOf(one)) return;
    hierTarget = one;
    prepSheets('hier');
    openSheet('#sheets');
  }
  function makeHier(kind, pages) {
    const t = (hierTarget || []).filter((o) => doc.strokes.includes(o));
    hierTarget = null;
    commitPending();
    if (!t.length || !WB.live.hold(t)) return t.length ? toast(tr('tLiveBusy')) : undefined;
    const list = [];
    let s = t[0];
    if (t.length > 1) {                       // separate lines closing a loop: joined into one line first
      const loop = loopOf(t);
      if (!loop) return WB.live.release();
      const j = joinLoop(loop);
      s = j.s; list.push(j.action);
    } else if (!canHier(s)) return WB.live.release();
    const name = defaultHierName(kind);
    const hier = { id: newHierId(), kind, name, fill: kind === 'sheet' ? '#ffffff' : '#fff1a8', doc: { strokes: [], pages: pages || [], view: null } };
    const before = { hier: s.hier, closed: s.closed, erase: s.erase, press: s.press }, after = { hier, closed: true, erase: undefined, press: undefined };
    retext(s, after);
    // What was drawn on it after the shape now lies on it.
    list.push({ type: 'edit', s, before, after });
    for (const o of doc.strokes.slice(doc.strokes.indexOf(s) + 1)) {
      if (!o.on && liesOn(o, s)) { list.push({ type: 'edit', s: o, before: { on: o.on }, after: { on: hier.id } }); o.on = hier.id; }
    }
    record({ type: 'batch', list });
    WB.live.release();
    styleRun = null; vsel = null;
    setTool('select');
    selection.clear(); for (const m of members(s)) selection.add(m);
    invalidate(); selectionChanged();
    toast(tr('tHierMade', { t: name }), tr('hierEnter'), () => enterHier(s), 7000);
  }
  /* Separate lines (two or more, none closed itself) that together enclose an area, something a
     fill would fill: their ends meet, an end touches another line, or the lines cross. The loop
     follows each line between the places where it meets the lines before and after it; of all the
     ways round, the one enclosing the most area is taken. What sticks out past those places (the
     overhangs of crossing lines) is cut off and goes. Returns { pts, parts } or null. */
  const ptAt = (p, u) => { const i = Math.min(Math.floor(u), (p.length >> 1) - 2), t = u - i; return [p[2 * i] + (p[2 * i + 2] - p[2 * i]) * t, p[2 * i + 1] + (p[2 * i + 3] - p[2 * i + 1]) * t]; };
  /* The points of polyline p from position a to position b (positions: point index + fraction), either way along it. */
  function subPath(p, a, b) {
    const out = ptAt(p, a);
    if (a < b) for (let k = Math.floor(a) + 1; k < b; k++) out.push(p[2 * k], p[2 * k + 1]);
    else for (let k = Math.ceil(a) - 1; k > b; k--) out.push(p[2 * k], p[2 * k + 1]);
    out.push(...ptAt(p, b));
    return out;
  }
  function nearestOn(p, x, y) {
    let best = { u: 0, d: Infinity };
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], ay = p[i + 1], dx = p[i + 2] - ax, dy = p[i + 3] - ay, l2 = dx * dx + dy * dy;
      const t = l2 ? clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1) : 0, d = hyp(ax + dx * t - x, ay + dy * t - y);
      if (d < best.d) best = { u: i / 2 + t, d };
    }
    return best;
  }
  /* Where lines A and B meet: [{ a, b }] (positions along each), crossings and touching ends. */
  function contacts(A, B, tol) {
    const P = A.points, Q = B.points, n = P.length >> 1, m = Q.length >> 1, out = [];
    for (let i = 0; i < n - 1; i++) {
      const x1 = P[2 * i], y1 = P[2 * i + 1], x2 = P[2 * i + 2], y2 = P[2 * i + 3];
      for (let j = 0; j < m - 1; j++) {
        const x3 = Q[2 * j], y3 = Q[2 * j + 1], x4 = Q[2 * j + 2], y4 = Q[2 * j + 3];
        if (Math.max(x3, x4) < Math.min(x1, x2) || Math.min(x3, x4) > Math.max(x1, x2) || Math.max(y3, y4) < Math.min(y1, y2) || Math.min(y3, y4) > Math.max(y1, y2)) continue;
        const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
        if (Math.abs(d) < 1e-12) continue;
        const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d, u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) out.push({ a: i + t, b: j + u, x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t });
      }
    }
    for (const [L, M, swap] of [[A, B, false], [B, A, true]]) {
      const p = L.points, k = (p.length >> 1) - 1;
      for (const e of [0, k]) {
        const q = nearestOn(M.points, p[2 * e], p[2 * e + 1]);
        if (q.d <= tol) out.push(swap ? { a: q.u, b: e, x: p[2 * e], y: p[2 * e + 1] } : { a: e, b: q.u, x: p[2 * e], y: p[2 * e + 1] });
      }
    }
    const kept = [];
    for (const c of out) if (!kept.some((o) => hyp(o.x - c.x, o.y - c.y) < tol)) kept.push(c);
    return kept;
  }
  const areaOf = (q) => { let a = 0; for (let i = 0, n = q.length >> 1; i < n; i++) { const j = (i + 1) % n; a += q[2 * i] * q[2 * j + 1] - q[2 * j] * q[2 * i + 1]; } return Math.abs(a) / 2; };
  let loopMemo = { key: '', items: null, val: null };
  function loopOf(items) {
    if (items.length < 2 || items.length > 6) return null;
    if (!items.every((o) => o.tool === 'pen' && !o.hl && !o.hier && !o.closed && !o.erase && o.points && o.points.length >= 4 && !WB.live.heldByOther(o))) return null;
    if (loopMemo.key === docRev + ':' + view.zoom && loopMemo.items.length === items.length && loopMemo.items.every((o, i) => o === items[i])) return loopMemo.val;
    const tol = Math.max(14 / view.zoom, ...items.map((o) => o.width * 2.5)), N = items.length, C = new Map();
    const pair = (i, j) => { const k = i < j ? i + ',' + j : j + ',' + i; if (!C.has(k)) C.set(k, contacts(items[Math.min(i, j)], items[Math.max(i, j)], tol)); return C.get(k); };
    const along = (c, line, other) => (line < other ? c.a : c.b);    // a contact's position along one of its two lines
    let best = null;
    const perms = (rest) => (rest.length <= 1 ? [rest] : rest.flatMap((x, i) => perms(rest.slice(0, i).concat(rest.slice(i + 1))).map((r) => [x].concat(r))));
    for (const tail of perms([...Array(N).keys()].slice(1))) {
      const order = [0].concat(tail), links = order.map((x, k) => pair(x, order[(k + 1) % N]));
      if (links.some((l) => !l.length)) continue;
      // Every choice of meeting place for each link (a few at most), the biggest loop wins.
      let combos = [[]];
      for (const l of links) { combos = combos.flatMap((c) => l.map((x) => c.concat([x]))); if (combos.length > 400) break; }
      for (const pick of combos.slice(0, 400)) {
        if (N === 2 && pick[0] === pick[1]) continue;
        const pts = [], spans = [];
        let ok = true;
        for (let k = 0; k < N && ok; k++) {
          const line = order[k], prev = order[(k + N - 1) % N], next = order[(k + 1) % N];
          const a = along(pick[(k + N - 1) % N], line, prev), b = along(pick[k], line, next);
          if (Math.abs(a - b) < 1e-6) { ok = false; break; }
          pts.push(...subPath(items[line].points, a, b));
          spans.push([line, Math.min(a, b), Math.max(a, b)]);
        }
        if (!ok) continue;
        const area = areaOf(pts);
        if (area > tol * tol * 4 && (!best || area > best.area)) best = { area, pts, spans };
      }
    }
    const val = best && { pts: best.pts, parts: items };
    loopMemo = { key: docRev + ':' + view.zoom, items: items.slice(), val };
    return val;
  }
  /* The loop made one closed line, in place of the lowest of its lines (the look of the first). */
  function joinLoop(loop) {
    const parts = loop.parts, f = parts[0];
    const s = { tool: 'pen', color: f.color, width: f.width, opacity: f.opacity, points: loop.pts, smooth: parts.every((o) => o.smooth && !o.bez), closed: true };
    if (f.dash) s.dash = f.dash;
    const items = parts.map((o) => ({ i: doc.strokes.indexOf(o), s: o })).sort((a, b) => a.i - b.i), at = items[0].i;
    for (let k = items.length - 1; k >= 0; k--) { doc.strokes.splice(items[k].i, 1); selection.delete(items[k].s); }
    doc.strokes.splice(at, 0, s);
    return { s, action: { type: 'join', parts: items, s, at } };
  }
  function renameHier(s, v) {
    const name = WB.cleanHierName(v);
    if (!name || name === s.hier.name || !doc.strokes.includes(s)) return false;
    if (!WB.live.hold([s])) { toast(tr('tLiveBusy')); return false; }
    const before = { hier: s.hier }, after = { hier: { ...s.hier, name } };
    retext(s, after);
    record({ type: 'edit', s, before, after });
    WB.live.release();
    invalidate(); updateNav();
    return true;
  }

  /* -- Going in and out -- */
  /* Keep the board shown in its item (its objects, pages and view). */
  function syncLevel() {
    if (!nav.length) return;
    const d = nav[nav.length - 1].item.hier.doc;
    d.strokes = doc.strokes; d.pages = doc.pages; d.view = { x: view.x, y: view.y, zoom: view.zoom };
  }
  /* The whole file: the top board, with every board inside it. */
  function rootDoc() { syncLevel(); return nav.length ? { title: doc.title, created: doc.created, strokes: nav[0].strokes, pages: nav[0].pages } : doc; }
  const rootView = () => (nav.length ? nav[0].view : view);
  /* Put away whatever is under way on the board shown. */
  function leaveLevel() {
    if (live) endStroke(true);
    commitPending(); finishFill(); exitPlot(); closePlotPanel();
    if (selDrag) cancelSelDrag();
    mode = null; stopMotion();
    clearSelection();
  }
  function showLevel(v) {
    fillAnim = null; vsel = null;
    if (v && v.zoom > 0) { motion = null; view.x = v.x; view.y = v.y; view.zoom = v.zoom; }
    else if (doc.pages.length) fitPage(doc.pages.reduce((a, p) => (p.y < a.y ? p : a)), true);
    else if (doc.strokes.length) fitView(true);
    else animateView(0, 0, 1, true);
    emptyKey = ''; pageKey = '-';             // the page buttons are placed (or put away) afresh
    invalidate(); updateChrome();
  }
  function enterHier(item) {
    if (!item || !item.hier || !doc.strokes.includes(item)) return false;
    if (WB.live.on()) { toast(tr('tHierLive'), null, null, 5000); return false; }
    leaveLevel();
    syncLevel();
    nav.push({ item, strokes: doc.strokes, pages: doc.pages, view: { x: view.x, y: view.y, zoom: view.zoom }, undo: undoStack.splice(0), redo: redoStack.splice(0) });
    const d = item.hier.doc;
    doc.strokes = d.strokes; doc.pages = d.pages;
    if (item._undo) { undoStack.push(...item._undo[0]); redoStack.push(...item._undo[1]); delete item._undo; }
    showLevel(d.view);
    WB.loadImages(doc.strokes, doc.pages).then(invalidate);
    autosave();                                       // (it remembers where you are)
    return true;
  }
  /* Up one level. Returns the item that was left, or null at the top. */
  function exitHier() {
    if (!nav.length) return null;
    leaveLevel();
    syncLevel();
    const f = nav.pop(), item = f.item;
    item._undo = [undoStack.splice(0), redoStack.splice(0)];   // its history waits for the next visit
    doc.strokes = f.strokes; doc.pages = f.pages;
    undoStack.push(...f.undo); redoStack.push(...f.redo);
    showLevel(f.view);
    autosave();
    return item;
  }
  function toRoot() { while (nav.length) exitHier(); }
  /* Go to a board anywhere in the file, given the items leading to it from the top. */
  function goTo(chain) {
    const cur = nav.map((f) => f.item);
    let k = 0;
    while (k < cur.length && k < chain.length && cur[k] === chain[k]) k++;
    while (nav.length > k) exitHier();
    for (let i = k; i < chain.length; i++) if (!enterHier(chain[i])) break;
  }
  /* Every board in the file, the top one first and then level by level (as exports order them):
     [{ key, chain (the items leading to it), names, doc, kind, depth }] */
  function hierTree() {
    const R = rootDoc(), out = [{ key: '', chain: [], names: [shownTitle()], doc: R, kind: R.pages.length ? 'sheet' : 'board', depth: 0 }];
    for (let i = 0; i < out.length && out.length < 5000; i++) {
      const e = out[i];
      for (const s of e.doc.strokes) {
        if (s.hier && s.tool === 'pen') out.push({ key: e.key + '/' + s.hier.id, chain: e.chain.concat(s), names: e.names.concat(s.hier.name), doc: s.hier.doc, kind: s.hier.kind, depth: e.depth + 1 });
      }
    }
    return out;
  }
  const hasHier = () => rootDoc().strokes.some((s) => s.hier);

  /* -- The navigation buttons (top right) -- */
  const NAV_ICON = {
    root: '<svg viewBox="0 0 24 24"><path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v9h11v-9"/></svg>',
    board: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="M8.5 12c1.2-2.4 2.8-2.4 3.5 0s2.3 2.4 3.5 0"/></svg>',
    sheet: '<svg viewBox="0 0 24 24"><path d="M6.5 3.5h7l4 4v13h-11z"/><path d="M13.5 3.5v4h4M9 12h6M9 15.5h6"/></svg>',
  };
  function updateNav() {
    const bar = $('#bar-nav'), show = nav.length > 0 || doc.strokes.some((s) => s.hier);
    if (bar.hidden === show) { bar.hidden = !show; root.classList.toggle('has-nav', show); layoutPanels(); if (!show) closePopovers(); }
    if (!show) return;
    const names = [shownTitle()].concat(nav.map((f) => f.item.hier.name));
    $('#nav-up').disabled = !nav.length;
    const was = $('#nav-name').textContent;
    $('#nav-name').textContent = names[names.length - 1];
    if (was !== names[names.length - 1]) layoutPanels();          // its width changed: does it still fit in the top row?
    $('#nav-icon').innerHTML = nav.length ? NAV_ICON[nav[nav.length - 1].item.hier.kind] : NAV_ICON.root;
    $('#nav-path').title = names.join(' / ');
  }
  function buildNavMenu() {
    const m = $('#nav-menu'), cur = nav.map((f) => f.item), r = $('#bar-nav').getBoundingClientRect();
    m.style.top = Math.round(r.bottom + 8) + 'px'; m.style.right = Math.round(innerWidth - r.right) + 'px';
    m.textContent = '';
    const head = document.createElement('p'); head.className = 'nav-head'; head.textContent = tr('navAll'); m.appendChild(head);
    const row = (label, depth, kind, chain) => {
      const b = document.createElement('button');
      b.className = 'mi nav-mi'; b.setAttribute('role', 'menuitemradio');
      b.style.paddingInlineStart = 10 + depth * 18 + 'px';
      b.innerHTML = NAV_ICON[kind];
      const t = document.createElement('span'); t.textContent = label; b.appendChild(t);
      b.setAttribute('aria-checked', String(chain.length === cur.length && chain.every((c, i) => c === cur[i])));
      b.addEventListener('click', () => { closePopovers(); goTo(chain); });
      m.appendChild(b);
    };
    row(shownTitle(), 0, 'root', []);
    // As a file tree: each board followed by the boards inside it.
    (function walk(d, chain, depth) {
      for (const s of d.strokes) if (s.hier && s.tool === 'pen') { const c = chain.concat(s); row(s.hier.name, depth, s.hier.kind, c); walk(s.hier.doc, c, depth + 1); }
    })(rootDoc(), [], 1);
  }
  $('#nav-up').addEventListener('click', () => { closePopovers(); exitHier(); });
  $('#nav-path').addEventListener('click', buildNavMenu);

  /* ---- Stickers ---------------------------------------------------------
     "Save as sticker" copies the selection, moved to start at 0, 0, into the sticker gallery.
     Choosing a sticker there puts a copy on the board, centred in view (shrunk to fit if it is
     bigger than most of the screen), selected so it can be moved, resized or turned at once. */
  function saveSticker() {
    const items = selItems().sort((a, b) => doc.strokes.indexOf(a) - doc.strokes.indexOf(b));
    if (!items.length) return;
    commitPending();
    const copies = items.map(cloneObject), b = WB.contentBounds(copies);
    if (!b) return;
    for (const c of copies) mapObject(c, geometry(c), { x: b.x, y: b.y, w: b.w, h: b.h, rot: 0 }, { x: 0, y: 0, w: b.w, h: b.h, rot: 0 });
    const label = tr('sticker');
    WB.stickers.save(WB.serialize({ title: label, created: Date.now(), strokes: copies }, { x: 0, y: 0, zoom: 1 }), label);
  }
  async function placeSticker(text, opt) {
    let d;
    try { d = WB.parse(text); } catch (e) { return toast(tr(e.message)); }
    const items = d.strokes, b = WB.contentBounds(items);
    if (!b) return toast(tr('tNothing'));
    // Shrunk to fit the screen if it is big; a built-in sticker keeps its size (it is drawn for 100 %).
    const z = view.zoom, k = opt && opt.exact ? 1 : Math.min(1, (0.6 * W) / z / Math.max(b.w, 1e-6), (0.6 * H) / z / Math.max(b.h, 1e-6));
    const w = b.w * k, h = b.h * k, cx = (W / 2 - view.x) / z, cy = (H / 2 - view.y) / z;
    for (const s of items) mapObject(s, geometry(s), { x: b.x, y: b.y, w: b.w, h: b.h, rot: 0 }, { x: cx - w / 2, y: cy - h / 2, w, h, rot: 0 });
    await WB.loadImages(items);
    if (live) endStroke(true);
    const id = freshGroups(items);
    freshHier(items);
    if (opt && opt.group && items.length > 1) for (const s of items) s.group = [id].concat(s.group || []);   // a built-in sticker comes as one group
    for (const s of items) doc.strokes.push(s);
    record({ type: 'batch', list: items.map((s) => ({ type: 'add', stroke: s })) });
    setTool('select');
    selection.clear(); for (const s of items) selection.add(s);
    selectionChanged(); invalidate();
    toast(tr('tStickerAdded'), tr('undo'), undo);
  }

  /* ---- Duplicate --------------------------------------------------------
     Copies of the selection, a little down and to the right, on top of everything, selected. */
  const cloneObject = (s) => { const c = JSON.parse(JSON.stringify(s, (k, v) => (k && k[0] === '_' ? undefined : v))); delete c.id; return c; };   // (a copy is a new object on a live board)
  function duplicateSelection() {
    const items = selItems().sort((a, b) => doc.strokes.indexOf(a) - doc.strokes.indexOf(b));
    if (!items.length) return;
    const copies = items.map(cloneObject), d = 16 / view.zoom;
    freshGroups(copies); freshHier(copies);
    translate(copies, d, d);
    for (const c of copies) doc.strokes.push(c);
    record({ type: 'batch', list: copies.map((c) => ({ type: 'add', stroke: c })) });
    selection.clear(); for (const c of copies) selection.add(c);
    selectionChanged(); invalidate();
    toast(tr('tDuplicated'), tr('undo'), undo);
  }

  /* ---- Copy and paste --------------------------------------------------------
     Copy (Ctrl C, or Copy in the selection bar) puts a picture of the selection on the system
     clipboard, as it looks on the board (its background included), to paste into any other app,
     and keeps the objects themselves, so a paste back into Whiteboard (this tab or another one)
     gives them back editable. Which of the two a paste gets: the objects, when the picture on the
     clipboard is still the one copied here (the same size in pixels); anything else that is pasted
     is brought in as it is: a picture, or text as a text object. With nothing selected, Copy in
     the menu copies a picture of the whole board (a sheet: its pages). Ctrl X cuts. */
  const CLIP = 'wb.clip';
  let clipMem = null;                 // { t, text, w, h, sys }: also in localStorage, for other tabs
  const clipNow = () => { try { return JSON.parse(localStorage.getItem(CLIP)) || clipMem; } catch (e) { return clipMem; } };
  function clipSave(c) { clipMem = c; try { localStorage.setItem(CLIP, JSON.stringify(c)); } catch (e) { try { localStorage.removeItem(CLIP); } catch (err) {} } }
  /* A PNG of these objects (or of the board), as shown, at up to twice the screen's detail. */
  async function clipPicture(items, pages) {
    const b0 = pages ? WB.pagesBounds(pages) : WB.contentBounds(items);
    if (!b0) return null;
    const b = padded(b0, !pages), scale = Math.max(0.05, Math.min(2, 4096 / Math.max(b.w, b.h)));
    const r = await WB.renderToCanvasAsync(items, b, scale, canvasColor(), pages, null);
    return { blob: await WB.canvasToBlob(r.canvas, 'image/png'), w: r.canvas.width, h: r.canvas.height };
  }
  async function systemCopy(pic) {
    if (!navigator.clipboard || !window.ClipboardItem) return false;
    try {
      // (Safari wants the item made right away, inside the tap or key press: the picture follows as a promise.)
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pic.then((p) => p.blob) })]);
      return true;
    } catch (e) { console.warn('clipboard', e); return false; }
  }
  async function copySelection(cut) {
    commitPending();
    const items = selItems().sort((a, b) => doc.strokes.indexOf(a) - doc.strokes.indexOf(b));
    if (!items.length) return copyBoard();
    const text = WB.serialize({ title: '', created: 0, strokes: items.map(cloneObject), pages: [] }, { x: 0, y: 0, zoom: 1 }, { noChats: true });
    const pic = clipPicture(items, null);
    const sys = await systemCopy(pic);
    const p = await pic.catch(() => null);
    clipSave({ t: Date.now(), text, w: p ? p.w : 0, h: p ? p.h : 0, sys });
    if (cut) { await deleteSelection(); toast(tr('tCut'), tr('undo'), undo); }
    else toast(tr(sys ? 'tCopied' : 'tCopiedHere', { n: units(items).length }));
  }
  async function copyBoard() {
    commitPending();
    const R = rootDoc(), pages = R.pages.length ? R.pages : null;
    if (!pages && !WB.contentBounds(R.strokes)) return toast(tr('tNothing'));
    const ok = await systemCopy(clipPicture(R.strokes, pages));
    toast(tr(ok ? 'tCopiedBoard' : 'tCopyFail'));
  }
  /* Where pasted things go: under the pointer when it is over the board, else the middle of the screen. */
  function pasteSpot() {
    const z = view.zoom, at = cursorPos && cursorPos.x > 0 && cursorPos.y > 0 && cursorPos.x < W && cursorPos.y < H ? cursorPos : { x: W / 2, y: H / 2 };
    return { x: (at.x - view.x) / z, y: (at.y - view.y) / z };
  }
  function pasteObjects(text, spot) {
    let d;
    try { d = WB.parse(text); } catch (e) { return false; }
    const copies = d.strokes;
    const b = WB.contentBounds(copies);
    if (!copies.length || !b) return false;
    const at = spot || pasteSpot();
    freshGroups(copies); freshHier(copies);
    translate(copies, at.x - (b.x + b.w / 2), at.y - (b.y + b.h / 2));
    WB.loadImages(copies).then(() => invalidate());
    for (const c of copies) doc.strokes.push(c);
    record({ type: 'batch', list: copies.map((c) => ({ type: 'add', stroke: c })) });
    setTool('select');
    selection.clear(); for (const c of copies) selection.add(c);
    selectionChanged(); invalidate();
    toast(tr('tPasted'), tr('undo'), undo);
    return true;
  }
  function pasteText(text) {
    text = text.replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').replace(/\n+$/, '').slice(0, 20000);
    if (!text.trim()) return;
    const at = pasteSpot(), z = view.zoom;
    const s = { tool: 'text', x: at.x, y: at.y, text, font: tools.text.font, size: tools.text.size / z, color: tools.text.color, opacity: 1, width: 0 };
    const L = WB.textLayout(s);
    s.x -= L.w / 2; s.y -= L.h / 2; delete s._t;
    doc.strokes.push(s);
    record({ type: 'add', stroke: s });
    setTool('select');
    selection.clear(); selection.add(s); selectionChanged(); invalidate();
    toast(tr('tPasted'), tr('undo'), undo);
  }
  async function pasteFrom(files, text) {
    commitPending();
    const c = clipNow(), img = files.find((f) => /^image\//.test(f.type));
    if (c && c.text) {
      // The picture copied here, or nothing new since a copy that only Whiteboard holds: the objects.
      let same = false;
      if (img && c.w) { try { const bm = await createImageBitmap(img); same = bm.width === c.w && bm.height === c.h; bm.close(); } catch (e) {} }
      if (same || (!c.sys && !img && !text && Date.now() - c.t < 30 * 60e3)) { if (pasteObjects(c.text)) return; }
    }
    if (img) {
      const pic = await WB.pictureFromFile(img);
      if (pic) return placePicture(pic);
    }
    const board = files.find((f) => /\.whtbd$/i.test(f.name));
    if (board) return openFile(board);
    if (text) pasteText(text);
  }
  window.addEventListener('paste', (e) => {
    const t = e.target;
    if (t && (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t.isContentEditable)) return;   // typing: an ordinary paste
    if (sheetOpen()) return;
    const dt = e.clipboardData;
    if (!dt) return;
    e.preventDefault();
    pasteFrom([...dt.files], dt.getData('text/plain'));
  });
  /* Paste from a button (no keyboard): asks the browser for the clipboard. */
  async function pasteButton() {
    if (!navigator.clipboard || !navigator.clipboard.read) { const c = clipNow(); if (c && c.text) pasteObjects(c.text); else toast(tr('tPasteKeys')); return; }
    try {
      const files = [];
      let text = '';
      for (const item of await navigator.clipboard.read()) {
        for (const type of item.types) {
          if (type.startsWith('image/')) files.push(new File([await item.getType(type)], 'pasted', { type }));
          else if (type === 'text/plain') text = await (await item.getType(type)).text();
        }
      }
      await pasteFrom(files, text);
    } catch (e) { const c = clipNow(); if (c && c.text && pasteObjects(c.text)) return; toast(tr('tPasteKeys')); }
  }

  /* ---- Text ----------------------------------------------------------
     While a text is being typed it lives in a borderless <textarea> laid exactly over
     its place on the board (so the keyboard, IME and caret are the platform's own).
     On commit it becomes a text object in the drawing order; strokes and erasing done
     over it later stay on top, and editing it again simply re-renders the board. */
  const ta = $('#text-edit'), textBar = $('#text-bar');
  const FONT_KEYS = { sans: 'fSans', serif: 'fSerif', mono: 'fMono', rounded: 'fRounded', hand: 'fHand' };
  const TEXT_SIZES = [10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64, 80, 96, 128, 160];
  let edit = null;      // { s: existing object | null, x, y, font, size, color }
  let textDown = null;  // pointer that went down with the text tool

  /* The topmost text object at a screen point, if any. */
  function textUnder(cx, cy) {
    const z = view.zoom, wx = (cx - view.x) / z, wy = (cy - view.y) / z, m = 4 / z;
    for (let i = doc.strokes.length - 1; i >= 0; i--) {
      const o = doc.strokes[i];
      if (o.tool === 'text' && WB.hit(o, wx, wy, m)) return o;
    }
    return null;
  }
  /* Start typing at a screen point: edits the text there if there is one (caret at the end), otherwise starts a new one. */
  function startText(cx, cy) {
    if (edit) commitText();
    const z = view.zoom, wx = (cx - view.x) / z, wy = (cy - view.y) / z, T = tools.text;
    const s = textUnder(cx, cy);
    if (s && !WB.live.hold([s])) return toast(tr('tLiveBusy'));   // someone else is editing it
    clearSelection();
    edit = s ? { s, x: s.x, y: s.y, rot: s.rot || 0, font: s.font, size: s.size, color: s.color }
      : { s: null, x: wx, y: wy - (T.size / z) * WB.LINE / 2, rot: 0, font: T.font, size: T.size / z, color: T.color };
    ta.value = s ? s.text : '';
    ta.classList.add('on'); textBar.classList.add('on');
    layoutEdit();
    if (s) invalidate();                       // the object is hidden from the board while it is in the editor
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(ta.value.length, ta.value.length);
  }

  function layoutEdit() {
    const e = edit, z = view.zoom, fs = e.size * z;
    const L = WB.textLayout({ text: ta.value, font: e.font, size: e.size });
    const sx = e.x * z + view.x, sy = e.y * z + view.y;
    ta.style.font = `${fs}px/${WB.LINE} ${WB.FONTS[e.font]}`;
    ta.style.color = e.color;
    ta.style.width = Math.ceil(L.w * z + fs * 1.2) + 'px';
    ta.style.height = Math.ceil(L.h * z + 2) + 'px';
    ta.style.transformOrigin = '0 0';
    ta.style.transform = `translate(${sx}px, ${sy}px)` + (e.rot ? ` rotate(${e.rot}rad)` : '');
    $('#tb-font').textContent = tr(FONT_KEYS[e.font]);
    $('#tb-size').textContent = Math.round(fs);
    $('#tb-color').style.setProperty('--c', e.color);
    let by = sy - 58;
    if (by < 70) by = sy + L.h * z + 14;        // no room above: sit below the text instead
    textBar.style.transform = `translate(${clamp(sx, 8, Math.max(8, W - textBar.offsetWidth - 8))}px, ${clamp(by, 8, Math.max(8, H - 56))}px)`;
  }

  function commitText() {
    const e = edit;
    if (!e) return;
    edit = null;
    ta.classList.remove('on'); textBar.classList.remove('on');
    $('#font-menu').classList.remove('open');
    WB.picker.close();
    if (document.activeElement === ta) ta.blur();
    const text = ta.value.replace(/[ \t]+$/gm, '').replace(/\n+$/, '');
    if (e.s) {
      const s = e.s, before = { text: s.text, font: s.font, size: s.size, color: s.color }, after = { text, font: e.font, size: e.size, color: e.color };
      if (!text.trim()) {
        const i = doc.strokes.indexOf(s);
        if (i >= 0) { doc.strokes.splice(i, 1); selection.delete(s); record({ type: 'remove', items: [{ i, s }] }); }
      } else if (Object.keys(after).some((k) => after[k] !== before[k])) {
        retext(s, after);
        record({ type: 'edit', s, before, after });
      }
    } else if (text.trim()) {
      const s = { tool: 'text', x: e.x, y: e.y, text, font: e.font, size: e.size, color: e.color, opacity: 1, width: 0 };
      doc.strokes.push(s);
      record({ type: 'add', stroke: s });
    }
    if (e.s) WB.live.release();
    invalidate(); updateChrome(); selectionChanged();
  }
  function retext(s, props) { Object.assign(s, props); delete s._t; delete s._b; delete s._fb; delete s._path; delete s._opath; }

  /* Change the font, size or colour of the text being typed (and remember it for the next one). */
  function styleText(props) {
    if (!edit) return;
    Object.assign(edit, props);
    tools.text.font = edit.font; tools.text.color = edit.color; tools.text.size = Math.round(edit.size * view.zoom);
    store.set('wb.tools', tools);
    layoutEdit();
  }
  function stepTextSize(dir) {
    const cur = edit.size * view.zoom;
    const next = dir > 0 ? TEXT_SIZES.find((v) => v > cur + 0.5) : [...TEXT_SIZES].reverse().find((v) => v < cur - 0.5);
    if (next) styleText({ size: next / view.zoom });
  }

  function initText() {
    ta.addEventListener('input', layoutEdit);
    ta.addEventListener('input', () => { if (edit && edit.s) WB.live.typing(edit.s, ta.value); });
    // Using the bar must not take the caret out of the text.
    for (const el of [textBar, $('#font-menu')]) el.addEventListener('pointerdown', (e) => e.preventDefault());
    $('#tb-smaller').addEventListener('click', () => stepTextSize(-1));
    $('#tb-bigger').addEventListener('click', () => stepTextSize(1));
    $('#tb-color').addEventListener('click', (e) => {
      WB.picker.toggle({ anchor: e.currentTarget, color: edit.color, onChange: (c) => styleText({ color: c }), onClose: () => { if (edit) ta.focus({ preventScroll: true }); } });
    });
    const fm = $('#font-menu');
    for (const k in WB.FONTS) {
      const b = document.createElement('button');
      b.className = 'mi'; b.dataset.font = k; b.dataset.i18n = FONT_KEYS[k]; b.style.fontFamily = WB.FONTS[k];
      b.setAttribute('role', 'menuitemradio');
      fm.appendChild(b);
    }
    fm.addEventListener('click', (e) => {
      const b = e.target.closest('[data-font]');
      if (b) { styleText({ font: b.dataset.font }); fm.classList.remove('open'); }
    });
    $('#tb-font').addEventListener('click', (e) => {
      const r = e.currentTarget.getBoundingClientRect(), open = !fm.classList.contains('open');
      $$('.mi', fm).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.font === edit.font)));
      fm.style.left = clamp(r.left - 4, 8, W - 190) + 'px';
      fm.style.top = (r.bottom + 244 > H ? Math.max(8, r.top - 214) : r.bottom + 10) + 'px';
      fm.classList.toggle('open', open);
    });
  }

  /* ---- Language ------------------------------------------------------ */
  let smSync = () => {};
  function applyLang() {
    WB.setLang(settings.lang || WB.systemLang());
    WB.localize();
    if (WB.sync) WB.sync.render();
    // The privacy policy in the same language (the site has every one of the app's languages).
    $('#privacy-link').href = 'https://citromoseper.github.io/Whiteboard-site/' + (WB.lang() === 'en' ? '' : WB.lang() + '/') + 'privacy/';
    const cur = WB.LANGS.find((l) => l[0] === WB.lang()), en = cur[0] === 'en';
    // Everything about language is shown in the active language and in English.
    $('#lang-title').textContent = $('#lbl-lang').textContent = en ? 'Language' : tr('language') + ' · Language';
    $('#lang-btn').textContent = en ? 'English' : cur[1] + ' · ' + cur[2];
    $$('#lang-menu .mi').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.lang === cur[0])));
    titleEl.value = shownTitle();
    smSync(); syncExport(); updateChrome(); selectionChanged();
    buildSheets(); prepSheets(sheetMode);
    $('#btn-export').textContent = tr('export');
    if (edit) layoutEdit();
    WB.buddy.relocalize();
    labelHandles(); invalidate();             // (the page handles, and the tags over LaTeX pages)
  }
  function initLang() {
    const menu = $('#lang-menu'), btn = $('#lang-btn');
    for (const [code, own, english] of WB.LANGS) {
      const b = document.createElement('button');
      b.className = 'mi'; b.dataset.lang = code; b.lang = code;
      b.setAttribute('role', 'menuitemradio');
      const name = document.createElement('span');
      name.textContent = own;
      if (code !== 'en') { const e = document.createElement('i'); e.lang = 'en'; e.textContent = english; name.appendChild(e); }
      b.appendChild(name);
      menu.appendChild(b);
    }
    menu.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lang]');
      if (!b) return;
      settings.lang = b.dataset.lang; saveSettings();
      menu.classList.remove('open');
      applyLang();
    });
    btn.addEventListener('click', () => {
      const open = !menu.classList.contains('open'), r = btn.getBoundingClientRect();
      closePopovers();
      menu.style.left = clamp(r.right - menu.offsetWidth, 8, Math.max(8, W - menu.offsetWidth - 8)) + 'px';
      menu.style.top = clamp(r.bottom + 8, 8, Math.max(8, H - menu.offsetHeight - 12)) + 'px';
      menu.classList.toggle('open', open);
    });
  }

  /* ---- Pan and pinch ------------------------------------------------- */
  let panId = null, panSamples = [], pinch = null;

  /* tap: the pan started with this press (not the finger left over from a pinch), so if it never
     moves it counts as a tap on the board (see endPan). */
  let panTap = null;
  /* A second finger set down while one finger is already moving the board (and resting there)
     keeps the scrolling to one direction, like a second finger snapping a line to 45°: across or
     up and down, whichever the drag had gone further in so far. Lifting it frees the board again. */
  let panStart = null, panAxis = null;
  function beginPan(id, x, y, tap) {
    panStart = { x, y }; panAxis = null;
    mode = 'pan'; panId = id; panSamples = [{ x, y, t: performance.now() }];
    panTap = tap ? { x, y, t: performance.now(), far: 0 } : null;
    canvas.classList.add('panning');
  }
  /* Touchscreens now and then report a point far from where the finger really is (a missed
     sample, two contacts briefly swapped). Taken at face value, one such point throws the board
     across the screen, and its speed sends the glide after a flick off into the distance.
     A sample that jumps further than a finger plausibly moves (over JUMP px, faster than
     JUMP_SPEED px/ms) is not followed: the gesture re-anchors there instead, so the board stays
     put and carries on smoothly from the next sample. */
  const JUMP = 60, JUMP_SPEED = 3, GLIDE_MAX = 1.6;   // px, px/ms, px/ms
  const isJump = (dx, dy, dt) => { const d = hyp(dx, dy); return d > JUMP && d / Math.max(dt, 8) > JUMP_SPEED; };
  function movePan(x, y) {
    const l = panSamples[panSamples.length - 1], now = performance.now();
    if (isJump(x - l.x, y - l.y, now - l.t)) { panSamples = [{ x, y, t: now }]; return; }   // a glitch: re-anchor, don't move
    if (panAxis !== 'y') view.x += x - l.x;
    if (panAxis !== 'x') view.y += y - l.y;
    if (panTap) panTap.far = Math.max(panTap.far, hyp(x - panTap.x, y - panTap.y));
    panSamples.push({ x, y, t: now });
    if (panSamples.length > 10) panSamples.shift();
    invalidateView();
  }
  function endPan() {
    mode = null; canvas.classList.remove('panning');
    const now = performance.now(), l = panSamples[panSamples.length - 1], f = panSamples.find((s) => now - s.t < 100);
    // A tap that only started a pan (one finger moves the board, or the hand tool): with the select
    // tool it selects what is under it; otherwise a tap on nothing lets go of the selection.
    const t = panTap;
    panTap = null;
    if (t && t.far < 8 && now - t.t < 400 && tools.tool !== 'laser') {
      if (tools.tool === 'select') return vecSpineTap(t.x, t.y, true) || selectAt(t.x, t.y, false, selDouble(t.x, t.y, 'touch'));
      const z = view.zoom, wx = (t.x - view.x) / z, wy = (t.y - view.y) / z;
      if (selection.size && !doc.strokes.some((o) => WB.hit(o, wx, wy, 6 / z))) clearSelection();
      return;
    }
    if (f && f !== l && now - l.t < 60 && !reduceMotion.matches) {
      const dt = l.t - f.t;
      let vx = (l.x - f.x) / dt * 0.6, vy = (l.y - f.y) / dt * 0.6;      // a short, light glide (as in Circuit Lab)
      if (panAxis === 'x') vy = 0; else if (panAxis === 'y') vx = 0;
      const v = hyp(vx, vy);
      if (v > GLIDE_MAX) { vx *= GLIDE_MAX / v; vy *= GLIDE_MAX / v; }   // never faster than a real, hard flick
      if (dt > 0 && v > 0.22) { motion = { type: 'glide', vx, vy }; lastFrame = now; }
    }
    requestFrame();
  }
  /* Pinch: always the same two fingers (the first two down; a palm or third finger doesn't take
     over), until one of them lifts. Fingers very close together give a distance too noisy to zoom
     by, so then the board only moves; and one sample never zooms by more than about a fifth. */
  const PINCH_MIN = 40;   // px between the fingers before their distance is trusted
  function beginPinch() {
    const [ia, ib] = [...touches.keys()], a = touches.get(ia), b = touches.get(ib);
    mode = 'pinch'; canvas.classList.remove('panning');
    pinch = { a: ia, b: ib, d: hyp(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, t: performance.now() };
  }
  function movePinch() {
    const a = touches.get(pinch.a), b = touches.get(pinch.b);
    if (!a || !b) return touches.size >= 2 ? beginPinch() : undefined;
    const now = performance.now(), d = hyp(a.x - b.x, a.y - b.y) || 1, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    if (isJump(cx - pinch.cx, cy - pinch.cy, now - pinch.t) || (d > PINCH_MIN && pinch.d > PINCH_MIN && Math.abs(Math.log(d / pinch.d)) > 0.7)) {
      Object.assign(pinch, { d, cx, cy, t: now });                        // a glitch: re-anchor, don't move or zoom
      return;
    }
    const ratio = d > PINCH_MIN && pinch.d > PINCH_MIN && !zoomLocked() ? clamp(d / pinch.d, 0.82, 1.22) : 1;
    const zoom = clamp(view.zoom * ratio, ZOOM_MIN, ZOOM_MAX), k = zoom / view.zoom;
    view.x = cx - (pinch.cx - view.x) * k; view.y = cy - (pinch.cy - view.y) * k; view.zoom = zoom;
    Object.assign(pinch, { d, cx, cy, t: now });
    invalidateView();
  }

  /* Two- and three-finger taps (undo, redo) only count when they really are two or three
     distinct, steady fingers: set down together (within TAP_TOGETHER ms), apart from each other
     (at least TAP_APART px), none moving, lifted quickly, and no other contact joining in. A palm
     landing first, which the screen sees as several touches close together, never undoes anything.
     A palm also gives itself away by when it comes and goes, so on top of that: the hand was off
     the screen just before (no contact still resting, no pen for a second), the fingers lift
     together (within TAP_TOGETHER ms) and lie within a hand's span of each other, and they are
     about the same size. (Sizes are only compared with each other, never with a fixed size:
     screens report them so differently that a finger can look as big as a palm.) */
  const TAP_TOGETHER = 120, TAP_APART = 40, TAP_SPAN = 280;   // ms, px, px
  const resting = new Set();   // every touch on the board now, counted or not (a palm ignored while the pen wrote included)
  function tapCounts(t, now) {
    const n = t.downs.length;
    if (t.moved || t.dirty || now - t.t >= 320 || (n !== 2 && n !== 3) || t.max !== n || t.all !== n || t.ups.length !== n) return 0;
    if (t.downs[n - 1].t - t.downs[0].t > TAP_TOGETHER || t.ups[n - 1] - t.ups[0] > TAP_TOGETHER) return 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const d = hyp(t.downs[i].x - t.downs[j].x, t.downs[i].y - t.downs[j].y);
      if (d < TAP_APART || d > TAP_SPAN) return 0;
    }
    const sizes = t.downs.map((d) => d.size).filter((s) => s > 1);
    if (sizes.length === n && Math.max(...sizes) > 2.2 * Math.min(...sizes)) return 0;
    return n;
  }

  /* ---- Pointer input -------------------------------------------------
     Pen and mouse draw. Touch draws with one finger (optional), pans and zooms
     with two. Touches are ignored while a pen is down or hovering (palm rejection).
     Two-finger tap undoes, three-finger tap redoes. */
  const touches = new Map();
  let laserId = null;
  let tap = null, penDown = false, lastPen = -1e9, spaceHeld = false, cursorPos = null;

  // Every touch, whatever becomes of it (see tapCounts).
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    if (e.isPrimary) resting.clear();          // the first contact of a fresh touch: nothing else is down (and none can be left over)
    resting.add(e.pointerId);
    if (tap) tap.all = Math.max(tap.all, resting.size);
  }, true);
  for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, (e) => { if (e.pointerType === 'touch') resting.delete(e.pointerId); }, true);
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button === 2) return;
    e.preventDefault();
    if (opening) { if (!openingSaid) { openingSaid = true; toast(tr('tOpening'), null, null, 60000); } return; }   // see restoreBoard
    // A press beside an open menu or the colour mixer only closes it: no ink, no other effect.
    if (e.wbClosedPicker || e.wbClosedPopup) return;
    closePopovers(); stopMotion();
    textClosed = !!edit;                        // (this press only finishes the text being typed: see beginTool)
    const typing = !!edit;
    if (edit) commitText();
    const field = document.activeElement, named = field && field.matches && field.matches('input:not([type=range]), textarea, select, [contenteditable]');
    if (field && field !== document.body) field.blur();
    if (typing || named) return;                // a press beside the text being typed (or the board's name) only finishes it (no ink)
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    const now = performance.now();
    if (plotPanelFor) { closePlotPanel(); return; }          // likewise beside a graph's panel
    // A graph open for exploring: pointers inside it move and zoom its view (any tool); a press outside closes it.
    if (plotActive && !doc.strokes.includes(plotActive)) exitPlot();
    if (plotActive && !(e.pointerType === 'touch' && (penDown || now - lastPen < 400))) {
      if (mode === 'plot' || (!mode && !(e.pointerType === 'mouse' && e.button !== 0) && inPlot(plotActive, e.clientX, e.clientY) && !handleAt(e.clientX, e.clientY, e.pointerType === 'touch'))) {
        if (e.pointerType === 'pen') { penDown = true; lastPen = now; }
        return beginPlotDrag(e);
      }
      if (!mode) { exitPlot(); return; }                     // and beside a graph open for exploring
    }

    // A snapped shape still in hand: another finger snaps its angle (see shapeAngle), it never pinches.
    if (e.pointerType === 'touch' && mode === 'draw' && live && live.snapped && e.pointerId !== live.id) { live.extra.add(e.pointerId); return resnap(); }
    // Resizing or turning a picture: another finger changes how (see "Picture handles"), it never pinches.
    if (mode === 'xform') { if (e.pointerId !== xf.id) { xf.extra.add(e.pointerId); applyXform(); } return; }
    // Dragging a handle of a vector line: another finger breaks or joins it (see "Editing vector lines").
    if (mode === 'vedit') { if (e.pointerId !== vd.id) { vd.extra.add(e.pointerId); applyVecDrag(); } return; }
    const palm = e.pointerType === 'touch' && (penDown || now - lastPen < 400);
    if (!mode && !palm && !(e.pointerType === 'mouse' && e.button !== 0) && !spaceHeld) {
      const vh = vecHitAt(e.clientX, e.clientY, e.pointerType === 'touch');
      if (vh) {
        if (e.pointerType === 'pen') { penDown = true; lastPen = now; }
        touches.clear(); tap = null;
        return beginVecDrag(e, vh);
      }
    }
    if (!mode && !palm && !(e.pointerType === 'mouse' && e.button !== 0)) {
      const k = handleAt(e.clientX, e.clientY, e.pointerType === 'touch');
      if (k) {
        if (e.pointerType === 'pen') { penDown = true; lastPen = now; }
        touches.clear(); tap = null;
        return beginXform(e, k);
      }
    }

    if (e.pointerType === 'touch') {
      if (penDown || now - lastPen < 400) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
      const n = touches.size;
      const down = { x: e.clientX, y: e.clientY, t: now, size: Math.max(e.width || 0, e.height || 0) };
      if (n === 1) {
        // dirty: something else was already on the screen (a resting palm), or the pen was just in use.
        tap = { t: now, max: 1, all: resting.size, moved: false, dirty: resting.size > 1 || now - lastPen < 1000, downs: [down], ups: [] };
        if (tripleEnter(e, now)) return;
        if (doubleOnText(e, now)) return;
        if (tools.tool === 'laser' || (settings.fingerDraw && tools.tool !== 'hand')) beginTool(e, tools.tool);
        else beginPan(e.pointerId, e.clientX, e.clientY, true);
        return;
      }
      if (tap) { tap.max = Math.max(tap.max, n); tap.downs.push(down); }
      if (mode === 'draw') {
        if (live && live.ptype === 'touch' && now - live.t0 < 450) endStroke(true);  // it was the start of a pinch
        else { touches.delete(e.pointerId); return; }                                // a resting finger mid-stroke
      }
      if (mode === 'pan' && touches.has(panId) && panStart) {                        // one finger already moving the board
        const l = panSamples[panSamples.length - 1], dx = l.x - panStart.x, dy = l.y - panStart.y;
        if (panAxis || hyp(dx, dy) >= 12) {
          if (!panAxis) panAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
          if (tap) tap.moved = true;                                                 // (not a two-finger tap)
          return;
        }
      }
      cancelSelDrag(); textDown = null;                                              // a second finger turns a tap, lasso or move into a pinch
      beginPinch();
      return;
    }

    if (mode === 'draw' && live && live.ptype === 'touch') endStroke(true);
    else if (mode === 'pan' || mode === 'pinch' || mode === 'laser') { mode = null; canvas.classList.remove('panning'); }
    if (mode) return;
    touches.clear(); tap = null;
    if (e.button === 0 && !spaceHeld && (tripleEnter(e, now) || doubleOnText(e, now))) { if (e.pointerType === 'pen') { penDown = true; lastPen = now; } return; }

    if (e.pointerType === 'pen') {
      penDown = true; lastPen = now;
      if (e.button === 2 || tools.tool === 'hand') return beginPan(e.pointerId, e.clientX, e.clientY, true);
      const flipped = e.button === 5 || (e.buttons & 32);    // eraser end of the stylus
      return flipped ? beginStroke(e, 'eraser') : beginTool(e, tools.tool);
    }
    if (e.button === 1 || spaceHeld || tools.tool === 'hand') beginPan(e.pointerId, e.clientX, e.clientY, true);
    else if (e.button === 0) beginTool(e, tools.tool);
  });

  /* A double-click or double-tap on a text opens it for editing, whatever tool is active.
     With the pen or highlighter, a double-tap on anything else selects it (like pressing and
     holding, see "Press and hold to select"): the select tool comes up, and the pen comes back
     once nothing is selected. The second press can go straight on to drag what it picked.
     Returns true when this press is the second of such a pair (editing starts on release). */
  let lastDown = null, textClosed = false, inkEndAt = -1e9;
  function doubleOnText(e, now) {
    const p = lastDown;
    // quiet: no stroke ended just before this press. Writing (a letter of short strokes all
    // starting from one point) never has that pause, a deliberate double tap does.
    lastDown = { t: now, x: e.clientX, y: e.clientY, type: e.pointerType, quiet: now - inkEndAt > 600 };
    if (!p || now - p.t > 420 || p.type !== e.pointerType || hyp(e.clientX - p.x, e.clientY - p.y) > 26) return false;
    // The first click of the pair may have left a dot (pen) or a dab (eraser): that is not part of the board.
    const a = undoStack[undoStack.length - 1], s0 = a && a.type === 'add' && a.stroke;
    let dot = null;
    if (s0 && s0.points && s0 === doc.strokes[doc.strokes.length - 1] && now - (s0._at || 0) < 500) {
      const b = WB.boundsOf(s0);
      if ((Math.max(b.x1 - b.x0, b.y1 - b.y0) - s0.width) * view.zoom < 16) dot = s0;
    }
    const txt = textUnder(e.clientX, e.clientY), graph = !txt && plotUnder(e.clientX, e.clientY);   // a graph opens for exploring instead
    const flipped = e.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32));
    // Picking is stricter than opening a text: a quiet first tap, and a quick second one on almost the same spot.
    const tight = p.quiet && now - p.t < 380 && hyp(e.clientX - p.x, e.clientY - p.y) < (e.pointerType === 'touch' ? 22 : 12);
    const pick = !txt && !graph && tight && settings.doubleSelect && !flipped && (e.pointerType !== 'touch' || settings.fingerDraw) && (tools.tool === 'pen' || tools.tool === 'highlighter') && pickAt(e.clientX, e.clientY, dot);
    if (!txt && !graph && !pick) {
      if (pasteable(e, p, dot)) pasteTap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: now, dot, n: undoStack.length };
      return false;
    }
    lastDown = null;
    if (dot) { undoStack.pop(); doc.strokes.pop(); invalidate(); changed(); }
    if (pick) {
      const prev = tools.tool;
      setTool('select');
      quickSel = prev;
      selection.clear();
      for (const m of members(pick)) selection.add(m);
      mode = 'select';
      selDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, add: false, lasso: null, move: true, moved: false, pick: true, lx: e.clientX, ly: e.clientY, dx: 0, dy: 0 };
      selectionChanged();
      try { if (navigator.vibrate) navigator.vibrate(10); } catch (err) {}
      requestFrame();
      return true;
    }
    if (graph) { enterPlot(graph); return true; }
    mode = 'text'; textDown = { id: e.pointerId, x: e.clientX, y: e.clientY };
    return true;
  }

  /* A double tap on an empty spot pastes what was copied in Whiteboard, there. So that writing
     can't set it off (the dots of a colon, an ellipsis, an ü), both taps must be quick and still,
     at almost the same spot, with no ink around it: decided on the second tap's release. */
  let pasteTap = null;
  function pasteable(e, p, dot) {
    const c = clipNow();
    if (!c || !c.text || hyp(e.clientX - p.x, e.clientY - p.y) > 12) return false;
    if (!['pen', 'highlighter', 'select', 'hand'].includes(tools.tool) || e.button === 5 || (e.buttons & 32)) return false;
    return !inkNear(e.clientX, e.clientY, 48, dot);
  }
  function inkNear(cx, cy, r, skip) {
    const z = view.zoom, x = (cx - view.x) / z, y = (cy - view.y) / z, d = r / z;
    for (const s of doc.strokes) {
      if (s === skip || s.tool === 'eraser') continue;
      const b = WB.boundsOf(s);
      if (x < b.x0 - d || x > b.x1 + d || y < b.y0 - d || y > b.y1 + d) continue;
      if (WB.hit(s, x, y, d)) return true;
    }
    return false;
  }
  function tapPaste(q) {
    const c = clipNow();
    if (!c || !c.text) return;
    // The two taps' dots (a pen leaves one per tap) aren't part of the board.
    for (let k = 0; k < 2; k++) {
      const a = undoStack[undoStack.length - 1], s = a && a.type === 'add' && a.stroke;
      if (!s || s !== doc.strokes[doc.strokes.length - 1] || !(s === q.dot || undoStack.length > q.n)) break;
      const b = WB.boundsOf(s);
      if ((Math.max(b.x1 - b.x0, b.y1 - b.y0) - s.width) * view.zoom >= 16) break;
      undoStack.pop(); doc.strokes.pop();
    }
    invalidate(); changed();
    const prev = tools.tool, z = view.zoom;
    if (pasteObjects(c.text, { x: (q.x - view.x) / z, y: (q.y - view.y) / z }) && (prev === 'pen' || prev === 'highlighter')) quickSel = prev;
  }

  /* What a press on the board starts, for the active tool. */
  function beginTool(e, tool) {
    // The laser only points: dragging it moves the dot, never the board (two fingers or the middle button pan).
    if (tool === 'laser') { mode = 'laser'; laserId = e.pointerId; return laserAt(e.clientX, e.clientY); }
    if (tool === 'select') {
      const add = e.ctrlKey || e.metaKey;
      mode = 'select';
      selDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, add, lasso: null,
        move: !add && onSelection(e.clientX, e.clientY), moved: false, lx: e.clientX, ly: e.clientY, dx: 0, dy: 0 };
      if (selDrag.move) finishFill();
    }
    else if (tool === 'text') { if (!textClosed) { mode = 'text'; textDown = { id: e.pointerId, x: e.clientX, y: e.clientY }; } }
    else {
      // Something is selected and another tool presses the board: the selection goes. A mere tap
      // only deselects (no dot is left); a real stroke is drawn as usual.
      const had = selection.size > 0;
      if (had) clearSelection();
      beginStroke(e, tool);
      if (had && live) live.deselect = true;
    }
  }

  canvas.addEventListener('pointermove', (e) => {
    if (mode === 'plot') return movePlotDrag(e);
    if (mode === 'xform') {
      if (e.pointerId === xf.id) { xf.last = { x: e.clientX, y: e.clientY }; xf.keys = { alt: e.altKey, shift: e.shiftKey }; applyXform(); }
      return;
    }
    if (mode === 'vedit') {
      if (e.pointerId === vd.id) { vd.last = { x: e.clientX, y: e.clientY }; vd.alt = e.altKey; vd.shift = e.shiftKey; applyVecDrag(); }
      return;
    }
    if (e.pointerType === 'touch') {
      const t = touches.get(e.pointerId);
      if (!t) return;
      t.x = e.clientX; t.y = e.clientY;
      if (tools.tool === 'laser' && touches.size === 1) laserAt(e.clientX, e.clientY);
      if (tap && hyp(t.x - t.sx, t.y - t.sy) > 8) tap.moved = true;
    } else {
      if (e.pointerType === 'pen') lastPen = performance.now();
      cursorPos = { x: e.clientX, y: e.clientY };
      updateCursor();
      canvas.classList.toggle('can-move', tools.tool === 'select' && selection.size > 0 && onSelection(e.clientX, e.clientY));
      if (!mode) canvas.style.cursor = vecHitAt(e.clientX, e.clientY, false) ? 'move' : handleCursor(handleAt(e.clientX, e.clientY, false));
    }
    if (mode === 'draw' && live && e.pointerId === live.id) {
      if (live.snapped && live.shift !== e.shiftKey) { live.shift = e.shiftKey; resnap(); }
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null;   // every sample the stylus produced, not one per frame
      if (evs && evs.length) for (const ev of evs) addPoint(ev.clientX, ev.clientY, ev.pressure);
      else addPoint(e.clientX, e.clientY, e.pressure);
      requestFrame();
    } else if (mode === 'pan' && e.pointerId === panId) movePan(e.clientX, e.clientY);
    else if (mode === 'pinch' && e.pointerType === 'touch') movePinch();
    else if (mode === 'select' && selDrag && e.pointerId === selDrag.id) {
      const d = selDrag, z = view.zoom;
      if (d.move) {                             // dragging the selection: it follows the pointer 1:1
        if (!d.moved && hyp(e.clientX - d.x, e.clientY - d.y) < 4) return;
        const dx = (e.clientX - d.lx) / z, dy = (e.clientY - d.ly) / z;
        if (!d.moved) {
          if (!WB.live.hold(selItems())) { selDrag = null; mode = null; toast(tr('tLiveBusy')); return; }
          hideStyleBar();
        }
        if (!d.moved) { d.moved = true; lift(); }
        d.lx = e.clientX; d.ly = e.clientY; d.dx += dx; d.dy += dy;
        translate(selection, dx, dy);
        WB.live.moveHeld(d.dx, d.dy);
        return;
      }
      if (!d.lasso && hyp(e.clientX - d.x, e.clientY - d.y) > 5) d.lasso = [(d.x - view.x) / z, (d.y - view.y) / z];   // a drag, not a click
      if (d.lasso) { d.lasso.push((e.clientX - view.x) / z, (e.clientY - view.y) / z); requestFrame(); }
    }
  });

  function onUp(e) {
    const cancel = e.type === 'pointercancel', now = performance.now();
    if (e.pointerType === 'pen') { penDown = false; lastPen = now; }
    if (live && live.extra && live.extra.delete(e.pointerId)) return resnap();
    if (mode === 'plot') return endPlotDrag(e);
    if (mode === 'xform') {
      if (e.pointerId === xf.id) endXform(cancel);
      else if (xf.extra.delete(e.pointerId)) applyXform();   // the other finger lifted: back to the normal way
      return;
    }
    if (mode === 'vedit') {
      if (e.pointerId === vd.id) endVecDrag(cancel);
      else if (vd.extra.delete(e.pointerId)) applyVecDrag();   // the other finger lifted first: the handles flip back
      return;
    }
    const isTouch = e.pointerType === 'touch';
    if (isTouch && !touches.delete(e.pointerId)) return;
    if (isTouch && tap) tap.ups.push(now);
    if (isTouch && touches.size === 0) laserOff();

    if (mode === 'draw' && live && e.pointerId === live.id) endStroke(cancel);
    else if (mode === 'pan' && e.pointerId === panId) endPan();
    else if (mode === 'pan' && isTouch && panAxis) { if (touches.size <= 1) panAxis = null; }   // the extra finger lifted: free again
    else if (mode === 'laser' && e.pointerId === laserId) { mode = null; laserId = null; }
    else if (mode === 'select' && selDrag && e.pointerId === selDrag.id) {
      const d = selDrag;
      mode = null;
      if (cancel) return cancelSelDrag();
      selDrag = null;
      if (d.moved) {
        const items = [...selection], mv = { type: 'move', items, dx: d.dx, dy: d.dy }, ed = attachEdits(items);
        record(ed.length ? { type: 'batch', list: [mv].concat(ed) } : mv);
        if (ed.length) invalidate();
        WB.live.release(); showStyleBar();
      }
      else if (d.pick) showStyleBar();                                   // the double-tap that picked it (see doubleOnText)
      else if (d.lasso) selectLasso(d.lasso, d.add);
      else if (d.add || !vecSpineTap(d.x, d.y, e.pointerType === 'touch')) { vsel = null; plotPointTap(d.x, d.y); selectAt(d.x, d.y, d.add, !d.add && selDouble(d.x, d.y, e.pointerType)); }
    } else if (mode === 'text' && textDown && e.pointerId === textDown.id) {
      const d = textDown;
      textDown = null; mode = null;
      if (!cancel && hyp(e.clientX - d.x, e.clientY - d.y) < 10) startText(d.x, d.y);
    } else if (mode === 'pinch' && isTouch) {
      if (touches.size >= 2) beginPinch();
      else if (touches.size === 1) { const [id, t] = [...touches][0]; beginPan(id, t.x, t.y); }
      else { mode = null; requestFrame(); }
    }
    if (pasteTap && e.pointerId === pasteTap.id) {
      const q = pasteTap;
      pasteTap = null;
      if (!cancel && !(tap && tap.max > 1) && now - q.t < 300 && hyp(e.clientX - q.x, e.clientY - q.y) < 6 && lastDown && lastDown.t === q.t) tapPaste(q);
    }
    if (isTouch && touches.size === 0 && tap) {
      const fingers = cancel ? 0 : tapCounts(tap, now);
      if (fingers) { stopMotion(); fingers === 2 ? undo() : redo(); }
      tap = null;
    }
  }
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && !mode) { cursorPos = null; updateCursor(); } });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    closePopovers(); stopMotion();
    let dx = e.deltaX, dy = e.deltaY;
    if (e.deltaMode === 1) { dx *= 32; dy *= 32; }
    // A mouse wheel, not a trackpad. (With Shift held, the browser turns the wheel sideways: deltaX.)
    const notched = e.deltaMode === 1 || (dx === 0 && Math.abs(dy) >= 40) || (e.shiftKey && dy === 0 && Math.abs(dx) >= 40);
    if (plotActive && doc.strokes.includes(plotActive) && inPlot(plotActive, e.clientX, e.clientY)) {   // over a graph being explored: its own view moves
      const L = plotLocal(plotActive, e.clientX, e.clientY);
      if (e.ctrlKey || e.metaKey || notched) WB.plotZoom(plotActive, Math.exp(dy * (notched ? 0.0016 : 0.01)), L.x, L.y);
      else { const d = plotVec(plotActive, -dx, -dy); WB.plotPan(plotActive, d.x, d.y); }
      plotViewChanged();
      return;
    }
    /* A mouse wheel: on its own it zooms; with Shift it scrolls up and down, with Ctrl side to side.
       On a sheet with sideways scrolling locked, the wheel on its own scrolls up and down (Ctrl zooms). */
    if (notched) {
      const amt = dy || dx, mod = e.ctrlKey || e.metaKey;
      if (e.shiftKey || (hLocked() && !mod)) { view.y -= amt; invalidateView(); return; }
      if (mod && !hLocked()) { view.x -= amt; invalidateView(); return; }
    }
    if ((e.ctrlKey || e.metaKey || notched) && !zoomLocked()) zoomAt(e.clientX, e.clientY, view.zoom * Math.exp(-dy * (notched ? 0.0016 : 0.01)));
    else if (e.ctrlKey || e.metaKey) return;                  // a locked zoom: a pinch on the trackpad does nothing
    else { view.x -= dx; view.y -= dy; invalidateView(); }
  }, { passive: false });
  window.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });

  function updateCursor() {
    const tool = tools.tool, show = cursorPos && isBrush() && !spaceHeld && mode !== 'pan';
    if (tool === 'laser' && cursorPos) laserAt(cursorPos.x, cursorPos.y); else if (!(tool === 'laser' && touches.size)) laserOff();
    cursorEl.classList.toggle('on', !!show);
    cursorEl.classList.toggle('hl', tool === 'highlighter');
    if (!show) return;
    const d = Math.max(5, tools[tool].width);
    cursorEl.style.width = cursorEl.style.height = d + 'px';
    // The highlighter's square tip turns to follow the direction it moves in.
    // Only a quick, deliberate move turns it (faster than 0.35 px/ms over at least 8 px), so the
    // small jitter of a slow or steady hand doesn't make it twitch.
    const c = cursorDir, t = performance.now();
    if (tool === 'highlighter') {
      if (c.x === null) { c.x = cursorPos.x; c.y = cursorPos.y; c.t = t; }
      const dx = cursorPos.x - c.x, dy = cursorPos.y - c.y, dist = Math.hypot(dx, dy);
      if (dist > 8) {
        if (dist / Math.max(1, t - c.t) > 0.35) c.a = Math.atan2(dy, dx);
        c.x = cursorPos.x; c.y = cursorPos.y; c.t = t;
      } else if (t - c.t > 120) { c.x = cursorPos.x; c.y = cursorPos.y; c.t = t; }   // a pause starts a new measurement
    }
    cursorEl.style.transform = `translate3d(${cursorPos.x - d / 2}px, ${cursorPos.y - d / 2}px, 0)` + (tool === 'highlighter' ? ` rotate(${c.a}rad)` : '');
  }
  const cursorDir = { x: null, y: null, t: 0, a: 0 };

  /* ---- History ------------------------------------------------------- */
  const snapshot = () => ({ title: doc.title, created: doc.created, strokes: doc.strokes, pages: doc.pages, handle: fileHandle, gref: WB.gallery.ref });
  function applySnapshot(s) {
    doc.title = s.title; doc.created = s.created; doc.strokes = s.strokes; doc.pages = s.pages || []; fileHandle = s.handle;
    WB.gallery.ref = s.gref || null;            // which gallery file this board is, if any
    $('#doc-title').value = shownTitle();
    WB.buddy.boardChanged();                    // its chats belong to boards
  }
  /* A board that was never named is stored as "Untitled" and shown in the interface language. */
  const untitled = () => !doc.title || doc.title === 'Untitled';
  const shownTitle = () => (untitled() ? tr('untitled') : doc.title);
  function record(a) {
    attachAdded(a);
    undoStack.push(a); redoStack.length = 0;
    if (undoStack.length > 2000) undoStack.shift();
    WB.live.touch(touchedBy(a));
    changed();
  }
  /* The objects an undo step is about (for the live board, which sends them as they are now). */
  function touchedBy(a, out = []) {
    if (!a) return out;
    if (a.type === 'add') out.push(a.stroke);
    else if (a.type === 'remove') for (const it of a.items) out.push(it.s);
    else if (a.type === 'move') for (const s of a.items) out.push(s);
    else if (a.type === 'edit') out.push(a.s);
    else if (a.type === 'split') out.push(a.s, ...a.pieces);
    else if (a.type === 'join') out.push(a.s, ...a.parts.map((p) => p.s));
    else if (a.type === 'batch') for (const x of a.list) touchedBy(x, out);
    return out;
  }
  /* Actions: add (a new object on top), remove (objects taken out, with their positions
     in the drawing order), edit (a text changed in place), replace (the whole board). */
  function undo() {
    if (live || xf) return;
    if (edit) commitText();
    const a = undoStack.pop();
    if (!a) return;
    fillAnim = null; clearSelection();
    applyUndo(a);
    redoStack.push(a); invalidate(); WB.live.touch(touchedBy(a)); changed();
  }
  function redo() {
    if (live || xf) return;
    if (edit) commitText();
    const a = redoStack.pop();
    if (!a) return;
    clearSelection();
    applyRedo(a);
    undoStack.push(a); invalidate(); WB.live.touch(touchedBy(a)); changed();
  }
  function applyUndo(a) {
    if (a.type === 'add') { const i = doc.strokes.lastIndexOf(a.stroke); if (i >= 0) doc.strokes.splice(i, 1); }   // (on a live board, others may have added things since)
    else if (a.type === 'remove') for (const it of a.items) { if (!doc.strokes.includes(it.s)) doc.strokes.splice(Math.min(it.i, doc.strokes.length), 0, it.s); }
    else if (a.type === 'edit') retext(a.s, a.before);
    else if (a.type === 'split') {                    // one object that had become several: back to the one
      let i = -1;
      for (const c of a.pieces) { const j = doc.strokes.indexOf(c); if (j >= 0) { if (i < 0 || j < i) i = j; } }
      for (const c of a.pieces) { const j = doc.strokes.indexOf(c); if (j >= 0) doc.strokes.splice(j, 1); }
      if (!doc.strokes.includes(a.s)) doc.strokes.splice(i < 0 ? doc.strokes.length : Math.min(i, doc.strokes.length), 0, a.s);
    }
    else if (a.type === 'move') translate(a.items, -a.dx, -a.dy);
    else if (a.type === 'join') {                     // one line that had been several: back to the several
      const i = doc.strokes.indexOf(a.s);
      if (i >= 0) doc.strokes.splice(i, 1);
      for (const it of a.parts) if (!doc.strokes.includes(it.s)) doc.strokes.splice(Math.min(it.i, doc.strokes.length), 0, it.s);
    }
    else if (a.type === 'pages') doc.pages = a.before;
    else if (a.type === 'batch') for (let k = a.list.length - 1; k >= 0; k--) applyUndo(a.list[k]);   // several steps undone as one
    else { leaveIfReplaced(a.before); applySnapshot(a.before); }
  }
  function applyRedo(a) {
    if (a.type === 'add') doc.strokes.push(a.stroke);
    else if (a.type === 'remove') for (let k = a.items.length - 1; k >= 0; k--) { const i = doc.strokes.indexOf(a.items[k].s); if (i >= 0) doc.strokes.splice(i, 1); }
    else if (a.type === 'edit') retext(a.s, a.after);
    else if (a.type === 'split') { const i = doc.strokes.indexOf(a.s); if (i >= 0) doc.strokes.splice(i, 1, ...a.pieces); }
    else if (a.type === 'move') translate(a.items, a.dx, a.dy);
    else if (a.type === 'join') {
      for (const it of a.parts) { const i = doc.strokes.indexOf(it.s); if (i >= 0) doc.strokes.splice(i, 1); }
      if (!doc.strokes.includes(a.s)) doc.strokes.splice(Math.min(a.at, doc.strokes.length), 0, a.s);
    }
    else if (a.type === 'pages') doc.pages = a.after;
    else if (a.type === 'batch') for (const sub of a.list) applyRedo(sub);
    else { leaveIfReplaced(a.after); applySnapshot(a.after); }
  }
  /* Bringing back another board (not just other pages of this one) leaves the live board first. */
  function leaveIfReplaced(snap) { if (WB.live.on() && snap.strokes !== doc.strokes) stopLive(tr('tLiveLeftBoard')); }
  /* Replace the whole board (new, open, clear) as one undoable step. */
  function replaceBoard(next, message) {
    toRoot();                                                  // (another file: from its top board)
    if (WB.live.on()) stopLive(tr('tLiveLeftBoard'));          // another board: the live one stays with the others
    if (live) endStroke(true);
    if (edit) commitText();
    fillAnim = null; clearSelection();
    const before = snapshot();
    applySnapshot(next);
    record({ type: 'replace', before, after: snapshot() });
    invalidate();
    toast(message, tr('undo'), undo);
  }
  /* unsaved: the board has changes that are in no file or gallery entry (it only lives in the
     browser's autosave). Then something that would replace it, like a share link, asks first. */
  let unsaved = false;
  function changed() {
    docRev++; unsaved = true; updateChrome(); autosave(); WB.live.changed();
    if (doc.pages.some((p) => p.prev)) invalidateView();         // a LaTeX page beside a page drawn on may be out of date now
  }
  const markSaved = () => { unsaved = false; autosave(); if (WB.sync) WB.sync.renderCloud(); };
  function updateChrome() {
    $('#btn-undo').disabled = !undoStack.length;
    $('#btn-redo').disabled = !redoStack.length;
    document.title = shownTitle() + ' – Whiteboard';
    if (WB.sync) WB.sync.renderCloud();
    updateNav();
    refreshHLock();
  }

  /* ---- Autosave (IndexedDB) ------------------------------------------ */
  const db = new Promise((res) => {
    try {
      const r = indexedDB.open('whiteboard', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    } catch (e) { res(null); }
  });
  async function dbGet(k) {
    const d = await db;
    if (!d) return null;
    return new Promise((res) => {
      const q = d.transaction('kv').objectStore('kv').get(k);
      q.onsuccess = () => res(q.result); q.onerror = () => res(null);
    });
  }
  /* Several values in one transaction (in the order of keys; missing ones are undefined). */
  async function dbGetMany(keys) {
    const d = await db;
    if (!d || !keys.length) return keys.map(() => undefined);
    return new Promise((res) => {
      const st = d.transaction('kv').objectStore('kv'), out = new Array(keys.length);
      let left = keys.length;
      keys.forEach((k, i) => {
        const q = st.get(k);
        q.onsuccess = () => { out[i] = q.result; if (!--left) res(out); };
        q.onerror = () => { if (!--left) res(out); };
      });
    });
  }
  let saveTimer = 0;
  async function saveNow() {
    clearTimeout(saveTimer);
    if (opening) return;                  // the saved board isn't back yet: saving now would replace it with an empty one
    const d = await db;
    if (!d) return;
    // Everything but the render caches (keys starting with "_"), the boards inside hierarchical items too.
    const R = rootDoc(), used = new Map();
    const { strokes, pages } = storeBoard(R.strokes, R.pages, used);
    // A PDF's page pictures (and other pictures) are large and never change, so each is stored
    // once under its own key ("img:" + a fingerprint) and the board only names it: saving an
    // 80-page PDF board after a stroke is a small write, not tens of MB.
    // All in one transaction, which either completes entirely or not at all:
    //  - which pictures exist is read from the store each time (key names only, cheap), and the
    //    missing ones are written, so a picture is never assumed stored before it really is;
    //  - "imgIndex" records when each picture was last used by any tab. Another tab may be showing
    //    a board whose pictures this one doesn't use, so a picture is only removed once no tab has
    //    used it for a week (an open tab rewrites anything missing on its next save).
    const record = { title: R.title, created: R.created, view: { ...rootView() }, strokes, pages, unsaved, room: WB.live.room() || undefined, roomColor: WB.live.on() ? WB.live.colorIndex() : undefined,
      path: nav.length ? nav.map((f) => f.item.hier.id) : undefined,     // the board inside an item that is open
      gref: (!fileHandle || saveTarget !== 'file') && WB.gallery.refPath() || undefined };   // which gallery file it is, so a reload saves over it
    try {
      const tx = d.transaction('kv', 'readwrite'), st = tx.objectStore('kv'), now = Date.now();
      tx.onabort = () => storageFailed(tx.error);
      const keysReq = st.getAllKeys(), idxReq = st.get('imgIndex');
      idxReq.onsuccess = () => {
        const present = new Set((keysReq.result || []).filter((k) => String(k).startsWith('img:')));
        const idx = idxReq.result || {};
        for (const [k, src] of used) { if (!present.has(k)) st.put(src, k); idx[k] = now; }
        for (const k of present) {
          if (used.has(k)) continue;
          if (!(k in idx)) idx[k] = now;                                  // unknown (an older version stored it): start its week
          else if (now - idx[k] > 7 * 864e5) { st.delete(k); delete idx[k]; }
        }
        for (const k in idx) if (!present.has(k) && !used.has(k)) delete idx[k];
        st.put(idx, 'imgIndex');
        st.put(record, 'board');
      };
    } catch (e) { storageFailed(e); }
  }
  /* A board in the form it is autosaved in: pictures named by fingerprint (their data goes in `used`). */
  function storeBoard(strokes, pages, used) {
    return {
      strokes: strokes.map((s) => {
        const o = {};
        for (const k in s) if (k[0] !== '_') o[k] = s[k];
        if (s.tool === 'image') { delete o.src; o.img = imgKey(s); if (s.src) used.set(o.img, s.src); }   // pictures too are stored once (below)
        if (s.erase) o.erase = s.erase.map(plainEraser);                       // without their drawing caches
        if (s.hier) { const d = s.hier.doc; o.hier = { ...s.hier, doc: { ...storeBoard(d.strokes, d.pages, used), view: d.view ? { ...d.view } : null } }; }
        return o;
      }),
      pages: pages.map((p) => {
        if (p.src) used.set(imgKey(p), p.src);
        const o = { x: p.x, y: p.y, w: p.w, h: p.h, img: p.src ? imgKey(p) : undefined };
        if (typeof p.tex === 'string') { o.tex = p.tex; o.fp = p.fp; }
        // Its LaTeX pages' pictures: stored once each, like the page's own picture.
        if (p.prev && p.prev.length) o.prev = p.prev.filter((q) => q.src).map((q) => { const k = imgKey(q); used.set(k, q.src); return { w: q.w, h: q.h, img: k }; });
        return o;
      }),
    };
  }
  /* The browser refused to store the board (usually: its storage for this site is full, which a
     big PDF can do on iPhone and iPad). Nothing was half-written, but say so, at most every few minutes. */
  let storageWarned = 0;
  function storageFailed(e) {
    console.error('autosave', e);
    if (Date.now() - storageWarned < 3 * 60e3) return;
    storageWarned = Date.now();
    toast(tr('tStorageFull'), null, null, 12000);
  }
  const imgKey = (p) => p._key || (p._key = 'img:' + fingerprint(p.src));
  function fingerprint(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + t.length.toString(36); }
  function autosave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 500); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  window.addEventListener('pagehide', saveNow);

  /* ---- Files --------------------------------------------------------- */
  const safeName = () => (shownTitle().replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Untitled');

  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  /* Returns a file handle, null (no picker: fall back to a download), or false (user cancelled). */
  async function pickSave(name, description, mime, ext) {
    if (!window.showSaveFilePicker) return null;
    try { return await window.showSaveFilePicker({ suggestedName: name, types: [{ description, accept: { [mime]: ['.' + ext] } }] }); }
    catch (e) { return e.name === 'AbortError' ? false : null; }
  }
  async function writeOut(handle, blob, name) {
    if (!handle && IOS) {
      // iPhone and iPad: the share sheet, with "Save Image" (to Photos) and "Save to Files".
      const file = new File([blob], name, { type: blob.type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        const go = () => navigator.share({ files: [file] }).catch((e) => { if (e.name === 'NotAllowedError') toast(tr('tExportReady'), tr('gShare'), go, 15000); });
        return go();
      }
    }
    if (!handle) return download(blob, name);
    const w = await handle.createWritable();
    await w.write(blob); await w.close();
  }

  /* Where Ctrl S saves: the device file the board was last saved to or opened from ('file'),
     or the gallery ('gallery'). Whichever was used last wins. */
  let saveTarget = 'gallery';
  const BOARD_TYPES = [{ description: 'Whiteboard', accept: { 'application/x-whtbd': ['.whtbd'] } }];
  // Open: a board file, or any export of one (they all carry their board).
  const OPEN_TYPES = [{ description: 'Whiteboard', accept: { 'application/x-whtbd': ['.whtbd'], 'application/pdf': ['.pdf'], 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/webp': ['.webp'], 'image/bmp': ['.bmp'], 'image/svg+xml': ['.svg'] } }];
  const canUseFiles = () => typeof window.showSaveFilePicker === 'function' && location.protocol !== 'file:';
  const commitPending = () => { if (edit) commitText(); };

  /* Write the board into a file the page already has, then read it back to prove it arrived.
     Comparing the text (not just the size) catches a write that silently left the old file in place. */
  async function writeBoardFile(h) {
    let step = 'permission to change "' + h.name + '"';
    const text = WB.serialize(rootDoc(), rootView());
    if (h.queryPermission && (await h.queryPermission({ mode: 'readwrite' })) !== 'granted' &&
        (await h.requestPermission({ mode: 'readwrite' })) !== 'granted') {
      throw Object.assign(new Error('the browser did not allow changing the file'), { name: 'NotAllowedError', step });
    }
    try {
      step = 'opening the file for writing';
      const w = await h.createWritable({ keepExistingData: false });
      step = 'writing';
      await w.write(new Blob([text], { type: 'application/json' }));
      step = 'finishing the file';
      await w.close();
      step = 'checking the result';
      const back = await (await h.getFile()).text();
      if (back !== text) throw new Error(`the file on disk still holds different content (${back.length} characters, expected ${text.length})`);
    } catch (e) { e.step = e.step || step; throw e; }
  }
  function fileSaved(h) {
    fileHandle = h; saveTarget = 'file'; markSaved();
    toast(tr('tSavedFile', { t: h.name }));
  }

  /* "Save": straight back into the file the board came from, with no dialog. */
  async function saveBoardFile() {
    if (!fileHandle) return saveBoardTo();
    commitPending();
    try { await writeBoardFile(fileHandle); fileSaved(fileHandle); }
    catch (e) {
      if (e.name === 'AbortError' || e.name === 'NotAllowedError') return toast(tr('tSaveDenied', { t: fileHandle.name }), tr('mSaveTo'), saveBoardTo, 9000);
      report(tr('tSaveFail'), e.step, e);
    }
  }
  const saveDefault = () => (fileHandle && saveTarget === 'file' ? saveBoardFile() : WB.gallery.save());

  /* "Save to…": always asks where, writes the file there, and checks that it really arrived. */
  async function saveBoardTo() {
    commitPending();
    const name = safeName() + '.whtbd';
    if (!window.showSaveFilePicker) {                           // this browser has no save dialog
      download(new Blob([WB.serialize(rootDoc(), rootView())], { type: 'application/json' }), name);
      return toast(tr('tSavedDl'));
    }
    let h;
    try {
      const opts = { id: 'whiteboard-file', suggestedName: fileHandle ? fileHandle.name : name, types: BOARD_TYPES };
      if (fileHandle) opts.startIn = fileHandle;                // open the dialog next to the board's own file
      h = await window.showSaveFilePicker(opts);
    } catch (e) {
      if (e.name !== 'AbortError') report(tr('tSaveFail'), 'save dialog', e);
      // Opened from a local file, the browser reports a refused overwrite exactly like a cancel.
      else if (location.protocol === 'file:') toast(tr('tLocalSave'), null, null, 9000);
      // Some systems' browsers also cancel when an existing file is chosen to be replaced.
      else toast(tr('tSaveAsAbort'), null, null, 9000);
      return;                                                   // cancelled, or the dialog itself failed: nothing is written anywhere
    }
    // An unnamed board takes the name it was saved under, before the file is written.
    if (untitled()) { doc.title = h.name.replace(/\.whtbd$/i, '') || 'Untitled'; titleEl.value = shownTitle(); updateChrome(); autosave(); }
    try { await writeBoardFile(h); fileSaved(h); }
    catch (e) { report(tr('tSaveFail'), e.step, e); }
  }

  function loadText(text, handle, gref) {
    let d;
    try { d = WB.parse(text); } catch (e) { return toast(tr(e.message)); }
    if (WB.adoptChats) WB.adoptChats(d.nova, d.created);       // the study buddy's chats that came in the file
    replaceBoard({ title: d.title, created: d.created, strokes: d.strokes, pages: d.pages, handle: handle || null, gref: gref || null }, '');
    saveTarget = handle ? 'file' : 'gallery'; markSaved();
    toast(tr('tOpened', { t: shownTitle() }), tr('undo'), undo);
    fitView(true);
  }
  /* "Open from…": the browser's file dialog, which also gives the page the file itself, so that
     Save can later write back into it. Where that dialog is missing, the standard file chooser.
     Either is opened directly from the click, with nothing awaited first, because browsers only
     allow it while handling the user's own action. */
  async function openBoard() {
    if (!canUseFiles() || !window.showOpenFilePicker) return $('#file-input').click();
    let h;
    try { [h] = await window.showOpenFilePicker({ id: 'whiteboard-file', types: OPEN_TYPES, excludeAcceptAllOption: false }); }
    catch (e) {
      // A cancel looks exactly like the browser cancelling by itself, which some systems do even
      // after a file was chosen (and then refuse every later dialog at once). The simple file
      // chooser still works there; it needs a fresh tap, so it is offered as a button.
      if (e.name !== 'AbortError') console.error('open dialog', e);
      toast(tr('tOpenFallback'), tr('mOpenFrom'), () => $('#file-input').click(), 10000);
      return;
    }
    try { await openFile(await h.getFile(), h); } catch (err) { toast(tr('eInvalid')); }
  }
  $('#file-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try { await openFile(file); } catch (err) { toast(tr('eInvalid')); }
  });

  /* Opening a file opens a board: a .whtbd file as it is, or the board inside an export of one
     (PNG, JPEG, WebP, BMP, SVG or PDF made by this app all carry it). A file with no board inside
     is not opened; a picture or a PDF from elsewhere is brought in with Import…, and a PDF to
     write on becomes a sheet from the New sheet window. */
  const pdfProgress = (i, n) => toast(tr('tPdfReading', { n: i, t: n }), null, null, 60000);
  const isPdfBytes = (buf) => buf.byteLength > 4 && String.fromCharCode(...new Uint8Array(buf, 0, 5)) === '%PDF-';
  async function openFile(file, handle) {
    const buf = await file.arrayBuffer();
    const head = new TextDecoder().decode(buf.slice(0, 64)).trimStart();
    if (head.startsWith('{')) return loadText(new TextDecoder().decode(buf), handle);    // a board file
    const text = await WB.extractBoard(buf, isPdfBytes(buf) ? pdfProgress : null);
    if (text) {
      loadText(text);                                      // (an export is never saved over: no handle)
      if (isPdfBytes(buf) && text.includes('"tex"')) await latexPagesFromPdf(buf);   // a LaTeX export: its pages beside the sheet again
      return;
    }
    toast(tr('tNoBoardInFile', { m: tr('mImport').replace(/…$/, '') }), null, null, 8000);
  }
  async function readPdfPages(buf) {
    try {
      const pages = await WB.readPdf(buf, (i, n) => toast(tr('tPdfReading', { n: i, t: n }), null, null, 60000));
      $('#toast').classList.remove('on');
      return pages.length ? pages : null;
    } catch (e) { report(tr('tPdfFail'), 'reading the PDF', e); return null; }
  }
  async function openPdf(buf, name) {
    commitPending();
    if ((doc.strokes.length || doc.pages.length) && !(await ask(tr('confirmPdf'), tr('openPdf')))) return;
    const read = await readPdfPages(buf);
    if (!read) return;
    const pages = stackPages(read);
    await WB.loadImages([], pages);
    replaceBoard({ title: name.replace(/\.pdf$/i, '').trim() || 'Untitled', created: Date.now(), strokes: [], pages, handle: null, gref: null }, '');
    saveTarget = 'gallery'; markSaved();
    toast(tr('tOpened', { t: shownTitle() }), tr('undo'), undo);
    fitPage(pages[0], true);
  }
  /* A PDF's pages one under the other, centred, each starting on a step of the canvas pattern (see onGrid). */
  function stackPages(read) {
    const maxW = Math.max(...read.map((p) => p.w));
    let y = 0;
    return read.map((p) => { const o = { x: onGrid((maxW - p.w) / 2, 0), y, w: p.w, h: p.h, src: p.src }; y = onGrid(y + p.h + 40, 1); return o; });
  }
  /* Pages start on a step of the canvas pattern, so the lines, grid and dots fall the same way on
     every page: a horizontal line along its top edge, a vertical one along its left. Zoomed out,
     the pattern on screen skips to every 2nd or 4th step, so pages go on every 4th step (128
     units), which keeps them lined up down to about 15 % zoom. dir rounds down (-1), up (1) or
     to the nearest (0). */
  const PAGE_STEP = 4 * WB.GRID;
  const onGrid = (v, dir) => (dir < 0 ? Math.floor : dir > 0 ? Math.ceil : Math.round)(v / PAGE_STEP) * PAGE_STEP;
  /* The view on one page: the whole page, as large as fits. */
  function fitPage(p, instant) {
    const z = Math.min((W - 150) / p.w, (H - 210) / p.h, 2);
    animateView(p.x + p.w / 2, p.y + p.h / 2, Math.max(z, ZOOM_MIN), instant);
  }

  /* ---- Confirmation ------------------------------------------------------ */
  let asking = null;
  function ask(text, ok) {
    $('#confirm-text').textContent = text;
    $('#confirm-ok').textContent = ok;
    openSheet('#confirm');
    return new Promise((res) => { asking = res; });
  }
  $('#confirm-ok').addEventListener('click', () => { const r = asking; asking = null; closeSheets(); if (r) r(true); });
  window.addEventListener('dragover', (e) => e.preventDefault());
  /* Dropped from the file manager: a folder becomes the gallery; a board opens, and where the
     browser hands over the file itself, Save writes back into it like after "Open from…". */
  window.addEventListener('drop', async (e) => {
    e.preventDefault();
    const dt = e.dataTransfer;
    if (!dt) return;
    const item = dt.items && [...dt.items].find((i) => i.kind === 'file');
    const file = dt.files[0];
    // The handle has to be asked for during the event itself, before anything is awaited.
    const pending = item && WB.gallery.canDrop() ? item.getAsFileSystemHandle() : null;
    let handle = null;
    try { handle = pending ? await pending : null; } catch (err) { handle = null; }
    if (handle && handle.kind === 'directory') return WB.gallery.useFolder(handle);
    if (handle) { try { return await openFile(await handle.getFile(), handle); } catch (err) { /* read it as a plain file */ } }
    if (file) { try { await openFile(file); } catch (err) { toast(tr('eInvalid')); } }
  });

  /* ---- Export -------------------------------------------------------- */
  const FORMATS = {
    png: { mime: 'image/png', name: 'PNG image', note: 'nPng' },
    jpeg: { mime: 'image/jpeg', ext: 'jpg', name: 'JPEG image', note: 'nJpeg', opaque: true },
    webp: { mime: 'image/webp', name: 'WebP image', note: 'nWebp' },
    bmp: { mime: 'image/bmp', name: 'Bitmap image', note: 'nBmp', opaque: true },
    svg: { mime: 'image/svg+xml', name: 'SVG image', note: 'nSvg', vector: true },
    pdf: { mime: 'application/pdf', name: 'PDF document', note: 'nPdf', vector: true },
    latex: { mime: 'application/pdf', name: 'LaTeX', note: 'nLatex', vector: true, latex: true },
  };
  const exp = { format: 'png', scale: '2', bg: 'board', halo: false, pattern: false, hier: true, order: [], custom: false, latexOut: 'pdf' };
  const canvasColor = () => getComputedStyle(root).getPropertyValue('--canvas').trim() || '#ffffff';
  const EXP_BG = { light: '#ffffff', dark: '#1c1c1e' };     // the light and dark boards' own colours
  /* Each time the window opens: a sheet as a PDF, a board as a PNG, on the board's own colour
     (light or dark when it is one of those, else "Board"). */
  function exportDefaults() {
    exp.format = rootDoc().pages.length ? 'pdf' : 'png';
    const c = canvasColor().toLowerCase();
    exp.bg = Object.keys(EXP_BG).find((k) => EXP_BG[k] === c) || 'board';
    if (syncFormat) syncFormat();
    if (syncBg) syncBg();
  }
  /* The strokes as they'd look on a background of the other brightness: black ink turns white on
     a dark one, and white ink black on a light one, as when the board's colour changes (only in
     the file: the board itself stays as it is). */
  /* A transparent export with the contrast edge on: black and white ink each get a thin edge of the
     opposite colour beneath them (see WB.haloOf), so they show whatever the viewer's background. */
  function haloed(strokes) {
    const out = [];
    for (const s of strokes) {
      const line = s.hier ? { ...s } : s;
      if (inkObject(s) && typeof s.color === 'string' && (swapped(s.color, true) || swapped(s.color, false))) {
        try { out.push(WB.haloOf(line, lum(s.color) < 0.5 ? '#ffffff' : '#000000', 1)); } catch (e) {}
      }
      out.push(s);
    }
    return out;
  }
  function inkFor(strokes, bg) {
    if (!bg || isDark(bg) === isDark(canvasColor())) return strokes;
    const dark = isDark(bg);
    return strokes.map((s) => {
      const to = inkObject(s) && swapped(s.color, dark);
      if (!to) return s;
      const o = { ...s, color: to };
      delete o._t; delete o._b; delete o._fb; delete o._path; delete o._opath;
      return o;
    });
  }

  async function doExport() {
    commitPending();
    if (exp.format === 'latex') return exportLatex();
    // Always the top board (pictures show only it; a PDF can take every board inside it too), and the whole file inside.
    const R = rootDoc(), RV = rootView();
    const sheetPages = R.pages.length ? R.pages : null;          // a sheet exports exactly its pages
    const b0 = sheetPages ? WB.pagesBounds(sheetPages) : WB.contentBounds(R.strokes);
    const sections = exp.format === 'pdf' && exp.hier && hasHier() ? pdfSections() : null;
    if (sections ? !sections.length : !b0) return toast(tr('tNothing'));
    const F = FORMATS[exp.format], ext = F.ext || exp.format, name = safeName() + '.' + ext;
    const handle = await pickSave(name, F.name, F.mime, ext);   // ask where first, while the tap is still fresh
    if (handle === false) return;
    const btn = $('#btn-export');
    btn.disabled = true; btn.textContent = tr('exporting');
    try {
      const b = b0 && padded(b0, !sheetPages);
      let bg = exp.bg === 'none' ? null : EXP_BG[exp.bg] || canvasColor();
      if (!bg && F.opaque) bg = canvasColor();
      const edge = !bg && exp.halo ? haloed : (list) => list;
      const strokes = edge(inkFor(R.strokes, bg));
      if (sections) for (const sec of sections) sec.strokes = edge(inkFor(sec.strokes, bg));
      // The board's dots, lines or grid, when asked for, in a colour that shows on the background.
      const pattern = exp.pattern ? WB.patternStyle(settings.grid, bg || canvasColor()) : null;
      let blob, shrunk = false;
      // Pictures and PDF pages are decoded one at a time while each is drawn (not all up front: a
      // long PDF decoded at once can exceed an iPad's memory). SVG and PDF use them as they are.
      // The board rides along inside the file, so Import can give it back editable; a PDF export
      // doesn't repeat its page pictures in it (see WB.pdfPayloadDoc).
      const payload = await WB.boardPayload(WB.serialize(exp.format === 'pdf' ? WB.pdfPayloadDoc(R) : R, RV, { noChats: true }));
      if (exp.format === 'svg') blob = new Blob([WB.toSVG(strokes, b, bg, payload, sheetPages, pattern)], { type: F.mime });
      else if (sections) blob = await WB.toPDFSections(sections, bg, payload, pattern);
      else if (exp.format === 'pdf') blob = await WB.toPDF(strokes, b, bg, payload, sheetPages, pattern);
      else {
        const r = await WB.renderToCanvasAsync(strokes, b, +exp.scale, bg, sheetPages, pattern);
        shrunk = r.scale < +exp.scale;
        blob = exp.format === 'bmp' ? WB.canvasToBMP(r.canvas) : await WB.canvasToBlob(r.canvas, F.mime, 0.92);
        blob = await WB.embedPayload(blob, payload, r.canvas.width, r.canvas.height);
      }
      await writeOut(handle, blob, name);
      closeSheets();
      toast(shrunk ? tr('tLowRes') : tr('tExported', { t: name }));
    } catch (e) {
      toast(tr('tExportFail'));
    } finally {
      btn.disabled = false; btn.textContent = tr('export');
    }
  }

  /* A drawing's box with a margin round it (a sheet's pages have none). */
  function padded(b0, margin) {
    const pad = margin ? Math.max(16, Math.max(b0.w, b0.h) * 0.04) : 0;
    return { x: b0.x - pad, y: b0.y - pad, w: b0.w + 2 * pad, h: b0.h + 2 * pad };
  }

  /* ---- LaTeX -------------------------------------------------------------------
     Export → LaTeX, on a sheet: the AI (the user's own key, js/ai.js) reads each page from a
     picture of it and writes that page's LaTeX; the app wraps the pages in a document, one page
     each (a page that would run over is scaled down to fit, so page n of the document is always
     page n of the sheet). Out comes the .tex file, or a PDF compiled by YtoTech's free LaTeX
     service (latex.ytotech.com; it receives only the LaTeX), or both.
       Each page keeps its LaTeX and a fingerprint of what was on it (p.tex, p.fp), so exporting
     again sends only the pages changed since to the AI; the rest is reused (the whole document
     is compiled again: LaTeX can only do whole documents). A compiled PDF's pages show beside the
     sheet's (p.prev, see "LaTeX pages beside a sheet").
       Like every export, the file carries the board: the .tex in a comment at its end, the PDF
     after its end. Opened with "Open from…", the sheet comes back with its LaTeX, and from a PDF
     with the compiled pages beside it again. */
  const LATEX_URL = 'https://latex.ytotech.com/builds/sync';
  let latexBusy = false;
  /* An ink's colour for LaTeX: null for black, white or grey (plain ink: it is black in the
     document, whatever the board's colour), else its hex in capitals ("FF3B30"). */
  function texColour(c) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(c || ''));
    if (!m) return null;
    const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    return (Math.max(r, g, b) - Math.min(r, g, b)) / 255 < 0.18 ? null : m[1].toUpperCase();
  }
  /* A page as the AI reads it: on white, plain ink dark (white ink on a dark board still reads),
     coloured ink in its colour, the PDF page under it, no highlighters. */
  async function latexPicture(p, plan) {
    const on = (s) => { const b = WB.boundsOf(s); return b.x1 > p.x && b.x0 < p.x + p.w && b.y1 > p.y && b.y0 < p.y + p.h; };
    const items = doc.strokes.filter((s) => s.tool !== 'eraser' && !s.hl && on(s)).map((s) => (s.tool === 'pen' || s.tool === 'text' || s.tool === 'fill')
      ? { ...s, color: texColour(s.color) ? s.color : '#111111', opacity: 1, _path: s._path, _opath: s._opath, _t: s._t } : s);
    if (!items.length && !p.src) return null;
    const scale = Math.min(3, 1600 / Math.max(p.w, p.h));
    const r = await WB.renderToCanvasAsync(items, { x: p.x, y: p.y, w: p.w, h: p.h }, scale, '#ffffff', [p], null);
    // The marks the AI is asked about (see latexAsk): R1, R2… beside the rows of writing, and a
    // box with L1, L2… round each small piece inside a drawing. In a blue nobody writes in.
    if (plan) {
      const g = r.canvas.getContext('2d'), X = (v) => (v - p.x) * scale, Y = (v) => (v - p.y) * scale;
      const fs = Math.max(13, Math.round(r.canvas.height * 0.016));
      g.font = `700 ${fs}px system-ui, sans-serif`; g.textBaseline = 'middle'; g.lineWidth = Math.max(1.5, fs / 9);
      g.fillStyle = g.strokeStyle = '#1e90ff';
      for (const b of plan.blocks) {
        if (!b.drawing) { g.textAlign = 'right'; g.fillText('R' + b.n, Math.max(fs * 1.6, X(b.x0) - fs * 0.4), Y((b.y0 + b.y1) / 2)); continue; }
        g.textAlign = 'right'; g.fillText('D' + b.d, Math.max(fs * 1.6, X(b.x0) - fs * 0.4), Math.max(fs, Y(b.y0)));
      }
      g.setLineDash([fs / 3, fs / 4]);
      for (const l of plan.labels) {
        const pad = fs * 0.25, x = X(l.x0) - pad, y = Y(l.y0) - pad;
        g.strokeRect(x, y, X(l.x1) - X(l.x0) + 2 * pad, Y(l.y1) - Y(l.y0) + 2 * pad);
        g.textAlign = 'right'; g.fillText('L' + l.n, x - fs * 0.2, y + fs * 0.4);
      }
    }
    return r.canvas.toDataURL('image/png');
  }
  // A thin margin: everything is placed where it was on the sheet (see "A page, measured"), and
  // writing near the sheet's edge must not make LaTeX shrink the page to fit.
  const latexMargin = (P) => Math.max(10, Math.min(P.w, P.h) * 0.02);
  /* ---- A page, measured ----------------------------------------------------------
     A model reads writing well, even a small one, but places things loosely, and a drawing it
     redraws is a guess (a sine wave came out fading away). So the app does the layout itself, and
     asks the AI only what the writing says:
     - The ink is grouped into blocks: strokes close together (a word, a line of writing, a formula
       with its fractions and indices, a drawing with the labels next to it).
     - A block with a big stroke in it (taller than a few letters) is a drawing. The app traces it
       into TikZ from the strokes themselves: a circle as a circle, a straight line straight, any
       other curve as drawn. Small pieces of writing in it (labels) are read by the AI.
     - Every other block is writing, read by the AI.
     - Blocks side by side (overlapping up and down) make a band; the bands go down the page with
       the empty space between them kept, and in a band each block goes exactly where it was,
       scaled to the height it was written at.
     The AI sees the page with marks on it (R1, R2… beside each block of writing, boxes L1, L2…
     round the labels) and answers per mark (see js/ai.js latexPage). */
  function latexPlan(p) {
    const m = latexMargin(doc.pages.length ? sortedPages()[0] : p);
    const items = [];
    for (const s of doc.strokes) {
      if (s.tool === 'eraser' || s.hl) continue;
      const b = WB.boundsOf(s);
      if (!(b.x1 > p.x && b.x0 < p.x + p.w && b.y1 > p.y && b.y0 < p.y + p.h)) continue;
      items.push({ s, x0: Math.max(b.x0, p.x), x1: Math.min(b.x1, p.x + p.w), y0: Math.max(b.y0, p.y), y1: Math.min(b.y1, p.y + p.h) });
    }
    if (!items.length) return null;
    // How big the writing is: most strokes of handwriting are about a letter (or a part of one).
    const sizes = items.filter((it) => it.s.tool === 'pen').map((it) => Math.max(it.x1 - it.x0, it.y1 - it.y0)).filter((v) => v < p.h * 0.08).sort((a, b) => a - b);
    const letter = clamp(sizes.length ? sizes[Math.floor(sizes.length * 0.7)] : p.h * 0.03, p.h * 0.012, p.h * 0.05);
    const box = (list) => ({ list, x0: Math.min(...list.map((i) => i.x0)), x1: Math.max(...list.map((i) => i.x1)), y0: Math.min(...list.map((i) => i.y0)), y1: Math.max(...list.map((i) => i.y1)) });
    // Groups of what is close: within a letter across, a third of one up and down; and a fraction
    // bar (a flat stroke) holds what is just above and below it (the numerator, the denominator).
    const isBar = (it) => { const w = it.x1 - it.x0, h = it.y1 - it.y0; return it.s.tool === 'pen' && w > letter && h < 0.3 * w && h < letter; };
    const holds = (u, v) => { const c = (v.x0 + v.x1) / 2; return isBar(u) && c > u.x0 && c < u.x1 && v.y0 - 1.2 * letter < u.y1 && u.y0 - 1.2 * letter < v.y1; };
    const cluster = (list) => {
      const hx = 0.9 * letter, vy = 0.35 * letter, up = list.map((_, i) => i);
      const root = (i) => (up[i] === i ? i : (up[i] = root(up[i])));
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if ((a.x0 - hx < b.x1 && b.x0 - hx < a.x1 && a.y0 - vy < b.y1 && b.y0 - vy < a.y1) || holds(a, b) || holds(b, a)) up[root(i)] = root(j);
      }
      const g = new Map();
      list.forEach((it, i) => { const k = root(i); if (!g.has(k)) g.set(k, []); g.get(k).push(it); });
      return [...g.values()].map(box);
    };
    const big = (it) => {
      const w = it.x1 - it.x0, h = it.y1 - it.y0;
      return it.s.tool === 'image' || it.s.tool === 'plot' || it.s.tool === 'fill' || !!it.s.hier || h > 3 * letter || (w > 3 * letter && h > 1.8 * letter);
    };
    const blocks = cluster(items);
    for (const b of blocks) {
      b.drawing = b.list.some(big);
      if (!b.drawing) continue;
      const small = b.list.filter((it) => (it.s.tool === 'pen' || it.s.tool === 'text') && Math.max(it.x1 - it.x0, it.y1 - it.y0) < 1.6 * letter);
      b.big = b.list.filter((it) => !small.includes(it));
      b.labels = cluster(small);
    }
    // Bands: blocks side by side, top to bottom.
    blocks.sort((a, b) => a.y0 - b.y0);
    const bands = [];
    for (const b of blocks) {
      const band = bands[bands.length - 1];
      if (band && b.y0 < band.y1) { band.blocks.push(b); band.x0 = Math.min(band.x0, b.x0); band.x1 = Math.max(band.x1, b.x1); band.y1 = Math.max(band.y1, b.y1); }
      else bands.push({ blocks: [b], x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1 });
    }
    // Marks in reading order, and the empty space above each band (from the top of the text area for the first).
    let r = 0, l = 0, d = 0, prev = p.y + m;
    const labels = [];
    for (const band of bands) {
      band.gap = Math.max(0, band.y0 - prev); prev = Math.max(prev, band.y1);
      band.blocks.sort((a, b) => a.x0 - b.x0);
      // Pieces of one line of writing (a formula: "a/sin α", "=", "b/sin β") are one block, read as one.
      const line = [];
      for (const b of band.blocks) {
        const q = line[line.length - 1], ov = q ? Math.min(q.y1, b.y1) - Math.max(q.y0, b.y0) : 0;
        if (q && !q.drawing && !b.drawing && b.x0 - q.x1 < 2.2 * letter && ov > 0.4 * Math.min(q.y1 - q.y0, b.y1 - b.y0)) {
          q.list.push(...b.list); q.x1 = Math.max(q.x1, b.x1); q.y0 = Math.min(q.y0, b.y0); q.y1 = Math.max(q.y1, b.y1);
        } else line.push(b);
      }
      band.blocks = line;
      for (const b of band.blocks) {
        if (!b.drawing) { b.n = ++r; continue; }
        b.d = ++d;
        b.labels.sort((a, c) => a.y0 - c.y0 || a.x0 - c.x0);
        for (const lb of b.labels) { lb.n = ++l; labels.push(lb); }
      }
    }
    return { p, m, L: p.x + m, T: p.y + m, tw: p.w - 2 * m, bands, labels, letter, blocks: bands.flatMap((band) => band.blocks) };
  }
  /* What the AI is told about the marks on the picture: each block and label, with its colours. */
  function latexAsk(plan) {
    const cols = (list) => {
      const c = [...new Set(list.map((it) => texColour(it.s.color)).filter(Boolean))];
      const plainToo = list.some((it) => !texColour(it.s.color) && it.s.tool !== 'image');
      return c.length > 1 || (c.length && plainToo) ? ` It mixes colours: ${c.map((k) => 'wb' + k).join(', ')}${plainToo ? ' and plain black' : ''}.` : '';
    };
    const typed = (list) => { const t = list.filter((it) => it.s.tool === 'text').map((it) => it.s.text); return t.length ? ` Typed: ${JSON.stringify(t.join(' '))}.` : ''; };
    const out = [];
    for (const band of plan.bands) for (const b of band.blocks) if (!b.drawing) out.push(`R${b.n}: writing.${typed(b.list)}${cols(b.list)}`);
    for (const lb of plan.labels) out.push(`L${lb.n}: something small in a drawing.${typed(lb.list)}${cols(lb.list)}`);
    for (const b of plan.blocks) if (b.drawing) out.push(`D${b.d}: a drawing.`);
    return out.join('\n');
  }
  /* The AI's answer, by mark: { R: { 1: '…' }, L: { 3: '…' } }; null when it isn't in that form. */
  function latexAnswers(text) {
    const parts = String(text || '').split(/^[ \t]*%%[ \t]*(ROW|LABEL|R|L|D)[ \t]*(\d+)[ \t]*:?[ \t]*$/m);
    if (parts.length < 4) return null;
    const ans = { R: {}, L: {}, D: {} };
    for (let i = 1; i + 2 <= parts.length; i += 3) ans[parts[i][0]][+parts[i + 1]] = (parts[i + 2] || '').trim();
    return ans;
  }
  /* One line of LaTeX as the AI wrote it, without what would fight the app's placing; '' when it
     is not writing (DRAW) or isn't sound LaTeX (unbalanced braces or $), which then is drawn as it was written. */
  function texLine(t) {
    t = String(t || '').replace(/^%%.*$/gm, '').replace(/(^|[^\\])%.*$/gm, '$1').replace(/\s*\n\s*/g, ' ').trim();
    if (!t || /^\(?\s*draw(ing)?\s*\)?\.?$/i.test(t)) return '';
    t = t.replace(/^\$\$([\s\S]*)\$\$$/, '$\\displaystyle $1$').replace(/^\\\[([\s\S]*)\\\]$/, '$\\displaystyle $1$').replace(/^\\\(([\s\S]*)\\\)$/, '$$$1$');
    t = t.replace(/\\begin\{(?:equation|gather|align|displaymath)\*?\}([\s\S]*?)\\end\{(?:equation|gather|align|displaymath)\*?\}/g, '$\\displaystyle $1$');
    t = t.replace(/\\(?:sub)*section\*?\{([^{}]*)\}/g, '$1').replace(/\\(?:begin|end)\{(?:center|flushleft|flushright)\}/g, '');
    t = t.replace(/\\[hv]space\*?\{[^{}]*\}|\\(?:noindent|centering|raggedright|raggedleft|hfill|vfill|par|newline|tiny|scriptsize|footnotesize|small|normalsize|large|Large|LARGE|huge|Huge)\b|\\\\/g, ' ');
    // Colours are the app's to give (by the names it gave); any other is left out.
    for (let k = 0; k < 4; k++) t = t.replace(/\\(?:textcolor|colorbox)\{(?!wb[0-9A-F]{6}\})[^{}]*\}\{((?:[^{}]|\{[^{}]*\})*)\}/g, '$1').replace(/\\color\{(?!wb[0-9A-F]{6}\})[^{}]*\}/g, '');
    t = t.replace(/\s+/g, ' ').trim();
    // Maths written without its $ signs: in them.
    if (!t.includes('$') && /\\(?!text|emph|textbf|textit|underline|textbullet|ldots|dots|%|&|#|_)[a-zA-Z]+|[\^_]|\\[{}]/.test(t)) t = '$' + t + '$';
    let depth = 0;
    for (let i = 0; i < t.length; i++) {
      if (t[i] === '\\') { i++; continue; }
      if (t[i] === '{') depth++; else if (t[i] === '}' && --depth < 0) return '';
    }
    const dollars = (t.replace(/\\\$/g, '').match(/\$/g) || []).length;
    return depth || dollars % 2 ? '' : t;
  }
  /* Typed text for LaTeX: maths between $ signs as it is, the rest with LaTeX's special characters escaped. */
  function texEscape(t) {
    return String(t).split(/(\$[^$]*\$)/).map((part, i) => i % 2 ? part : part
      .replace(/\\/g, '\\textbackslash{}').replace(/([&%#_{}])/g, '\\$1').replace(/~/g, '\\textasciitilde{}').replace(/\^/g, '\\textasciicircum{}')).join('').replace(/\n+/g, ' ');
  }
  const LCM = 0.75 / 28.4528;              // a board unit (0.75 pt) in centimetres
  /* The page's LaTeX, from the plan and the AI's answers (pi: the page's place in the sheet, for
     the marks that let a snippet that doesn't compile be found again, see latexMend). */
  function latexAssemble(plan, ans, pi) {
    return plan.bands.map((band) => latexBand(plan, band, ans, pi)).join('\n');
  }
  function latexBand(plan, band, ans, pi) {
    const { L, tw } = plan, cm = (v) => (+(v * LCM).toFixed(3)) + 'cm', H = band.y1 - band.y0;
    const head = `\\wbgap{${cm(band.gap)}}\\wbrow{${cm(H)}}`;
    const colourOf = (list) => { const c = [...new Set(list.map((it) => texColour(it.s.color)))]; return c.length === 1 && c[0] ? 'wb' + c[0] : null; };
    const said = (k, n) => (ans && ans[k] ? texLine(ans[k][n]) : '');
    const only = band.blocks.length === 1 && !band.blocks[0].drawing ? band.blocks[0] : null;
    if (only && said('R', only.n)) {
      // A band that is one block of writing: a line of the document, kept centred or at the right
      // edge if it was (the typeset line is rarely as wide as the written one), else from its left end.
      const b = only, a = (b.x0 - L) / tw, z = (L + tw - b.x1) / tw, c = ((b.x0 + b.x1) / 2 - L) / tw, w = b.x1 - b.x0;
      const how = a < 0.06 ? 'l' : z < 0.06 && a > 0.3 ? 'r' : Math.abs(c - 0.5) < 0.16 ? 'c' : 'l';
      const at = how === 'l' ? b.x0 - L : how === 'r' ? b.x1 - L : (b.x0 + b.x1) / 2 - L;
      const room = Math.max(w * 1.2, how === 'l' ? tw - at : how === 'r' ? at : 2 * Math.min(at, tw - at));
      const col = colourOf(b.list), line = col ? `\\textcolor{${col}}{${said('R', b.n)}}` : said('R', b.n);
      return `${head}{\\hspace*{${cm(at)}}\\makebox[0pt][${how}]{\\adjustbox{totalheight=${cm(H)},max width=${cm(room)}}{${line}}}}%wb:${pi}:R${b.n}`;
    }
    const T = latexTikz(plan, band), cmds = [];
    for (const b of band.blocks) {
      if (!b.drawing) {
        const line = said('R', b.n);
        cmds.push(line ? T.node(b, line, colourOf(b.list)) + `%wb:${pi}:R${b.n}` : T.trace(b.list));
        continue;
      }
      // A graph tidied up like a textbook's (see latexTikz tidy), the rest traced.
      // Which function: one written next to it (f(x) = sin(x) beside the graph, in its band, its
      // labels or just above it) before the AI's guess from the shape (a hand's wave that fades
      // made it guess a fading function).
      const near = band.blocks.filter((o) => !o.drawing).map((o) => said('R', o.n)).concat(b.labels.map((lb) => said('L', lb.n)));
      const above = plan.bands[plan.bands.indexOf(band) - 1];
      if (above && band.gap < 1.5 * plan.letter) for (const o of above.blocks) if (!o.drawing) near.push(said('R', o.n));
      const written = near.filter(Boolean).flatMap((t) => t.replace(/\$|\\displaystyle/g, '').split(/,|;|\\quad|\\qquad/)).map((t) => t.trim())
        .filter((t) => /^([a-zA-Z]\w*\s*\(\s*x\s*\)|y)\s*=/.test(t) && WB.mx.plotFn(t).f);
      const td = T.tidy(b, written.length ? written.join('\n') : ans && ans.D ? ans.D[b.d] : '');
      cmds.push(...td.out, T.trace(b.big.filter((it) => !td.used.has(it))));
      const nearEnd = (bx) => td.ends.some((e) => e[0] > bx.x0 - 1.2 * plan.letter && e[0] < bx.x1 + 1.2 * plan.letter && e[1] > bx.y0 - 1.2 * plan.letter && e[1] < bx.y1 + 1.2 * plan.letter);
      for (const lb of b.labels) {
        const line = said('L', lb.n);
        if (!line && nearEnd(lb)) continue;               // an arrowhead drawn at an axis' end: the axis has its tip
        // (A label may have taken in an arrow's tip beside it: no taller than a big letter.)
        cmds.push(line ? T.node(lb, line, colourOf(lb.list), 1.3 * plan.letter) + `%wb:${pi}:L${lb.n}` : T.trace(lb.list));
      }
    }
    return `${head}{${T.open}\n${cmds.filter(Boolean).join('\n')}\n\\end{tikzpicture}}`;
  }
  /* A band as a TikZ picture, in centimetres from the text area's left edge and the band's bottom:
     trace(items) draws strokes, cleaned up (a circle, a line, a polygon as such; anything else as
     drawn), one line of TikZ; node(box, line) puts a piece of writing where it was, at its height. */
  function latexTikz(plan, band) {
    const { p, L } = plan, f = (v) => +v.toFixed(2);
    const X = (v) => f((clamp(v, p.x, p.x + p.w) - L) * LCM), Y = (v) => f((band.y1 - clamp(v, p.y, p.y + p.h)) * LCM);
    const pt = (q) => `(${X(q[0])},${Y(q[1])})`;
    const style = (s, fill) => {
      const c = texColour(s.color), o = [c ? 'wb' + c : 'black'];
      if (!fill) o.push(`line width=${Math.max(0.3, (s.width || 2) * 0.75 * 0.85).toFixed(2)}pt`);
      if ((s.opacity ?? 1) < 0.99) o.push(`opacity=${(+s.opacity).toFixed(2)}`);
      return o.join(',');
    };
    const pairs = (flat) => { const a = []; for (let i = 0; i + 1 < flat.length; i += 2) a.push([flat[i], flat[i + 1]]); return a; };
    const thin = (P, k) => { if (P.length <= k) return P; const out = []; for (let i = 0; i < k; i++) out.push(P[Math.round((i * (P.length - 1)) / (k - 1))]); return out; };
    const one = (s) => {
      const b = WB.boundsOf(s);
      // A picture goes in as itself (an image file next to the .tex, see latexAsset), at its place,
      // size and turn; a graph or a hierarchical item, as a picture of it.
      if (s.tool === 'image' || s.tool === 'plot' || s.hier) {
        const a = latexAsset(s), op = (s.opacity ?? 1) < 0.99 ? `,opacity=${(+s.opacity).toFixed(2)}` : '';
        if (a.turned) {
          const deg = -((s.rot || 0) * 180) / Math.PI;
          return `\\node[inner sep=0${Math.abs(deg) > 0.01 ? `,rotate=${deg.toFixed(2)}` : ''}${op}] at ${pt([s.x + s.w / 2, s.y + s.h / 2])} {\\includegraphics[width=${f(Math.abs(s.w) * LCM)}cm,height=${f(Math.abs(s.h) * LCM)}cm]{${a.name}}};`;
        }
        return `\\node[inner sep=0${op}] at ${pt([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2])} {\\includegraphics[width=${f((b.x1 - b.x0) * LCM)}cm,height=${f((b.y1 - b.y0) * LCM)}cm]{${a.name}}};`;
      }
      if (s.tool === 'fill' && s.rings && s.rings[0]) {
        const P = WB.rdp(pairs(s.rings[0]), Math.max(b.x1 - b.x0, b.y1 - b.y0) * 0.004);
        return `\\fill[${style(s, true)}] ${P.map(pt).join(' -- ')} -- cycle;`;
      }
      if (s.tool === 'text') return `\\node[inner sep=0,text=${style(s, true)}] at ${pt([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2])} {\\adjustbox{totalheight=${f((b.y1 - b.y0) * LCM)}cm}{${texEscape(s.text || '') || '~'}}};`;
      if (!s.points || s.points.length < 2) return '';
      const P0 = pairs(s.points), size = Math.max(b.x1 - b.x0, b.y1 - b.y0);
      if (P0.length === 1 || size < 0.5 * (s.width || 1)) return `\\fill[${style(s, true)}] ${pt(P0[0])} circle (${f(Math.max(0.01, (s.width || 2) * LCM / 2))});`;
      const st = style(s);
      // A shape snapped while drawing is exact already: its corners as they are.
      if (s.shape && !/circle|ellipse|curve/.test(s.shape)) return `\\draw[${st}] ${P0.map(pt).join(' -- ')}${s.closed ? ' -- cycle' : ''};`;
      // Freehand: a loop that is a circle or an ellipse, or a straight line, as such (not polylines:
      // a wave has sharp-looking peaks, and must stay a wave).
      const rec = P0.length >= 3 ? WB.recognize(s.points) : null;
      if (rec && rec.type === 'circle') {
        const Q = pairs(rec.points);
        let cx = 0, cy = 0; for (const q of Q) { cx += q[0]; cy += q[1]; } cx /= Q.length; cy /= Q.length;
        let rr = 0; for (const q of Q) rr += hyp(q[0] - cx, q[1] - cy); rr /= Q.length;
        return `\\draw[${st}] ${pt([cx, cy])} circle (${f(rr * LCM)});`;
      }
      if (rec && rec.type === 'ellipse') return `\\draw[${st}] plot[smooth cycle] coordinates {${thin(pairs(rec.points), 24).map(pt).join(' ')}};`;
      if (rec && rec.type === 'line') return `\\draw[${st}] ${pairs(rec.points).map(pt).join(' -- ')};`;
      // Any other curve: as drawn, smoothed a little (the hand's wobble goes, the shape stays).
      return `\\draw[${st}] plot[smooth,tension=0.55] coordinates {${thin(WB.rdp(P0, size * 0.006), 80).map(pt).join(' ')}};`;
    };
    /* A drawing tidied up as in a textbook, where it can be: axes (the longest straight horizontal
       and vertical lines that cross) exactly straight with arrow tips, and each curve the graph of
       the function the AI named for the drawing (fns: "y = sin(x)", one per line), fitted to where
       and how big it was drawn. Returns { out: TikZ lines, used: what it drew, ends: the axes' tips }. */
    const tidy = (blk, fnsText) => {
      const out = [], used = new Set(), ends = [], letter = plan.letter;
      // An axis: a stroke most of whose points lie on one horizontal (or vertical) line, at least
      // three letters long (an arrowhead drawn in the same stroke is the rest, and goes: the axis gets a tip).
      const lines = [];
      for (const it of blk.big) {
        if (it.s.tool !== 'pen' || !it.s.points || it.s.points.length < 8) continue;
        const P = pairs(it.s.points);
        for (const h of [true, false]) {
          const across = h ? 1 : 0, along = h ? 0 : 1, vals = P.map((q) => q[across]).sort((a, b) => a - b), at = vals[vals.length >> 1];
          const on = P.filter((q) => Math.abs(q[across] - at) < 0.4 * letter);
          if (on.length < 0.7 * P.length) continue;
          let lo = Infinity, hi = -Infinity;
          for (const q of on) { lo = Math.min(lo, q[along]); hi = Math.max(hi, q[along]); }
          if (hi - lo >= 3 * letter) { lines.push({ it, h, len: hi - lo, lo, hi, at }); break; }
        }
      }
      const Hx = lines.filter((q) => q.h).sort((a, b) => b.len - a.len)[0], Vx = lines.filter((q) => !q.h).sort((a, b) => b.len - a.len)[0];
      let O = null;
      if (Hx && Vx) {
        const hy = Hx.at, vx = Vx.at, hx0 = Hx.lo, hx1 = Hx.hi, vy0 = Vx.lo, vy1 = Vx.hi;
        if (vx > hx0 - letter && vx < hx1 + letter && hy > vy0 - letter && hy < vy1 + letter) {
          O = [vx, hy];
          out.push(`\\draw[${style(Hx.it.s)},-{Stealth}] ${pt([hx0, hy])} -- ${pt([hx1, hy])};`, `\\draw[${style(Vx.it.s)},-{Stealth}] ${pt([vx, vy1])} -- ${pt([vx, vy0])};`);
          used.add(Hx.it); used.add(Vx.it);
          ends.push([hx1, hy], [vx, vy0]);
        }
      }
      const fns = String(fnsText || '').split(/\n|;/).map((t) => t.replace(/^\$|\$$/g, '').trim()).filter((t) => t && !/^none\b/i.test(t))
        .map((t) => WB.mx.plotFn(/=/.test(t) ? t : 'y = ' + t)).filter((fn) => fn && fn.f);
      if (fns.length) for (const it of blk.big) {
        if (used.has(it) || it.s.tool !== 'pen' || !it.s.points || it.s.points.length < 12) continue;
        const rec = WB.recognize(it.s.points);
        if (rec && /^(line|circle|ellipse)$/.test(rec.type)) continue;
        const C = latexFit(pairs(it.s.points), fns, O);
        if (!C) continue;
        out.push(`\\draw[${style(it.s)}] plot coordinates {${C.map(pt).join(' ')}};`);
        used.add(it);
      }
      return { out, used, ends };
    };
    const W = Math.max(0.01, (band.x1 - L) * LCM), H = Math.max(0.01, (band.y1 - band.y0) * LCM);
    return {
      tidy,
      open:`\\begin{tikzpicture}[x=1cm,y=1cm,line cap=round,line join=round]\\useasboundingbox (0,0) rectangle (${f(W)},${f(H)});`,
      trace: (list) => list.map((it) => one(it.s)).filter(Boolean).join(' '),
      node: (bx, line, col, cap) => {
        const w = bx.x1 - bx.x0, h = Math.min(bx.y1 - bx.y0, cap || Infinity);
        return `\\node[inner sep=0] at ${pt([(bx.x0 + bx.x1) / 2, (bx.y0 + bx.y1) / 2])} {\\adjustbox{totalheight=${f(h * LCM)}cm,max width=${f(Math.max(w * 1.6, h) * LCM)}cm}{${col ? `\\textcolor{${col}}{${line}}` : line}}};`;
      },
    };
  }
  /* The image file a picture (or a graph, or a hierarchical item) is in the LaTeX: { name, turned
     (placed with its own turn), data() → base64 }. A picture as it is (its PNG or JPEG), named after
     its content, so the same picture is the same file every time; anything else (an erased-on
     picture too) as a PNG of it as drawn. */
  function latexAsset(s) {
    const m = s.tool === 'image' && !s.erase && /^data:image\/(png|jpe?g);base64,/i.exec(s.src || '');
    if (m) return { name: `wbimg-${fingerprint(s.src)}.${/png/i.test(m[1]) ? 'png' : 'jpg'}`, turned: true, data: async () => s.src.slice(s.src.indexOf(',') + 1) };
    const key = JSON.stringify(s, (k, v) => (k[0] === '_' ? undefined : v));
    return {
      name: `wbobj-${fingerprint(key)}.png`, turned: false,
      data: async () => {
        const b = WB.boundsOf(s), w = Math.max(1, b.x1 - b.x0), h = Math.max(1, b.y1 - b.y0);
        const r = await WB.renderToCanvasAsync([s], { x: b.x0, y: b.y0, w, h }, Math.min(4, 2400 / Math.max(w, h)), null, null, null);
        const u = r.canvas.toDataURL('image/png');
        return u.slice(u.indexOf(',') + 1);
      },
    };
  }
  /* The image files a document needs, from the sheet's objects: [{ name, data (base64) }]. */
  async function latexAssets(tex) {
    const want = new Set(tex.match(/wb(?:img|obj)-[a-z0-9]+\.(?:png|jpg)/g) || []), out = [];
    for (const s of doc.strokes) {
      if (!want.size) break;
      if (s.tool !== 'image' && s.tool !== 'plot' && !s.hier) continue;
      const a = latexAsset(s);
      if (want.delete(a.name)) out.push({ name: a.name, data: await a.data() });
    }
    return out;
  }
  const hasLatexPictures = () => doc.strokes.some((s) => (s.tool === 'image' || s.tool === 'plot' || s.hier) && doc.pages.some((p) => {
    const b = WB.boundsOf(s); return b.x1 > p.x && b.x0 < p.x + p.w && b.y1 > p.y && b.y0 < p.y + p.h;
  }));
  /* A .zip of these files, stored as they are (no compression: pictures are compressed already). */
  const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function zipOf(files) {
    const enc = new TextEncoder(), parts = [], dir = [];
    let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = f.data;
      let c = 0xffffffff;
      for (let i = 0; i < data.length; i++) c = CRC_T[(c ^ data[i]) & 255] ^ (c >>> 8);
      const crc = (c ^ 0xffffffff) >>> 0;
      const head = new DataView(new ArrayBuffer(30));
      head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(6, 0x0800, true);
      head.setUint32(14, crc, true); head.setUint32(18, data.length, true); head.setUint32(22, data.length, true); head.setUint16(26, name.length, true);
      const cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true);
      cd.setUint32(16, crc, true); cd.setUint32(20, data.length, true); cd.setUint32(24, data.length, true); cd.setUint16(28, name.length, true); cd.setUint32(42, off, true);
      parts.push(new Uint8Array(head.buffer), name, data);
      dir.push(new Uint8Array(cd.buffer), name);
      off += 30 + name.length + data.length;
    }
    const size = dir.reduce((a, d) => a + d.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...dir, new Uint8Array(end.buffer)], { type: 'application/zip' });
  }
  const b64bytes = (b) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  /* The LaTeX to save: the .tex alone, or (with pictures) a .zip of it and its image files, as Overleaf takes it. */
  async function latexSource(tex, payload, base, assets) {
    const text = tex + `\n% ${payload}\n`;
    if (!assets.length) return { blob: new Blob([text], { type: 'application/x-tex' }), name: base + '.tex' };
    return { blob: zipOf([{ name: base + '.tex', data: new TextEncoder().encode(text) }, ...assets.map((a) => ({ name: a.name, data: b64bytes(a.data) }))]), name: base + '.zip' };
  }
  /* A hand-drawn curve (P: board points) as the graph of one of these functions, the way it was
     drawn: the function stretched, shifted and scaled (v = A·f(k·u + φ) + c, with u, v measured
     from the axes' crossing O, up being positive) to fit the stroke best. With axes, a fit that
     needs no sideways shift is preferred (a textbook sine starts at the origin). Returns the clean
     curve over the drawn stretch, as board points, or null when no function fits it well. */
  function latexFit(P, fns, O) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of P) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const Wd = x1 - x0;
    if (!(Wd > 0)) return null;
    const ox = O ? O[0] : x0, oy = O ? O[1] : (y0 + y1) / 2;
    // The stroke as heights along x (averaged per slice, so a pen going back over itself is fine).
    const N = 64, sum = new Float64Array(N), cnt = new Uint16Array(N), us = [], vs = [];
    for (const q of P) { const i = Math.min(N - 1, Math.floor(((q[0] - x0) / Wd) * N)); sum[i] += q[1]; cnt[i]++; }
    for (let i = 0; i < N; i++) if (cnt[i]) { us.push(x0 + ((i + 0.5) / N) * Wd - ox); vs.push(oy - sum[i] / cnt[i]); }
    if (us.length < 12) return null;
    const n = us.length, vm = vs.reduce((a, b) => a + b, 0) / n;
    const vsd = Math.sqrt(vs.reduce((a, v) => a + (v - vm) * (v - vm), 0) / n) || 1;
    let best = null;
    const g = new Float64Array(n);
    for (const fn of fns) for (let ui = 0; ui < 72; ui++) {
      const units = 0.25 * Math.pow(160, ui / 71), k = units / Wd;   // how many of the function's units the drawn width spans
      for (let si = -24; si <= 24; si++) {
        const phi = (si / 24) * units;
        let ok = true, sg = 0, sgg = 0, sv = 0, sgv = 0;
        for (let i = 0; i < n; i++) {
          const v = fn.f(k * us[i] + phi);
          if (!isFinite(v)) { ok = false; break; }
          g[i] = v; sg += v; sgg += v * v; sv += vs[i]; sgv += v * vs[i];
        }
        if (!ok) continue;
        const den = n * sgg - sg * sg;
        if (Math.abs(den) < 1e-12) continue;
        // Least squares for the height and the offset: v ≈ A·g + c (with axes, c = 0 is preferred).
        let A = (n * sgv - sg * sv) / den, c = (sv - A * sg) / n;
        let err = 0;
        for (let i = 0; i < n; i++) { const e = A * g[i] + c - vs[i]; err += e * e; }
        const rms = Math.sqrt(err / n) / vsd;
        let score = rms + (O && si !== 0 ? 0.05 : 0);
        if (O) {                                         // the same through the axes' level: is it nearly as good?
          const A0 = sgg > 1e-12 ? sgv / sgg : 0;
          let e0 = 0;
          for (let i = 0; i < n; i++) { const e = A0 * g[i] - vs[i]; e0 += e * e; }
          const r0 = Math.sqrt(e0 / n) / vsd;
          if (r0 < rms + 0.06) { A = A0; c = 0; score = r0 + (si !== 0 ? 0.05 : 0); }
        }
        if (!best || score < best.score) best = { fn, k, phi, A, c, score, rms: Math.min(rms, score) };
      }
    }
    if (!best) return null;
    // Finer, around the best: the stretch and the shift in small steps.
    const tryFit = (fn, k, phi) => {
      let sg = 0, sgg = 0, sv = 0, sgv = 0;
      for (let i = 0; i < n; i++) { const v = fn.f(k * us[i] + phi); if (!isFinite(v)) return null; g[i] = v; sg += v; sgg += v * v; sv += vs[i]; sgv += v * vs[i]; }
      const den = n * sgg - sg * sg;
      if (Math.abs(den) < 1e-12) return null;
      let A = (n * sgv - sg * sv) / den, c = (sv - A * sg) / n;
      if (O && sgg > 1e-12) { const A0 = sgv / sgg; let e0 = 0, e1 = 0; for (let i = 0; i < n; i++) { e0 += (A0 * g[i] - vs[i]) ** 2; e1 += (A * g[i] + c - vs[i]) ** 2; } if (Math.sqrt(e0 / n) / vsd < Math.sqrt(e1 / n) / vsd + 0.06) { A = A0; c = 0; } }
      let err = 0;
      for (let i = 0; i < n; i++) err += (A * g[i] + c - vs[i]) ** 2;
      return { fn, k, phi, A, c, rms: Math.sqrt(err / n) / vsd };
    };
    for (let pass = 0, dk = 0.04, dp = best.k * Wd / 24; pass < 3; pass++, dk /= 3, dp /= 3) {
      const b0 = best;
      for (let a = -5; a <= 5; a++) for (let q = -5; q <= 5; q++) {
        const t = tryFit(b0.fn, b0.k * (1 + a * dk), b0.phi + q * dp);
        if (t && t.rms + (O && Math.abs(t.phi) > 1e-9 ? 0.05 : 0) < best.score) best = { ...t, score: t.rms + (O && Math.abs(t.phi) > 1e-9 ? 0.05 : 0) };
      }
    }
    // The AI named the function from what is written beside the curve: a loose fit is enough (a
    // hand's wave grows and shrinks; the textbook one doesn't), as long as it is the same shape.
    if (best.rms > 0.6 || Math.abs(best.A) < 1e-9) return null;
    const out = [];
    for (let i = 0; i <= 160; i++) {
      const u = x0 - ox + (Wd * i) / 160, v = best.A * best.fn.f(best.k * u + best.phi) + best.c;
      if (isFinite(v)) out.push([ox + u, oy - v]);
    }
    return out.length > 8 ? out : null;
  }
  /* A snippet the AI wrote that LaTeX stopped at (line: the line of the document it reported):
     drawn as it was written instead, in its page's LaTeX. Returns true when one was found. */
  function latexMend(tex, line, pages) {
    const lines = tex.split('\n');
    for (let k = line - 1; k >= Math.max(0, line - 4); k--) {
      const mk = /%wb:(\d+):([RL])(\d+)$/.exec(lines[k] || '');
      if (!mk) continue;
      const p = pages.find((q) => typeof q.tex === 'string' && q.tex.includes(lines[k])), plan = p && latexPlan(p);
      if (!plan) return false;
      const n = +mk[3];
      let fix = '';
      for (const band of plan.bands) {
        const blk = band.blocks.find((b) => (mk[2] === 'R' ? !b.drawing && b.n === n : b.drawing && b.labels.some((lb) => lb.n === n)));
        if (!blk) continue;
        if (lines[k].startsWith('\\wbgap')) fix = latexBand(plan, band, null, +mk[1]);   // a band of its own: traced
        else fix = latexTikz(plan, band).trace(mk[2] === 'R' ? blk.list : blk.labels.find((lb) => lb.n === n).list);
        break;
      }
      p.tex = p.tex.replace(lines[k], () => fix);
      return true;
    }
    return false;
  }
  const LATEX_V = 'v11:';                // (pages read by an older version of the reader are read again, see exportLatex)
  /* The document around the pages: the paper size of the sheet, and fonts for the scripts in it. */
  function latexDocument(pages) {
    const all = pages.map((p) => p.tex || '').join('\n');
    const cjk = /[぀-ヿ㐀-鿿가-힯]/.test(all), arabic = /[؀-ۿ]/.test(all), deva = /[ऀ-ॿ]/.test(all), cyr = /[Ѐ-ӿ]/.test(all);
    const xe = cjk || arabic || deva;
    const P = pages[0], pt = (v) => (v * 0.75).toFixed(1) + 'pt', margin = latexMargin(P);
    const head = ['\\documentclass[11pt]{article}'];
    if (xe) {
      head.push('\\usepackage{fontspec}');
      if (cjk) head.push('\\usepackage[UTF8,scheme=plain]{ctex}');
      if (arabic) head.push('\\usepackage{polyglossia}', '\\setmainlanguage{arabic}', '\\setotherlanguage{english}', '\\newfontfamily\\arabicfont[Script=Arabic]{Amiri}');
      if (deva) head.push('\\usepackage{polyglossia}'.repeat(arabic ? 0 : 1), '\\setmainlanguage{hindi}', '\\newfontfamily\\devanagarifont[Script=Devanagari]{Shobhika}');
    } else {
      head.push(cyr ? '\\usepackage[T2A,T1]{fontenc}' : '\\usepackage[T1]{fontenc}', '\\usepackage[utf8]{inputenc}');
      if (!cyr) head.push('\\usepackage{lmodern}');
    }
    head.push('\\usepackage{amsmath,amssymb}', '\\usepackage{xcolor}', '\\usepackage{adjustbox}', '\\usepackage{graphicx}', '\\usepackage{tikz}', '\\usetikzlibrary{arrows.meta,calc}',
      `\\usepackage[paperwidth=${pt(P.w)},paperheight=${pt(P.h)},margin=${pt(margin)}]{geometry}`,
      '\\pagestyle{empty}', '\\setlength{\\parindent}{0pt}', '\\setlength{\\parskip}{0pt}',
      // A row of the page at its measured height, and the empty space between rows, exactly (see latexLayout).
      '\\newcommand{\\wbgap}[1]{\\par\\vspace*{#1}\\nointerlineskip}',
      '\\newcommand{\\wbrow}[2]{\\par\\nointerlineskip\\noindent\\parbox[b][#1][c]{\\linewidth}{#2}\\par\\nointerlineskip}');
    // The ink's colours, by the names the AI was given (wbFF3B30).
    for (const k of new Set(all.match(/\bwb[0-9A-F]{6}\b/g) || [])) head.push(`\\definecolor{${k}}{HTML}{${k.slice(2)}}`);
    head.push('');
    const body = pages.map((p, i) => [
      `% ---- Whiteboard page ${i + 1} ----`,
      '\\noindent\\begin{adjustbox}{max totalsize={\\textwidth}{\\textheight},valign=t}',
      '\\begin{minipage}[t]{\\textwidth}',
      (p.tex || '').trim() || '\\mbox{}',
      '\\end{minipage}',
      '\\end{adjustbox}',
      '\\newpage', '',
    ].join('\n'));
    return { tex: head.concat(['\\begin{document}', ''], body, ['\\end{document}', '']).join('\n'), engine: xe ? 'xelatex' : 'pdflatex' };
  }
  /* The first error in a LaTeX log, as "! message (line n)". */
  function texError(log) {
    const m = /^! (.+)$/m.exec(log || ''), l = /^l\.(\d+)/m.exec(log || '');
    return m ? m[1].trim() + (l ? ` (l. ${l[1]})` : '') : '';
  }
  /* assets: the image files it needs ([{ name, data (base64) }], see latexAssets), sent along with it. */
  async function compileLatex(tex, engine, assets) {
    const res = await fetch(LATEX_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ compiler: engine, resources: [{ main: true, content: tex }].concat((assets || []).map((a) => ({ path: a.name, file: a.data }))) }) });
    if (res.ok && /pdf/.test(res.headers.get('content-type') || '')) return new Uint8Array(await res.arrayBuffer());
    let log = '';
    try { const j = await res.json(); log = typeof j.logs === 'string' ? j.logs : JSON.stringify(j); } catch (e) {}
    const err = new Error(texError(log) || 'HTTP ' + res.status), l = /^! [\s\S]*?^l\.(\d+)/m.exec(log);
    if (l) err.line = +l[1];
    throw err;
  }
  /* The compiled PDF with the board after its end. The end (startxref, %%EOF) is repeated after
     the board, so readers that look for it at the very end of the file still find it. */
  function pdfWithBoard(u8, payload) {
    const tail = new TextDecoder('latin1').decode(u8.subarray(Math.max(0, u8.length - 4096)));
    const m = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(tail);
    if (!m) return new Blob([u8], { type: 'application/pdf' });
    return new Blob([u8, `\n%${payload}\nstartxref\n${m[1]}\n%%EOF\n`], { type: 'application/pdf' });
  }
  async function exportLatex() {
    if (latexBusy || !doc.pages.length) return;
    if (!WB.ai.ready()) { closeSheets(); return toast(tr('tAiNoKey'), tr('aiSettingsMenu'), openAiSettings, 6000); }
    const out = exp.latexOut, wantPdf = out !== 'tex', base = safeName(), zip = !wantPdf && hasLatexPictures();
    // (With pictures, the LaTeX source is a .zip: the .tex and the pictures' files.)
    const handle = await pickSave(base + (wantPdf ? '.pdf' : zip ? '.zip' : '.tex'), wantPdf ? 'PDF document' : zip ? 'ZIP archive' : 'LaTeX',
      wantPdf ? 'application/pdf' : zip ? 'application/zip' : 'application/x-tex', wantPdf ? 'pdf' : zip ? 'zip' : 'tex');
    if (handle === false) return;
    const btn = $('#btn-export'), pages = sortedPages();
    latexBusy = true; btn.disabled = true;
    let read = 0, kept = 0, tex = '';
    try {
      // Read the pages that are new or changed since their LaTeX was written.
      for (let i = 0; i < pages.length; i++) {
        const p = pages[i], fp = LATEX_V + pageFingerprint(p);
        if (typeof p.tex === 'string' && p.fp === fp) { kept++; continue; }
        btn.textContent = tr('latexReading', { n: i + 1, t: pages.length });
        // The app lays the page out; the AI reads only the writing (see "A page, measured").
        const plan = latexPlan(p), ask = plan ? latexAsk(plan) : '';
        const png = ask ? await latexPicture(p, plan) : null;
        p.tex = plan ? latexAssemble(plan, png ? latexAnswers(await WB.ai.latexPage(png, null, ask)) : null, i) : '';
        p.fp = fp;
        if (png) read++; else kept++;                      // (an empty page needs no reading)
        changed();
      }
      const D = latexDocument(pages);
      tex = D.tex;
      const payload = await WB.boardPayload(WB.serialize(rootDoc(), rootView(), { noChats: true, noPreview: true }));
      let assets = await latexAssets(tex);
      if (!wantPdf) {
        const src = await latexSource(tex, payload, base, assets);
        await writeOut(handle, src.blob, src.name);
      } else {
        btn.textContent = tr('latexCompiling');
        let pdf;
        try {
          // A snippet the AI wrote that LaTeX can't take is drawn as written instead, and it is compiled again.
          for (let tries = 0; ; tries++) {
            try { pdf = await compileLatex(tex, D.engine, assets); break; }
            catch (e) {
              if (tries >= 8 || !e.line || !latexMend(tex, e.line, pages)) throw e;
              tex = latexDocument(pages).tex;
              assets = await latexAssets(tex);
              changed();
            }
          }
        } catch (e) {
          // It didn't compile (or the service is out of reach): the .tex is still worth having.
          closeSheets();
          const msg = e instanceof TypeError ? tr('tLatexOffline') : tr('tLatexFail', { e: String(e.message).slice(0, 160) });
          const src = await latexSource(tex, payload, base, assets);
          toast(msg, tr('latexSaveTex'), () => download(src.blob, src.name), 15000);
          return;
        }
        // Its pages, to show beside the sheet's.
        btn.textContent = tr('latexShowing');
        let shots = [];
        try { shots = await WB.readPdf(pdf.slice().buffer); } catch (e) { console.warn('LaTeX pages', e); }
        pages.forEach((p, i) => { if (shots[i]) p.prev = [{ w: shots[i].w, h: shots[i].h, src: shots[i].src }]; else delete p.prev; });
        await WB.loadImages([], pages.flatMap((p) => p.prev || []));
        changed(); invalidate();
        await writeOut(handle, pdfWithBoard(pdf, payload), base + '.pdf');
        if (out === 'both') { const src = await latexSource(tex, payload, base, assets); download(src.blob, src.name); }
      }
      closeSheets();
      if (wantPdf) fitView();
      toast(tr('tLatexDone', { r: read, k: kept }), null, null, 6000);
    } catch (e) {
      closeSheets();
      toast(e.status || e instanceof TypeError ? aiError(e) : tr('tExportFail'), null, null, 8000);
      console.error('LaTeX export', e);
    } finally {
      latexBusy = false; btn.disabled = false; btn.textContent = tr('export');
    }
  }
  /* A PDF exported as LaTeX, opened: its pages show beside the sheet again (drawn from the PDF itself). */
  async function latexPagesFromPdf(buf) {
    const pages = doc.pages.filter((p) => typeof p.tex === 'string').sort((a, b) => a.y - b.y);
    if (!pages.length) return;
    let shots = [];
    try { shots = await WB.readPdf(buf, pdfProgress); } catch (e) { return; }
    $('#toast').classList.remove('on');
    pages.forEach((p, i) => { if (shots[i]) p.prev = [{ w: shots[i].w, h: shots[i].h, src: shots[i].src }]; });
    await WB.loadImages([], pages.flatMap((p) => p.prev || []));
    invalidate(); autosave();
    fitView(true);
  }
  /* A PDF of every board in the file, in the order set in the export window (top-down to start
     with): each board's pages, each marked with where it sits ("Physics / Waves / Sheet 2"). An
     empty infinite board has nothing to show and is left out. */
  function pdfSections() {
    const tree = hierTree(), byKey = new Map(tree.map((e) => [e.key, e])), out = [];
    for (const key of exportOrder(tree)) {
      const e = byKey.get(key), d = e.doc, pages = d.pages.length ? d.pages : null;
      const b0 = pages ? WB.pagesBounds(pages) : WB.contentBounds(d.strokes);
      if (!b0) continue;
      out.push({ strokes: d.strokes, b: padded(b0, !pages), pages, note: e.names.join(' / '), tag: key === '' });
    }
    return out;
  }
  /* The boards' order for a PDF: top-down, unless rearranged in the export window (boards added
     since then come at the end). */
  function exportOrder(tree) {
    const keys = tree.map((e) => e.key);
    if (!exp.custom) return (exp.order = keys);
    const kept = exp.order.filter((k) => keys.includes(k));
    for (const k of keys) if (!kept.includes(k)) kept.push(k);
    return (exp.order = kept);
  }
  function buildOrderList() {
    const ul = $('#exp-order'), tree = hierTree(), byKey = new Map(tree.map((e) => [e.key, e]));
    ul.textContent = '';
    for (const key of exportOrder(tree)) {
      const e = byKey.get(key), li = document.createElement('li');
      li.dataset.key = key;
      const empty = !e.doc.pages.length && !WB.contentBounds(e.doc.strokes);
      li.classList.toggle('empty', empty);
      li.innerHTML = '<svg class="grip" viewBox="0 0 24 24"><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/></svg>' + NAV_ICON[key ? e.kind : 'root'];
      const t = document.createElement('span'); t.textContent = e.names.join(' / '); li.appendChild(t);
      if (empty) { const m = document.createElement('small'); m.textContent = tr('expEmpty'); li.appendChild(m); }
      ul.appendChild(li);
    }
  }
  /* The list is rearranged by dragging (mouse, pen or finger): an entry follows the pointer and the others make room. */
  function initOrderList() {
    const ul = $('#exp-order');
    let d = null;
    ul.addEventListener('pointerdown', (e) => {
      const li = e.target.closest('li');
      if (!li || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      try { li.setPointerCapture(e.pointerId); } catch (err) {}
      d = { li, id: e.pointerId, y0: e.clientY };
      li.classList.add('dragging');
    });
    ul.addEventListener('pointermove', (e) => {
      if (!d || e.pointerId !== d.id) return;
      const li = d.li, dy = e.clientY - d.y0, prev = li.previousElementSibling, next = li.nextElementSibling;
      const at = li.offsetTop;
      if (next && dy > next.offsetHeight / 2) ul.insertBefore(next, li);
      else if (prev && dy < -prev.offsetHeight / 2) ul.insertBefore(li, prev);
      d.y0 += li.offsetTop - at;                   // it moved in the list: keep it under the pointer
      li.style.transform = `translateY(${e.clientY - d.y0}px)`;
    });
    const end = (e) => {
      if (!d || e.pointerId !== d.id) return;
      d.li.classList.remove('dragging'); d.li.style.transform = '';
      d = null;
      const order = $$('li', ul).map((li) => li.dataset.key);
      if (order.join('|') !== exp.order.join('|')) { exp.order = order; exp.custom = true; }
    };
    ul.addEventListener('pointerup', end);
    ul.addEventListener('pointercancel', end);
  }

  /* ---- Import ---------------------------------------------------------
     Export in reverse. A file this app exported carries its board, which opens just as
     "Open from…" would (editable, undoable). Any other picture is placed on the current
     board as a picture object, centred in view and selected so it can be moved at once. */
  function importFile() { commitPending(); $('#import-input').click(); }
  $('#import-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      // Import always brings the file in as it looks (an export of a board too: to get its board
      // back, use Open from… instead): a PDF's pages as pictures, or the picture itself.
      const buf = await file.arrayBuffer();
      if (isPdfBytes(buf)) { const pages = await readPdfPages(buf); if (pages) await placePages(pages); return; }
      const pic = await WB.pictureFromFile(file);
      if (!pic) return toast(tr('tImportFail'), null, null, 9000);
      await placePicture(pic);
    } catch (err) { report(tr('tImportFail'), 'importing "' + file.name + '"', err); }
  });
  /* A PDF's pages, one picture each, top to bottom in the middle of the view, all selected. */
  async function placePages(pages) {
    const z = view.zoom, f0 = pages[0], k = Math.min(1, (0.8 * W) / f0.w, (0.8 * H) / f0.h) / z;
    const cx = (W / 2 - view.x) / z;
    let y = (H / 2 - view.y) / z - (f0.h * k) / 2;
    const items = pages.map((p) => {
      const w = p.w * k, h = p.h * k, s = { tool: 'image', x: cx - w / 2, y, w, h, opacity: 1, src: p.src, width: 0 };
      y += h + 24 / z;
      return s;
    });
    await WB.loadImages(items);
    doc.strokes.push(...items);
    record({ type: 'batch', list: items.map((s) => ({ type: 'add', stroke: s })) });
    invalidate();
    setTool('select');
    selection.clear(); for (const s of items) selection.add(s); selectionChanged();
    toast(tr('tImportedPdf', { n: items.length }), tr('undo'), undo);
  }
  async function placePicture(pic) {
    // Its natural size on screen, shrunk to fit within most of the visible board.
    const z = view.zoom, k = Math.min(1, (0.8 * W) / pic.w, (0.8 * H) / pic.h);
    const w = (pic.w * k) / z, h = (pic.h * k) / z;
    const cx = (W / 2 - view.x) / z, cy = (H / 2 - view.y) / z;
    const s = { tool: 'image', x: cx - w / 2, y: cy - h / 2, w, h, opacity: 1, src: pic.src, width: 0 };
    await WB.loadImages([s]);
    doc.strokes.push(s);
    record({ type: 'add', stroke: s });
    invalidate();
    setTool('select');
    selection.clear(); selection.add(s); selectionChanged();
    toast(tr('tImported'), tr('undo'), undo);
  }

  /* ---- UI: toast, popovers, sheets ----------------------------------- */
  let toastTimer = 0, toastFn = null, toastSwipe = null, toastGone = 0;
  /* A failure message that stays long enough to read and says which step failed and how
     the browser describes it, e.g. "Could not save the file — writing: NotAllowedError: …". */
  function report(what, step, e) {
    const detail = e ? `${e.name || 'Error'}${e.message ? ': ' + e.message : ''}` : '';
    console.error(what, step, e);
    toast(`${what} — ${step}${detail ? ': ' + detail : ''}`.slice(0, 260), null, null, 12000);
  }
  function toast(msg, action, fn, ms) {
    const el = $('#toast'), btn = $('#toast-action');
    el.classList.toggle('long', msg.length > 60);
    $('#toast-text').textContent = msg;
    btn.hidden = !action; btn.textContent = action || ''; toastFn = fn || null;
    clearTimeout(toastGone); toastSwipe = null; el.style.transition = el.style.transform = el.style.opacity = '';
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), ms || (action ? 5000 : 1800));
  }
  $('#toast-action').addEventListener('click', () => { $('#toast').classList.remove('on'); if (toastFn) toastFn(); });
  /* A message can be put away early: tap it, or swipe it down (it follows the finger). Its button still works. */
  (() => {
    const el = $('#toast');
    const away = (dy) => {
      clearTimeout(toastTimer);
      el.style.transition = 'transform 180ms ease-in, opacity 160ms ease';
      el.style.transform = `translate(-50%, ${Math.round(dy + 48)}px)`; el.style.opacity = '0';
      toastGone = setTimeout(() => { el.style.transition = 'none'; el.classList.remove('on'); el.style.transform = el.style.opacity = ''; void el.offsetWidth; el.style.transition = ''; }, 200);
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('#toast-action') || !el.classList.contains('on') || (e.pointerType === 'mouse' && e.button !== 0)) return;
      toastSwipe = { id: e.pointerId, y0: e.clientY, x0: e.clientX, t0: performance.now(), dy: 0, moved: false };
      clearTimeout(toastTimer);                                        // (held: it waits)
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
    });
    el.addEventListener('pointermove', (e) => {
      const d = toastSwipe;
      if (!d || e.pointerId !== d.id) return;
      if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;
      d.moved = true;
      const raw = e.clientY - d.y0;
      d.dy = raw > 0 ? raw : raw / 4;                                  // up only a little, with resistance
      el.style.transition = 'none';
      el.style.transform = `translate(-50%, ${d.dy}px)`;
      el.style.opacity = String(Math.max(0.2, 1 - Math.max(0, d.dy) / 120));
    });
    const end = (e) => {
      const d = toastSwipe;
      if (!d || e.pointerId !== d.id) return;
      toastSwipe = null;
      const sel = getSelection && String(getSelection()), fast = d.dy / Math.max(1, performance.now() - d.t0) > 0.35;
      if (e.type === 'pointerup' && (!d.moved ? !sel : d.dy > 36 || (fast && d.dy > 12))) return away(Math.max(0, d.dy));
      el.style.transition = ''; el.style.transform = el.style.opacity = '';  // back in place, and it goes away by itself as usual
      if (el.classList.contains('on')) toastTimer = setTimeout(() => el.classList.remove('on'), 2500);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  })();

  const POPS = [['#menu', '#btn-menu'], ['#zoom-menu', '#btn-zoom'], ['#dash-menu', '#btn-dash'], ['#ai-menu', '#sel-ai'], ['#people-menu', '#live-pill'], ['#nav-menu', '#nav-path']];
  function closePopovers(except) {
    for (const [m, b] of POPS) if (m !== except) { $(m).classList.remove('open'); $(b).setAttribute('aria-expanded', 'false'); }
    $('#font-menu').classList.remove('open'); $('#lang-menu').classList.remove('open'); closeModelMenu();
    if (except !== '#hlock-menu') { $('#hlock-menu').classList.remove('open'); $('#btn-hlock').removeAttribute('aria-expanded'); }
  }
  /* The file menu shows "Save to “name.whtbd”" while the board has a device file; Ctrl S goes to whichever save was used last. */
  function refreshFileMenu() {
    const fileItem = $('#mi-save-file'), toFile = !!fileHandle && saveTarget === 'file';
    fileItem.hidden = !fileHandle;
    if (fileHandle) fileItem.firstElementChild.textContent = tr('mSaveFile', { t: fileHandle.name });
    fileItem.lastElementChild.hidden = !toFile;
    $('#mi-save-gallery').lastElementChild.hidden = toFile;
  }
  /* Where a menu would run off the bottom of the screen (a phone), its least needed items step
     aside, in the order their data-squeeze gives (lowest first: copy and paste, which have their
     own gestures), and separators left with nothing between them go too. Whatever still doesn't fit scrolls. */
  function squeezeMenu(menu) {
    const items = [...menu.querySelectorAll('[data-squeeze]')];
    if (!items.length) return;
    items.forEach((el) => el.classList.remove('squeezed'));
    const room = insetProbe.getBoundingClientRect().bottom - menu.offsetTop;     // (down to the bottom safe area)
    const tidy = () => {
      let prev = null;                                  // a separator only between two shown items
      for (const el of menu.children) {
        if (el.tagName === 'HR') { el.classList.remove('squeezed'); if (!prev || prev.tagName === 'HR') el.classList.add('squeezed'); else prev = el; continue; }
        if (!el.hidden && !el.classList.contains('squeezed')) prev = el;
      }
      if (prev && prev.tagName === 'HR') prev.classList.add('squeezed');
    };
    tidy();
    const ranks = [...new Set(items.map((el) => +el.dataset.squeeze))].sort((a, b) => a - b);
    for (const r of ranks) {
      if (menu.scrollHeight <= room) break;
      items.forEach((el) => { if (+el.dataset.squeeze === r) el.classList.add('squeezed'); });
      tidy();
    }
  }
  for (const [m, b] of POPS) {
    $(b).addEventListener('click', () => {
      if (m === '#menu') refreshFileMenu();
      const open = !$(m).classList.contains('open');
      closePopovers(m);
      if (open) squeezeMenu($(m));
      $(m).classList.toggle('open', open); $(b).setAttribute('aria-expanded', String(open));
    });
  }
  addEventListener('resize', () => { if ($('#menu').classList.contains('open')) squeezeMenu($('#menu')); });
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.menu, #btn-menu, #btn-zoom, #btn-hlock, #tb-font, #lang-btn, #sel-ai, #ai-list, #ai-model, #live-pill, #nav-path')) {
      if (document.querySelector('.menu.open')) e.wbClosedPopup = true;   // (the board then ignores this press: it only closes the menu)
      closePopovers();
    }
  }, true);

  /* Invite others (Settings, beside GitHub): the app's address as a big QR code, and as a link to copy. */
  const APP_URL = 'https://citromoseper.github.io/Whiteboard/';
  function openInvite() {
    try { $('#invite-qr').innerHTML = WB.qrSvg(APP_URL, 8); } catch (e) { $('#invite-qr').textContent = ''; }
    const a = $('#invite-url'); a.href = APP_URL; a.textContent = APP_URL.replace(/^https:\/\//, '').replace(/\/$/, '');
    openSheet('#invite');
  }
  $('#invite-link').addEventListener('click', (e) => { e.preventDefault(); openInvite(); });
  /* Other apps (Settings, after Invite others): the author's other apps, each opens in a new tab. */
  $('#apps-link').addEventListener('click', (e) => { e.preventDefault(); openSheet('#apps'); });
  $('#invite-copy').addEventListener('click', () => {
    const done = () => toast(tr('tInviteCopied'));
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(APP_URL).then(done, () => toast(tr('tCopyFail')));
    else toast(tr('tCopyFail'));
  });
  function openSheet(id) { closePopovers(); closeSheets(); $(id).classList.add('open'); const f = $('[data-close]', $(id)); if (f) f.focus({ preventScroll: true }); }
  function closeSheets() {
    $$('.scrim.open').forEach((s) => s.classList.remove('open'));
    if (asking) { const r = asking; asking = null; r(false); }
  }
  const sheetOpen = () => !!$('.scrim.open');
  $$('.scrim').forEach((s) => s.addEventListener('click', (e) => { if (e.target === s || e.target.closest('[data-close]')) closeSheets(); }));

  const ACTIONS = {
    new: () => { replaceBoard({ title: 'Untitled', created: Date.now(), strokes: [], pages: [], handle: null }, tr('mNew')); animateView(W / 2, H / 2, 1); setTool('pen'); },
    sheet: () => { prepSheets('new'); openSheet('#sheets'); },
    share: openShare,
    'open-link': () => { $('#open-link-input').value = ''; openSheet('#open-link'); setTimeout(() => $('#open-link-input').focus(), 50); },
    open: openBoard,
    gallery: () => WB.gallery.open(),
    stickers: () => WB.stickers.open(),
    'save-gallery': () => WB.gallery.save(),
    'save-file': saveBoardFile,
    'save-to': saveBoardTo,
    export: () => { exportDefaults(); syncExport(); openSheet('#export'); },
    import: importFile,
    settings: () => openSheet('#settings'),
    invite: openInvite,
    buddy: () => WB.buddy.summon(),
    copy: () => (selection.size ? copySelection(false) : copyBoard()),
    paste: pasteButton,
    'zoom-in': () => zoomStep(1.5),
    'zoom-out': () => zoomStep(1 / 1.5),
    'zoom-100': () => { if (!zoomLocked()) animateView((W / 2 - view.x) / view.zoom, (H / 2 - view.y) / view.zoom, 1); },
    'zoom-fit': () => { if (!zoomLocked()) fitView(); },
    'zoom-lock': () => setZoomLock(!zoomLocked()),
  };
  $$('.menu').forEach((m) => m.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (edit) commitText();
    if (!b.dataset.act.startsWith('zoom-') || b.dataset.act === 'zoom-fit' || b.dataset.act === 'zoom-100' || b.dataset.act === 'zoom-lock') closePopovers();
    ACTIONS[b.dataset.act]();
  }));
  $('#btn-undo').addEventListener('click', undo);
  $('#btn-redo').addEventListener('click', redo);
  $('#btn-export').addEventListener('click', doExport);
  $('#sel-duplicate').addEventListener('click', duplicateSelection);
  $('#sel-copy').addEventListener('click', () => copySelection(false));
  $('#btn-sticker').addEventListener('click', () => WB.stickers.open());
  $('#sel-sticker').addEventListener('click', () => saveSticker());

  const titleEl = $('#doc-title');
  titleEl.addEventListener('input', () => { const v = titleEl.value.trim(); doc.title = v && v !== tr('untitled') ? v : 'Untitled'; updateChrome(); autosave(); });
  titleEl.addEventListener('blur', () => { titleEl.value = shownTitle(); });
  titleEl.addEventListener('focus', () => titleEl.select());

  /* ---- New sheet -------------------------------------------------------
     A board of a fixed paper size. Sizes in mm, inches or pixels, given portrait (short side first);
     the orientation switch turns them. Board units are CSS pixels: 96 per inch. */
  const SHEET_SIZES = [
    ['catA', 'mm', [['A0', 841, 1189], ['A1', 594, 841], ['A2', 420, 594], ['A3', 297, 420], ['A4', 210, 297], ['A5', 148, 210], ['A6', 105, 148]]],
    ['catB', 'mm', [['B0', 1000, 1414], ['B1', 707, 1000], ['B2', 500, 707], ['B3', 353, 500], ['B4', 250, 353], ['B5', 176, 250], ['B6', 125, 176]]],
    ['catUS', 'in', [['szLetter', 8.5, 11], ['szLegal', 8.5, 14], ['szTabloid', 11, 17], ['szExecutive', 7.25, 10.5], ['szHalfLetter', 5.5, 8.5], ['szIndex', 3, 5]]],
    ['catScreen', 'px', [['szSlide169', 1080, 1920], ['szSlide43', 768, 1024], ['szSquare', 1080, 1080]]],
  ];
  const UNIT = { mm: 96 / 25.4, in: 96, px: 1 };
  $('#sheet-pdf').addEventListener('click', () => $('#pdf-input').click());
  $('#sheet-board').addEventListener('click', () => { closeSheets(); setTool('pen'); makeHier('board', []); });
  $('#pdf-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    closeSheets();
    try {
      const buf = await file.arrayBuffer();
      if (!isPdfBytes(buf)) return toast(tr('tPdfFail'), null, null, 6000);
      if (sheetMode === 'hier') { const read = await readPdfPages(buf); if (read) makeHier('sheet', stackPages(read)); return; }
      await openPdf(buf, file.name);
    } catch (err) { report(tr('tPdfFail'), 'reading "' + file.name + '"', err); }
  });
  function buildSheets() {
    const list = $('#sz-list'), land = settings.sheetOrient === 'landscape';
    list.textContent = '';
    for (const [cat, unit, sizes] of SHEET_SIZES) {
      const h3 = document.createElement('h3'); h3.textContent = tr(cat); list.appendChild(h3);
      const grid = document.createElement('div'); grid.className = 'sz-grid'; list.appendChild(grid);
      for (const [key, a, b] of sizes) {
        const w = land ? b : a, h = land ? a : b, name = /^[AB]\d$/.test(key) ? key : tr(key);
        const btn = document.createElement('button'); btn.className = 'sz-tile';
        const shape = document.createElement('i'), k = 40 / Math.max(w, h);
        shape.style.width = Math.round(w * k) + 'px'; shape.style.height = Math.round(h * k) + 'px';
        shape.style.margin = `${Math.round((44 - h * k) / 2)}px 0 ${Math.round((44 - h * k) / 2) + 4}px`;   // centred in a 44 px box
        const label = document.createElement('b'); label.textContent = name;
        const dims = document.createElement('small'); dims.textContent = `${w} × ${h} ${unit}`;
        btn.append(shape, label, dims);
        btn.addEventListener('click', () => {
          closeSheets();
          const page = { x: 0, y: 0, w: Math.round(w * UNIT[unit] * 100) / 100, h: Math.round(h * UNIT[unit] * 100) / 100 };
          setTool('pen');                                   // a fresh page: ready to write on
          if (sheetMode === 'hier') return makeHier('sheet', [page]);
          replaceBoard({ title: 'Untitled', created: Date.now(), strokes: [], pages: [page], handle: null, gref: null }, tr('tNewSheet', { t: name }));
          fitPage(page);
        });
        grid.appendChild(btn);
      }
    }
  }

  /* ---- Share links ---------------------------------------------------------
     The board travels in the link's fragment (after #), which browsers never send to a server:
     GitHub Pages never sees it. See js/share.js for the encoding. */
  let shareLink = '';
  const shareSite = () => (location.protocol.startsWith('http') ? location.origin + location.pathname : 'https://citromoseper.github.io/Whiteboard/');
  async function openShare() {
    commitPending();
    toRoot();
    let r;
    try { r = await WB.share.encode(doc); } catch (e) { return report(tr('tShareFail'), 'making the link', e); }
    const site = shareSite();
    // Sharing makes the board live (when the browser can): the same link both carries a copy of
    // the board and lets whoever opens it draw on this one with you while it is open here.
    if (WB.p2p.supported && !WB.live.on()) await startLive(WB.p2p.newRoom(), { seeded: false, color: 0 });   // the one who starts it points in red
    const room = WB.live.room();
    shareLink = site + '#b=' + r.text + (room ? '&r=' + room : '');
    $('#share-link').value = shareLink;
    $('#share-stats').textContent = tr('shareChars', { n: shareLink.length.toLocaleString(WB.lang()) });
    const warn = [];
    if (shareLink.length > 8000) warn.push(tr('shareLong'));
    if (room && (r.images || r.pdf)) warn.push(tr('shareNoPicsLive'));
    else {
      if (r.images) warn.push(tr('shareNoPics', { n: r.images }));
      if (r.pdf) warn.push(tr('shareNoPdf'));
    }
    const ul = $('#share-warn'); ul.textContent = '';
    for (const w of warn) { const li = document.createElement('li'); li.textContent = w; ul.appendChild(li); }
    ul.hidden = !warn.length;
    $('#share-send').hidden = !navigator.share;
    refreshLive();
    openSheet('#share');
  }

  /* ---- Live boards ---------------------------------------------------------
     See js/live.js and js/p2p.js. While a board is live, the address ends in #r=<room>, so a
     reload joins again (with the board from the autosave, which remembers its room). */
  let savedRoom = null, savedColor = null, liveBlockedSaid = false, loadingMsg = '', loadTimer = 0;
  const turnStore = { get: () => store.get('wb.turn', {}), set: (v) => store.set('wb.turn', v) };
  WB.live.init({
    doc,
    turn: () => turnStore.get(),
    requestFrame,
    unselect: (s) => selection.delete(s),
    remoteChanged() { docRev++; unsaved = true; updateChrome(); autosave(); invalidate(); if (selection.size) selectionChanged(); },
    metaChanged() { docRev++; unsaved = true; titleEl.value = shownTitle(); updateChrome(); autosave(); invalidate(); },
    peerJoined() { if (!loadingMsg) toast(tr('tLiveJoined')); refreshLive(); },   // (the loading message stays until the board is here)
    pointer: remotePointer,
    exploring: (s) => s === plotActive,
    translate: (list, dx, dy) => { if (list.length && (dx || dy)) translate(list, dx, dy); },
    retext: (s, props) => { retext(s, props); invalidate(); },
    /* Someone else got hold of what I was working on at the same moment: they keep it. */
    yieldHold() {
      if (selDrag && selDrag.moved) { const d = selDrag; selDrag = null; mode = null; translate(selection, -d.dx, -d.dy); }
      if (xf) { const d = xf; xf = null; mode = null; d.items.forEach((s, i) => retext(s, d.starts[i])); }
      if (edit && edit.s) { ta.value = edit.s.text; commitText(); }
      if (plotPanelFor) { const s = plotPanelFor; s.fns = plotPanelBefore; plotPanelBefore = fnsOf(s); closePlotPanel(); }
      clearSelection(); invalidate();
      toast(tr('tLiveBusy'));
    },
    colorChanged(c) { savedColor = c; autosave(); if (laser.el.classList.contains('on')) laser.el.style.setProperty('--lc', WB.live.myColor()); if (WB.buddy) WB.buddy.colorChanged(); },
    nickname: () => store.get('wb.nick', { name: '' }).name,
    peopleChanged() { refreshLive(); if ($('#people-menu').classList.contains('open')) renderPeople(); },
    /* Joined, and the board is on its way: say so at the bottom until it is here (k: how much of it, 0-1). */
    loading(k) {
      clearTimeout(loadTimer);
      const el = $('#toast'), shown = el.classList.contains('on') && loadingMsg && $('#toast-text').textContent === loadingMsg;
      if (k == null) { if (shown) el.classList.remove('on'); loadingMsg = ''; return; }
      loadingMsg = k > 0.02 && k < 1 ? tr('tLiveLoadingPct', { p: Math.round(k * 100) }) : tr('tLiveLoading');
      toast(loadingMsg, null, null, 600000);
      // Nobody with the board there after a while: say that instead of loading forever.
      loadTimer = setTimeout(() => { if (WB.live.on() && !WB.live.status().peers) { loadingMsg = tr('tLiveNobody'); toast(loadingMsg, null, null, 600000); } }, 20000);
    },
    peerLeft() { toast(tr('tLiveLeft')); refreshLive(); },
    status(st) {
      refreshLive();
      if (st.failed && !st.peers && !liveBlockedSaid) { liveBlockedSaid = true; toast(tr('liveBlocked'), null, null, 9000); }
    },
  });
  async function startLive(room, opt) {
    if (!WB.p2p.supported) { toast(tr('tLiveUnsupported'), null, null, 6000); return false; }
    toRoot();                                                  // a live board is shared from its top board
    liveBlockedSaid = false;
    savedColor = opt.color != null ? opt.color : null;
    try { await WB.live.start(room, opt); }
    catch (e) { report(tr('tLiveFail'), 'joining the live board', e); return false; }
    history.replaceState(null, '', location.pathname + location.search + '#r=' + room);
    savedRoom = room;
    autosave(); refreshLive();
    return true;
  }
  function stopLive(message) {
    if (!WB.live.on()) return;
    WB.live.stop();
    savedRoom = null; savedColor = null;
    clearPointers(); laser.el.style.removeProperty('--lc');
    if (location.hash.startsWith('#r=')) history.replaceState(null, '', location.pathname + location.search);
    autosave(); refreshLive(); requestFrame();
    if (message) toast(message, null, null, 5000);
  }
  /* The top bar's "Live" badge and the share window's status line. */
  function refreshLive() {
    if (WB.buddy) WB.buddy.colorChanged();                    // its colour follows my pointer's
    const on = WB.live.on(), st = WB.live.status(), pill = $('#live-pill');
    pill.hidden = !on;
    $('#live-box').hidden = !on;
    if (!on) return;
    let text;
    if (st.peers) text = tr('liveConnected', { n: st.peers });
    else if (st.failed && st.others) text = tr('liveBlocked');
    else if (st.connecting) text = tr('liveConnecting');
    else if (!st.trackers) text = tr('liveNoTrackers');
    else text = tr('liveWaiting');
    $('#live-state').textContent = text;
    pill.querySelector('span').textContent = st.peers ? String(st.peers + 1) : tr('livePill');
    const room = WB.live.room();
    if ($('#live-code').textContent !== room) {
      // For phones: the board's address with only the room in it (a whole board doesn't fit in a QR code).
      const url = shareSite() + '#r=' + room;
      $('#live-code').textContent = room;
      try { $('#live-qr').innerHTML = WB.qrSvg(url, 3); } catch (e) { $('#live-qr').textContent = ''; }
      $('#live-qr').title = url;
    }
    $('#live-qr-note').textContent = tr('liveQrNote', { m: tr('mOpenLink').replace(/…$/, '') });
    pill.classList.toggle('alone', !st.peers);
    $('#live-box').classList.toggle('alone', !st.peers);
    pill.title = text;
  }
  /* ---- Who is here ----
     The Live badge opens a list of everyone on the board, each with their pointer colour and name.
     Tapping your own name lets you type a nickname, which the others see in the list and by your
     pointer. It is kept on this device for the next live board. */
  function renderPeople() {
    const list = $('#people-list');
    list.textContent = '';
    for (const p of WB.live.people()) {
      const li = document.createElement('li');
      const dot = document.createElement('i'); dot.style.background = p.color;
      const name = document.createElement(p.me ? 'button' : 'span');
      name.className = 'pp-name';
      name.textContent = p.name || tr('peopleGuest', { n: p.index + 1 });
      li.append(dot, name);
      if (p.me) {
        const you = document.createElement('small'); you.textContent = tr('peopleYou') + (p.name ? '' : ' · ' + tr('peopleSetName'));
        li.append(you);
        li.classList.add('me');
        name.title = tr('peopleSetName');
        name.addEventListener('click', () => editNickname(li, name));
      }
      list.appendChild(li);
      // Their study buddy, under them: it sees the board and can write on it as them.
      if (p.buddy) {
        const bl = document.createElement('li'); bl.className = 'pp-buddy';
        const bd = document.createElement('i'); bd.style.background = WB.buddyTint(p.color);
        const bn = document.createElement('span'); bn.className = 'pp-name'; bn.textContent = p.buddy;
        const bs = document.createElement('small'); bs.textContent = tr('peopleBuddy');
        bl.append(bd, bn, bs);
        list.appendChild(bl);
      }
    }
  }
  function editNickname(li, name) {
    const input = document.createElement('input');
    input.className = 'field pp-edit'; input.maxLength = 24; input.value = WB.live.myName(); input.placeholder = tr('peopleNamePh');
    input.spellcheck = false; input.autocomplete = 'off';
    name.replaceWith(input);
    input.focus();
    let done = false;
    const finish = (save) => {
      if (done) return;
      done = true;
      if (save) setNickname(input.value);
      renderPeople();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') { e.stopPropagation(); finish(false); } });
    input.addEventListener('blur', () => finish(true));
  }
  $('#people-share').addEventListener('click', () => { closePopovers(); openShare(); });
  $('#live-pill').addEventListener('click', () => { if ($('#people-menu').classList.contains('open')) renderPeople(); });
  $('#live-stop').addEventListener('click', () => { stopLive(tr('tLiveStopped')); });
  /* My name on live boards: set here in Settings or from the people list; both show the same one. */
  function setNickname(v) {
    const name = String(v).trim().slice(0, 24);
    store.set('wb.nick', { name });
    WB.live.setName(name);
    const f = $('#live-name');
    if (f && document.activeElement !== f) f.value = name;
  }
  {
    const f = $('#live-name');
    f.value = store.get('wb.nick', { name: '' }).name;
    f.addEventListener('change', () => setNickname(f.value));
    f.addEventListener('keydown', (e) => { if (e.key === 'Enter') f.blur(); });
  }
  function initTurn() {
    const t = turnStore.get(), f = { url: $('#turn-url'), username: $('#turn-user'), credential: $('#turn-pass') };
    for (const k in f) {
      f[k].value = t[k] || '';
      f[k].addEventListener('change', () => { const v = turnStore.get(); v[k] = f[k].value.trim(); turnStore.set(v); });
    }
  }
  initTurn();
  $('#share-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(shareLink); }
    catch (e) { const i = $('#share-link'); i.focus(); i.select(); try { document.execCommand('copy'); } catch (e2) { return; } }
    toast(tr('tCopied'));
  });
  $('#share-send').addEventListener('click', () => { navigator.share({ title: shownTitle(), url: shareLink }).catch(() => {}); });
  $('#share-link').addEventListener('focus', (e) => e.target.select());
  /* Opening a share link: the board replaces the current one (undoable), and the fragment is
     dropped from the address so a reload doesn't open it again. */
  function openShared() {
    const q = linkParts(location.hash);
    if (!q || (q.room && q.room === WB.live.room())) return;
    history.replaceState(null, '', location.pathname + location.search);
    if (q.code) openShareCode(q.code, q.room);
    else joinRoom(q.room);
  }
  /* "#b=<board>&r=<room>" (either part may be missing) -> { code, room } or null. */
  function linkParts(v) {
    v = (v || '').trim();
    const i = v.indexOf('#');
    const q = {};
    for (const part of (i >= 0 ? v.slice(i + 1) : v).split('&')) { const k = part.indexOf('='); if (k > 0) q[part.slice(0, k)] = part.slice(k + 1); }
    const code = /^[A-Za-z0-9_-]{8,}$/.test(q.b || '') ? q.b : null, room = q.r ? WB.p2p.roomOf(decodeURIComponent(q.r)) : null;
    return code || room ? { code, room } : null;
  }
  /* A link with only the room (the address of a live board, after a reload or copied from the
     address bar): the board comes from the others. This board joins only if it is that board. */
  async function joinRoom(room) {
    if (savedRoom === room) return startLive(room, { seeded: false, color: savedColor, joining: true });
    const overUnsaved = doc.strokes.length && unsaved, overPdf = doc.pages.some((p) => p.src);
    if ((overUnsaved || overPdf) && !(await ask(tr(overUnsaved ? 'confirmShared' : 'confirmSharedPdf'), tr('openSharedBtn')))) return;
    replaceBoard({ title: 'Untitled', created: Date.now(), strokes: [], pages: [], handle: null, gref: null }, '');
    saveTarget = 'gallery'; markSaved();
    startLive(room, { seeded: false, joining: true });
  }
  /* A board drawn but not saved anywhere would be lost to the autosave of the shared one, so that
     case asks first (as opening a PDF does). Undo still brings the old board back. */
  async function openShareCode(code, room) {
    let d;
    try { d = await WB.share.decode(code); } catch (e) { console.error('share link', e); return toast(tr('tShareBad'), null, null, 6000); }
    // Also over an opened PDF: the file is still on the device, but its place in the work isn't.
    const overUnsaved = doc.strokes.length && unsaved, overPdf = doc.pages.some((p) => p.src);
    if ((overUnsaved || overPdf) && !(await ask(tr(overUnsaved ? 'confirmShared' : 'confirmSharedPdf'), tr('openSharedBtn')))) return;
    replaceBoard({ title: d.title, created: Date.now(), strokes: d.strokes, pages: d.pages, handle: null, gref: null }, '');
    saveTarget = 'gallery'; markSaved();
    toast(tr('tSharedOpened'), tr('undo'), undo, 6000);
    fitView(true);
    if (room) startLive(room, { seeded: true, joining: true });           // the link's copy shows at once; the live board replaces it when it arrives
  }
  /* "Open share link…": for when there's no address bar to paste into (the installed app). */
  function openLink() {
    let v = $('#open-link-input').value.trim();
    const typed = !v.includes('#') && !v.includes('=') && v.length <= 12 && WB.p2p.roomOf(v);   // a live board's code, typed in
    if (typed) { closeSheets(); return joinRoom(typed); }
    if (v && !v.includes('#') && !v.includes('=')) v = 'b=' + v;          // just the board's code
    const q = linkParts(v);
    if (!q) return toast(tr('tLinkBad'), null, null, 5000);
    closeSheets();
    if (q.code) openShareCode(q.code, q.room); else joinRoom(q.room);
  }
  $('#open-link-go').addEventListener('click', openLink);
  $('#open-link-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); openLink(); } });

  /* ---- UI: tools, colours, sliders ----------------------------------- */
  const side = $('#side'), preview = $('#preview');
  const BRUSHES = ['pen', 'eraser', 'highlighter'];
  const brushKind = () => (BRUSHES.includes(tools.tool) ? tools.tool : 'pen');
  const brush = () => tools[brushKind()];
  const sizeT = () => { const [a, b] = SIZE[brushKind()]; return Math.sqrt((brush().width - a) / (b - a)); };
  const isBrush = () => BRUSHES.includes(tools.tool);
  /* The dock's colours: the highlighter has its own neon set and its own colour. */
  const palette = () => (tools.tool === 'highlighter' ? HL_PALETTE : PALETTE);
  const curColor = () => (tools.tool === 'highlighter' ? tools.highlighter.color : tools.pen.color);
  function setTool(t) {
    quickSel = null;
    if (edit) commitText();
    if (t !== 'select') clearSelection();
    tools.tool = t; store.set('wb.tools', tools); refreshTools();
  }
  function setColor(c) {
    if (edit) commitText();
    if (tools.tool === 'highlighter') tools.highlighter.color = c;
    else {
      tools.pen.color = c;
      if (tools.tool !== 'pen') { clearSelection(); tools.tool = 'pen'; }
    }
    store.set('wb.tools', tools); refreshTools();
  }

  function refreshTools() {
    $$('.tool').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === tools.tool)));
    const c = curColor(), pal = palette(), inPalette = pal.includes(c);
    $$('#swatches .swatch').forEach((b, i) => {
      if (b.dataset.color !== pal[i]) { b.dataset.color = pal[i]; b.style.setProperty('--c', pal[i]); b.setAttribute('aria-label', pal[i]); }
      b.setAttribute('aria-checked', String(pal[i] === c));
    });
    const custom = $('.swatch.custom');
    custom.setAttribute('aria-checked', String(!inPalette));
    if (!inPalette) tools.custom = c;            // the rainbow swatch keeps its colour while another one is picked
    custom.style.setProperty('--c', tools.custom);
    $('#dock').classList.toggle('erasing', tools.tool === 'eraser');
    side.classList.toggle('hidden', !isBrush());
    side.classList.toggle('erasing', tools.tool === 'eraser');
    side.classList.toggle('no-dash', tools.tool !== 'pen');
    const dash = WB.DASHES[tools.pen.dash] ? tools.pen.dash : 'solid';
    $('#dash-icon').setAttribute('stroke-dasharray', DASH_ICON[dash]);
    $$('#dash-menu [data-dash]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.dash === dash)));
    canvas.classList.toggle('brush', isBrush() && !spaceHeld);
    canvas.classList.toggle('hand', tools.tool === 'hand' || spaceHeld);
    canvas.classList.toggle('t-text', tools.tool === 'text' && !spaceHeld);
    canvas.classList.toggle('t-select', tools.tool === 'select' && !spaceHeld);
    canvas.classList.toggle('t-laser', tools.tool === 'laser' && !spaceHeld);
    const b = brush(), st = clamp(sizeT(), 0, 1), ot = (b.opacity - 0.05) / 0.95;
    const s1 = $('#sl-size'), s2 = $('#sl-opacity');
    s1.style.setProperty('--t', st); s1.setAttribute('aria-valuenow', Math.round(st * 100)); s1.setAttribute('aria-valuetext', b.width + ' pixels');
    s2.style.setProperty('--t', ot); s2.setAttribute('aria-valuenow', Math.round(ot * 100)); s2.setAttribute('aria-valuetext', Math.round(b.opacity * 100) + ' percent');
    updateCursor();
  }

  /* Line type: a button under the opacity slider opens the list of types. */
  const DASH_ICON = { solid: 'none', dotted: '0 4.5', dashed: '5 5', long: '10 5', dashdot: '8 4.5 0 4.5' };
  $('#btn-dash').addEventListener('click', () => {
    besidePanel($('#dash-menu'), $('#btn-dash').getBoundingClientRect(), side.dataset.edge, 10);
  });
  $('#dash-menu').addEventListener('click', (e) => {
    const b = e.target.closest('[data-dash]');
    if (!b) return;
    tools.pen.dash = b.dataset.dash; store.set('wb.tools', tools);
    closePopovers(); refreshTools();
  });

  function showPreview(kind) {
    const b = brush(), dot = $('#preview-dot'), d = clamp(b.width, 2, 86);
    dot.style.width = dot.style.height = d + 'px';
    dot.className = brushKind();
    dot.style.background = brushKind() === 'eraser' ? '' : brush().color;
    dot.style.opacity = b.opacity;
    $('#preview-label').textContent = kind === 'size' ? b.width + ' px' : Math.round(b.opacity * 100) + '%';
  }

  /* Vertical slider: tracks the pointer 1:1 from wherever it was grabbed (no jump to the touch point). */
  function vslider(el, kind, get, set) {
    let grab = null, flash = 0;
    const apply = (t) => { set(clamp(t, 0, 1)); refreshTools(); showPreview(kind); };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      grab = { x: e.clientX, y: e.clientY, t: get() };
      el.classList.add('active'); showPreview(kind); placePreview(); preview.classList.add('on');
    });
    el.addEventListener('pointermove', (e) => {     // up for more, or right when the sliders lie flat (docked at the top or bottom)
      if (grab) apply(grab.t + (side.classList.contains('horiz') ? (e.clientX - grab.x) / el.clientWidth : (grab.y - e.clientY) / el.clientHeight));
    });
    const end = () => { if (!grab) return; grab = null; el.classList.remove('active'); preview.classList.remove('on'); store.set('wb.tools', tools); };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', (e) => {
      const d = { ArrowUp: 0.03, ArrowRight: 0.03, ArrowDown: -0.03, ArrowLeft: -0.03 }[e.key];
      if (!d) return;
      e.preventDefault(); apply(get() + d); store.set('wb.tools', tools);
      placePreview(); preview.classList.add('on'); clearTimeout(flash); flash = setTimeout(() => preview.classList.remove('on'), 900);
    });
  }
  function setSizeT(t) {
    const [a, b] = SIZE[brushKind()], w = a + (b - a) * t * t;
    brush().width = w < 10 ? Math.round(w * 2) / 2 : Math.round(w);
    // Changed while a stroke of this brush is being drawn (with the other hand, or the [ ] keys): the stroke follows.
    if (live && mode === 'draw' && !live.snapped && (live.hl ? 'highlighter' : live.tool) === brushKind()) {
      live.width = brush().width / view.zoom;
      requestFrame();
    }
  }
  function nudgeSize(dir) {
    setSizeT(clamp(sizeT() + dir * 0.04, 0, 1)); store.set('wb.tools', tools); refreshTools(); showPreview('size');
    placePreview(); preview.classList.add('on'); clearTimeout(nudgeSize.t); nudgeSize.t = setTimeout(() => preview.classList.remove('on'), 900);
  }

  /* ---- UI: settings controls ----------------------------------------- */
  function seg(name, get, set) {
    const el = $(`[data-seg="${name}"]`);
    const sync = () => $$('button', el).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.value === String(get()))));
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { set(b.dataset.value); sync(); } });
    sync();
    return sync;
  }
  const saveSettings = () => store.set('wb.settings', settings);
  syncZoomLock();

  /* ---- Docked panels ------------------------------------------------------
     The dock (tools and colours) and the pen's sliders can be dragged by their body (anywhere that
     isn't a control). Let go, a panel docks at the nearest edge of the screen, centred along it:
     upright at the left or right, lying flat at the top or bottom. At the top, a panel that fits
     between the title bar and the undo bar sits in that row; otherwise it goes below them. Both at
     the same edge stack: the dock at the edge, the sliders beside it. */
  const dockEl = $('#dock'), EDGES = ['left', 'right', 'top', 'bottom'], GAP = 8;
  const panels = [{ el: dockEl, key: 'dockEdge' }, { el: side, key: 'sideEdge' }];   // in stacking order, from the edge in
  const upright = (edge) => edge === 'left' || edge === 'right';
  let panelDrag = null;
  /* The screen's usable box (inside the safe areas), and the room between the top bars. */
  const insetProbe = document.createElement('div');
  insetProbe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;left:var(--pad);top:var(--top);right:max(12px, env(safe-area-inset-right));bottom:var(--bottom)';
  document.body.appendChild(insetProbe);
  function usable() {
    const r = insetProbe.getBoundingClientRect(), f = $('#bar-file').getBoundingClientRect(), v = $('#bar-view').getBoundingClientRect(), nb = $('#bar-nav');
    const n = nb.hidden ? null : nb.getBoundingClientRect(), inRow = !!n && nb.classList.contains('in-row');
    return { l: r.left, r: r.right, t: r.top, b: r.bottom, below: Math.max(f.bottom, v.bottom, n && !inRow ? n.bottom : 0) + GAP,
      row: { l: f.right + GAP * 2, r: (inRow ? n.left : v.left) - GAP * 2, mid: (Math.min(f.top, v.top) + Math.max(f.bottom, v.bottom)) / 2 } };
  }
  /* The hierarchy buttons: in the top row, left of the undo bar, when they fit there (clear of
     the title and of the selection bar in the middle); otherwise just under the undo bar. */
  function placeNav() {
    const nb = $('#bar-nav');
    if (nb.hidden) { root.classList.remove('nav-row'); return; }
    const f = $('#bar-file').getBoundingClientRect(), v = $('#bar-view').getBoundingClientRect(), w = nb.offsetWidth;
    const narrow = innerWidth <= 600, left = v.left - GAP - w;              // (on a phone the selection bar sits lower)
    const fits = left >= f.right + GAP * 2 && (narrow || left >= innerWidth / 2 + $('#sel-bar').offsetWidth / 2 + 16);
    nb.classList.toggle('in-row', fits); root.classList.toggle('nav-row', fits);
    nb.style.right = fits ? Math.round(innerWidth - v.left + GAP) + 'px' : '';
    nb.style.top = fits ? Math.round(v.top) + 'px' : '';
  }
  /* Where the dock doesn't fit along its edge (a phone), its least needed buttons step aside, in
     this order: the colours after the first two (last first), stickers (also in the menu), the
     laser, moving (two fingers move the board too), then the second colour and the highlighter.
     Whatever still doesn't fit scrolls. */
  function squeezeDock(room) {
    const sw = [...dockEl.querySelectorAll('#swatches .swatch')], up = dockEl.classList.contains('vert');
    const order = [...sw.slice(2).reverse(), $('#btn-sticker'), dockEl.querySelector('[data-tool="laser"]'), dockEl.querySelector('[data-tool="hand"]'), sw[1], dockEl.querySelector('[data-tool="highlighter"]')].filter(Boolean);
    order.forEach((b) => b.classList.remove('squeezed'));
    const size = () => (up ? dockEl.scrollHeight : dockEl.scrollWidth);
    for (const b of order) { if (size() <= room) break; b.classList.add('squeezed'); }
  }
  function orient(p, edge) {
    const up = upright(edge);
    p.el.classList.toggle('vert', up); p.el.classList.toggle('horiz', !up);
    p.el.dataset.edge = edge;
  }
  function layoutPanels() {
    placeNav();
    const U = usable(), off = { left: U.l, right: U.r, top: U.below, bottom: U.b };
    let rowFree = true, inRow = false;
    for (const p of panels) {
      const edge = EDGES.includes(settings[p.key]) ? settings[p.key] : p.key === 'dockEdge' ? 'bottom' : 'left';
      const el = p.el;
      if (panelDrag && panelDrag.p === p) {                // still being dragged: it keeps its place in the stack
        if (edge === 'top' || edge === 'bottom') { const h = el.offsetHeight; if (edge === 'top') off.top += h + GAP; else off.bottom -= h + GAP; }
        continue;
      }
      orient(p, edge);
      el.style.maxWidth = upright(edge) ? '' : Math.max(120, U.r - U.l) + 'px';
      el.style.maxHeight = upright(edge) ? Math.max(120, off.bottom - off.top) + 'px' : '';
      if (el === dockEl) squeezeDock(upright(edge) ? U.b - U.below : U.r - U.l);
      const w = el.offsetWidth, h = el.offsetHeight;
      let x, y;
      if (upright(edge)) {
        y = clamp((U.t + U.b) / 2 - h / 2, off.top, Math.max(off.top, off.bottom - h));   // (between whatever lies flat at the top and bottom)
        x = edge === 'left' ? off.left : off.right - w;
        if (edge === 'left') off.left += w + GAP; else off.right -= w + GAP;
      } else if (edge === 'top' && rowFree && w <= U.row.r - U.row.l) {
        // In the row of the top bars, level with them: centred on the screen if it fits there, else between the bars.
        rowFree = false; inRow = true;
        x = clamp((U.l + U.r) / 2 - w / 2, U.row.l, U.row.r - w);
        y = Math.max(4, U.row.mid - h / 2);
        off.top = Math.max(off.top, y + h + GAP);
      } else {
        x = clamp((U.l + U.r) / 2 - w / 2, U.l, Math.max(U.l, U.r - w));
        y = edge === 'top' ? off.top : off.bottom - h;
        if (edge === 'top') { off.top += h + GAP; rowFree = false; } else off.bottom -= h + GAP;
      }
      el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(y) + 'px';
      if (el === side) {                                  // hidden, it slips a little toward its edge
        el.style.setProperty('--hx', edge === 'left' ? '-12px' : edge === 'right' ? '12px' : '0px');
        el.style.setProperty('--hy', edge === 'top' ? '-12px' : edge === 'bottom' ? '12px' : '0px');
      }
    }
    // Messages rise above whatever is docked at the bottom; the selection bar drops below a panel in the top row.
    root.style.setProperty('--toast-b', Math.round(innerHeight - off.bottom + 14) + 'px');
    if (inRow) root.style.setProperty('--selbar-top', Math.round(off.top) + 'px'); else root.style.removeProperty('--selbar-top');
  }
  /* Put a popover beside a docked panel, on the side away from its edge. */
  function besidePanel(m, r, edge, gap) {
    const mw = m.offsetWidth, mh = m.offsetHeight;
    let x, y, o;
    if (edge === 'right') { x = r.left - gap - mw; y = r.top + r.height / 2 - mh / 2; o = `calc(100% + ${gap}px) 50%`; }
    else if (edge === 'top') { x = r.left + r.width / 2 - mw / 2; y = r.bottom + gap; o = `50% -${gap}px`; }
    else if (edge === 'bottom') { x = r.left + r.width / 2 - mw / 2; y = r.top - gap - mh; o = `50% calc(100% + ${gap}px)`; }
    else { x = r.right + gap; y = r.top + r.height / 2 - mh / 2; o = `-${gap}px 50%`; }
    m.style.left = clamp(x, 8, Math.max(8, innerWidth - mw - 8)) + 'px';
    m.style.top = clamp(y, 8, Math.max(8, innerHeight - mh - 8)) + 'px';
    m.style.transformOrigin = o;
  }
  function placePreview() { besidePanel(preview, side.getBoundingClientRect(), side.dataset.edge, 12); }
  function nearestEdge(x, y) {
    const d = { left: x, right: innerWidth - x, top: y, bottom: innerHeight - y };
    return EDGES.reduce((a, b) => (d[b] < d[a] ? b : a));
  }
  function snapPanels(changedEl) {
    for (const p of panels) p.el.classList.add('docked-snap');
    layoutPanels();
    clearTimeout(snapPanels.t);
    snapPanels.t = setTimeout(() => panels.forEach((p) => p.el.classList.remove('docked-snap')), 380);
    if (changedEl) changedEl.classList.remove('docked-drag');
  }
  const CONTROLS = 'button, input, .vslider, .swatch, [role="slider"], [role="radio"]';
  for (const p of panels) {
    const el = p.el;
    el.addEventListener('pointerdown', (e) => {
      if ((e.button !== 0 && e.pointerType === 'mouse') || e.target.closest(CONTROLS) || panelDrag) return;
      e.preventDefault();
      closePopovers();
      el.setPointerCapture(e.pointerId);
      const r = el.getBoundingClientRect();
      panelDrag = { p, id: e.pointerId, ox: e.clientX - r.left, oy: e.clientY - r.top, x0: e.clientX, y0: e.clientY, moved: false };
    });
    el.addEventListener('pointermove', (e) => {
      const d = panelDrag;
      if (!d || d.p !== p || e.pointerId !== d.id) return;
      if (!d.moved && hyp(e.clientX - d.x0, e.clientY - d.y0) < 4) return;
      if (!d.moved) { d.moved = true; el.classList.remove('docked-snap'); el.classList.add('docked-drag'); }
      // Turn upright or flat as it nears an edge of the other kind, keeping the same spot along it under the pointer.
      const edge = nearestEdge(e.clientX, e.clientY), wasUp = el.classList.contains('vert');
      if (upright(edge) !== wasUp) {
        const t = wasUp ? d.oy / el.offsetHeight : d.ox / el.offsetWidth;
        orient(p, edge);
        el.style.maxWidth = el.style.maxHeight = '';
        if (wasUp) { d.ox = t * el.offsetWidth; d.oy = el.offsetHeight / 2; } else { d.oy = t * el.offsetHeight; d.ox = el.offsetWidth / 2; }
      }
      const w = el.offsetWidth, h = el.offsetHeight;
      el.style.left = clamp(e.clientX - d.ox, 4 - w / 2, innerWidth - w / 2 - 4) + 'px';
      el.style.top = clamp(e.clientY - d.oy, 4 - h / 2, innerHeight - h / 2 - 4) + 'px';
    });
    const end = (e) => {
      const d = panelDrag;
      if (!d || d.p !== p || e.pointerId !== d.id) return;
      panelDrag = null;
      if (!d.moved) return;
      if (e.type !== 'pointercancel') { settings[p.key] = nearestEdge(e.clientX, e.clientY); saveSettings(); }
      snapPanels(el);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  addEventListener('resize', () => { layoutPanels(); fitSelBar(); });
  /* The selection bar sits between the top bars: where its buttons with their names would run
     into them, it shows only their icons (the names are in their tooltips). */
  function fitSelBar() {
    const bar = $('#sel-bar');
    if (!bar.classList.contains('on')) return;
    bar.classList.remove('compact');
    const r = bar.getBoundingClientRect(), hit = (el) => { const q = el.getBoundingClientRect(); return q.width && r.left < q.right + 8 && r.right > q.left - 8 && r.top < q.bottom && r.bottom > q.top; };
    if (hit($('#bar-file')) || hit($('#bar-view')) || (!$('#bar-nav').hidden && hit($('#bar-nav')))) bar.classList.add('compact');
  }
  // Relaid when a panel or a top bar changes size (the sheet's lock button coming or going, a live badge, a title edited).
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (!panelDrag) layoutPanels(); }); [...panels.map((p) => p.el), $('#bar-file'), $('#bar-view')].forEach((el) => ro.observe(el)); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => layoutPanels());
  layoutPanels();

  function applyTheme() {
    const t = resolvedTheme();
    root.dataset.theme = t;
    applyCanvas();
  }
  /* The canvas colour follows the theme unless the user picked light, dark or a custom colour. */
  function applyCanvas() {
    const mode = settings.canvas, st = root.style;
    const vars = ['--canvas', '--grid', '--grid-line', '--on-canvas'];
    if (mode === 'theme') vars.forEach((v) => st.removeProperty(v));
    else {
      const c = mode === 'light' ? '#ffffff' : mode === 'dark' ? '#1c1c1e' : settings.canvasCustom;
      const on = isDark(c) ? '255, 255, 255' : '0, 0, 0';
      st.setProperty('--canvas', c);
      st.setProperty('--grid', `rgba(${on}, 0.16)`);
      st.setProperty('--grid-line', `rgba(${on}, 0.06)`);
      st.setProperty('--on-canvas', `rgba(${on}, 0.55)`);
    }
    const c = canvasColor(), dark = isDark(c);
    $('meta[name="theme-color"]').content = c;
    // Don't leave the pen on the one colour that is invisible against the new canvas.
    const hidden = dark ? '#111111' : '#ffffff', seen = dark ? '#ffffff' : '#111111';
    if (tools.text.color === hidden) tools.text.color = seen;
    if (tools.pen.color === hidden) { tools.pen.color = seen; store.set('wb.tools', tools); refreshTools(); }
    $('#canvas-color').style.setProperty('--c', settings.canvasCustom);
    if (canvasDark !== null && canvasDark !== dark) swapInk(dark);
    canvasDark = dark;
  }
  /* The board turned from light to dark (or back): black ink would vanish on the dark board (and
     white ink on the light one), so it changes over: black (and near-black) lines, texts and fills
     become white, and white ones black. Coloured ink stays as it is. On the board shown it is one
     undo step; the boards inside items change with it. */
  let canvasDark = null;
  const lum = (hex) => { const n = parseInt(String(hex).slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
  const sat = (hex) => { const n = parseInt(String(hex).slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (Math.max(r, g, b) - Math.min(r, g, b)) / 255; };
  function swapped(c, dark) {
    if (typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c) || sat(c) > 0.12) return null;
    if (dark && lum(c) < 0.16) return '#ffffff';
    if (!dark && lum(c) > 0.9) return '#111111';
    return null;
  }
  const inkObject = (s) => (s.tool === 'pen' && !s.hl) || s.tool === 'text' || s.tool === 'fill';
  function swapInk(dark) {
    if (WB.live.on()) return;                  // (on a live board the others keep their own board colour: the ink stays)
    if (live) endStroke(true);
    if (edit) commitText();
    const list = [];
    for (const s of doc.strokes) {
      if (!inkObject(s) || WB.live.heldByOther(s)) continue;
      const to = swapped(s.color, dark);
      if (!to) continue;
      list.push({ type: 'edit', s, before: { color: s.color }, after: { color: to } });
      retext(s, { color: to });
    }
    // The boards inside items, and the ones above this one when an item is open: changed in place.
    let deep = 0;
    const walk = (strokes) => { for (const s of strokes) {
      if (inkObject(s)) { const to = swapped(s.color, dark); if (to) { s.color = to; deep++; } }
      if (s.hier && s.hier.doc) walk(s.hier.doc.strokes);
    } };
    for (const s of doc.strokes) if (s.hier && s.hier.doc) walk(s.hier.doc.strokes);
    for (const lv of nav) walk(lv.strokes);
    if (list.length) record({ type: 'batch', list });
    else if (deep) changed();
    if (list.length || deep) { invalidate(); toast(tr(dark ? 'tInkLight' : 'tInkDark'), list.length ? tr('undo') : null, list.length ? undo : null); }
  }
  function isDark(hex) {
    const n = parseInt(hex.slice(1), 16);
    return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 < 0.45;
  }
  darkMq.addEventListener('change', applyTheme);

  let syncBg, syncFormat;
  function syncExport() {
    // LaTeX is for a sheet (the one shown): each page becomes a page of the document.
    $('#fmt-latex').hidden = !doc.pages.length;
    if (exp.format === 'latex' && !doc.pages.length) { exp.format = 'png'; if (syncFormat) syncFormat(); }
    const F = FORMATS[exp.format], tex = !!F.latex;
    $('#format-note').textContent = tr(F.note);
    $('#latex-block').hidden = !tex;
    $('#latex-note').textContent = tr(exp.latexOut === 'tex' ? 'latexNoteTex' : 'latexNotePdf');
    $$('#export .bg-part').forEach((el) => { el.hidden = tex; });
    $('#scale-block').hidden = !!F.vector;
    const none = $('[data-seg="bg"] [data-value="none"]');
    none.disabled = !!F.opaque;
    if (F.opaque && exp.bg === 'none') { exp.bg = 'board'; syncBg(); }
    $('#exp-halo-block').hidden = tex || exp.bg !== 'none';
    $('#exp-halo').setAttribute('aria-checked', String(exp.halo));
    // The pattern switch only means something when the canvas has one.
    $('#exp-pattern-block').hidden = settings.grid === 'none';
    $('#exp-pattern').setAttribute('aria-checked', String(exp.pattern));
    // Hierarchical sheets: a picture shows only the top board (say so); a PDF can take them all, in an order of your choosing.
    const hh = hasHier(), pdf = exp.format === 'pdf';
    $('#exp-hier-warn').hidden = !hh || pdf || tex;
    $('#exp-hier-block').hidden = !hh || !pdf;
    if (tex) $('#exp-pattern-block').hidden = true;
    $('#exp-hier').setAttribute('aria-checked', String(exp.hier));
    $('#exp-order').hidden = !exp.hier;
    if (hh && pdf && exp.hier) buildOrderList();
  }

  function initUI() {
    const sw = $('#swatches');
    for (const c of PALETTE) {
      const b = document.createElement('button');
      b.className = 'swatch'; b.dataset.color = c; b.style.setProperty('--c', c);
      b.setAttribute('role', 'radio'); b.setAttribute('aria-label', c);
      dragToFill(b, () => b.dataset.color);
      b.addEventListener('click', () => setColor(b.dataset.color));
      sw.appendChild(b);
    }
    // The rainbow swatch opens the colour picker; like the others it can also be dragged out to fill.
    const customBtn = $('#btn-custom');
    dragToFill(customBtn, () => (palette().includes(curColor()) ? tools.custom : curColor()));
    customBtn.addEventListener('click', () => {
      // Like any swatch, a tap picks its colour; a tap on it while it is already picked opens the mixer.
      if (palette().includes(curColor()) && !WB.picker.isOpen) return setColor(tools.custom);
      WB.picker.toggle({ anchor: customBtn, color: palette().includes(curColor()) ? tools.custom : curColor(),
        onChange: (c) => { tools.custom = c; setColor(c); } });
    });
    $$('.tool').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
    $('#sel-delete').addEventListener('click', deleteSelection);
    initText();
    WB.picker.snapshot = () => {              // what the pipette samples: the board exactly as shown
      const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), bg = canvasColor();
      c.width = canvas.width; c.height = canvas.height;
      g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(canvas, 0, 0);
      return { canvas: c, dpr, background: bg };
    };

    vslider($('#sl-size'), 'size', sizeT, setSizeT);
    vslider($('#sl-opacity'), 'opacity', () => (brush().opacity - 0.05) / 0.95, (t) => { brush().opacity = Math.round((0.05 + 0.95 * t) * 100) / 100; });

    seg('theme', () => settings.theme, (v) => { settings.theme = v; saveSettings(); applyTheme(); });
    const cc = $('#canvas-color'), ccRow = $('#canvas-custom');
    ccRow.hidden = settings.canvas !== 'custom';
    const mixCanvas = (toggle) => WB.picker[toggle ? 'toggle' : 'open']({ anchor: cc, color: settings.canvasCustom,
      onChange: (c) => { settings.canvasCustom = c; saveSettings(); applyCanvas(); } });
    seg('canvas', () => settings.canvas, (v) => {
      settings.canvas = v; saveSettings(); applyCanvas();
      ccRow.hidden = v !== 'custom';
      if (v === 'custom') mixCanvas(false); else WB.picker.close();   // go straight to the colour mixer
    });
    cc.addEventListener('click', () => mixCanvas(true));
    $('.sheet', $('#settings')).addEventListener('scroll', () => { WB.picker.close(); closePopovers(); }, { passive: true });

    const ld = $('#select-delay');
    ld.value = settings.selectDelay;
    ld.addEventListener('change', () => {
      const v = clamp(Math.round((+ld.value || 1) * 10) / 10, 0.2, 10);
      settings.selectDelay = v; ld.value = v; saveSettings();
    });
    const xd = $('#scratch-delay');
    xd.value = settings.scratchDelay;
    xd.addEventListener('change', () => {
      const v = clamp(Math.round((+xd.value || 0.5) * 10) / 10, 0.1, 10);
      settings.scratchDelay = v; xd.value = v; saveSettings();
    });
    const sd = $('#snap-delay');
    sd.value = settings.snapDelay;
    sd.addEventListener('change', () => {
      const v = clamp(Math.round((+sd.value || 1) * 10) / 10, 0.2, 10);
      settings.snapDelay = v; sd.value = v; saveSettings();
    });
    seg('grid', () => settings.grid, (v) => { settings.grid = v; saveSettings(); board.dataset.grid = v; });
    seg('orient', () => settings.sheetOrient || 'portrait', (v) => { settings.sheetOrient = v; saveSettings(); buildSheets(); });
    buildSheets();
    syncFormat = seg('format', () => exp.format, (v) => { exp.format = v; syncExport(); });
    seg('latexOut', () => exp.latexOut, (v) => { exp.latexOut = v; syncExport(); });
    seg('scale', () => exp.scale, (v) => { exp.scale = v; });
    syncBg = seg('bg', () => exp.bg, (v) => { exp.bg = v; syncExport(); });
    $('#exp-halo').addEventListener('click', () => { exp.halo = !exp.halo; syncExport(); });
    $('#exp-pattern').addEventListener('click', () => { exp.pattern = !exp.pattern; syncExport(); });
    $('#exp-hier').addEventListener('click', () => { exp.hier = !exp.hier; syncExport(); });
    initOrderList();
    syncExport();

    /* Stroke smoothing: a filled squircle bar (the same slider look as Circuit Lab's). Drag or tap
       along it, arrows step it. The fill glides freely; the stored value lands on steps of 5. */
    const sm = $('#smoothing'), smOut = $('#smoothing-out');
    let smT = null, smId = null;                       // the free position while dragging
    smSync = () => {
      const t = smT ?? settings.smoothing / 100;
      sm.style.setProperty('--t', t.toFixed(4));
      sm.setAttribute('aria-valuenow', String(settings.smoothing));
      smOut.textContent = settings.smoothing > 0 ? settings.smoothing + '%' : tr('off');
    };
    const smSet = (t) => { smT = clamp(t, 0, 1); settings.smoothing = Math.round(smT * 20) * 5; smSync(); };
    const smAt = (e) => { const r = sm.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
    sm.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault(); e.stopPropagation();
      sm.setPointerCapture(e.pointerId); smId = e.pointerId;
      sm.classList.add('active'); smSet(smAt(e));
    });
    sm.addEventListener('pointermove', (e) => { if (e.pointerId === smId) smSet(smAt(e)); });
    const smUp = (e) => { if (e.pointerId !== smId) return; smId = null; smT = null; sm.classList.remove('active'); smSync(); saveSettings(); };
    sm.addEventListener('pointerup', smUp);
    sm.addEventListener('pointercancel', smUp);
    sm.addEventListener('keydown', (e) => {
      const d = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 }[e.key];
      if (!d) return;
      e.preventDefault(); e.stopPropagation();
      settings.smoothing = clamp(settings.smoothing + d, 0, 100); smSync(); saveSettings();
    });
    smSync();

    initLang();

    // A setting that only matters while a switch is on (data-needs) is greyed out and locked while it is off.
    const syncNeeds = () => $$('[data-needs]').forEach((r) => {
      const on = !!settings[r.dataset.needs];
      r.classList.toggle('off', !on);
      r.querySelectorAll('input, button').forEach((i) => { i.disabled = !on; });
    });
    $$('[data-switch]').forEach((b) => {
      const k = b.dataset.switch;
      b.setAttribute('aria-checked', String(!!settings[k]));
      b.addEventListener('click', () => {
        settings[k] = !settings[k]; b.setAttribute('aria-checked', String(settings[k])); saveSettings(); syncNeeds();
      });
    });
    syncNeeds();

    board.dataset.grid = settings.grid;
    applyTheme(); refreshTools(); applyLang();
  }

  /* ---- Graphs --------------------------------------------------------------
     A graph (js/plot.js) is selected, moved, resized and turned like a picture. Double-clicking or
     double-tapping it (or "Explore" in its bar) opens it for exploring: then dragging inside it
     moves its view, two fingers pinch-zoom it, and the wheel zooms it, whatever tool is chosen.
     A press outside it, or Escape, closes it again. View changes are saved with the board but are
     not undo steps (like scrolling the board itself). */
  const plotBar = $('#plot-bar');
  let plotPanelFor = null, plotPanelBefore = null;
  const plotLocal = (s, cx, cy) => WB.toLocal(s, (cx - view.x) / view.zoom, (cy - view.y) / view.zoom);
  /* A screen-space movement as a movement in the graph's own (turned) frame, in world units. */
  function plotVec(s, dx, dy) {
    const c = Math.cos(s.rot || 0), n = Math.sin(s.rot || 0), z = view.zoom;
    return { x: (dx * c + dy * n) / z, y: (-dx * n + dy * c) / z };
  }
  function inPlot(s, cx, cy) { const L = plotLocal(s, cx, cy); return Math.abs(L.x) <= s.w / 2 && Math.abs(L.y) <= s.h / 2; }
  function plotUnder(cx, cy) {
    for (let i = doc.strokes.length - 1; i >= 0; i--) { const o = doc.strokes[i]; if (o.tool === 'plot' && inPlot(o, cx, cy)) return o; }
    return null;
  }
  function enterPlot(s) { plotActive = s; textDown = null; mode = null; WB.live.view(s); refreshPlotBar(); requestFrame(); }
  function exitPlot() { if (!plotActive) return; plotActive = null; plotDrag = null; if (mode === 'plot') mode = null; WB.live.view(null); refreshPlotBar(); requestFrame(); }
  function plotViewChanged() { invalidate(); unsaved = true; updateChrome(); autosave(); }
  function drawPlotActive() {
    const s = plotActive, z = view.zoom, accent = getComputedStyle(root).getPropertyValue('--accent').trim() || '#007aff';
    if (!doc.strokes.includes(s)) return;
    worldTransform(ctx);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.translate(s.x + s.w / 2, s.y + s.h / 2); if (s.rot) ctx.rotate(s.rot);
    ctx.strokeStyle = accent; ctx.lineWidth = 3 / z;
    ctx.beginPath();
    WB.squircle(ctx, -s.w / 2 - 2 / z, -s.h / 2 - 2 / z, s.w + 4 / z, s.h + 4 / z, Math.min(12, s.w / 12, s.h / 12) + 2 / z);
    ctx.stroke();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  /* Pointers dragging inside the graph: one moves its view, two (or more) also zoom it about their middle. */
  function plotGrip() {
    let x = 0, y = 0, n = 0;
    for (const p of plotDrag.pts.values()) { x += p.x; y += p.y; n++; }
    x /= n; y /= n;
    let d = 0;
    for (const p of plotDrag.pts.values()) d += hyp(p.x - x, p.y - y);
    return { x, y, d: n > 1 ? d / n : 0 };
  }
  function beginPlotDrag(e) {
    if (!plotDrag || mode !== 'plot') plotDrag = { pts: new Map(), start: { x: e.clientX, y: e.clientY }, far: 0, many: false };
    else plotDrag.many = true;
    plotDrag.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    plotDrag.grip = plotGrip();
    if (tools.tool === 'laser' && plotDrag.pts.size === 1) laserAt(e.clientX, e.clientY);
    mode = 'plot'; tap = null;
    canvas.classList.add('panning');
  }
  function movePlotDrag(e) {
    const p = plotDrag && plotDrag.pts.get(e.pointerId), s = plotActive;
    if (!p || !s) return;
    p.x = e.clientX; p.y = e.clientY;
    if (tools.tool === 'laser' && plotDrag.pts.size === 1) laserAt(e.clientX, e.clientY);
    plotDrag.far = Math.max(plotDrag.far, hyp(p.x - plotDrag.start.x, p.y - plotDrag.start.y));
    if (plotDrag.far < 4 && !plotDrag.many) return;      // not moving yet: may still be a tap on a point
    const g0 = plotDrag.grip, g1 = plotGrip(), d = plotVec(s, g1.x - g0.x, g1.y - g0.y);
    WB.plotPan(s, d.x, d.y);
    if (g0.d > 0 && g1.d > 0) { const L = plotLocal(s, g1.x, g1.y); WB.plotZoom(s, g0.d / g1.d, L.x, L.y); }
    plotDrag.grip = g1;
    plotViewChanged();
  }
  function endPlotDrag(e) {
    if (!plotDrag) { mode = null; return; }
    plotDrag.pts.delete(e.pointerId);
    if (plotDrag.pts.size) { plotDrag.grip = plotGrip(); return; }
    const d = plotDrag;
    plotDrag = null; mode = null;
    canvas.classList.remove('panning');
    if (tools.tool === 'laser' && e.pointerType === 'touch') laserOff();
    if (!d.many && d.far < 6) plotPointTap(d.start.x, d.start.y);   // a tap, not a drag: on a special point, show its coordinates
  }
  /* A tap at a screen point on a graph's special point shows or hides its coordinates. True if it was on one. */
  function plotPointTap(cx, cy) {
    for (let i = doc.strokes.length - 1; i >= 0; i--) {
      const o = doc.strokes[i];
      if (o.tool !== 'plot' || !inPlot(o, cx, cy)) continue;
      const L = plotLocal(o, cx, cy), q = WB.plotPointAt(o, L.x, L.y, 12 / view.zoom);
      if (!q) return false;
      WB.plotTogglePin(o, q); invalidate();
      return true;
    }
    return false;
  }

  /* The graph the bar is for: the one being explored, or a graph selected on its own. */
  function barPlot() {
    if (plotActive && doc.strokes.includes(plotActive)) return plotActive;
    const it = selItems();
    return it.length === 1 && it[0].tool === 'plot' && tools.tool === 'select' ? it[0] : null;
  }
  function hidePlotBar() { plotBar.classList.remove('on'); }
  function refreshPlotBar() {
    const s = barPlot(), on = !!s && !xf && !(selDrag && selDrag.moved);
    plotBar.classList.toggle('on', on);
    if (plotPanelFor && plotPanelFor !== s) closePlotPanel();
    if (!on) return;
    $('#pb-explore').setAttribute('aria-pressed', String(plotActive === s));
    placePlotBar();
  }
  function placePlotBar() {
    if (!plotBar.classList.contains('on')) return;
    const s = barPlot();
    if (!s) return hidePlotBar();
    const q = WB.corners(s), z = view.zoom;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i += 2) { const x = q[i] * z + view.x, y = q[i + 1] * z + view.y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = plotBar.offsetWidth, h = plotBar.offsetHeight;
    let y = y1 + 16;
    if (y + h > H - 96) y = y0 - (selection.has(s) ? ROT_GAP + 22 : 12) - h;
    if (y < 8) y = Math.min(H - h - 96, Math.max(8, y0 + 12));     // a graph filling the screen: the bar rests inside it
    plotBar.style.transform = `translate(${clamp((x0 + x1) / 2 - w / 2, 8, Math.max(8, W - w - 8))}px, ${clamp(y, 8, Math.max(8, H - h - 8))}px)`;
  }
  /* Editing the functions: one per line, drawn as they are typed; closing it is one undo step. */
  const fnsOf = (s) => s.fns.map((f) => ({ src: f.src, color: f.color }));
  function openPlotPanel(s) {
    if (!WB.live.hold([s], true)) return toast(tr('tLiveBusy'));   // on a live board: one person edits a graph's functions at a time
    plotPanelFor = s; plotPanelBefore = fnsOf(s);
    const t = $('#pb-fns');
    t.value = s.fns.map((f) => f.src).join('\n');
    t.rows = Math.min(8, Math.max(3, s.fns.length + 1));
    $('#pb-panel').hidden = false; $('#pb-edit').setAttribute('aria-expanded', 'true');
    placePlotBar();
    t.focus({ preventScroll: true });
  }
  function closePlotPanel() {
    const s = plotPanelFor;
    if (!s) return;
    plotPanelFor = null;
    $('#pb-panel').hidden = true; $('#pb-edit').setAttribute('aria-expanded', 'false');
    if (document.activeElement === $('#pb-fns')) $('#pb-fns').blur();
    const after = fnsOf(s);
    if (JSON.stringify(after) !== JSON.stringify(plotPanelBefore) && doc.strokes.includes(s)) record({ type: 'edit', s, before: { fns: plotPanelBefore }, after: { fns: after } });
    WB.live.release();
    placePlotBar();
  }
  function initPlotBar() {
    plotBar.addEventListener('pointerdown', (e) => { if (e.target.id !== 'pb-fns') e.preventDefault(); });
    const zoomBy = (k) => { const s = barPlot(); if (s) { WB.plotZoom(s, k); plotViewChanged(); } };
    $('#pb-in').addEventListener('click', () => zoomBy(1 / 1.5));
    $('#pb-out').addEventListener('click', () => zoomBy(1.5));
    $('#pb-home').addEventListener('click', () => { const s = barPlot(); if (s) { s.cx = 0; s.cy = 0; s.span = WB.PLOT_SPAN; plotViewChanged(); } });
    $('#pb-explore').addEventListener('click', () => { const s = barPlot(); if (!s) return; if (plotActive === s) exitPlot(); else enterPlot(s); });
    $('#pb-edit').addEventListener('click', () => { const s = barPlot(); if (!s) return; if (plotPanelFor) closePlotPanel(); else openPlotPanel(s); });
    $('#pb-fns').addEventListener('input', () => {
      const s = plotPanelFor;
      if (!s) return;
      const old = s.fns, lines = $('#pb-fns').value.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 12);
      s.fns = lines.map((src, i) => ({ src, color: (old[i] && old[i].color) || WB.PLOT_COLORS[i % WB.PLOT_COLORS.length] }));
      WB.live.editHeld();
      invalidate();
    });
  }

  /* ---- AI actions ------------------------------------------------------------
     The AI button on the selection bar: tidy handwriting into typed text with typeset maths, solve
     a written problem showing the working, or turn a written function into a graph. The model only
     reads (js/ai.js); answers are checked and graphs drawn on the device. Each result is one undo step. */
  const aiBtn = $('#sel-ai'), aiMenu = $('#ai-menu');
  let aiJob = null;
  function openAiSettings() {
    openSheet('#settings');
    setTimeout(() => { $('#ai-title').scrollIntoView({ block: 'start', behavior: reduceMotion.matches ? 'auto' : 'smooth' }); if (!WB.ai.key() && WB.ai.get().provider !== 'custom') $('#ai-key').focus({ preventScroll: true }); }, 60);
  }
  function aiError(e) {
    if (e.status === 401 || e.status === 403) return tr('tAiKeyBad');
    if (e.status === 429) return tr('tAiQuota');
    if (e instanceof TypeError) return tr('tAiNetwork');       // offline, blocked, or the server refused the browser (CORS)
    return tr('tAiFailed', { e: String(e.message || e).slice(0, 180) });
  }
  /* Where the handwriting is, how big it is written and in what colour. */
  function inkInfo(items) {
    const b = WB.contentBounds(items) || { x: 0, y: 0, w: 0, h: 0 }, hs = [], colors = new Map();
    for (const s of items) {
      if (s.tool === 'pen' && !s.hl) {
        const q = WB.boundsOf(s), h = q.y1 - q.y0 - s.width;
        if (h > 0) hs.push(h);
        colors.set(s.color, (colors.get(s.color) || 0) + s.points.length);
      } else if (s.tool === 'text') { hs.push(s.size * 0.72); colors.set(s.color, (colors.get(s.color) || 0) + 50 * s.text.length); }
    }
    hs.sort((a, c) => a - c);
    const med = hs.length ? hs[hs.length >> 1] : 24 / view.zoom;
    const size = clamp(med * 1.35, 10 / view.zoom, Math.max(10 / view.zoom, b.h || med * 1.35));
    let color = tools.text.color, best = -1;
    for (const [c, n] of colors) if (n > best) { best = n; color = c; }
    return { b, size, color };
  }
  /* Take items off the board and put others on, as one undo step. */
  function swapIn(items, adds) {
    const removed = items.map((s) => ({ i: doc.strokes.indexOf(s), s })).filter((it) => it.i >= 0).sort((a, b) => a.i - b.i);
    for (let k = removed.length - 1; k >= 0; k--) doc.strokes.splice(removed[k].i, 1);
    for (const a of adds) doc.strokes.push(a);
    const list = (removed.length ? [{ type: 'remove', items: removed }] : []).concat(adds.map((a) => ({ type: 'add', stroke: a })));
    record({ type: 'batch', list });
    selection.clear(); for (const a of adds) selection.add(a);
    if (adds.length) setTool('select');
    selectionChanged(); invalidate();
  }
  function makePlot(items, srcs) {
    const { b } = inkInfo(items), z = view.zoom;
    const w = Math.max(b.w * 1.15, 380 / z), h = Math.round(w * 0.68 * 100) / 100;
    const s = { tool: 'plot', x: b.x, y: b.y, w, h, rot: 0, opacity: 1, width: 0, cx: 0, cy: 0, span: WB.PLOT_SPAN,
      fns: srcs.map((src, i) => ({ src, color: WB.PLOT_COLORS[i % WB.PLOT_COLORS.length] })) };
    swapIn(items, [s]);
    toast(tr('tAiPlotted'), tr('undo'), undo, 6000);
  }
  async function aiAction(task) {
    closePopovers();
    if (task === 'settings') return openAiSettings();
    if (aiJob) return;
    const items = selItems().sort((a, b) => doc.strokes.indexOf(a) - doc.strokes.indexOf(b));
    if (!items.length) return toast(tr('tAiNothing'));
    // Typed functions need no AI: a graph straight away.
    if (task === 'plot' && items.every((s) => s.tool === 'text')) {
      const srcs = items.flatMap((s) => s.text.split('\n')).map((l) => WB.mx.plainOf(l).trim()).filter((l) => l && !WB.mx.plotFn(l).error);
      if (srcs.length) return makePlot(items, srcs);
    }
    if (!WB.ai.ready()) return toast(tr('tAiNoKey'), tr('aiSettingsMenu'), openAiSettings, 6000);
    const png = WB.ai.picture(items);
    if (!png) return toast(tr('tAiNothing'));
    const ctrl = new AbortController();
    aiJob = ctrl; aiBtn.classList.add('busy');
    toast(tr('tAiReading'), tr('cancel'), () => ctrl.abort(), 180000);
    let res;
    try { res = await WB.ai.run(task, png, ctrl.signal); }
    catch (e) {
      if (e.name === 'AbortError') $('#toast').classList.remove('on');
      else { console.error('AI', task, e); toast(aiError(e), null, null, 8000); }
      return;
    } finally { aiJob = null; aiBtn.classList.remove('busy'); }
    const still = items.filter((s) => doc.strokes.includes(s));      // the board may have changed while waiting
    const { b, size, color } = inkInfo(still.length ? still : items);
    if (task === 'tidy') {
      const lines = (Array.isArray(res.lines) ? res.lines : []).map((l) => String(l).replace(/\s+$/, '')).filter((l) => l.trim());
      if (!lines.length) return toast(tr('tAiEmpty'));
      const t = { tool: 'text', x: b.x, y: b.y, text: lines.join('\n').slice(0, 20000), font: tools.text.font, size, color, opacity: 1, width: 0, math: true };
      swapIn(still, [t]);
      return toast(tr('tAiTidied'), tr('undo'), undo, 6000);
    }
    if (task === 'solve') {
      const steps = (Array.isArray(res.steps) ? res.steps : []).map((l) => String(l).trim()).filter(Boolean).slice(0, 20);
      const answer = res.answer ? String(res.answer).trim() : '';
      const flat = (l) => l.replace(/\s|\\[,;:!]/g, '');
      const lines = steps.map((l) => '$' + l + '$');
      if (answer && (!steps.length || flat(steps[steps.length - 1]) !== flat(answer))) lines.push('$' + answer + '$');
      if (!lines.length) return toast(tr('tAiEmpty'));
      // The model wrote the working; whether its answer is right is checked here, by putting it back into the problem.
      const sols = Array.isArray(res.solutions) ? res.solutions.filter((v) => v && typeof v === 'object') : [];
      const verdicts = res.plain && sols.length ? sols.map((v) => WB.mx.check(res.plain, v)) : [];
      const verdict = verdicts.includes(false) ? false : verdicts.length && verdicts.every((v) => v === true) ? true : null;
      if (verdict === true) lines[lines.length - 1] += '  ✓';
      if (verdict === false) lines.push('⚠ ' + tr('aiCheckFail'));
      const t = { tool: 'text', x: b.x, y: b.y + b.h + size * 0.5, text: lines.join('\n').slice(0, 20000), font: 'hand', size, color, opacity: 1, width: 0, math: true };
      swapIn([], [t]);
      return toast(tr(verdict === true ? 'tAiChecked' : verdict === false ? 'tAiCheckFailed' : 'tAiSolved'), tr('undo'), undo, verdict === false ? 9000 : 6000);
    }
    if (task === 'plot') {
      const srcs = (Array.isArray(res.functions) ? res.functions : []).filter((f) => f && f.plain)
        .map((f) => (f.name ? String(f.name).trim() + ' = ' : 'y = ') + String(f.plain).trim()).filter((src) => !WB.mx.plotFn(src).error).slice(0, 12);
      if (!srcs.length) return toast(tr('tAiNoFn'));
      return makePlot(still, srcs);
    }
  }

  /* The models a provider offers this key, as the app's own menu under the model field: everything
     when opened from "Show available" (the current one ticked), narrowed down while typing. */
  const models = {};          // provider -> model ids, fetched once per visit
  const modelList = () => models[WB.ai.get().provider];
  let modelMenuAt = 0;        // where the model field was when its list opened
  function openModelMenu(filter) {
    const menu = $('#ai-model-menu'), input = $('#ai-model'), list = modelList() || [], cur = input.value.trim();
    const q = (filter || '').toLowerCase(), shown = q && !list.includes(filter) ? list.filter((m) => m.toLowerCase().includes(q)) : list;
    menu.textContent = '';
    for (const m of shown) {
      const b = document.createElement('button');
      b.className = 'mi'; b.dataset.model = m; b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', String(m === cur));
      const t = document.createElement('span'); t.textContent = m; b.appendChild(t);
      menu.appendChild(b);
    }
    if (!shown.length) return closeModelMenu();
    const r = input.getBoundingClientRect();
    modelMenuAt = r.top;
    menu.style.minWidth = menu.style.width = r.width + 'px';
    menu.style.left = clamp(r.left, 8, Math.max(8, W - r.width - 8)) + 'px';
    const below = H - r.bottom - 16, above = r.top - 16;
    const room = below >= 180 || below >= above ? below : above;
    menu.style.maxHeight = Math.max(120, Math.min(320, room)) + 'px';
    menu.classList.add('open');
    const h = menu.offsetHeight;
    menu.style.top = (room === below ? r.bottom + 6 : r.top - 6 - h) + 'px';
    input.setAttribute('aria-expanded', 'true');
    const sel = $('.mi[aria-selected="true"]', menu);
    if (sel) sel.scrollIntoView({ block: 'nearest' });
  }
  function closeModelMenu() {
    const menu = $('#ai-model-menu');
    if (!menu || !menu.classList.contains('open')) return;
    menu.classList.remove('open');
    $('#ai-model').setAttribute('aria-expanded', 'false');
  }

  /* Settings → AI: provider, key, model (and the server for an OpenAI-compatible one). */
  function initAi() {
    const ai = WB.ai;
    aiMenu.addEventListener('click', (e) => { const b = e.target.closest('[data-ai]'); if (b) aiAction(b.dataset.ai); });
    aiBtn.addEventListener('click', () => {       // after the popover toggle (POPS): place the menu under the button
      const r = aiBtn.getBoundingClientRect(), w = aiMenu.offsetWidth || 220;
      aiMenu.style.left = clamp(r.left + r.width / 2 - w / 2, 8, Math.max(8, W - w - 8)) + 'px';
      aiMenu.style.top = r.bottom + 10 + 'px';
    });
    const sync = () => {
      const c = ai.get(), p = c.provider, P = ai.PROVIDERS[p];
      $$('#ai-provider [role="radio"]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.value === p)));
      $('#ai-key').value = c.keys[p] || '';
      $('#ai-model').value = c.models[p] || '';
      $('#ai-model').placeholder = P.model || 'model name';
      $('#ai-base-row').hidden = p !== 'custom';
      $('#ai-base').value = c.baseUrl;
      const link = $('#ai-key-link');
      if (P.keyUrl) link.href = P.keyUrl; else link.removeAttribute('href');
      closeModelMenu();
    };
    $('#ai-provider').addEventListener('click', (e) => { const b = e.target.closest('[data-value]'); if (b) { ai.set({ provider: b.dataset.value }); sync(); } });
    $('#ai-key').addEventListener('input', (e) => ai.setKey(ai.get().provider, e.target.value.trim()));
    $('#ai-model').addEventListener('input', (e) => { ai.setModel(ai.get().provider, e.target.value.trim()); if (modelList()) openModelMenu(e.target.value.trim()); });
    $('#ai-model').addEventListener('focus', () => { if (modelList()) openModelMenu(); });
    $('#ai-model').addEventListener('keydown', (e) => {
      const menu = $('#ai-model-menu');
      if (e.key === 'ArrowDown' && menu.classList.contains('open')) { e.preventDefault(); const b = $('.mi', menu); if (b) b.focus(); }
      else if (e.key === 'Escape' && menu.classList.contains('open')) { e.stopPropagation(); closeModelMenu(); }
    });
    $('#ai-model-menu').addEventListener('keydown', (e) => {
      const items = $$('#ai-model-menu .mi'), i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const j = i + (e.key === 'ArrowDown' ? 1 : -1); if (j < 0) $('#ai-model').focus(); else if (items[j]) items[j].focus(); }
      else if (e.key === 'Escape') { e.stopPropagation(); closeModelMenu(); $('#ai-model').focus(); }
    });
    $('#ai-model-menu').addEventListener('click', (e) => {
      const b = e.target.closest('[data-model]');
      if (!b) return;
      $('#ai-model').value = b.dataset.model; ai.setModel(ai.get().provider, b.dataset.model);
      closeModelMenu();
    });
    // Scrolling the settings moves the field away from its list: close it (unless the field did not actually move).
    $('#settings .sheet').addEventListener('scroll', () => { if (Math.abs($('#ai-model').getBoundingClientRect().top - modelMenuAt) > 2) closeModelMenu(); }, { passive: true });
    $('#ai-base').addEventListener('input', (e) => ai.set({ baseUrl: e.target.value.trim() }));
    $('#ai-list').addEventListener('click', async () => {
      if ($('#ai-model-menu').classList.contains('open')) return closeModelMenu();
      if (modelList()) return openModelMenu();
      const btn = $('#ai-list'), p = ai.get().provider;
      btn.disabled = true; btn.textContent = '…';
      try {
        models[p] = await ai.listModels();
        if (ai.get().provider === p) openModelMenu();
        if (!models[p].length) toast(tr('tAiModels', { n: 0 }));
      } catch (e) { toast(aiError(e), null, null, 6000); }
      finally { btn.disabled = false; btn.textContent = tr('aiListModels'); }
    });
    $('#ai-forget').addEventListener('click', () => { ai.forget(); sync(); toast(tr('tAiForgot')); });
    sync();
    initPlotBar();
  }


  /* ---- Hover texts --------------------------------------------------- */
  /* In the app's own look (never the browser's), as in Circuit Lab: every title="…" becomes one.
     A trailing "(key)" shows as a key (only where a keyboard was seen); "Name — description" puts
     the description under the name. Only for a mouse: a touch or pen has no hover to wait on. */
  (function initTips() {
    const tip = document.createElement('div');
    tip.id = 'tip'; tip.className = 'glass'; tip.setAttribute('role', 'tooltip');
    document.body.appendChild(tip);
    const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let target = null, timer = 0, lastHide = 0;
    const hide = () => { clearTimeout(timer); if (tip.classList.contains('on')) lastHide = performance.now(); tip.classList.remove('on'); };
    const show = (el) => {
      const raw = el.dataset.tip || '';
      if (!raw || !el.isConnected) return;
      const [head, ...rest] = raw.split(' — ');
      const m = head.match(/^(.*?)\s*\(([^()]{1,18})\)$/);
      tip.innerHTML = `<b>${esc(m ? m[1] : head)}</b>${m ? `<kbd>${esc(m[2])}</kbd>` : ''}${rest.length ? `<p>${esc(rest.join(' — '))}</p>` : ''}`;
      tip.dir = root.dir || document.dir || 'ltr';
      const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, gap = 8;
      const edge = el.closest('[data-edge]')?.dataset.edge;
      let x = r.left + r.width / 2 - w / 2, y = r.bottom + gap;
      if (edge === 'left') { x = r.right + gap; y = r.top + r.height / 2 - h / 2; }
      else if (edge === 'right') { x = r.left - gap - w; y = r.top + r.height / 2 - h / 2; }
      else if (edge === 'bottom' || y + h > innerHeight - 8) y = r.top - gap - h;
      tip.style.left = clamp(x, 8, Math.max(8, innerWidth - w - 8)) + 'px';
      tip.style.top = clamp(y, 8, Math.max(8, innerHeight - h - 8)) + 'px';
      tip.classList.add('on');
    };
    const take = (el) => {
      const t = el.getAttribute('title');
      el.removeAttribute('title');
      if (t) el.dataset.tip = t; else delete el.dataset.tip;
      if (el === target && tip.classList.contains('on')) show(el);
    };
    const sweep = (node) => { if (node.nodeType !== 1) return; if (node.hasAttribute('title')) take(node); for (const el of node.querySelectorAll('[title]')) take(el); };
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'attributes') { if (m.target.hasAttribute('title')) take(m.target); }
        else for (const n of m.addedNodes) sweep(n);
      }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
    sweep(document.body);
    document.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse') return;
      const el = e.target.closest?.('[data-tip]') || null;
      if (el === target) return;
      hide(); target = el;
      if (!el || el.closest('.menu.open, .docked-drag')) return;
      timer = setTimeout(() => show(el), performance.now() - lastHide < 600 ? 80 : 600);   // the next one comes quickly
    });
    document.addEventListener('pointerdown', () => { hide(); target = null; }, true);
    addEventListener('keydown', hide, true);
    addEventListener('wheel', hide, { passive: true, capture: true });
    addEventListener('blur', hide);
  })();

  /* ---- Keyboard ------------------------------------------------------ */
  /* The menu shows its shortcuts only where there is a keyboard to press them: a mouse or touchpad
     is there (usually a computer), or a key was pressed outside a text field (an on-screen keyboard
     only appears inside one, so that was a real keyboard, like one attached to a tablet). */
  const sawKeyboard = () => root.classList.add('has-kbd');
  if (matchMedia('(any-pointer: fine)').matches) sawKeyboard();
  window.addEventListener('keydown', (e) => {
    const t = e.target, field = t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && t.type !== 'range') || (t && t.isContentEditable);
    if (!field || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab' || e.key.startsWith('Arrow')) sawKeyboard();
  }, true);

  window.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    // Typing to the study buddy (js/buddy.js): only Ctrl shortcuts reach the app, and not the ones for editing text.
    if (e.target.closest && e.target.closest('#buddy-panel') && !(mod && !'zya'.includes(k))) return;
    if (e.target.id === 'pb-fns') { if (e.key === 'Escape') { closePlotPanel(); e.preventDefault(); } return; }   // typing a graph's functions
    if (e.target === ta) {                      // typing on the board: only Escape and file shortcuts get through
      if (e.key === 'Escape') { commitText(); return; }
      if (!(mod && 'soe'.includes(k))) return;
      commitText();
    }
    const typing = e.target instanceof HTMLInputElement && e.target.type !== 'range';
    if (e.key === 'Escape' && vsel && !typing) { vsel = null; showStyleBar(); requestFrame(); return; }
    if (e.key === 'Escape') { if (plotActive) exitPlot(); closePopovers(); closeSheets(); clearSelection(); if (typing) e.target.blur(); return; }
    if (typing) { if (e.key === 'Enter') e.target.blur(); return; }
    if (mod) {
      if (k === 'a' && !sheetOpen()) {          // select everything
        e.preventDefault(); setTool('select');
        for (const s of doc.strokes) if (s.tool !== 'eraser') selection.add(s);
        return selectionChanged();
      }
      if (k === 'd' && selection.size && !sheetOpen()) { e.preventDefault(); return duplicateSelection(); }
      // Copy or cut what is selected (not while text on the page is selected, nor in the study buddy's chat: copying that text).
      if ((k === 'c' || k === 'x') && !e.shiftKey && selection.size && !sheetOpen() && !String(window.getSelection()) && !(e.target.closest && e.target.closest('#buddy-panel'))) {
        e.preventDefault(); return copySelection(k === 'x');
      }
      // (Browsers keep a few for themselves in an ordinary tab, Ctrl N among them, so a new board is Shift N.)
      const act = e.shiftKey && 'milpb'.includes(k) ? null : { z: e.shiftKey ? redo : undo, y: redo, s: e.shiftKey ? saveBoardTo : saveDefault, o: openBoard, g: ACTIONS.gallery, e: ACTIONS.export,
        m: ACTIONS.stickers, i: ACTIONS.import, l: ACTIONS.share, p: ACTIONS.settings, b: () => WB.buddy.toggle(),
        0: ACTIONS['zoom-100'], 1: ACTIONS['zoom-fit'], '=': ACTIONS['zoom-in'], '+': ACTIONS['zoom-in'], '-': ACTIONS['zoom-out'] }[k];
      if (act) { e.preventDefault(); if (!sheetOpen() || k === 's') { closePopovers(); act(); } }
      return;
    }
    // Alt N: a new sheet (by the key's place: on a Mac, Option N types a character instead of "n").
    if (e.altKey && !e.shiftKey && e.code === 'KeyN' && !sheetOpen()) { e.preventDefault(); closePopovers(); return ACTIONS.sheet(); }
    if (e.altKey || sheetOpen()) return;
    if (e.shiftKey && (k === 'n' || k === 'l')) { e.preventDefault(); closePopovers(); return k === 'n' ? ACTIONS.new() : ACTIONS['open-link'](); }
    if (e.code === 'Space') {
      if (document.activeElement === document.body) { e.preventDefault(); if (!spaceHeld) { spaceHeld = true; refreshTools(); } }
      return;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && selection.size) { e.preventDefault(); if (!(vsel && deleteVecNode())) deleteSelection(); }
    else if (k === 'z' && nav.length) { closePopovers(); exitHier(); }        // up a level (like the button at the top right)
    else if (k === 'p' || k === 'b') setTool('pen');
    else if (k === 'e') setTool('eraser');
    else if (k === 't') { e.preventDefault(); setTool('text'); }
    else if (k === 'v') setTool('select');
    else if (k === 'h') setTool('hand');
    else if (k === 'm') setTool('highlighter');
    else if (k === 'l') setTool('laser');
    else if (k === 's') { e.preventDefault(); closePopovers(); ACTIONS.stickers(); }
    else if (k === '[' && isBrush()) nudgeSize(-1);
    else if (k === ']' && isBrush()) nudgeSize(1);
  });
  window.addEventListener('keyup', (e) => { if (e.code === 'Space' && spaceHeld) { spaceHeld = false; refreshTools(); } });
  window.addEventListener('blur', () => { if (spaceHeld) { spaceHeld = false; refreshTools(); } });

  /* ---- Start --------------------------------------------------------- */
  WB.gallery.init({
    serialize: () => WB.serialize(rootDoc(), rootView()),
    title: () => shownTitle(),
    load: (text, gref) => loadText(text, null, gref),
    retitle: (label) => { doc.title = label; titleEl.value = shownTitle(); updateChrome(); autosave(); },
    commit: commitPending,
    placeSticker: (text, opt) => placeSticker(text, opt),
    saved: () => { saveTarget = 'gallery'; markSaved(); },
    filesCopy: () => IOS && settings.filesCopy,
    canvasColor: () => canvasColor(),
    toast, report, openSheet, closeSheets,
  });
  /* Cloud sync (js/sync.js): a board arriving from another device, for the board on screen. */
  WB.sync.init({
    toast, report,
    // Shown at once when nothing on it is unsaved (and no live board or item inside is open); false otherwise.
    reloadBoard: (text, gref) => {
      let d;
      try { d = WB.parse(text); } catch (e) { return false; }
      if (WB.adoptChats) WB.adoptChats(d.nova, d.created);     // its study buddy chats join at once, even if the board can't be reloaded now
      if (unsaved || WB.live.on() || nav.length) return false;
      replaceBoard({ title: d.title, created: d.created, strokes: d.strokes, pages: d.pages, handle: null, gref }, tr('syncBoardUpdated'));
      saveTarget = 'gallery'; markSaved();
      titleEl.value = shownTitle(); updateChrome();
      return true;
    },
    loadBoard: (text, gref) => loadText(text, null, gref),
    unsaved: () => unsaved,
    offGallery: () => !!fileHandle && saveTarget === 'file',           // a board kept in a device file
    // Before each sync: a gallery board with changes is saved (not in the middle of a stroke or of typing).
    beforeSync: async () => {
      if (!unsaved || !WB.gallery.ref || (fileHandle && saveTarget === 'file') || live || edit || opening) return;
      await WB.gallery.quietSave();
    },
  });
  initUI();
  initStyleBar();
  initAi();
  /* The study buddy (js/buddy.js): what it may see and do. Its changes go through the same steps
     as the user's own (undo, autosave, the live board). */
  WB.buddy.init({
    doc, view,
    size: () => ({ W, H }),
    boardInfo: () => ({ created: doc.created, title: shownTitle(), gallery: WB.gallery.ref ? WB.gallery.ref.name : null, file: fileHandle ? fileHandle.name : null }),
    laserColor: () => myLaserColor(),
    chatsChanged: () => { unsaved = true; updateChrome(); autosave(); },
    pointer: buddyPointer,
    record, changed, invalidate, undo, commitPending,
    groupId: () => nextGroupId(),
    addPage: () => (doc.pages.length ? addPage('bottom', true) : null),
    animateView: (cx, cy, z) => animateView(cx, cy, z),
    canvasColor: () => canvasColor(), isDark: (c) => isDark(c),
    toast, ask, openAiSettings, aiError,
    openBoard: () => openBoard(),
    loadText: (text, handle, gref) => loadText(text, handle, gref),
  });
  WB.onImageReady = invalidate;                             // a picture finished decoding: draw it
  // iPhone and iPad only offer files whose type the system knows, and .whtbd is not one of them,
  // so there the chooser takes any file and the app checks it after choosing.
  if (IOS) $('#file-input').removeAttribute('accept');
  $('#files-copy-row').hidden = !IOS;          // "Save a copy to Files" is for iPhone and iPad only

  /* iPhone and iPad in the browser (not opened from the Home Screen): once, a tip. iOS keeps the
     storage of a Home Screen app far more reliably, and that is where the gallery lives there. */
  const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  if (IOS && !standalone && location.protocol.startsWith('http')) {
    let seen = false;
    try { seen = localStorage.getItem('wb.homeTip') === '1'; } catch (e) {}
    if (!seen) setTimeout(() => {
      toast(tr('tHomeTip'), tr('gotIt'), null, 20000);
      try { localStorage.setItem('wb.homeTip', '1'); } catch (e) {}
    }, 4000);
  }
  new ResizeObserver(resize).observe(board);
  window.addEventListener('resize', resize);
  resize();

  /* Bringing back the last board. Until it is in, the board ignores the pen ("Opening your
     board…"): a big PDF's pictures take a moment to read on an iPad, and a stroke drawn on the
     still-empty board would otherwise win, so the next autosave would replace the board for good.
     The pictures are read all at once, in one transaction. */
  let opening = true, openingSaid = false;
  async function restoreBoard() {
    const rev = docRev;
    const saved = await dbGet('board');
    if (!saved || !Array.isArray(saved.strokes)) return;
    const pages = Array.isArray(saved.pages) ? saved.pages : [];
    // Pictures, on this board and on the boards inside its hierarchical items.
    const holders = [];
    (function find(strokes, pgs) {
      for (const p of pgs) { if (p.img) holders.push(p); if (Array.isArray(p.prev)) for (const q of p.prev) if (q && q.img) holders.push(q); }
      for (const s of strokes) {
        if (s.tool === 'image' && s.img) holders.push(s);
        if (s.hier && s.hier.doc) { const d = s.hier.doc; d.strokes = Array.isArray(d.strokes) ? d.strokes : []; d.pages = Array.isArray(d.pages) ? d.pages : []; find(d.strokes, d.pages); }
      }
    })(saved.strokes, pages);
    const srcs = await dbGetMany(holders.map((h) => h.img));
    holders.forEach((h, i) => { h._key = h.img; delete h.img; if (srcs[i]) h.src = srcs[i]; else delete h.src; });
    (function prunePrev(strokes, pgs) {                         // (a LaTeX page whose picture is gone isn't shown)
      for (const p of pgs) if (Array.isArray(p.prev)) { p.prev = p.prev.filter((q) => q && q.src); if (!p.prev.length) delete p.prev; }
      for (const s of strokes) if (s.hier && s.hier.doc) prunePrev(s.hier.doc.strokes, s.hier.doc.pages);
    })(saved.strokes, pages);
    const prune = (list) => list.filter((s) => s.tool !== 'image' || s.src).map((s) => { if (s.hier) s.hier.doc.strokes = prune(s.hier.doc.strokes); return s; });
    saved.strokes = prune(saved.strokes);
    WB.adoptErasers(saved.strokes);                             // an older board's separate eraser strokes
    if (docRev !== rev || doc.strokes.length) return;           // a board was opened meanwhile (from a file, say): keep that
    doc.title = saved.title || 'Untitled'; doc.created = saved.created || Date.now(); doc.strokes = saved.strokes;
    doc.pages = pages;
    savedRoom = typeof saved.room === 'string' ? saved.room : null;
    savedColor = Number.isInteger(saved.roomColor) ? saved.roomColor : null;
    unsaved = saved.unsaved !== false;                           // older autosaves didn't say: assume unsaved
    if (saved.view && saved.view.zoom > 0) Object.assign(view, saved.view);
    titleEl.value = shownTitle();
    invalidate();
    if (Array.isArray(saved.path) && !savedRoom) reopenPath = saved.path;
    // A board from the gallery is still that file: Save goes over it, and cloud sync keeps it in step.
    if (saved.gref && !savedRoom) await WB.gallery.restoreRef(saved.gref);
  }
  let reopenPath = null;      // the hierarchical item that was open, as ids from the top board
  restoreBoard().catch((e) => console.error('restoring the board', e)).finally(() => {
    opening = false; restored = true;
    if (openingSaid) $('#toast').classList.remove('on');
    for (const id of reopenPath || []) { const h = hierOf(id); if (!h || !enterHier(h)) break; }
    reopenPath = null;
    updateChrome();
    if (!doc.strokes.length && !doc.pages.some((p) => p.src) && !nav.length) setTool('pen');   // a clear board: ready to draw
    WB.buddy.boardChanged();
  }).then(openShared);
  window.addEventListener('hashchange', openShared);

  /* Installed-app extras (only when served from a web address; skipped for a file opened from disk). */
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});       // offline support
  }
  if ('launchQueue' in window) {                                      // opening a .whtbd file with the installed app
    window.launchQueue.setConsumer(async (p) => {
      if (p.files && p.files.length) await openFile(await p.files[0].getFile(), p.files[0]);
    });
  }

  WB.app = { doc, view, settings, tools, undo, redo, fitView, invalidate, doExport, exp, selection, enterHier, exitHier, goTo, rootDoc, hierTree, pdfSections };
})();
