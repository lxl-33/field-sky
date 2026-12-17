"""Local editorial tool. Run python3 scripts/verse-picker.py and open the printed URL."""
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'web/assets'
SELECTION = ASSETS / 'verse-selection.json'
HOST = '127.0.0.1'
PORT = 8765


class Picker(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ASSETS), **kwargs)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Frame-Options', 'DENY')
        super().end_headers()

    def do_GET(self):
        if urlsplit(self.path).path != '/':
            return super().do_GET()
        page = Path(__file__).with_suffix('.html').read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.end_headers()
        self.wfile.write(page)

    def do_POST(self):
        host = f'{HOST}:{PORT}'
        if (self.path != '/apply' or self.headers.get('Host') != host or
                self.headers.get('Origin') != 'http://' + host or
                self.headers.get('Content-Type') != 'application/json'):
            return self.send_error(403)
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 16384:
                raise ValueError()
            picks = json.loads(self.rfile.read(length))
            valid = {v['id'] for v in json.loads((ASSETS / 'verses.json').read_text())}
            if not (isinstance(picks, list) and picks and
                    all(isinstance(key, str) and key in valid for key in picks) and
                    len(set(picks)) == len(picks)):
                raise ValueError()
        except ValueError:
            return self.send_error(400)
        temporary = SELECTION.with_suffix('.tmp')
        temporary.write_text(json.dumps(picks, indent=2) + '\n')
        temporary.replace(SELECTION)
        self.send_response(204)
        self.end_headers()


if __name__ == '__main__':
    with ThreadingHTTPServer((HOST, PORT), Picker) as server:
        print(f'星语选稿  http://{HOST}:{PORT}/', flush=True)
        server.serve_forever()
