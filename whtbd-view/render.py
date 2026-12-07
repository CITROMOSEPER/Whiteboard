#!/usr/bin/env python3
"""Render a Whiteboard board (.whtbd, or an export that carries one) to a PNG and summarise it.

Uses the app's own drawing code (js/geometry.js, js/io.js and the files they draw with) in
headless Chrome/Edge, so the picture matches what the app shows. The code comes from a local
checkout of the app when one is found, otherwise from the live site.

The boards inside hierarchical items (boards and sheets inside boards) get pictures of their own.

  python render.py BOARD [--out PNG] [--px 1600] [--bg auto|white|dark|none|#rrggbb]
                         [--region X,Y,W,H] [--saved-view] [--inside PATH] [--entry PATH]
                         [--tex] [--chats] [--json]
"""
import argparse, base64, json, os, re, subprocess, sys, tempfile, urllib.request, zlib
from collections import Counter

LIVE = 'https://citromoseper.github.io/Whiteboard/'
# The app's drawing code, in the order the app loads it (maths, graphs and vector lines need the middle ones).
SCRIPTS = ['js/i18n.js', 'js/geometry.js', 'js/vector.js', 'js/mathexpr.js', 'js/mathtype.js', 'js/plot.js', 'js/io.js']
CANDIDATE_REPOS = [
    os.environ.get('WHITEBOARD_REPO', ''),
    os.path.expanduser('~/Documents/PROJECTS/Whiteboard app'),
    os.getcwd(),
]


def board_text(path, entry=None):
    """The .whtbd JSON text: the file itself, one board of a gallery backup, or the payload embedded in an export."""
    raw = open(path, 'rb').read()
    try:
        d = json.loads(raw.decode('utf-8-sig'))
    except Exception:
        d = None
    if isinstance(d, dict) and str(d.get('format', '')).startswith('WHTBD-') and isinstance(d.get('entries'), list):
        boards = [e for e in d['entries'] if isinstance(e, dict) and 'text' in e]
        pick = [e for e in boards if entry and entry.lower() in e['path'].lower()]
        if len(pick) != 1:
            print(f"{path} is a {d['format']} backup with {len(boards)} boards:")
            for e in boards:
                print('  ' + e['path'])
            sys.exit('Pick one with --entry PART_OF_ITS_PATH' + (' (that matched several)' if pick else ''))
        print(f"Backup entry: {pick[0]['path']}")
        return pick[0]['text']
    head = raw.lstrip()[:200].decode('utf-8', 'ignore')
    if head.startswith('{') and '"WHTBD"' in raw[:400].decode('utf-8', 'ignore'):
        return raw.decode('utf-8')
    s = raw.decode('latin1')
    i = s.rfind('WHTBD-DATA:')
    m = re.match(r'WHTBD-DATA:([zj]):([A-Za-z0-9+/=]+):END', s[i:]) if i >= 0 else None
    if not m:
        sys.exit(f'{path}: not a Whiteboard board, and no board is embedded in it.')
    data = base64.b64decode(m.group(2))
    text = (zlib.decompress(data) if m.group(1) == 'z' else data).decode('utf-8')
    # A PDF export doesn't repeat its page pictures inside the board: a page's src is then
    # "whiteboard-pdf-page:n", and its picture is the PDF's own JPEG tagged /WhiteboardPage n.
    if 'whiteboard-pdf-page:' not in text:
        return text
    d = json.loads(text)
    for p in d.get('pages') or []:
        src = p.get('src')
        if not (isinstance(src, str) and src.startswith('whiteboard-pdf-page:')):
            continue
        at = s.find('/WhiteboardPage %s ' % src.split(':', 1)[1])
        lm = re.match(r'[^>]*/Length (\d+) >>\nstream\n', s[at:at + 200]) if at >= 0 else None
        if not lm:
            p.pop('src', None)
            continue
        start = at + lm.end()
        p['src'] = 'data:image/jpeg;base64,' + base64.b64encode(raw[start:start + int(lm.group(1))]).decode()
    return json.dumps(d)


GITHUB = 'https://github.com/CITROMOSEPER/Whiteboard'
RAW = 'https://raw.githubusercontent.com/CITROMOSEPER/Whiteboard/main/'
CACHE = os.path.join(tempfile.gettempdir(), 'whtbd-view-Whiteboard')


def _read(repo):
    return [open(os.path.join(repo, p), encoding='utf-8').read() for p in SCRIPTS]


def _has(repo):
    return repo and all(os.path.isfile(os.path.join(repo, p)) for p in SCRIPTS)


def app_code():
    """The app's drawing code: a local checkout, else the live site, raw GitHub, or a git clone
    (cached in the temp folder). Sandboxes often block some of these hosts, so each is tried in turn."""
    for repo in CANDIDATE_REPOS:
        if _has(repo):
            return _read(repo), repo
    errors = []
    for base in (LIVE, RAW):
        try:
            code = []
            for p in SCRIPTS:
                with urllib.request.urlopen(base + p, timeout=20) as r:
                    code.append(r.read().decode('utf-8'))
            return code, base
        except Exception as e:
            errors.append(f'{base}: {e}')
    try:
        if _has(CACHE):
            subprocess.run(['git', '-C', CACHE, 'pull', '-q', '--depth', '1'], timeout=60, capture_output=True)
        else:
            subprocess.run(['git', 'clone', '-q', '--depth', '1', GITHUB, CACHE], timeout=120, check=True, capture_output=True)
        if _has(CACHE):
            return _read(CACHE), f'git clone of {GITHUB} in {CACHE}'
    except Exception as e:
        errors.append(f'git clone {GITHUB}: {e}')
    sys.exit("Could not get the app's drawing code. Clone " + GITHUB + " yourself and set WHITEBOARD_REPO to it.\n  " + "\n  ".join(errors))


def summary(d, opt=None, depth=0, path=''):
    """What is on a board, in words; the boards inside its hierarchical items follow, indented."""
    opt = opt or {}
    ind = '  ' * depth
    st = d.get('strokes', [])
    kinds = Counter(s.get('tool') for s in st)
    out = []
    if depth == 0:
        out += [f"Title: {d.get('title')!r}   created {d.get('created')}   modified {d.get('modified')}",
                f"Saved view: {d.get('view')}"]
    out.append(ind + 'Objects: ' + (', '.join(f'{n} {k}' for k, n in kinds.most_common()) or 'none'))
    shapes = Counter(s['shape'] for s in st if s.get('shape') and not s.get('hier'))
    if shapes:
        out.append(ind + 'Snapped shapes: ' + ', '.join(f'{n} {k}' for k, n in shapes.most_common()))
    colors = Counter(s['color'] for s in st if s.get('color') and s.get('tool') != 'eraser')
    if colors:
        out.append(ind + 'Colours: ' + ', '.join(f'{c}x{n}' for c, n in colors.most_common(10)))
    dashes = Counter(s['dash'] for s in st if s.get('dash'))
    if dashes:
        out.append(ind + 'Line types: ' + ', '.join(f'{n} {k}' for k, n in dashes.most_common()))
    extra = {'highlighter strokes': sum(1 for s in st if s.get('highlight')),
             'strokes drawn with pressure': sum(1 for s in st if s.get('pressure')),
             'vector lines (editable nodes)': sum(1 for s in st if s.get('bezier')),
             'objects partly rubbed out': sum(1 for s in st if s.get('erase')),
             'objects lying on an item': sum(1 for s in st if s.get('on'))}
    groups = {g for s in st for g in (s.get('group') or [])}
    if groups:
        extra[f'objects in {len(groups)} group(s)'] = sum(1 for s in st if s.get('group'))
    if any(extra.values()):
        out.append(ind + 'Also: ' + ', '.join(f'{n} {k}' for k, n in extra.items() if n))
    pages = d.get('pages') or []
    if pages:
        pdf = sum(1 for p in pages if p.get('src'))
        out.append(ind + f"Sheet with {len(pages)} page(s)" + (f", {pdf} of them pages of an opened PDF" if pdf else '') + ': '
                   + '; '.join(f"{p['w']:.0f}x{p['h']:.0f} at ({p['x']:.0f},{p['y']:.0f})" for p in pages[:12])
                   + (' ...' if len(pages) > 12 else ''))
        for i, p in enumerate(pages, 1):
            if isinstance(p.get('tex'), str):
                prev = len(p.get('preview') or [])
                out.append(ind + f"  Page {i} was exported as LaTeX ({len(p['tex'])} characters)"
                           + (f", its compiled page(s) shown beside it: {prev}" if prev else '') + ('' if opt.get('tex') else '  (--tex prints it)'))
                if opt.get('tex'):
                    out.append(ind + '    ' + p['tex'].replace('\n', '\n' + ind + '    '))
    for s in st:
        if s.get('tool') == 'text':
            out.append(ind + f"Text at ({s['x']},{s['y']}) size {s.get('size')} {s.get('font')} {s.get('color')}"
                       + (f" rot {s['rot']}°" if s.get('rot') else '') + (' (typeset maths, $…$ is LaTeX)' if s.get('math') else '')
                       + (f" on item {s['on']}" if s.get('on') else '') + f": {s['text']!r}")
        elif s.get('tool') == 'image':
            kb = len(s.get('src', '')) * 3 // 4 // 1024
            out.append(ind + f"Picture at ({s['x']},{s['y']}) {s['w']}x{s['h']}" + (f" rot {s['rot']}°" if s.get('rot') else '') + f", ~{kb} KB")
        elif s.get('tool') == 'plot':
            fns = '; '.join(f.get('src', '') for f in s.get('fns', []))
            out.append(ind + f"Graph at ({s['x']},{s['y']}) {s['w']}x{s['h']}" + (f" rot {s['rot']}°" if s.get('rot') else '')
                       + f", centred on ({s.get('cx')},{s.get('cy')}), {s.get('span')} units across: {fns}")
    # The study buddy's chats about this board (only the top board carries them).
    nova = d.get('nova') if depth == 0 and isinstance(d.get('nova'), dict) else None
    chats = [c for c in (nova or {}).get('chats') or [] if isinstance(c, dict)]
    if chats:
        out.append(f"Study buddy (Nova) chats about this board: {len(chats)}" + ('' if opt.get('chats') else '  (--chats prints them)'))
        for c in chats:
            msgs = c.get('msgs') or []
            out.append(f"  {c.get('title')!r}: {len(msgs)} message(s)")
            if opt.get('chats'):
                for m in msgs:
                    who = {'u': 'User', 'p': 'Nova', 'e': 'Error'}.get(m.get('r'), m.get('r'))
                    out.append(f"    {who}: {m.get('x')}")
    # Hierarchical items: closed shapes holding a board of their own (a board, or a sheet with pages).
    for s in st:
        h = s.get('hier') if isinstance(s.get('hier'), dict) else None
        if not h:
            continue
        b = h.get('board') or {}
        name = h.get('name') or ''
        here = f'{path}/{name}' if path else name
        on = sum(1 for o in st if o.get('on') == h.get('id'))
        out.append(ind + f"Hierarchical {h.get('kind')} {name!r} (path {here!r}, item {h.get('id')}, fill {h.get('fill')}"
                   + (f", {on} object(s) lying on it" if on else '') + f"), {len(b.get('strokes') or [])} object(s) and {len(b.get('pages') or [])} page(s) inside:")
        out.append(summary(b, opt, depth + 1, here))
    return '\n'.join(out)


def inner_boards(d, path='', depth=0):
    """Every board inside a hierarchical item, as (path, kind, item, board JSON), outer ones first."""
    found = []
    for s in d.get('strokes', []):
        h = s.get('hier') if isinstance(s.get('hier'), dict) else None
        if h and isinstance(h.get('board'), dict):
            here = f"{path}/{h.get('name') or ''}" if path else (h.get('name') or '')
            found.append((here, h.get('kind'), h, h['board']))
            if depth < 24:
                found += inner_boards(h['board'], here, depth + 1)
    return found


JS = r'''async ([text, opt]) => {
  let doc = WB.parse(text);
  // --inside: one of the boards inside the hierarchical items, by its path of names ("Notes/Deeper").
  if (opt.inside) {
    let d = doc;
    for (const name of opt.inside.split('/').filter(Boolean)) {
      const it = d.strokes.find((s) => s.hier && (s.hier.name || '').toLowerCase() === name.toLowerCase());
      if (!it) throw new Error('No item called "' + name + '" in ' + (d === doc ? 'the board' : 'that board'));
      d = it.hier.doc;
    }
    doc = { strokes: d.strokes, pages: d.pages || [], view: d.view || { x: 0, y: 0, zoom: 1 } };
  }
  const pages = doc.pages || [];
  await WB.loadImages(doc.strokes, pages);
  for (const p of pages) for (const q of p.prev || []) await new Promise((res) => { const im = new Image(); im.onload = im.onerror = res; im.src = q.src; q.img = im; });
  // A page exported as LaTeX has its compiled page(s) beside it, to the right, as in the app.
  const PAGE_GAP = 40, PREV_GAP = 160;
  const previews = (pgs) => pgs.flatMap((p) => { let x = p.x + p.w + PREV_GAP; return (p.prev || []).map((q) => { const w = (q.w * p.h) / q.h, r = { x, y: p.y, w, h: p.h, q }; x += w + PAGE_GAP; return r; }); });
  const union = (a, b) => (!a ? b : !b ? a : (() => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }; })());
  // Everything there is: the drawing and, on a sheet, its pages and their LaTeX pages (drawing outside a page is shown too).
  const extent = (strokes, pgs) => {
    let c = WB.contentBounds(strokes);
    if (pgs.length) c = union(c, WB.pagesBounds(pgs));
    for (const r of previews(pgs)) c = union(c, r);
    return c;
  };
  const c = extent(doc.strokes, pages);
  // A board as the app shows it: background, a sheet's pages (with an opened PDF's pages) and their
  // edges, the compiled LaTeX pages beside them, then the ink. Unlike an export, nothing is cut off at a page edge.
  const draw = (strokes, pgs, box, k) => {
    const ink = WB.renderToCanvas(strokes, box, k, null), w = ink.canvas.width, h = ink.canvas.height;
    k = ink.scale;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    if (opt.bg) { g.fillStyle = opt.bg; g.fillRect(0, 0, w, h); }
    if (pgs.length) {
      g.setTransform(k, 0, 0, k, -box.x * k, -box.y * k);
      WB.paintPages(g, pgs, null);
      g.lineWidth = 1.5 / k; g.strokeStyle = 'rgba(128, 128, 128, 0.9)';
      for (const p of pgs) g.strokeRect(p.x, p.y, p.w, p.h);
      for (const r of previews(pgs)) {
        g.fillStyle = '#ffffff'; g.fillRect(r.x, r.y, r.w, r.h);
        if (r.q.img && r.q.img.naturalWidth) g.drawImage(r.q.img, r.x, r.y, r.w, r.h);
        g.strokeStyle = 'rgba(10, 132, 255, 0.9)'; g.strokeRect(r.x, r.y, r.w, r.h);       // blue: a compiled LaTeX page
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    g.drawImage(ink.canvas, 0, 0);
    return { canvas: cv, scale: k };
  };
  let b;
  if (opt.region) b = opt.region;
  else if (opt.savedView) { const v = doc.view, w = 1440 / v.zoom, h = 900 / v.zoom; b = { x: v.x, y: v.y, w, h }; }
  else if (c) { const pad = Math.max(16, Math.max(c.w, c.h) * 0.04); b = { x: c.x - pad, y: c.y - pad, w: c.w + 2 * pad, h: c.h + 2 * pad }; }
  else b = { x: 0, y: 0, w: 400, h: 300 };
  const scale = opt.px / Math.max(b.w, b.h);
  const r = draw(doc.strokes, pages, b, scale);
  const out = { png: r.canvas.toDataURL('image/png'), bounds: c, region: b, scale: r.scale, size: [r.canvas.width, r.canvas.height], groups: [], details: [] };

  // Groups: pen strokes and texts whose boxes nearly touch (a word, a drawing), so tiny ones can be found and shown close up.
  const items = doc.strokes.filter((s) => s.tool !== 'eraser' && s.tool !== 'image').map((s) => {
    const q = WB.boundsOf(s), z = Math.max(q.x1 - q.x0, q.y1 - q.y0) + (s.width || 0);
    return { x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1, g: z * 0.6, z, n: 1, kinds: { [s.tool]: 1 } };
  });
  let merged = true;
  while (merged && items.length > 1 && items.length < 4000) {
    merged = false;
    for (let i = 0; i < items.length; i++) for (let j = items.length - 1; j > i; j--) {
      const A = items[i], B = items[j], g = Math.min(Math.max(A.g, B.g), 3 * Math.min(A.z, B.z));
      // Sizes within 30x of each other only, so tiny writing never disappears into a big drawing beside it.
      if (Math.max(A.z, B.z) <= 30 * Math.min(A.z, B.z) && A.x0 - g <= B.x1 && B.x0 - g <= A.x1 && A.y0 - g <= B.y1 && B.y0 - g <= A.y1) {
        A.x0 = Math.min(A.x0, B.x0); A.y0 = Math.min(A.y0, B.y0); A.x1 = Math.max(A.x1, B.x1); A.y1 = Math.max(A.y1, B.y1);
        A.z = Math.max(A.x1 - A.x0, A.y1 - A.y0); A.g = Math.max(A.g, B.g, Math.min(A.x1 - A.x0, A.y1 - A.y0) * 1.2);   // words on a line join up
        A.n += B.n; for (const k in B.kinds) A.kinds[k] = (A.kinds[k] || 0) + B.kinds[k];
        items.splice(j, 1); merged = true;
      }
    }
  }
  const inView = (q) => q.x1 >= b.x && q.x0 <= b.x + b.w && q.y1 >= b.y && q.y0 <= b.y + b.h;
  for (const q of items) {
    const w = q.x1 - q.x0, h = q.y1 - q.y0, onImage = Math.max(w, h) * r.scale;
    out.groups.push({ x: q.x0, y: q.y0, w, h, n: q.n, kinds: q.kinds, px: onImage, small: onImage < opt.small && inView(q) });
  }
  out.groups.sort((a, b2) => a.y - b2.y || a.x - b2.x);
  // Close-ups of the groups too small to read in the main picture.
  for (const q of out.groups.filter((g) => g.small).slice(0, opt.maxDetails)) {
    const side = Math.max(q.w, q.h, 1e-3), pad = side * 0.3;
    const d = { x: q.x - pad, y: q.y - pad, w: q.w + 2 * pad, h: q.h + 2 * pad };
    const k = opt.detailPx / Math.max(d.w, d.h), rr = draw(doc.strokes, pages, d, k);
    out.details.push({ group: q, region: d, png: rr.canvas.toDataURL('image/png') });
  }
  // The boards inside the hierarchical items, each in a picture of its own (outer ones first).
  out.inside = [];
  if (!opt.inside) {
    const walk = (strokes, path, depth) => {
      for (const s of strokes) {
        if (!s.hier || out.inside.length >= opt.maxInside) continue;
        const d = s.hier.doc, here = path ? path + '/' + s.hier.name : s.hier.name, pg = d.pages || [];
        const e = extent(d.strokes, pg);
        if (e) {
          const pad = Math.max(16, Math.max(e.w, e.h) * 0.04), box = { x: e.x - pad, y: e.y - pad, w: e.w + 2 * pad, h: e.h + 2 * pad };
          const rr = draw(d.strokes, pg, box, opt.insidePx / Math.max(box.w, box.h));
          out.inside.push({ path: here, kind: s.hier.kind, n: d.strokes.length, pages: pg.length, png: rr.canvas.toDataURL('image/png') });
        } else out.inside.push({ path: here, kind: s.hier.kind, n: 0, pages: 0, png: null });
        if (depth < 24) walk(d.strokes, here, depth + 1);
      }
    };
    walk(doc.strokes, opt.insidePrefix || '', 0);
  }
  return out;
}'''


def render(text, opt):
    from playwright.sync_api import sync_playwright
    code, source = app_code()
    with sync_playwright() as p:
        browser, err = None, None
        for ch in ('chrome', 'msedge', None):
            try:
                browser = p.chromium.launch(channel=ch) if ch else p.chromium.launch()
                break
            except Exception as e:
                err = e
        if not browser:
            sys.exit(f'No usable Chromium browser for Playwright: {err}')
        page = browser.new_page()
        page.set_content('<!doctype html><meta charset="utf-8"><body></body>')
        for c in code:
            page.add_script_tag(content=c)

        try:
            res = page.evaluate(JS, [text, opt])
        except Exception as e:
            m = re.search(r'No item called "[^"]*" in [a-z ]+', str(e))
            if not m: raise
            browser.close()
            sys.exit(m.group(0) + '. The summary above lists the items and their paths.')
        browser.close()
    res['source'] = source
    return res


def auto_bg(d):
    """White, unless most of the ink is light (drawn on a dark board): then the dark theme colour."""
    light = dark = 0
    for s in d.get('strokes', []):
        c = s.get('color')
        if s.get('tool') in ('pen', 'text') and isinstance(c, str) and len(c) == 7:
            r, g, b = (int(c[i:i + 2], 16) for i in (1, 3, 5))
            if 0.299 * r + 0.587 * g + 0.114 * b > 200: light += 1
            else: dark += 1
    return '#1c1c1e' if light > dark else '#ffffff'


def main():
    try: sys.stdout.reconfigure(encoding='utf-8')
    except Exception: pass
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('board')
    ap.add_argument('--out', help='PNG path (default: next to the board, NAME.render.png)')
    ap.add_argument('--px', type=int, default=1600, help='longest side of the picture in pixels')
    ap.add_argument('--bg', default='auto', help='auto (default: white, or dark when most ink is light), white, dark (#1c1c1e, the dark theme), none, or #rrggbb')
    ap.add_argument('--region', help='world-coordinate box X,Y,W,H to zoom into')
    ap.add_argument('--saved-view', action='store_true', help='roughly what the user last saw (1440x900 window at the saved view)')
    ap.add_argument('--inside', help='render a board inside a hierarchical item instead of the top board: its path of item names, e.g. "Notes" or "Notes/Deeper" (the summary lists the paths)')
    ap.add_argument('--max-inside', type=int, default=12, help='at most this many pictures of boards inside items (default 12)')
    ap.add_argument('--tex', action='store_true', help='print the LaTeX of every page exported as LaTeX')
    ap.add_argument('--chats', action='store_true', help="print the study buddy's chats about the board")
    ap.add_argument('--entry', help='for a gallery backup (.wbgallery/.wbstickers): part of the path of the board to render')
    ap.add_argument('--small', type=float, default=60, help='groups smaller than this many pixels in the main picture get a close-up (default 60)')
    ap.add_argument('--max-details', type=int, default=12, help='at most this many close-ups (default 12)')
    ap.add_argument('--json', action='store_true', help='also print the board JSON, with picture data cut short')
    a = ap.parse_args()

    text = board_text(a.board, a.entry)
    d = d0 = json.loads(text)
    print(summary(d, {'tex': a.tex, 'chats': a.chats}))
    if a.json:
        for s in d.get('strokes', []):
            if s.get('src'): s['src'] = s['src'][:60] + '...'
        print(json.dumps(d, ensure_ascii=False)[:20000])

    bg = {'auto': auto_bg(d), 'white': '#ffffff', 'dark': '#1c1c1e', 'none': None}.get(a.bg, a.bg)
    region = None
    if a.region:
        x, y, w, h = (float(v) for v in a.region.split(','))
        region = {'x': x, 'y': y, 'w': w, 'h': h}
    res = render(text, {'px': a.px, 'bg': bg, 'region': region, 'savedView': a.saved_view, 'small': a.small, 'maxDetails': a.max_details, 'detailPx': 900,
                        'inside': a.inside, 'insidePrefix': a.inside or '', 'maxInside': a.max_inside, 'insidePx': 1400})
    out = a.out or os.path.splitext(a.board)[0] + ('.inside-' + re.sub(r'[^\w-]+', '_', a.inside) if a.inside else '') + '.render.png'
    with open(out, 'wb') as f:
        f.write(base64.b64decode(res['png'].split(',', 1)[1]))
    b = res['bounds']
    print('Content bounds (world units): ' + (f"x {b['x']:.0f}..{b['x'] + b['w']:.0f}, y {b['y']:.0f}..{b['y'] + b['h']:.0f}" if b else 'empty'))
    print(f"Rendered region {res['region']} at {res['scale']:.3f} px/unit -> {res['size'][0]}x{res['size'][1]} px")
    print(f"App code from: {res['source']}")
    print(f"Groups of strokes/texts ({len(res['groups'])}), top to bottom; 'px' is their size in the main picture:")
    for g in res['groups'][:60]:
        kinds = ', '.join(f'{n} {k}' for k, n in g['kinds'].items())
        print(f"  x {g['x']:.0f} y {g['y']:.0f}  {g['w']:.1f}x{g['h']:.1f} units, {g['px']:.0f} px, {kinds}" + ('  << SMALL, see close-up' if g['small'] else ''))
    if len(res['groups']) > 60:
        print(f"  ... and {len(res['groups']) - 60} more")
    small = sum(1 for g in res['groups'] if g['small'])
    if small > len(res['details']):
        print(f"{small - len(res['details'])} more small groups have no close-up; render them with --region.")
    stem = os.path.splitext(out)[0]
    print(f'PNG: {os.path.abspath(out)}')
    for i, d in enumerate(res['details'], 1):
        path = f'{stem}.detail-{i}.png'
        with open(path, 'wb') as f:
            f.write(base64.b64decode(d['png'].split(',', 1)[1]))
        g = d['group']
        print(f"Close-up {i} (x {g['x']:.0f} y {g['y']:.0f}, {g['w']:.1f}x{g['h']:.1f} units): {os.path.abspath(path)}")
    for i, d in enumerate(res.get('inside') or [], 1):
        if not d['png']:
            print(f"Inside {i}: {d['kind']} {d['path']!r} is empty")
            continue
        path = f'{stem}.inside-{i}.png'
        with open(path, 'wb') as f:
            f.write(base64.b64decode(d['png'].split(',', 1)[1]))
        print(f"Inside {i}: {d['kind']} {d['path']!r} ({d['n']} object(s), {d['pages']} page(s)): {os.path.abspath(path)}")
    total = len(inner_boards(d0))
    if total > len(res.get('inside') or []) and not a.inside:
        print(f"{total - len(res['inside'])} more boards inside items have no picture; render them with --inside PATH.")


if __name__ == '__main__':
    main()
