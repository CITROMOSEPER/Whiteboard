"""A stand-in for the Gemini API while recording, so the videos about the AI features need no real
key: the page's requests to generativelanguage.googleapis.com are answered here, in Gemini's own
response format, after a short, realistic wait. Nothing else changes: the app reads the answers,
draws the graphs and checks the solutions itself, exactly as with the real API.

reply(prompt_text, body) -> the model's text (a JSON string for the app's AI actions and Nova)."""
import asyncio, json

MODELS = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-pro-latest', 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro']
FAKE_KEY = 'AIzaSyDemo-not-a-real-key-0000000000'    # typed into the key field on camera; it shows as dots


async def gemini(page, reply, delay=1.6):
    async def handle(route):
        req = route.request
        if req.method == 'GET' and '/models' in req.url and ':generate' not in req.url:
            await asyncio.sleep(0.5)
            body = {'models': [{'name': 'models/' + m, 'supportedGenerationMethods': ['generateContent']} for m in MODELS]}
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers={'access-control-allow-origin': '*'})
        if req.method == 'OPTIONS':
            return await route.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST'})
        body = json.loads(req.post_data or '{}')
        texts = []
        for c in body.get('contents', []):
            for part in c.get('parts', []):
                if 'text' in part: texts.append(part['text'])
        system = ' '.join(p.get('text', '') for p in (body.get('systemInstruction') or {}).get('parts', []))
        out = reply('\n'.join(texts), system, body)
        await asyncio.sleep(delay)
        res = {'candidates': [{'content': {'role': 'model', 'parts': [{'text': out}]}, 'finishReason': 'STOP'}]}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(res), headers={'access-control-allow-origin': '*'})
    await page.route('https://generativelanguage.googleapis.com/**', handle)
    # "Get a key" opens Google AI Studio in a new tab: not in a recording.
    await page.route('https://aistudio.google.com/**', lambda r: r.abort())


# ---- Google Drive --------------------------------------------------------------------------
# A stand-in for Google's sign-in script and the Drive API, shared by every page that installs it
# (two phones syncing through "the same" Drive). The sign-in is simulated by the stand-in script:
# Google's own sign-in window is not shown in the videos (it is Google's, and it needs a real
# account); the app gets a token after a moment, exactly as after the user signs in there.
import hashlib, itertools, time as _time
from urllib.parse import urlparse, parse_qs

GIS = """window.google = window.google || {}; google.accounts = { oauth2: {
  initTokenClient(cfg) { return { requestAccessToken() { setTimeout(() => cfg.callback({ access_token: 'demo-token', expires_in: 3599, scope: cfg.scope }), 1400); } }; },
  hasGrantedAllScopes() { return true; }, revoke(t, cb) { cb && cb(); } } };"""


class Drive:
    def __init__(self, account='you@example.com'):
        self.files, self.account, self.n = {}, account, itertools.count(1)

    def _meta(self, f):
        return {k: f[k] for k in ('id', 'name', 'mimeType', 'parents', 'md5Checksum', 'modifiedTime', 'trashed') if k in f}

    def _put(self, name, mime, parents, content=None, fid=None):
        fid = fid or f'f{next(self.n)}'
        f = self.files.get(fid, {'id': fid, 'name': name, 'mimeType': mime, 'parents': parents, 'trashed': False})
        if content is not None:
            f['content'] = content; f['md5Checksum'] = hashlib.md5(content).hexdigest()
        f['modifiedTime'] = _time.strftime('%Y-%m-%dT%H:%M:%S', _time.gmtime()) + f'.{int(_time.time() * 1000) % 1000:03d}Z'
        self.files[fid] = f
        if content is not None and getattr(self, 'log', None) is not None: self.log.append((name, f['md5Checksum'], len(content)))
        return f

    async def install(self, page):
        async def gis(route): await route.fulfill(status=200, content_type='text/javascript', body=GIS)
        await page.route('https://accounts.google.com/gsi/client*', gis)
        await page.route('https://www.googleapis.com/**', self._handle)

    async def _handle(self, route):
        req = route.request; u = urlparse(req.url)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        if getattr(self, 'log', None) is not None: self.log.append((req.method, req.url[27:110]))
        path = u.path; cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE'}
        ok = lambda body, status=200: route.fulfill(status=status, content_type='application/json', body=json.dumps(body), headers=cors)
        await asyncio.sleep(0.15)
        if req.method == 'OPTIONS': return await route.fulfill(status=204, headers=cors)
        if path.endswith('/drive/v3/about'): return await ok({'user': {'emailAddress': self.account}})
        parts = path.split('/files')
        fid = parts[1].strip('/') if len(parts) > 1 and parts[1].strip('/') else None
        upload = '/upload/' in path
        if not upload and req.method == 'GET' and not fid:
            qq, items = q.get('q', ''), [f for f in self.files.values() if not f['trashed']]
            if "name = '" in qq:
                name = qq.split("name = '")[1].split("'")[0]; items = [f for f in items if f['name'] == name and 'root' in f['parents']]
            return await ok({'files': [self._meta(f) for f in items]})
        if not upload and req.method == 'POST' and not fid:
            b = json.loads(req.post_data or '{}')
            return await ok(self._meta(self._put(b['name'], b.get('mimeType', 'application/octet-stream'), b.get('parents', ['root']))))
        if not upload and req.method == 'GET' and fid:
            f = self.files.get(fid)
            if not f: return await ok({'error': {'message': 'not found'}}, 404)
            if q.get('alt') == 'media': return await route.fulfill(status=200, body=f.get('content', b''), headers=cors)
            return await ok(self._meta(f))
        if not upload and req.method == 'PATCH' and fid:
            b = json.loads(req.post_data or '{}')
            if fid in self.files and b.get('trashed'): self.files[fid]['trashed'] = True
            return await ok(self._meta(self.files.get(fid, {'id': fid})))
        if upload and req.method == 'PATCH' and fid:
            f = self.files[fid]; self._put(f['name'], f['mimeType'], f['parents'], req.post_data_buffer, fid)
            return await ok(self._meta(self.files[fid]))
        if upload and req.method == 'POST':
            raw = req.post_data_buffer
            b = req.headers.get('content-type', '').split('boundary=')[1].encode()
            segs = [s for s in raw.split(b'--' + b) if s.strip(b'-\r\n')]
            meta = json.loads(segs[0].split(b'\r\n\r\n', 1)[1].strip())
            body = segs[1].split(b'\r\n\r\n', 1)[1]
            if body.endswith(b'\r\n'): body = body[:-2]
            return await ok(self._meta(self._put(meta['name'], 'application/octet-stream', meta.get('parents', ['root']), body)))
        return await ok({'error': {'message': 'not handled: ' + req.method + ' ' + path}}, 400)
