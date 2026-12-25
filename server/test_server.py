#!/usr/bin/env python3
"""Prüft server.py mit einer Wegwerf-App in einem temporären Ordner: python3 server/test_server.py"""
import gzip, http.client, json, os, subprocess, sys, tempfile, time
from pathlib import Path

HIER = Path(__file__).resolve().parent
PORT = int(os.environ.get('TESTPORT', '8791'))
K1, K2 = 'a' * 40, 'b' * 40
CODE = 'Größe-Tinte-9'
schlecht = 0


def ok(name, gut, info=''):
    global schlecht
    schlecht += not gut
    print(('ok     ' if gut else 'FEHLER ') + name, info if not gut else '')


def frage(m, p, b=None, **k):
    c = http.client.HTTPConnection('127.0.0.1', PORT, timeout=10)
    c.request(m, p, b, {a.replace('_', '-'): v for a, v in k.items()})
    r = c.getresponse()
    d = r.read()
    c.close()
    return r.status, d, dict(r.getheaders())


def start(**env):
    p = subprocess.Popen([sys.executable, HIER / 'server.py'], env={**os.environ, 'PORT': str(PORT), **env}, stdout=subprocess.DEVNULL)
    for _ in range(50):
        try:
            frage('GET', '/api/info')
            return p
        except OSError:
            time.sleep(.1)
    raise SystemExit('Server startet nicht')


def stopp(p):
    p.terminate()
    p.wait()


from urllib.parse import quote
with tempfile.TemporaryDirectory() as t:
    app, daten = Path(t) / 'app', Path(t) / 'daten'
    (app / 'fonts').mkdir(parents=True)
    (app / 'vendor/x').mkdir(parents=True)
    (app / 'index.html').write_text('<!DOCTYPE html>\n<html lang="de">' + 'Hallo ' * 900, 'utf-8')
    (app / 'vendor/x/a.mjs').write_text('export{}')
    (app / 'geheim.txt').write_text('privat')
    (app / 'fonts/alt.json').write_text('{"format":"handschrift-locked","name":"Alt"}')
    (Path(t) / 'draussen.json').write_text('{"x":1}')
    try:
        os.symlink(Path(t) / 'draussen.json', app / 'fonts/link.json')
    except OSError:
        pass
    s = start(APP=str(app), DATEN=str(daten), UPLOAD_CODE=CODE)
    try:
        st, d, h = frage('GET', '/')
        ok('Startseite', st == 200 and b'Hallo' in d and h['Content-Type'].startswith('text/html'))
        tag = h['ETag']
        ok('unverändert → 304', frage('GET', '/', If_None_Match=tag)[0] == 304)
        st, d, h = frage('GET', '/', Accept_Encoding='gzip')
        ok('gepackt', h.get('Content-Encoding') == 'gzip' and b'Hallo' in gzip.decompress(d))
        st, d, h = frage('HEAD', '/')
        ok('HEAD ohne Inhalt', st == 200 and d == b'' and int(h['Content-Length']) > 1000)
        ok('Skript-Art', frage('GET', '/vendor/x/a.mjs')[2]['Content-Type'].startswith('text/javascript'))
        for p in ('/geheim.txt', '/../draussen.json', '/fonts/../../draussen.json', '/%2e%2e/draussen.json', '/vendor/../geheim.txt', '/server.py', '/daten/besitzer.json', '/besitzer.json', '/fonts/', '/vendor/', '/fonts/link.json', '/.git/config'):
            ok('gesperrt ' + p, frage('GET', p)[0] == 404, frage('GET', p)[:2])
        ok('Info', json.loads(frage('GET', '/api/info')[1]) == {'app': 'handschrift', 'hochladen': True})
        gut = json.dumps({'format': 'handschrift-locked', 'name': 'Lena', 'd': 'x' * 5000}).encode()
        kopf = {'X_Code': quote(CODE), 'X_Geraet': K1}
        ok('ohne Code', frage('PUT', '/api/fonts/lena.json', gut, X_Geraet=K1)[0] == 401)
        ok('ohne Schlüssel', frage('PUT', '/api/fonts/lena.json', gut, X_Code=quote(CODE))[0] == 400)
        ok('ungeschützte Schrift abgelehnt', frage('PUT', '/api/fonts/lena.json', b'{"format":"handschrift-font"}', **kopf)[0] == 400)
        ok('kein JSON abgelehnt', frage('PUT', '/api/fonts/lena.json', b'<html>', **kopf)[0] == 400)
        for n in ('../lena.json', 'Lena.json', 'index.json', 'x.html', '.json', 'a/b.json', '%2e%2e%2fx.json'):
            ok('Name abgelehnt ' + n, frage('PUT', '/api/fonts/' + n, gut, **kopf)[0] == 400)
        ok('hochgeladen', frage('PUT', '/api/fonts/lena.json', gut, **kopf)[0] == 201)
        L = json.loads(frage('GET', '/api/fonts')[1])
        ok('steht in der Liste', 'lena.json' in [f['file'] for f in L] and 'alt.json' in [f['file'] for f in L], L)
        ok('Liste wie auf GitHub', {'file': 'lena.json'} in json.loads(frage('GET', '/fonts/index.json')[1]))
        ok('abrufbar', frage('GET', '/fonts/lena.json')[1] == gut)
        ok('fremdes Gerät überschreibt nicht', frage('PUT', '/api/fonts/lena.json', gut, X_Code=quote(CODE), X_Geraet=K2)[0] == 409)
        ok('mitgelieferte Schrift bleibt', frage('PUT', '/api/fonts/alt.json', gut, **kopf)[0] == 409)
        neu = gut.replace(b'Lena', b'Lene')
        ok('eigenes Gerät ersetzt', frage('PUT', '/api/fonts/lena.json', neu, **kopf)[0] == 200 and frage('GET', '/fonts/lena.json')[1] == neu)
        ok('fremdes Gerät löscht nicht', frage('DELETE', '/api/fonts/lena.json', X_Code=quote(CODE), X_Geraet=K2)[0] == 403)
        ok('eigenes Gerät löscht', frage('DELETE', '/api/fonts/lena.json', **kopf)[0] == 200 and frage('GET', '/fonts/lena.json')[0] == 404)
        ok('nichts übrig', sorted(p.name for p in (daten / 'fonts').iterdir()) == [])
        st = [frage('PUT', '/api/fonts/z.json', gut, X_Code='falsch', X_Geraet=K1)[0] for _ in range(12)]
        ok('Durchprobieren wird gebremst', st[0] == 401 and st[-1] == 429 and frage('PUT', '/api/fonts/z.json', gut, **kopf)[0] == 429, st)
    finally:
        stopp(s)
    s = start(APP=str(app), DATEN=str(daten), SPERRE='1', UPLOAD_CODE='')
    try:
        ok('Hochladen aus', json.loads(frage('GET', '/api/info')[1])['hochladen'] is False and frage('PUT', '/api/fonts/z.json', gut, **kopf)[0] == 403)
        ok('Sperrseite an', b'data-sperre="1"' in frage('GET', '/')[1])
    finally:
        stopp(s)
    subprocess.run([sys.executable, HIER / 'server.py', '--liste'], env={**os.environ, 'APP': str(app)}, check=True, stdout=subprocess.DEVNULL)
    ok('--liste', {'file': 'alt.json'} in json.loads((app / 'fonts/index.json').read_text()))
print('ALLES OK' if not schlecht else f'{schlecht} FEHLER')
sys.exit(bool(schlecht))
