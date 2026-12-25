#!/usr/bin/env python3
"""Baut das Umzugspaket aus dem Repo: python3 server/paket.py [Ziel.zip] [--mit-schriften]

Ohne --mit-schriften ist keine einzige Handschrift dabei, auch keine verschlüsselte. So kann man das Paket weitergeben."""
import sys, zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
arg = [a for a in sys.argv[1:] if not a.startswith('--')]
mit = '--mit-schriften' in sys.argv
ziel = Path(arg[0] if arg else 'handschrift-paket.zip')
APP = ['index.html', 'sw.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']
NEBEN = ['server.py', 'Dockerfile', 'docker-compose.yml', 'handschrift.service']

with zipfile.ZipFile(ziel, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    def dazu(quelle, name, x=False):
        i = zipfile.ZipInfo('handschrift/' + name, (2026, 1, 1, 0, 0, 0))
        i.compress_type = zipfile.ZIP_DEFLATED
        i.external_attr = (0o755 if x else 0o644) << 16
        z.writestr(i, quelle if isinstance(quelle, bytes) else quelle.read_bytes())
    for n in APP:
        dazu(REPO / n, 'app/' + n)
    for p in sorted((REPO / 'vendor').rglob('*')):
        if p.is_file():
            dazu(p, 'app/' + p.relative_to(REPO).as_posix())
    schriften = sorted(p for p in (REPO / 'fonts').glob('*.json') if p.name != 'index.json') if mit else []
    for p in schriften:
        if b'"handschrift-locked"' not in p.read_bytes()[:400]:
            sys.exit(f'{p.name} ist nicht verschlüsselt und kommt nicht ins Paket.')
        dazu(p, 'app/fonts/' + p.name)
    dazu(('[' + ', '.join('{"file": "%s"}' % p.name for p in schriften) + ']').encode(), 'app/fonts/index.json')
    dazu(b'{"neu": ""}\n', 'app/umzug.json')
    for n in NEBEN:
        dazu(REPO / 'server' / n, n, n.endswith('.py'))
    dazu(REPO / 'server/ANLEITUNG.md', 'ANLEITUNG.md')
    dazu((REPO / 'docs/UEBERGABE.md').read_text(encoding='utf-8').replace('../server/ANLEITUNG.md', 'ANLEITUNG.md').encode(), 'UEBERGABE.md')
print(f'{ziel} ({ziel.stat().st_size / 1e6:.1f} MB, {len(schriften)} Schriften)')
