#!/usr/bin/env python3
"""goodnotes.py – .goodnotes-Dateien lesen und mit echten Stift-Strichen beschreiben.

Nur Python-Standardbibliothek. Optional: ``lz4`` (kleinere Dateien) und
``Pillow`` (Befehl ``render``). Das Dateiformat ist in ``FORMAT.md``
beschrieben; alle Feldnummern unten verweisen darauf.

Befehle::

    python3 goodnotes.py info   Vorlage.goodnotes
    python3 goodnotes.py render Datei.goodnotes ausgabe_ordner/
    python3 goodnotes.py write  Vorlage.goodnotes striche.json Neu.goodnotes [--leeren] [--neue-id]

``write`` nimmt eine von GoodNotes exportierte Datei als Vorlage (Papier,
Seitengröße, Dokument-Einstellungen) und schreibt die Striche aus
``striche.json`` als bearbeitbare Tinte hinein. Fehlende Seiten werden mit
dem Papier der letzten Seite angehängt. Aufbau von ``striche.json``: siehe
FORMAT.md, Abschnitt „Eingabeformat für write“.
"""

from __future__ import annotations

import io
import json
import math
import random
import re
import struct
import sys
import time
import uuid as _uuid
import zipfile
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Sequence, Tuple

# --------------------------------------------------------------------------- #
# Protobuf (ohne Schema)
# --------------------------------------------------------------------------- #

def _uvarint(b: bytes, i: int) -> Tuple[int, int]:
    r = s = 0
    while True:
        c = b[i]
        i += 1
        r |= (c & 0x7F) << s
        s += 7
        if c < 0x80:
            return r, i


def enc_varint(n: int) -> bytes:
    if n < 0:
        n &= (1 << 64) - 1
    out = bytearray()
    while True:
        if n < 0x80:
            out.append(n)
            return bytes(out)
        out.append((n & 0x7F) | 0x80)
        n >>= 7


def pb_parse(b: bytes) -> List[Tuple[int, int, object]]:
    """Liste von (Feldnummer, Wire-Typ, Wert). Wert: int (0), bytes (1, 2, 5)."""
    out, i = [], 0
    while i < len(b):
        key, i = _uvarint(b, i)
        fn, wt = key >> 3, key & 7
        if fn == 0:
            raise ValueError("Feldnummer 0")
        if wt == 0:
            v, i = _uvarint(b, i)
        elif wt == 1:
            v, i = b[i:i + 8], i + 8
        elif wt == 5:
            v, i = b[i:i + 4], i + 4
        elif wt == 2:
            n, i = _uvarint(b, i)
            v, i = b[i:i + n], i + n
            if i > len(b):
                raise ValueError("Länge über Ende")
        else:
            raise ValueError(f"Wire-Typ {wt}")
        out.append((fn, wt, v))
    return out


def pb_get(fields, fn, default=None):
    for f, _, v in fields:
        if f == fn:
            return v
    return default


def pb_enc(fields: Sequence[Tuple[int, str, object]]) -> bytes:
    """fields: (nr, art, wert) mit art 'v' varint, 'b' bytes/str, 'f' float32, 'd' double."""
    out = bytearray()
    for fn, kind, v in fields:
        if kind == "v":
            out += enc_varint(fn << 3) + enc_varint(int(v))
        elif kind == "b":
            if isinstance(v, str):
                v = v.encode()
            out += enc_varint((fn << 3) | 2) + enc_varint(len(v)) + v
        elif kind == "f":
            out += enc_varint((fn << 3) | 5) + struct.pack("<f", v)
        elif kind == "d":
            out += enc_varint((fn << 3) | 1) + struct.pack("<d", v)
        else:
            raise ValueError(kind)
    return bytes(out)


def pb_reenc(fields) -> bytes:
    """Kodiert eine mit pb_parse gelesene Liste wieder (bytegenau)."""
    out = bytearray()
    for fn, wt, v in fields:
        out += enc_varint((fn << 3) | wt)
        if wt == 0:
            out += enc_varint(v)
        elif wt == 2:
            out += enc_varint(len(v)) + v
        else:
            out += v
    return bytes(out)


def read_records(b: bytes) -> List[bytes]:
    """Datei aus Datensätzen mit vorangestellter varint-Länge."""
    out, i = [], 0
    while i < len(b):
        n, i = _uvarint(b, i)
        out.append(b[i:i + n])
        i += n
    return out


def write_records(recs: Sequence[bytes]) -> bytes:
    return b"".join(enc_varint(len(r)) + r for r in recs)


# --------------------------------------------------------------------------- #
# Apple-LZ4-Rahmen (bv41 … bv4$)
# --------------------------------------------------------------------------- #

try:  # optional, nur für kleinere Dateien
    import lz4.block as _lz4
except Exception:  # pragma: no cover
    _lz4 = None


def _lz4_decompress(src: bytes, size: int) -> bytes:
    if _lz4 is not None:
        return _lz4.decompress(src, uncompressed_size=size)
    out, i, n = bytearray(), 0, len(src)
    while i < n:
        tok = src[i]
        i += 1
        lit = tok >> 4
        if lit == 15:
            while True:
                c = src[i]
                i += 1
                lit += c
                if c != 255:
                    break
        out += src[i:i + lit]
        i += lit
        if i >= n:
            break
        off = src[i] | (src[i + 1] << 8)
        i += 2
        ml = tok & 15
        if ml == 15:
            while True:
                c = src[i]
                i += 1
                ml += c
                if c != 255:
                    break
        ml += 4
        st = len(out) - off
        for j in range(ml):
            out.append(out[st + j])
    return bytes(out)


def _lz4_literal_block(data: bytes) -> bytes:
    """Gültiger LZ4-Block, der nur aus Literalen besteht (keine Kompression)."""
    n = len(data)
    if n < 15:
        return bytes([n << 4]) + data
    out = bytearray([0xF0])
    rest = n - 15
    while rest >= 255:
        out.append(255)
        rest -= 255
    out.append(rest)
    return bytes(out) + data


def apple_lz4_decode(blob: bytes) -> bytes:
    out, i = bytearray(), 0
    while i < len(blob):
        m = blob[i:i + 4]
        if m == b"bv4$":
            break
        if m == b"bv41":
            raw, cs = struct.unpack_from("<II", blob, i + 4)
            out += _lz4_decompress(blob[i + 12:i + 12 + cs], raw)
            i += 12 + cs
        elif m == b"bv4-":
            (raw,) = struct.unpack_from("<I", blob, i + 4)
            out += blob[i + 8:i + 8 + raw]
            i += 8 + raw
        else:
            raise ValueError(f"unbekannter LZ4-Block {m!r}")
    return bytes(out)


def apple_lz4_encode(data: bytes, chunk: int = 32768) -> bytes:
    out = bytearray()
    for p in range(0, len(data), chunk):
        part = data[p:p + chunk]
        if _lz4 is not None:
            comp = _lz4.compress(part, store_size=False)
        else:
            comp = _lz4_literal_block(part)
        out += b"bv41" + struct.pack("<II", len(part), len(comp)) + comp
    return bytes(out + b"bv4$")


# --------------------------------------------------------------------------- #
# tpl-Container (Strich-Geometrie)
# --------------------------------------------------------------------------- #

def _sig_parse(sig: str, i: int = 0):
    out = []
    while i < len(sig):
        c = sig[i]
        if c in "AS":
            sub, i = _sig_parse(sig, i + 2)
            out.append((c, sub))
        elif c == ")":
            return out, i + 1
        else:
            out.append(c)
            i += 1
    return out, i


def _tpl_read(raw, types, off):
    vals = []
    for t in types:
        if isinstance(t, tuple):
            k, sub = t
            if k == "S":
                v, off = _tpl_read(raw, sub, off)
                vals.append(tuple(v))
            else:
                (n,) = struct.unpack_from("<I", raw, off)
                off += 4
                arr = []
                for _ in range(n):
                    v, off = _tpl_read(raw, sub, off)
                    arr.append(v[0] if len(sub) == 1 else tuple(v))
                vals.append(arr)
        elif t == "v":
            vals.append(struct.unpack_from("<H", raw, off)[0])
            off += 2
        elif t in "uf":
            vals.append(struct.unpack_from("<f", raw, off)[0])
            off += 4
        else:
            raise ValueError(f"tpl-Typ {t!r}")
    return vals, off


def tpl_decode(raw: bytes) -> Tuple[str, list]:
    if raw[:4] != b"tpl\0":
        raise ValueError("kein tpl")
    end = raw.index(b"\0", 8)
    sig = raw[8:end].decode("ascii")
    vals, off = _tpl_read(raw, _sig_parse(sig)[0], end + 1)
    if off != len(raw):
        raise ValueError("tpl: Restbytes")
    return sig, vals


def _tpl_write(types, vals, out: bytearray):
    for t, v in zip(types, vals):
        if isinstance(t, tuple):
            k, sub = t
            if k == "S":
                _tpl_write(sub, v, out)
            else:
                out += struct.pack("<I", len(v))
                for e in v:
                    _tpl_write(sub, [e] if len(sub) == 1 else e, out)
        elif t == "v":
            out += struct.pack("<H", v)
        else:
            out += struct.pack("<f", v)


def tpl_encode(sig: str, vals: list) -> bytes:
    body = bytearray()
    _tpl_write(_sig_parse(sig)[0], vals, body)
    head = sig.encode("ascii") + b"\0"
    total = 8 + len(head) + len(body)
    return b"tpl\0" + struct.pack("<I", total) + head + bytes(body)


SIG_FUELLER = "vA(v)A(u)A(u)A(v)A(v)A(u)A(u)A(u)A(u)A(v)"
SIG_KULI = "vuA(v)A(S(uu))A(S(uuuu))vA(f)"

# --------------------------------------------------------------------------- #
# Geometrie
# --------------------------------------------------------------------------- #

Pt = Tuple[float, float, float]  # x, y, halbe Breite (Füller) bzw. ignoriert


def smooth_quads(samples: Sequence[Pt]) -> Tuple[Pt, List[Tuple[Pt, Pt]]]:
    """Mittelpunkt-Glättung wie GoodNotes: Kontrollpunkt = Abtastpunkt,
    Endpunkt = Mitte zum nächsten Abtastpunkt; das letzte Stück endet im
    letzten Abtastpunkt."""
    s = list(samples)
    if len(s) == 1:
        s.append((s[0][0] + 0.15, s[0][1], s[0][2]))
    mid = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    if len(s) == 2:
        return s[0], [(mid(s[0], s[1]), s[1])]
    quads = []
    for i in range(1, len(s) - 2):
        quads.append((s[i], mid(s[i], s[i + 1])))
    quads.append((s[-2], s[-1]))
    return s[0], quads


def _qb(p0, c, p1, t):
    a, b, d = (1 - t) ** 2, 2 * (1 - t) * t, t * t
    return tuple(a * p0[k] + b * c[k] + d * p1[k] for k in range(3))


def _qd(p0, c, p1, t):
    return tuple(2 * (1 - t) * (c[k] - p0[k]) + 2 * t * (p1[k] - c[k]) for k in range(3))


def _envelope(p0, c, p1, t, side):
    """Punkt der Hüllkurve (side +1 = Seite A, -1 = Seite B) bei t."""
    x, y, r = _qb(p0, c, p1, t)
    dx, dy, dr = _qd(p0, c, p1, t)
    L = math.hypot(dx, dy)
    if L < 1e-9:  # Ableitung 0: Richtung aus der Sehne
        dx, dy = p1[0] - p0[0], p1[1] - p0[1]
        L = math.hypot(dx, dy)
        if L < 1e-9:
            dx, dy, L = 1.0, 0.0, 1.0
        k = 0.0
    else:
        k = max(-0.95, min(0.95, dr / L))
    tx, ty = dx / L, dy / L
    nx, ny = -ty * side, tx * side  # Seite A: Winkel(Richtung)+90°
    q = math.sqrt(1 - k * k)
    return (x + r * (-k * tx + q * nx), y + r * (-k * ty + q * ny))


def _offset_cubics(p0, c, p1, side, t0, t1, pieces):
    """Kubische Annäherung der Hüllkurve zwischen t0 und t1 (Hermite)."""
    out = []
    h = 1e-4
    ts = [t0 + (t1 - t0) * i / pieces for i in range(pieces + 1)]
    for a, b in zip(ts, ts[1:]):
        A = _envelope(p0, c, p1, a, side)
        B = _envelope(p0, c, p1, b, side)
        def der(t):
            lo, hi = max(0.0, t - h), min(1.0, t + h)
            P, Q = _envelope(p0, c, p1, lo, side), _envelope(p0, c, p1, hi, side)
            return ((Q[0] - P[0]) / (hi - lo), (Q[1] - P[1]) / (hi - lo))
        da, db = der(a), der(b)
        s = (b - a) / 3
        out.append((A[0] + da[0] * s, A[1] + da[1] * s, B[0] - db[0] * s, B[1] - db[1] * s, B[0], B[1]))
    return out


def fountain_outline(start: Pt, quads: List[Tuple[Pt, Pt]]):
    """Berechnet den Umriss-Cache des Füllers (Arrays 4–10, siehe FORMAT.md)."""
    counts, codes, moves, cubics, arcs, arcflags = [], [], [], [], [], []
    prev = start
    for c, e in quads:
        p0, p1 = prev, e
        n0 = len(codes)
        chord = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
        pieces = 1 if chord < 24 else (2 if chord < 60 else 3)
        a0 = _envelope(p0, c, p1, 0.0, +1)
        moves += [a0[0], a0[1]]
        codes.append(0)
        for cu in _offset_cubics(p0, c, p1, +1, 0.0, 1.0, pieces):
            cubics += cu
            codes.append(2)
        # Bogen um den Endpunkt, im Uhrzeigersinn (fallende Winkel)
        A1 = _envelope(p0, c, p1, 1.0, +1)
        B1 = _envelope(p0, c, p1, 1.0, -1)
        arcs += [p1[0], p1[1], p1[2], math.atan2(A1[1] - p1[1], A1[0] - p1[0]),
                 math.atan2(B1[1] - p1[1], B1[0] - p1[0])]
        arcflags.append(1)
        codes.append(3)
        for cu in _offset_cubics(p0, c, p1, -1, 1.0, 0.0, pieces):
            cubics += cu
            codes.append(2)
        B0 = _envelope(p0, c, p1, 0.0, -1)
        arcs += [p0[0], p0[1], p0[2], math.atan2(B0[1] - p0[1], B0[0] - p0[0]),
                 math.atan2(a0[1] - p0[1], a0[0] - p0[0])]
        arcflags.append(1)
        codes.append(3)
        counts.append(len(codes) - n0)
        prev = e
    return counts, codes, moves, [], cubics, arcs, arcflags


def thin_points(pts: Sequence[Pt], min_dist: float) -> List[Pt]:
    """Punkte ausdünnen: GoodNotes speichert etwa einen Punkt pro Canvas-Einheit."""
    if len(pts) < 3 or min_dist <= 0:
        return list(pts)
    out = [pts[0]]
    for p in pts[1:-1]:
        if math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) >= min_dist:
            out.append(p)
    last = pts[-1]
    if len(out) > 1 and math.hypot(last[0] - out[-1][0], last[1] - out[-1][1]) < min_dist / 2:
        out[-1] = last
    else:
        out.append(last)
    return out


def encode_fountain(samples: Sequence[Pt]) -> bytes:
    """samples: (x, y, halbe Breite) in Canvas-Einheiten."""
    start, quads = smooth_quads(samples)
    flags = [0] + [1] * len(quads)
    segs = []
    for c, e in quads:
        segs += [c[0], c[1], c[2], e[0], e[1], e[2]]
    cache = fountain_outline(start, quads)
    return tpl_encode(SIG_FUELLER, [2, flags, [start[0], start[1], start[2]], segs, *cache])


def encode_ballpoint(samples: Sequence[Pt], width: float) -> bytes:
    """width: gespeicherte Breite (gezeichnet als width * 11/12 Canvas-Einheiten)."""
    start, quads = smooth_quads(samples)
    flags = [0] + [1] * len(quads)
    qs = [(c[0], c[1], e[0], e[1]) for c, e in quads]
    return tpl_encode(SIG_KULI, [2, width, flags, [(start[0], start[1])], qs, 1, []])


# --------------------------------------------------------------------------- #
# Dokument lesen
# --------------------------------------------------------------------------- #

def _s(v) -> str:
    return v.decode("utf-8", "replace") if isinstance(v, (bytes, bytearray)) else str(v)


def _f32(v) -> float:
    return struct.unpack("<f", v)[0]


@dataclass
class Page:
    note_id: str                      # Dateiname notes/<note_id>
    page_id: str                      # ID im Ereignis-Log (letzte Ziffer -1)
    layer_id: Optional[str] = None
    key: str = ""                     # Sortierschlüssel (Reihenfolge)
    canvas: Tuple[float, float] = (1091.0, 1543.0)
    paper: Optional[str] = None       # Anhang-ID des Papier-PDFs
    template: str = ""


@dataclass
class Document:
    files: Dict[str, bytes]
    names: List[str]
    doc_id: str = ""
    title: str = ""
    device: int = 0
    schema: int = 24
    pages: List[Page] = field(default_factory=list)
    events: List[bytes] = field(default_factory=list)

    @classmethod
    def load(cls, path: str) -> "Document":
        with zipfile.ZipFile(path) as z:
            names = z.namelist()
            files = {n: z.read(n) for n in names}
        d = cls(files, names)
        sch = pb_parse(files.get("schema.pb", b""))
        d.schema = pb_get(sch, 1, 24)
        d._read_events()
        return d

    # -- Ereignis-Log --------------------------------------------------------
    def _read_events(self):
        self.events = read_records(self.files.get("index.events.pb", b""))
        layers: Dict[str, dict] = {}
        pages: Dict[str, dict] = {}
        deleted = set()
        for rec in self.events:
            top = pb_parse(rec)
            for fn, wt, v in top:
                if fn == 1 or wt != 2:
                    continue
                f = pb_parse(v)
                if fn == 30:  # Dokument
                    self.doc_id = _s(pb_get(f, 1, b""))
                    t = pb_get(f, 2)
                    if t:
                        self.title = _s(pb_get(pb_parse(t), 1, b""))
                    self.device = pb_get(f, 13, self.device)
                elif fn == 2:  # Papier-Ebene
                    lid = _s(pb_get(f, 2, b""))
                    L = layers.setdefault(lid, {})
                    if pb_get(f, 4):
                        L["paper"] = _s(pb_get(f, 4))
                    sz = pb_get(f, 8)
                    if sz:
                        s = pb_parse(sz)
                        L["canvas"] = (_f32(pb_get(s, 1, b"\0\0\0\0")), _f32(pb_get(s, 2, b"\0\0\0\0")))
                    if pb_get(f, 9):
                        L["template"] = _s(pb_get(f, 9))
                elif fn in (54, 55):  # Seite anlegen / ändern
                    pid = _s(pb_get(f, 2, b""))
                    P = pages.setdefault(pid, {"order": len(pages)})
                    for sub, name in ((3, "layer"), (4, "key")):
                        reg = pb_get(f, sub) if fn == 54 else (pb_get(f, 3) if sub == 4 else None)
                        if reg:
                            r = pb_parse(reg)
                            ver = pb_parse(pb_get(r, 2, b""))
                            cnt = pb_get(ver, 1, 0)
                            if cnt >= P.get(name + "_v", -1):
                                P[name] = _s(pb_get(r, 1, b""))
                                P[name + "_v"] = cnt
                elif fn == 56:
                    deleted.add(_s(pb_get(f, 2, b"")))
        note_files = {n[6:] for n in self.names if n.startswith("notes/")}
        out = []
        for pid, P in pages.items():
            if pid in deleted:
                continue
            nid = next((n for n in note_files if n[:-1] == pid[:-1] and n != pid), None)
            if nid is None:
                continue
            L = layers.get(P.get("layer", ""), {})
            out.append(Page(nid, pid, P.get("layer"), P.get("key", ""),
                            L.get("canvas", (1091.0, 1543.0)), L.get("paper"), L.get("template", "")))
        out.sort(key=lambda p: p.key.encode())
        self.pages = out
        if not self.device:
            for n in self.names:
                if n.startswith("notes/"):
                    for r in read_records(self.files[n]):
                        dv = pb_get(pb_parse(r), 8)
                        if isinstance(dv, int) and dv > 1 << 32:
                            self.device = dv
                            break

    # -- Seiteninhalt --------------------------------------------------------
    def page_objects(self, page: Page):
        """[(header_fields, kind, body_fields)] lebender Objekte in Dateireihenfolge."""
        recs = read_records(self.files.get("notes/" + page.note_id, b""))
        out, hdr = [], None
        for r in recs:
            top = pb_parse(r)
            if len(top) == 1 and top[0][1] == 2:
                body = pb_parse(top[0][2])
                if hdr is not None and pb_get(hdr, 3) != 1 and pb_get(body, 14) != 1:
                    out.append((hdr, top[0][0], body))
                hdr = None
            else:
                hdr = top
        return out

    def strokes(self, page: Page):
        """Gezeichnete Striche: dict(kind, color, width, subpaths, outline)."""
        res = []
        objs = self.page_objects(page)
        objs.sort(key=lambda o: _zorder(o[2], o[1]))
        for hdr, kind, body in objs:
            if kind != 7:
                continue
            raw = apple_lz4_decode(pb_get(body, 2, b""))
            try:
                sig, V = tpl_decode(raw)
            except Exception:
                continue
            col = _color(pb_get(body, 4))
            st = {"pen": pb_get(body, 3, 0), "color": col, "sig": sig}
            if sig.startswith("vA(v)A(u)A(u)"):
                st["kind"] = "fueller"
                st["path"] = _path_pressure(V)
                st["outline"] = _outline_from_cache(V)
            elif sig.startswith("vuA(v)A(S(uu))A(S(uuuu))"):
                st["kind"] = "kuli"
                st["width"] = V[1] * 11 / 12
                st["path"] = _path_uniform(V)
            else:
                continue
            if st["path"]:
                res.append(st)
        return res

    # -- Schreiben -----------------------------------------------------------
    def save(self, path: str):
        with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
            for n in self.names:
                z.writestr(n, self.files[n])


# Feld des Ebenen-Registers (Zeichenreihenfolge) je Objektart: Strich 7, Bild 5, Füllung 3
_Z_FIELD = {7: 7, 1: 5, 9: 3}


def _zorder(body, kind: int = 7) -> int:
    try:
        r = pb_get(body, _Z_FIELD.get(kind, 7))
        if not isinstance(r, (bytes, bytearray)) or not r:
            return 0
        inner = pb_get(pb_parse(r), 1)
        return pb_get(pb_parse(inner), 1, 0) if inner else 0
    except (ValueError, IndexError):
        return 0


def _color(v) -> Tuple[float, float, float, float]:
    if not v:
        return (0, 0, 0, 1)
    f = {fn: _f32(x) for fn, wt, x in pb_parse(v) if wt == 5}
    return (f.get(1, 0.0), f.get(2, 0.0), f.get(3, 0.0), f.get(4, 0.0))


def _sample_quad(p0, c, p1, out, steps=6):
    for i in range(1, steps + 1):
        out.append(_qb(p0, c, p1, i / steps))


def _path_pressure(V):
    flags, st, sg = V[1], V[2], V[3]
    paths, si, gi = [], 0, 0
    for f in flags:
        extra = 1 if f & 4 else 0
        if f & 1 == 0:
            paths.append([tuple(st[si:si + 3])])
            si += 3 + extra
        else:
            c, e = tuple(sg[gi:gi + 3]), tuple(sg[gi + 3:gi + 6])
            gi += 6 + 3 * extra
            if paths:
                _sample_quad(paths[-1][-1], c, e, paths[-1])
    return paths


def _path_uniform(V):
    flags, mv, qs = V[2], V[3], V[4]
    paths, mi, qi = [], 0, 0
    for f in flags:
        if f & 1 == 0:
            paths.append([(mv[mi][0], mv[mi][1], 0.0)])
            mi += 1
        else:
            cx, cy, ex, ey = qs[qi][:4]
            qi += 1
            if paths:
                _sample_quad(paths[-1][-1], (cx, cy, 0), (ex, ey, 0), paths[-1])
    return paths


def _outline_from_cache(V):
    """Polygone aus dem Umriss-Cache (0 move, 2 kubisch, 3 Bogen)."""
    if len(V) < 11:
        return []
    codes, mv, cu, arcs = V[5], V[6], V[8], V[9]
    polys, cur, mi, ci, ai = [], None, 0, 0, 0
    for code in codes:
        if code == 0:
            cur = [(mv[2 * mi], mv[2 * mi + 1])]
            polys.append(cur)
            mi += 1
        elif code == 2:
            x1, y1, x2, y2, x3, y3 = cu[6 * ci:6 * ci + 6]
            ci += 1
            x0, y0 = cur[-1]
            for i in range(1, 7):
                t = i / 6
                a, b, c, d = (1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3
                cur.append((a * x0 + b * x1 + c * x2 + d * x3, a * y0 + b * y1 + c * y2 + d * y3))
        elif code == 3:
            cx, cy, r, a0, a1 = arcs[5 * ai:5 * ai + 5]
            ai += 1
            while a1 > a0:  # im Uhrzeigersinn: fallende Winkel
                a1 -= 2 * math.pi
            n = max(2, int((a0 - a1) / 0.3))
            for i in range(n + 1):
                a = a0 + (a1 - a0) * i / n
                cur.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        else:  # selten (z. B. 6 bei Klebeband) – unbekannt, überspringen
            return polys
    return polys


# --------------------------------------------------------------------------- #
# Striche und Seiten hinzufügen
# --------------------------------------------------------------------------- #

def new_uuid() -> str:
    return str(_uuid.uuid4()).upper()


def _rand32() -> int:
    return random.getrandbits(32)


def _ver(counter: int, rnd: Optional[int] = None) -> bytes:
    return pb_enc([(1, "v", counter), (2, "v", _rand32() if rnd is None else rnd)])


def _color_msg(rgba) -> bytes:
    return pb_enc([(i + 1, "f", float(c)) for i, c in enumerate(rgba) if c != 0])


def parse_color(c) -> Tuple[float, float, float, float]:
    if isinstance(c, str):
        h = c.lstrip("#")
        if len(h) in (3, 4):
            h = "".join(ch * 2 for ch in h)
        vals = [int(h[i:i + 2], 16) / 255 for i in range(0, len(h), 2)]
        if len(vals) == 3:
            vals.append(1.0)
        return tuple(vals)
    c = list(c)
    if len(c) == 3:
        c.append(1.0)
    if max(c) > 1:
        c = [x / 255 for x in c[:3]] + [c[3] if c[3] <= 1 else c[3] / 255]
    return tuple(c)


class Writer:
    """Hängt Striche und Seiten an ein geladenes Dokument an."""

    def __init__(self, doc: Document):
        self.doc = doc
        self.hlc = self._max_hlc()
        self._floor: Dict[str, Tuple[int, int]] = {}  # Seite -> (seq, z) vor dem Leeren

    def _max_hlc(self) -> int:
        m = 0
        for rec in self.doc.events:
            for fn, wt, v in pb_parse(rec):
                if wt == 2 and fn != 1:
                    for f2, w2, x in pb_parse(v):
                        if w2 == 0 and 10 ** 12 <= x < 10 ** 13:
                            m = max(m, x)
        return m or int(time.time() * 1000)

    def _tick(self) -> int:
        # GoodNotes zählt diese Uhr nur hoch (sie bleibt beim Anlegedatum des
        # Dokuments stehen), daher: letzter Wert + 1
        self.hlc += 1
        return self.hlc

    # -- Striche -------------------------------------------------------------
    def _page_state(self, page: Page):
        recs = read_records(self.doc.files.get("notes/" + page.note_id, b""))
        seq, z = self._floor.get(page.note_id, (0, 0))
        h14 = 5381
        for r in recs:
            top = pb_parse(r)
            if len(top) == 1 and top[0][1] == 2:
                z = max(z, _zorder(pb_parse(top[0][2]), top[0][0]))
            else:
                seq = max(seq, pb_get(top, 9, 0))
                h14 = pb_get(top, 14, h14)
        return recs, seq, z, h14

    def clear_page(self, page: Page):
        _, seq, z, _ = self._page_state(page)
        self._floor[page.note_id] = (seq, z)  # Laufnummern nicht zurückdrehen
        self.doc.files["notes/" + page.note_id] = b""
        # Handschrift-Suchindex der Seite verwerfen (GoodNotes erstellt ihn neu)
        sp = "search/" + page.note_id
        if sp in self.doc.files:
            self._drop_search(page.note_id)

    def _drop_search(self, note_id: str):
        sp = "search/" + note_id
        self.doc.files.pop(sp, None)
        if sp in self.doc.names:
            self.doc.names.remove(sp)
        recs = [r for r in read_records(self.doc.files.get("index.search.pb", b""))
                if _s(pb_get(pb_parse(r), 1, b"")) != note_id]
        self.doc.files["index.search.pb"] = write_records(recs)

    def add_strokes(self, page: Page, strokes: Sequence[dict], min_dist: float = 0.8):
        """strokes: dict(pen='fueller'|'kuli', color=rgba, points=[(x,y,w)], width=…)
        Koordinaten in Canvas-Einheiten; w = volle Strichbreite."""
        recs, seq, z, h14 = self._page_state(page)
        dev = self.doc.device
        sch = self.doc.schema
        for s in strokes:
            pts = [tuple(p[:3]) if len(p) >= 3 else (p[0], p[1], s.get("width", 2.0)) for p in s["points"]]
            pts = thin_points(pts, min_dist)
            if not pts:
                continue
            oid = new_uuid()
            seq += 1
            z += 1
            vr = _rand32()
            if s.get("pen", "fueller") == "kuli":
                w = s.get("width") or (sum(p[2] for p in pts) / len(pts))
                blob = encode_ballpoint(pts, w * 12 / 11)
                pen = None
            else:
                blob = encode_fountain([(x, y, max(0.05, w / 2)) for x, y, w in pts])
                pen = 1
            hdr = pb_enc([(1, "b", oid), (2, "b", _ver(2, vr)), (8, "v", dev), (9, "v", seq),
                          (14, "v", h14), (16, "v", sch)])
            body = [(1, "b", oid), (2, "b", apple_lz4_encode(blob))]
            if pen:
                body.append((3, "v", pen))
            body += [(4, "b", _color_msg(s.get("color", (0, 0, 0, 1)))), (6, "b", b""),
                     (7, "b", pb_enc([(1, "b", _ver(z))])), (9, "b", b""),
                     (15, "b", _ver(2, vr)), (20, "b", b""), (21, "v", sch)]
            recs.append(hdr)
            recs.append(pb_enc([(7, "b", pb_enc(body))]))
        self.doc.files["notes/" + page.note_id] = write_records(recs)

    # -- Seiten --------------------------------------------------------------
    def _find_event(self, kind: int, key_field: int, value: str) -> Optional[bytes]:
        for rec in self.doc.events:
            top = pb_parse(rec)
            for fn, wt, v in top:
                if fn == kind and wt == 2 and _s(pb_get(pb_parse(v), key_field, b"")) == value:
                    return rec
        return None

    def _restamp(self, inner: List, kind_fields: Dict[int, object]) -> bytes:
        """Ereignis klonen: neue Ereignis-ID (f11), Uhrzeit (f10), HLC."""
        out = []
        for fn, wt, v in inner:
            if fn in kind_fields:
                nv = kind_fields[fn]
                if isinstance(nv, int):
                    out.append((fn, 0, nv))
                else:
                    out.append((fn, 2, nv.encode() if isinstance(nv, str) else nv))
            elif fn == 10 and wt == 1:
                out.append((fn, wt, struct.pack("<d", time.time() * 1000)))
            elif fn == 11 and wt == 2:
                out.append((fn, wt, new_uuid().encode()))
            elif wt == 0 and 10 ** 12 <= v < 10 ** 13:
                out.append((fn, wt, self._tick()))
            elif wt == 2 and _is_register(v):
                out.append((fn, wt, _rerand_register(v)))
            else:
                out.append((fn, wt, v))
        return pb_reenc(out)

    def add_page(self, like: Page) -> Page:
        """Neue leere Seite mit demselben Papier wie ``like`` ans Ende anhängen."""
        lay = self._find_event(2, 2, like.layer_id or "")
        pg = self._find_event(54, 2, like.page_id)
        if lay is None or pg is None:
            raise RuntimeError("Vorlage-Seite nicht im Ereignis-Log gefunden")
        # IDs: Seite gerade letzte Ziffer, Notizdatei = Seite + 1
        while True:
            nid = new_uuid()
            if nid[-1] in "13579BDF":
                break
        pid = nid[:-1] + "0123456789ABCDEF"[int(nid[-1], 16) - 1]
        lid = new_uuid()
        maxkey = max((p.key for p in self.doc.pages), key=lambda k: k.encode(), default="P")
        n_new = sum(1 for p in self.doc.pages if p.key.startswith(maxkey) and p.key != maxkey)
        key = _key_after(maxkey, n_new)

        lay_top = pb_parse(lay)
        lay_kind = next(v for fn, wt, v in lay_top if fn == 2)
        lay_new = self._restamp(pb_parse(lay_kind), {2: lid})
        self.doc.events.append(pb_enc([(1, "b", lid), (2, "b", lay_new)]))

        pg_top = pb_parse(pg)
        pg_kind = pb_parse(next(v for fn, wt, v in pg_top if fn == 54))
        fixed = {2: pid}
        for fn, wt, v in pg_kind:
            if fn == 3:
                fixed[3] = pb_enc([(1, "b", lid), (2, "b", _ver(1))])
            elif fn == 4:
                fixed[4] = pb_enc([(1, "b", key), (2, "b", _ver(1))])
        pg_new = self._restamp(pg_kind, fixed)
        self.doc.events.append(pb_enc([(1, "b", pid), (54, "b", pg_new)]))
        self.doc.files["index.events.pb"] = write_records(self.doc.events)

        self.doc.files["notes/" + nid] = b""
        self.doc.names.append("notes/" + nid)
        idx = read_records(self.doc.files.get("index.notes.pb", b""))
        idx.append(pb_enc([(1, "b", nid), (2, "b", "notes/" + nid)]))
        self.doc.files["index.notes.pb"] = write_records(idx)
        page = Page(nid, pid, lid, key, like.canvas, like.paper, like.template)
        self.doc.pages.append(page)
        return page

    def set_title(self, title: str):
        """Titel-Register im Dokument-Ereignis (30, Feld 2) ersetzen."""
        for i, rec in enumerate(self.doc.events):
            top = pb_parse(rec)
            if not any(fn == 30 for fn, _, _ in top):
                continue
            new_top = []
            for fn, wt, v in top:
                if fn == 30:
                    inner = []
                    for f2, w2, x in pb_parse(v):
                        if f2 == 2:
                            old = pb_parse(x)
                            cnt = pb_get(pb_parse(pb_get(old, 2, b"")), 1, 1)
                            x = pb_enc([(1, "b", title), (2, "b", _ver(cnt + 1))])
                        inner.append((f2, w2, x))
                    v = pb_reenc(inner)
                new_top.append((fn, wt, v))
            self.doc.events[i] = pb_reenc(new_top)
            self.doc.files["index.events.pb"] = write_records(self.doc.events)
            self.doc.title = title
            return
        raise RuntimeError("kein Dokument-Ereignis (30) gefunden")

    def rename_document(self, new_id: Optional[str] = None) -> str:
        """Dokument-ID überall ersetzen (gleiche Länge, Protobuf bleibt gültig)."""
        old = self.doc.doc_id.encode()
        new = (new_id or new_uuid()).encode()
        for n in list(self.doc.files):
            if n.endswith(".pb") or n.startswith(("notes/", "search/")):
                self.doc.files[n] = self.doc.files[n].replace(old, new)
        self.doc.events = read_records(self.doc.files["index.events.pb"])
        self.doc.doc_id = new.decode()
        return self.doc.doc_id


def _is_register(v: bytes) -> bool:
    """{1: Wert?, 2: {1: Zähler, 2: Zufall}} – Versionsregister erkennen."""
    try:
        f = pb_parse(v)
        r = pb_get(f, 2)
        if not isinstance(r, (bytes, bytearray)):
            return False
        g = pb_parse(r)
        return [x[0] for x in g] in ([1, 2], [2]) and all(w == 0 for _, w, _ in g)
    except Exception:
        return False


def _rerand_register(v: bytes) -> bytes:
    out = []
    for fn, wt, x in pb_parse(v):
        if fn == 2 and wt == 2:
            g = pb_parse(x)
            x = _ver(pb_get(g, 1, 1) or 1)
        out.append((fn, wt, x))
    return pb_reenc(out)


_KEY_ALPHA = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"


def _key_after(maxkey: str, i: int) -> str:
    """Sortierschlüssel nach maxkey; gleich lange Endungen halten die Reihenfolge."""
    a = _KEY_ALPHA
    return maxkey + a[(i // len(a)) % len(a)] + a[i % len(a)]


# --------------------------------------------------------------------------- #
# Rendern (Kontrolle)
# --------------------------------------------------------------------------- #

def render_page(doc: Document, page: Page, path: str, scale: float = 1.0, use_cache: bool = True):
    render_image(doc, page, scale, use_cache).save(path)


def render_image(doc: Document, page: Page, scale: float = 1.0, use_cache: bool = True):
    """Striche einer Seite als PIL-Bild (ohne Papier/Bilder – nur zur Kontrolle)."""
    from PIL import Image, ImageDraw
    W, H = page.canvas
    img = Image.new("RGB", (int(W * scale), int(H * scale)), "white")
    dr = ImageDraw.Draw(img)
    for st in doc.strokes(page):
        r, g, b, a = st["color"]
        a = a or 1.0
        col = tuple(int(255 * (1 - a) + 255 * c * a) for c in (r, g, b))
        if st["kind"] == "fueller" and use_cache and st.get("outline"):
            for poly in st["outline"]:
                if len(poly) > 2:
                    dr.polygon([(x * scale, y * scale) for x, y in poly], fill=col)
        else:
            for sub in st["path"]:
                for p, q in zip(sub, sub[1:] or sub):
                    w = st.get("width") or (p[2] + q[2])  # Füller: halbe Breiten
                    dr.line([(p[0] * scale, p[1] * scale), (q[0] * scale, q[1] * scale)],
                            fill=col, width=max(1, int(round(w * scale))))
                    rr = w * scale / 2
                    dr.ellipse([q[0] * scale - rr, q[1] * scale - rr, q[0] * scale + rr, q[1] * scale + rr], fill=col)
    return img


def make_thumbnail(doc: Document) -> bool:
    """thumbnail.jpg aus Seite 1 neu zeichnen (nur Striche). Ohne Pillow: alt lassen."""
    try:
        from PIL import Image
    except Exception:
        return False
    if not doc.pages:
        return False
    old = doc.files.get("thumbnail.jpg")
    size = (350, 499)
    if old:
        try:
            size = Image.open(io.BytesIO(old)).size
        except Exception:
            pass
    page = doc.pages[0]
    img = render_image(doc, page, scale=size[1] / page.canvas[1] * 2).resize(size, Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=85)
    doc.files["thumbnail.jpg"] = buf.getvalue()
    if "thumbnail.jpg" not in doc.names:
        doc.names.append("thumbnail.jpg")
    return True


# --------------------------------------------------------------------------- #
# Kommandozeile
# --------------------------------------------------------------------------- #

def cmd_info(path):
    d = Document.load(path)
    print(f"Dokument {d.doc_id}  Titel {d.title!r}  Schema {d.schema}  Gerät {d.device}")
    for i, p in enumerate(d.pages, 1):
        objs = d.page_objects(p)
        n = sum(1 for o in objs if o[1] == 7)
        print(f"Seite {i}: notes/{p.note_id}  Canvas {p.canvas[0]:.2f}×{p.canvas[1]:.2f}  "
              f"Papier {p.paper}  Vorlage {p.template!r}  Schlüssel {p.key!r}  Striche {n}  Objekte {len(objs)}")


def cmd_render(path, outdir, cache=True):
    import os
    os.makedirs(outdir, exist_ok=True)
    d = Document.load(path)
    for i, p in enumerate(d.pages, 1):
        f = os.path.join(outdir, f"seite_{i}.png")
        render_page(d, p, f, use_cache=cache)
        print(f)


def cmd_write(tpl_path, json_path, out_path, clear=False, new_id=False):
    spec = json.load(open(json_path, encoding="utf-8"))
    d = Document.load(tpl_path)
    w = Writer(d)
    if new_id:
        print("neue Dokument-ID", w.rename_document())
    if not d.pages:
        raise SystemExit("Vorlage hat keine Seiten")
    if spec.get("titel"):
        w.set_title(spec["titel"])
    if clear:
        for p in d.pages:
            w.clear_page(p)
    unit = spec.get("einheit", "pt")
    for i, sp in enumerate(spec.get("seiten", [])):
        while i >= len(d.pages):
            w.add_page(d.pages[-1])
        page = d.pages[i]
        if unit == "canvas":
            k = 1.0
        else:
            src_w = spec.get("seitenbreite") or page.canvas[0] * 6 / 11
            k = page.canvas[0] / src_w
        strokes = []
        for st in sp.get("striche", []):
            pen = "kuli" if st.get("stift") in ("kuli", "kugelschreiber", "gleich") else "fueller"
            col = parse_color(st.get("farbe", "#1e1b1b"))
            pts = [(p[0] * k, p[1] * k, (p[2] if len(p) > 2 else st.get("breite", 1.0)) * k)
                   for p in st["punkte"]]
            strokes.append({"pen": pen, "color": col, "points": pts,
                            "width": st["breite"] * k if st.get("breite") else None})
        w.add_strokes(page, strokes)
    if clear or not spec.get("vorschau_behalten"):
        make_thumbnail(d)
    d.save(out_path)
    print(f"{out_path}: {len(d.pages)} Seite(n)")


def main(argv):
    if len(argv) < 2 or argv[1] in ("-h", "--help"):
        print(__doc__)
        return
    cmd, args = argv[1], [a for a in argv[2:] if not a.startswith("--")]
    opts = {a for a in argv[2:] if a.startswith("--")}
    if cmd == "info":
        cmd_info(args[0])
    elif cmd == "render":
        cmd_render(args[0], args[1], cache="--ohne-cache" not in opts)
    elif cmd == "write":
        cmd_write(args[0], args[1], args[2], clear="--leeren" in opts, new_id="--neue-id" in opts)
    else:
        print(__doc__)


if __name__ == "__main__":
    main(sys.argv)
