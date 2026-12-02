"""Local stand-in for Google Drive + the Apps Script web app, same JSON protocol. Serves the app too."""
import json, base64, os, sys, uuid, time, re
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
APP = sys.argv[1]; DRIVE = sys.argv[2]; PORT = int(sys.argv[3])
KEY = 'test-key'
os.makedirs(DRIVE, exist_ok=True)
folders = {'root': DRIVE}; files = {}; sessions = {}
def child(pid, name):
    p = os.path.join(folders[pid], name); os.makedirs(p, exist_ok=True)
    for k, v in folders.items():
        if v == p: return k
    k = uuid.uuid4().hex[:10]; folders[k] = p; return k
class H(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        n = int(self.headers['Content-Length']); req = json.loads(self.rfile.read(n))
        try:
            if req.get('key') != KEY: raise Exception('Wrong upload key')
            out = self.handle_(req); out['ok'] = True
        except Exception as e: out = {'ok': False, 'error': str(e)}
        b = json.dumps(out).encode(); self.send_response(200); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def save(self, folder, name, data, overwrite):
        path = os.path.join(folders[folder], name)
        for fid, p in files.items():
            if p == path:
                if not overwrite: return {'id': fid, 'skipped': True}
        fid = uuid.uuid4().hex[:12]; open(path, 'wb').write(data); files[fid] = path; return {'id': fid}
    def handle_(self, r):
        a = r['action']
        if a == 'ping': return {'root': 'My Drive / Field Surveys (TEST)'}
        if a == 'folder':
            f = r.get('parentId') or 'root'
            for p in r.get('path', []): f = child(f, p)
            return {'id': f, 'url': 'https://drive.google.com/drive/folders/' + f}
        if a == 'upload': return self.save(r['folderId'], r['name'], base64.b64decode(r['b64']), r.get('overwrite'))
        if a == 'start':
            s = uuid.uuid4().hex; sessions[s] = {'folder': r['folderId'], 'name': r['name'], 'buf': bytearray(), 'total': r['size'], 'ow': r.get('overwrite')}
            return {'session': 'https://www.googleapis.com/upload/drive/' + s}
        if a == 'chunk':
            s = sessions[r['session'].rsplit('/', 1)[1]]; d = base64.b64decode(r['b64'])
            assert r['start'] == len(s['buf']), 'bad offset'
            s['buf'] += d
            if len(s['buf']) >= s['total']: return dict(done=True, **self.save(s['folder'], s['name'], bytes(s['buf']), s['ow']))
            return {'done': False}
        if a == 'list':
            return {'items': [{'id': k, 'title': os.path.relpath(os.path.dirname(p), DRIVE), 'updated': int(os.path.getmtime(p) * 1000)} for k, p in files.items() if p.endswith('survey-data.json')]}
        if a in ('get', 'thumb'):
            p = files[r['id']]; return {'b64': base64.b64encode(open(p, 'rb').read()).decode(), 'mimeType': 'application/json' if p.endswith('.json') else 'image/jpeg'}
        raise Exception('Unknown action')
ThreadingHTTPServer(('127.0.0.1', PORT), partial(H, directory=APP)).serve_forever()
