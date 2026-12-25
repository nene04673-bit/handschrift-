#!/usr/bin/env python3
"""Kleiner Server für „Meine Handschrift“. Braucht nur Python ab 3.9, sonst nichts.

  python3 server.py                     startet auf http://127.0.0.1:8080
  python3 server.py --liste             schreibt nur fonts/index.json (für Gratis-Hoster ohne Server)

Einstellungen über Umgebungsvariablen:
  PORT         Anschluss, sonst 8080
  HOST         127.0.0.1 = nur dieser Rechner (mit Tailscale genug), 0.0.0.0 = ganzes Heimnetz
  APP          Ordner mit index.html, sonst ./app oder der Ordner darüber
  DATEN        Ordner für hochgeladene Schriften, sonst ./daten
  UPLOAD_CODE  Code, den Freunde beim Hochladen eingeben (mindestens 8 Zeichen). Leer = Hochladen aus.
  SPERRE       1 = die App zeigt neuen Geräten zuerst die Sperrseite, wie auf GitHub
"""
import gzip, hashlib, hmac, json, os, re, sys, tempfile, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

HIER = Path(__file__).resolve().parent
APP = Path(os.environ.get('APP') or (HIER / 'app' if (HIER / 'app/index.html').is_file() else HIER.parent)).resolve()
DATEN = Path(os.environ.get('DATEN') or HIER / 'daten').resolve()
SCHRIFTEN = DATEN / 'fonts'
CODE = os.environ.get('UPLOAD_CODE', '').strip()
SPERRE = os.environ.get('SPERRE', '') == '1'
MAX = 40 * 1024 * 1024
ARTEN = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
         '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png',
         '.svg': 'image/svg+xml', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8'}
# Nur das ausliefern, was zur App gehört. Der Rest des Ordners bleibt privat.
ERLAUBT = re.compile(r'^(index\.html|sw\.js|umzug\.json|manifest\.webmanifest|icon-\d+\.png|vendor/[\w./-]+|fonts/[\w.-]+\.json)$')
NAME = re.compile(r'^[a-z0-9][a-z0-9-]{0,59}\.json$')
schloss = threading.Lock()
merker = {}      # Pfad -> (Stand, Bytes, gzip, ETag)
fehl = []        # Zeitpunkte falscher Codes, bremst Durchprobieren


def lade(p):
    st = p.stat()
    stand = (st.st_mtime_ns, st.st_size)
    m = merker.get(p)
    if m and m[0] == stand:
        return m
    b = p.read_bytes()
    if SPERRE and p.name == 'index.html':
        b = b.replace(b'<html lang="de">', b'<html lang="de" data-sperre="1">', 1)
    z = gzip.compress(b, 6) if p.suffix in ('.html', '.js', '.mjs', '.json', '.svg', '.css') and len(b) > 1400 else None
    m = merker[p] = (stand, b, z, '"' + hashlib.sha256(b).hexdigest()[:24] + '"')
    return m


def schriften():
    """Hochgeladene Schriften und die, die schon in der App liegen. Bei gleichem Namen gilt die hochgeladene."""
    d = {}
    for ordner in (APP / 'fonts', SCHRIFTEN):
        if ordner.is_dir():
            for p in sorted(ordner.glob('*.json')):
                q = p.resolve()
                if p.name != 'index.json' and q.is_file() and (q.is_relative_to(APP) or q.is_relative_to(DATEN)):
                    d[p.name] = q
    return d


def besitzer():
    try:
        return json.loads((DATEN / 'besitzer.json').read_text('utf-8'))
    except (OSError, ValueError):
        return {}


def schreibe(ziel, b):
    """Erst vollständig daneben schreiben, dann umbenennen: ein Stromausfall lässt keine halbe Datei zurück."""
    ziel.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=ziel.parent, prefix='.neu-')
    try:
        with os.fdopen(fd, 'wb') as f:
            f.write(b)
            f.flush()
            os.fsync(f.fileno())
        os.chmod(tmp, 0o644)
        os.replace(tmp, ziel)
    except BaseException:
        if os.path.exists(tmp):
            os.unlink(tmp)
        raise


class Anfrage(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    server_version = 'Handschrift'
    sys_version = ''
    timeout = 60

    def log_message(self, f, *a):
        if os.environ.get('LOG') == '1':
            super().log_message(f, *a)

    def antwort(self, status, b=b'', art='application/json; charset=utf-8', **kopf):
        self.send_response(status)
        self.send_header('Content-Type', art)
        self.send_header('Content-Length', str(len(b)))
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Frame-Options', 'SAMEORIGIN')
        for k, v in {'Cache_Control': 'no-cache', **kopf}.items():
            self.send_header(k.replace('_', '-'), v)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(b)

    def js(self, status, o):
        self.antwort(status, json.dumps(o, ensure_ascii=False).encode(), Cache_Control='no-store')

    def fehler(self, status, text):
        # Der Rest der Anfrage wurde vielleicht nicht gelesen, deshalb die Verbindung schließen
        self.close_connection = True
        self.antwort(status, json.dumps({'fehler': text}, ensure_ascii=False).encode(), Cache_Control='no-store', Connection='close')

    def pfad(self):
        return unquote(urlsplit(self.path).path).lstrip('/')

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        p = self.pfad() or 'index.html'
        if p == 'api/info':
            return self.js(200, {'app': 'handschrift', 'hochladen': len(CODE) >= 8})
        if p == 'api/fonts':
            return self.js(200, [{'file': n, 'sha': lade(q)[3].strip('"'), 'size': q.stat().st_size} for n, q in sorted(schriften().items())])
        if not ERLAUBT.match(p) or '..' in p:
            return self.fehler(404, 'Nicht gefunden')
        if p == 'fonts/index.json':
            return self.js(200, [{'file': n} for n in sorted(schriften())])
        q = schriften().get(p[6:]) if p.startswith('fonts/') else (APP / p).resolve()
        if not q or not q.is_file() or not (q.is_relative_to(APP) or q.is_relative_to(DATEN)):
            return self.fehler(404, 'Nicht gefunden')
        _, b, z, tag = lade(q)
        kopf = {'ETag': tag, 'Vary': 'Accept-Encoding'}
        if tag in self.headers.get('If-None-Match', ''):
            return self.antwort(304, **kopf)
        if z and 'gzip' in self.headers.get('Accept-Encoding', ''):
            b, kopf['Content_Encoding'] = z, 'gzip'
        self.antwort(200, b, ARTEN.get(q.suffix, 'application/octet-stream'), **kopf)

    def darf(self):
        """Prüft Code und Schlüssel des Geräts. Nach 10 falschen Codes in 10 Minuten ist kurz Pause."""
        if len(CODE) < 8:
            self.fehler(403, 'Hochladen ist auf diesem Server ausgeschaltet.')
            return None
        jetzt = time.time()
        with schloss:
            fehl[:] = [t for t in fehl if jetzt - t < 600]
            if len(fehl) >= 10:
                self.fehler(429, 'Zu viele falsche Codes. Probier es in zehn Minuten noch einmal.')
                return None
            if not hmac.compare_digest(unquote(self.headers.get('X-Code', '')).strip().encode(), CODE.encode()):
                fehl.append(jetzt)
                self.fehler(401, 'Der Code stimmt nicht.')
                return None
        k = self.headers.get('X-Geraet', '')
        if not re.fullmatch(r'[0-9a-f]{32,128}', k):
            self.fehler(400, 'Der Schlüssel des Geräts fehlt.')
            return None
        return hashlib.sha256(k.encode()).hexdigest()

    def ziel(self):
        p = self.pfad()
        n = p[len('api/fonts/'):] if p.startswith('api/fonts/') else ''
        if not NAME.match(n) or n == 'index.json':
            self.fehler(400, 'Dieser Name geht nicht.')
            return None
        return n

    def do_PUT(self):
        n = self.ziel()
        if not n:
            return
        wer = self.darf()
        if not wer:
            return
        try:
            lang = int(self.headers.get('Content-Length', ''))
        except ValueError:
            return self.fehler(411, 'Die Größe fehlt.')
        if not 0 < lang <= MAX:
            return self.fehler(413, 'Die Datei ist zu groß.')
        b = self.rfile.read(lang)
        try:
            o = json.loads(b)
            gut = isinstance(o, dict) and o.get('format') == 'handschrift-locked'
        except (ValueError, RecursionError):
            gut = False
        if len(b) != lang or not gut:
            return self.fehler(400, 'Das ist keine geschützte Schriftdatei. Auf diesen Server kommen nur Schriften mit Passwort.')
        with schloss:
            alt = besitzer()
            if n in schriften() and not hmac.compare_digest(alt.get(n, ''), wer):
                return self.fehler(409, 'Den Namen gibt es schon. Nimm einen anderen.')
            neu = n not in alt
            schreibe(SCHRIFTEN / n, b)
            alt[n] = wer
            schreibe(DATEN / 'besitzer.json', json.dumps(alt, indent=1).encode())
        self.js(201 if neu else 200, {'file': n})

    def do_DELETE(self):
        n = self.ziel()
        if not n:
            return
        wer = self.darf()
        if not wer:
            return
        with schloss:
            alt = besitzer()
            if not (SCHRIFTEN / n).is_file() or not hmac.compare_digest(alt.get(n, ''), wer):
                return self.fehler(403, 'Löschen geht nur auf dem Gerät, das die Schrift hochgeladen hat.')
            (SCHRIFTEN / n).unlink()
            alt.pop(n, None)
            schreibe(DATEN / 'besitzer.json', json.dumps(alt, indent=1).encode())
        self.js(200, {'weg': n})


def main():
    if '--liste' in sys.argv:
        f = APP / 'fonts'
        f.mkdir(exist_ok=True)
        namen = sorted(p.name for p in f.glob('*.json') if p.name != 'index.json')
        schreibe(f / 'index.json', json.dumps([{'file': n} for n in namen]).encode())
        return print(f'{len(namen)} Schriften in {f / "index.json"}')
    if not (APP / 'index.html').is_file():
        sys.exit(f'In {APP} liegt keine index.html. Setz APP auf den richtigen Ordner.')
    SCHRIFTEN.mkdir(parents=True, exist_ok=True)
    host, port = os.environ.get('HOST', '127.0.0.1'), int(os.environ.get('PORT', '8080'))
    s = ThreadingHTTPServer((host, port), Anfrage)
    s.daemon_threads = True
    print(f'Meine Handschrift läuft auf http://{host}:{port}\nApp: {APP}\nSchriften: {SCHRIFTEN}\nHochladen: ' + ('an' if len(CODE) >= 8 else 'aus (UPLOAD_CODE mit mindestens 8 Zeichen setzen)'), flush=True)
    try:
        s.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
