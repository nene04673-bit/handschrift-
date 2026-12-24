# Das `.goodnotes`-Dateiformat (GoodNotes 6) – entschlüsselt

Ziel: `.goodnotes`-Dateien selbst erzeugen, deren Handschrift in GoodNotes
**echte, bearbeitbare Tinte** ist (radieren, verschieben, Farbe ändern,
lassoen), statt eines flachen PDFs.

Grundlage sind drei eigene Exporte (`Deutsch`, `Deutsch_3`, `Deutsch_4`,
Schema-Version 24, Dezember 2026). Abgeglichen wurde mit dem quelloffenen
Konverter [goodparse](https://github.com/franzthiemann/goodparse), der
`.goodnotes` liest, aber nicht schreibt. Alles hier ist nachgebaut, nicht
offiziell dokumentiert.

Das Werkzeug [`goodnotes.py`](goodnotes.py) in diesem Ordner setzt das um:
Dateien lesen, Seiten als Bild ausgeben und Striche in eine Vorlage
schreiben (siehe [unten](#werkzeug-goodnotespy)).

---

## 1. Überblick

Eine `.goodnotes`-Datei ist ein **ZIP-Archiv** (Deflate):

| Datei | Inhalt |
|---|---|
| `schema.pb` | Schema-Version: eine Protobuf-Nachricht `{1: 24}` (Bytes `08 18`) |
| `document.info.pb` | leer |
| `index.events.pb` | **Ereignis-Log des Dokuments**: Titel, Papier, Seiten, Reihenfolge, Anhänge |
| `index.notes.pb` | Liste der Seitendateien: `{1: ID, 2: "notes/ID"}` je Seite |
| `index.attachments.pb` | Liste der Anhänge: `{1: ID, 2: "attachments/ID"}` |
| `index.search.pb` | Liste der Suchindex-Dateien: `{1: ID, 2: "search/ID", 3: 1 bei Anhängen}` |
| `notes/<ID>` | **eine Seite**: Objekt-Log mit Strichen, Bildern, Text … |
| `attachments/<ID>` | Papier als PDF (z. B. Linien), Fotos (JPEG), Sticker |
| `search/<ID>` | Handschrifterkennung (Wörter + Positionen) für die Suche |
| `thumbnail.jpg` | Vorschaubild der ersten Seite (350 × 499 px o. Ä.) |

Die Reihenfolge der ZIP-Einträge spielt keine Rolle. `Deutsch_3` und
`Deutsch_4` enthalten exakt dieselben Datensätze in anderer Reihenfolge.

---

## 2. Grundbausteine

### 2.1 Protobuf ohne Schema

Alle `.pb`-Dateien und die Seitendateien bestehen aus **Protocol-Buffers**-Nachrichten
ohne mitgeliefertes Schema. Feldnummern stehen in diesem Dokument als `fN`.
Fast alle Dateien sind eine **Folge von Datensätzen mit vorangestellter
Länge** (varint-Länge, dann die Nachricht). Ausnahmen: `schema.pb` und
`search/<Seite>` sind *eine* Nachricht ohne Längenpräfix.

Werte: `float` sind 32 bit (Wire-Typ 5), Zeitstempel teils `double`
(Wire-Typ 1). Nullwerte werden wie bei proto3 weggelassen. Eine Farbe
`(0, 0, 0, 1)` steht also nur als `{4: 1.0}` in der Datei.

### 2.2 IDs

UUIDs stehen als **Text** in Großbuchstaben (`"48961459-1572-47C7-B15C-6AF9C82190B9"`).

**Seiten-ID und Dateiname unterscheiden sich in der letzten Hex-Ziffer:**
Im Ereignis-Log heißt die Seite `…90B8`, ihre Datei `notes/…90B9`
(also Datei = Seite + 1, in den Proben immer gerade/ungerade).

### 2.3 Register (Zusammenführen bei Sync)

GoodNotes ist als CRDT gebaut (Sync über mehrere Geräte). Veränderliche
Eigenschaften sind **Register**:

```
{ 1: Wert,  2: Version { 1: Zähler, 2: Zufallszahl (uint32) } }
```

Bei jeder Änderung steigt der Zähler; die Zufallszahl entscheidet bei
Gleichstand. Die Zufallszahlen sind **keine Prüfsummen**: Getestet wurden
djb2, FNV-1/1a, CRC32 und Adler32 über ID, Inhalt und Geometrie, ohne Treffer.
Eigene Register können also beliebige Zufallswerte bekommen.

### 2.4 Weitere wiederkehrende Felder

| Wert | Bedeutung |
|---|---|
| 19-stellige Zahl (uint64) | **Geräte-/Autor-ID**. In jedem Objekt und Ereignis gleich, je Gerät verschieden |
| `24` | Schema-Version (= `schema.pb`) am Ende fast jeder Nachricht |
| `5381` | Startwert von djb2 = Hash von „nichts“; steht konstant in jedem Objektkopf (`f14`) |
| `f10` (double) | Wanduhrzeit, Unix-Millisekunden |
| `f14`/`f15`/`f16`/`f18` (uint64 ≈ 1,77·10¹²) | **logische Uhr** (Lamport): beginnt beim Anlegedatum des Dokuments und wird je Ereignis um 1 erhöht, **nicht** auf die aktuelle Zeit gesetzt |

---

## 3. `index.events.pb` – das Ereignis-Log

Jeder Datensatz: `{1: Ziel-ID, <Art>: { … }}`. Die Feldnummer des zweiten
Feldes ist die **Ereignisart**. Gemeinsame Felder in fast jeder Art:
`f10` Wanduhrzeit, `f11` eigene Ereignis-UUID, Geräte-ID, logische Uhr,
Schema 24. Deren Feldnummern verschieben sich je nach Art.

| Art | Bedeutung | wichtige Felder |
|---|---|---|
| **30** | Dokument anlegen | `f1` Dokument-ID · `f2` Register **Titel** · `f3`/`f7` Register Standard-Papier-ID · `f6` Register `"P"` (Sortierschlüssel in der Bibliothek) · `f9` Sprache `"de_DE"` · `f19` Register · `f13` Gerät · `f14` Uhr |
| **6** | Anhang hinzufügen | `f1`=`f2` Anhang-ID · `f5` Größe in Bytes · `f6` Dokument-ID · `f12` `{1:1, 2:1}` bei PDF, leer bei Foto |
| **2** | **Papier-Ebene** (Seitenhintergrund) | `f1` Dokument · `f2` Ebenen-ID · `f4` Anhang-ID des Papier-PDFs · `f5`=1, `f6`=1 (PDF-Seite) · `f8` **Canvas-Größe** `{1: Breite, 2: Höhe}` · `f9` Vorlagenname, z. B. `"…_578_824_1_1 - Yellow"` · `f7`/`f12` 32,0833 · `f18` Ränder/Linienabstand `{1: Rechteck, 2: 31,17, 3: 0,9167, 5: 1}` |
| **54** | **Seite anlegen** | `f1` Dokument · `f2` Seiten-ID · `f3` Register Ebenen-ID (→ Art 2) · `f4` Register **Sortierschlüssel** · `f17` Register Seitenfarben (zwei RGBA) |
| **55** | Seite ändern (z. B. verschieben) | `f2` Seiten-ID · `f3` Register neuer Sortierschlüssel (Zähler 2, 3, …) |
| **56** | Seite gelöscht | `f2` Seiten-ID |
| **104 / 105** | Handschrifterkennung angefordert / erledigt | Seiten-ID, `"de_DE"`, Inhalts-Hash. Für eigene Dateien nicht nötig |
| **10**, **102** | Ansichts-/Sync-Hilfsereignisse | z. B. `"PagingViewServiceUpdater:…"` |

### Eigenes PDF als Papier (z. B. Arbeitsblatt)

Auch das normale linierte Papier ist ein PDF-Anhang. Ein beliebiges PDF wird
so zum Papier:

* Anhang-Datei `attachments/<Anhang-ID>` durch das PDF ersetzen, in Art 6
  `f5` auf die neue Bytegröße setzen.
* Je Seite eine Papier-Ebene (Art 2) mit `f4` = Anhang-ID, `f5` =
  **Seitennummer im PDF (ab 1)**, `f8` = Seitengröße in pt × 11/6,
  `f9` = eine neue UUID (statt Vorlagenname), `f12` nur das Register
  `{2: Version}` ohne Wert. `f7` (Linienabstand) und `f18` (Ränder) fallen weg.
* Geprüft an einem in GoodNotes importierten PDF: 1280 × 905 pt ergibt genau
  die Canvas 2346,67 × 1659,17 – die Regel *pt × 11/6* gilt also auch hier.

### Linienabstand

`f7` der Papier-Ebene (Double) ist der Linienabstand in Canvas-Einheiten:
32,0833 = 17,5 pt × 11/6. Die erste Linie liegt bei etwa 50 pt.

### Seitenreihenfolge

Die Anzeige folgt der **byteweisen Sortierung der Sortierschlüssel**
(gebrochene Indizes aus druckbaren ASCII-Zeichen: `"P"`, `"pFdAv"`,
`"zz!lP3"`, `"nQwDFN~e"`). Gilt die neueste Version (höchster Zähler) aus
Art 54/55. Eine neue Seite am Ende bekommt einen Schlüssel, der größer als
alle vorhandenen ist, z. B. `größter Schlüssel + "00"`.

### Seitengröße und Einheiten

* Koordinaten auf einer Seite sind **Canvas-Einheiten**, Ursprung oben links,
  y nach unten.
* Canvas = PDF-Punkte × **11/6**. Bei der Vorlage `…_578_824…` ist das Papier
  578 × 824 pt, die Canvas 1059,96 × 1511,40. Bei `letter` (612 × 792 pt) ist
  sie 1122 × 1452. Ein A4-Blatt hätte 1091 × 1543.

---

## 4. `notes/<ID>` – eine Seite

Die Seitendatei ist ein **Objekt-Log**: Datensätze mit Längenpräfix, immer
**paarweise**:

1. **Kopf** (mehrere Felder)
2. **Körper**: genau *ein* Feld, dessen Nummer die **Objektart** ist

### 4.1 Kopf

| Feld | Inhalt |
|---|---|
| `f1` | Objekt-UUID |
| `f2` | Version `{1: Zähler, 2: Zufall}`; neu angelegt: Zähler **2** |
| `f3` | `1` = **gelöscht** (Objekt bleibt in der Datei, Geometrie wird geleert) |
| `f4` | nur bei Bildern: Anhang-ID |
| `f8` | Geräte-ID |
| `f9` | laufende Nummer (Lamport, je Seite steigend, z. B. 254104) |
| `f14` | `5381` |
| `f16` | `24` |

### 4.2 Objektarten (Körper)

| Art | Objekt |
|---|---|
| **7** | **Strich** (Stift, Marker, Bleistift) oder Vektorform |
| 1 | Bild-Platzierung (Rechtecke + Anhang-ID) |
| 9 | Füllung einer Form (Bezug auf Strich-ID, RGBA) |
| 8 | Textfeld (RTF) |
| 21 | Textobjekt (eigener Run-Blob) |
| 12 | „Einfach tippen“-Absatz |
| 22 | Verbindungspfeil |

### 4.3 Strich (Art 7)

```
7: {
  1:  Objekt-UUID (wie im Kopf)
  2:  Geometrie: Apple-LZ4-Blob → tpl-Container (Abschnitt 5)
  3:  Stifttyp: 1 = Füller · 4 = vermutlich Pinsel (neueres Druckformat) · 5 = Bleistift · fehlt = Kugelschreiber/Marker
  4:  Farbe {1: R, 2: G, 3: B, 4: Alpha}  (float 0–1; Nullen weggelassen)
  5:  1 = Textmarker
  6:  Verschiebung {1: dx, 2: dy} nach Bewegen, sonst ""
  7:  Ebenen-Register {1: {1: Position, 2: Zufall}} → Zeichenreihenfolge (1, 2, 3, …)
  9:  Vektorform (Rechteck, Ellipse, Polygon …), sonst ""
  14: 1 = gelöscht
  15: Version (identisch mit Kopf f2)
  20: ""
  21: 24
}
```

**Verschiebung (`f6`)**: Nach dem Verschieben mit dem Lasso bleibt die
Geometrie alt, `f6` enthält den Versatz `{1: dx, 2: dy}`. Geprüft an über 1000
verschobenen Strichen: Geometrie + `f6` trifft den Punkt im Suchindex genau.

**Vektorformen (`f9`)** haben oft leere Geometrie, die Maße stehen in `f9`:
`1` = Linienzug `{1: {x, y}, 1: …}` (auch Rechteck mit fünf Ecken),
`2` = Bogen `{1: Anfang, 2: Kontrollpunkt, 3: Ende}`,
`3` = Rechteck `{1: Mitte, 2: Größe}`, `15` = Linienbreite. Die Füllung (Art 9)
trägt dieselbe Form in `f4`.

**Bild (Art 1)**: `f3` = `{1: Mitte, 2: Größe}`, `f4` = Anhang-ID.
**Textobjekt (Art 21)**: Lage in `f20.1` (links oben), Breite/Höhe in `f32.2`,
Text im LZ4-Blob `f32.1.2` (Feld 1 → Feld 1), Schriftgröße in `f32.5.1.40`.

In den eigenen Dateien ist die gesamte Handschrift Füller (`f3 = 1`) in der
Farbe `(0,1176; 0,1059; 0,1059; 1)` = `#1E1B1B`. Dazu kommen zwei
Vektorformen (`Deutsch_3/4`), ein Foto und einige gelöschte Formen (`Deutsch`).

---

## 5. Strich-Geometrie

### 5.1 Apple-LZ4-Rahmen

`f2` ist mit Apples `libcompression` (`COMPRESSION_LZ4`) gepackt:

```
"bv41" | u32 Rohgröße | u32 komprimierte Größe | LZ4-Block     (beliebig oft, Rohgröße ≤ 32768)
"bv4-" | u32 Größe | Rohdaten                                   (unkomprimierter Block, selten)
"bv4$"                                                          (Ende)
```

Alle Zahlen little-endian. Ein LZ4-Block darf auch nur aus Literalen
bestehen, das ist gültig und braucht keinen Kompressor.

### 5.2 `tpl`-Container

Der entpackte Blob:

```
"tpl\0" | u32 Gesamtlänge | Typ-Signatur (ASCII) | "\0" | Werte (dicht gepackt, little-endian)
```

Signatur-Zeichen: `v` = uint16, `u` = 32-bit (hier immer float), `f` = float,
`A(T)` = uint32-Anzahl + so viele `T`, `S(…)` = Struktur.

| Signatur | Stift |
|---|---|
| `vA(v)A(u)A(u)A(v)A(v)A(u)A(u)A(u)A(u)A(v)` | **Füller** (Druckbreite), Typ 1 |
| `vuA(v)A(u)A(u)A(v)A(v)A(u)A(u)A(u)A(u)A(v)` | Druckstift, neuer (Standard-Halbbreite vorn) |
| `vuA(v)A(S(uu))A(S(uuuu))vA(f)` | **Kugelschreiber**, Marker, Textmarker, Formen (feste Breite) |
| `vuA(v)A(S(uu))A(S(uuuu))` | dasselbe, ältere Version |
| `vuA(v)A(S(uuuuu))A(S(uuuuuuuuuuu))…` | Bleistift (x, y, Azimut, Neigung, Druck) |

**Pfad**: Knoten-Flags (`A(v)`) + Punkte. Flag-Bit 0: `0` = *move to*
(neuer Teilpfad, z. B. nach Teil-Radieren), `1` = **quadratische Bézierkurve**
(Kontrollpunkt + Endpunkt). Bit 1 (Wert 2): Knoten hat eigene Breite
(neue Variante). Bit 2 (Wert 4): Zusatzwerte (Klebeband).

**Glättung**: GoodNotes speichert die Stiftabtastung als
Mittelpunkt-Quadratik. Kontrollpunkt = Abtastpunkt, Endpunkt = Mitte
zwischen zwei Abtastpunkten, das letzte Stück endet im letzten Punkt.
Gezeichnet wird die Bézierkurve. Etwa ein Punkt pro Canvas-Einheit.

### 5.3 Füller (Typ 1) – alle 11 Werte

| # | Typ | Inhalt |
|---|---|---|
| 0 | `v` | Version `2` |
| 1 | `A(v)` | Knoten-Flags `[0, 1, 1, …]` |
| 2 | `A(u)` | Startpunkte je *move*: `x, y, r` |
| 3 | `A(u)` | Segmente je Kurve: `cx, cy, cr, ex, ey, er` |
| 4 | `A(v)` | **Umriss-Cache:** Anzahl Umriss-Befehle je Segment |
| 5 | `A(v)` | Umriss-Befehle: `0` move · `2` kubische Kurve · `3` Kreisbogen (selten `6`, Klebeband) |
| 6 | `A(u)` | Punkte für `0`: `x, y` |
| 7 | `A(u)` | (Linien, in allen Proben leer) |
| 8 | `A(u)` | Punkte für `2`: `x1, y1, x2, y2, x3, y3` |
| 9 | `A(u)` | Bögen für `3`: `Mittelpunkt x, y, Radius, Startwinkel, Endwinkel` |
| 10 | `A(v)` | je Bogen `1` = **im Uhrzeigersinn** (wie CoreGraphics `clockwise: true`: Winkel fallen) |

`r` ist die **halbe** Strichbreite in Canvas-Einheiten (typisch 0,4–1,5).

**Umriss-Cache (Werte 4–10)**: Für jedes Kurvenstück speichert GoodNotes
die fertige Umrisslinie der dicken Linie als geschlossenen Pfad:

```
move  → Hüllkurve Seite A (1–3 kubische Kurven)
      → Halbkreis um den Endpunkt (Radius = Endbreite)
      → Hüllkurve Seite B zurück (1–3 kubische Kurven)
      → Halbkreis um den Startpunkt (schließt den Pfad)
```

Typisch `[0, 2, 3, 2, 3]` = 5 Befehle je Segment. Nachgeprüft an 3136
Strichen: Die Bögen schließen lückenlos an die Kurven an (Median-Abstand
0,00001 Einheiten). Füllt man diese Umrisse, entsteht exakt das Schriftbild
aus dem GoodNotes-Vorschaubild.

Gelöschte Striche: alle Arrays leer, Kopf `f3 = 1`, Körper `f14 = 1`. Kopf `f2`
und Körper `f15` bekommen dieselbe neue Version (Zähler + 1). Die leere Geometrie
ist die normale Signatur mit lauter Nullen als Anzahl (Version `2` vorn; beim
Kugelschreiber Breite `0` und Endwert `1`, beim neuen Druckstift Breite `-1`).
So nachgebaut stimmt sie bei allen 5177 gelöschten Strichen der Proben Byte für Byte.

### 5.3b Neuer Druckstift (`vuA(v)A(u)A(u)…`)

Wert 1 ist die Standardbreite. Ob ein Knoten eine eigene Breite hat, sagt
Flag-Bit 1: Startpunkt `x, y` (mit Bit: `x, y, r`), Kurve `cx, cy, ex, ey`
(mit Bit: `cx, cy, ex, ey, cr, er`).

### 5.4 Kugelschreiber / Marker

| # | Typ | Inhalt |
|---|---|---|
| 0 | `v` | `2` |
| 1 | `u` | **Breite** (gezeichnet als Breite × 11/12 Canvas-Einheiten = 0,5 pt je Einheit) |
| 2 | `A(v)` | Knoten-Flags |
| 3 | `A(S(uu))` | Startpunkte `x, y` |
| 4 | `A(S(uuuu))` | Segmente `cx, cy, ex, ey` |
| 5 | `v` | `1` (vermutlich Linienende rund) |
| 6 | `A(f)` | leer (vermutlich Strichmuster) |

Kein Umriss-Cache, daher das robusteste Format für generierte Tinte.
Textmarker: Körper `f5 = 1`, Alpha 0,5.

---

## 6. `search/<ID>` und Erkennung

* `search/<Seite>`: *eine* Nachricht (ohne Längenpräfix). Pro erkanntem Wort
  gibt es Kandidaten (`"Die"`, `"die"`, `"Wie"` …), Rechtecke und
  Strich-Bezüge.
* Die Wort-Einträge (Feld 6) enthalten das erkannte Wort (`f3`) und die
  Punkte der zugehörigen Striche (`f7` → `f4` = `{1: x, 2: y}` in Canvas-
  Einheiten). Daraus lässt sich der Text der Seite in Zeilen ordnen
  (so macht es „Handschrift in Text umwandeln“ in der App).
* Felder eines Wort-Eintrags: `f3` Lesungen (bis zu fünf) mit Bewertung `f4` (Form und Sprache zusammen),
  `f5`/`f6` zweite Liste mit Wahrscheinlichkeiten, `f10`/`f9` dritte Liste (nur die Form), `f7` Striche,
  `f11` Sprache. Die erste Lesung stimmt nicht immer, die richtige steht aber meist unter den fünf.
* `search/<ID>` gehört zu `notes/<ID>`. Die Punkte eines Strichs sind das **Kontrollpolygon** seiner Kurve:
  Start, `c1`, `e1`, `c2`, `e2` … Die Kurve selbst läuft je Abschnitt von `x0` über `(x0 + 2c + e) / 4` nach `e`.
  Das gilt für jeden Stift. Wer die Punkte einfach verbindet, bekommt zu eckige und zu große Bögen.
* Neuere Dateien kürzen die Strich-IDs im Index zu Zahlen, die sich auch wiederholen. Zuordnen lassen sich die
  Striche trotzdem: gleiche Punktzahl und gleicher Abstand der Enden.
* Mit dem **Lasso verschobene** Striche stehen nur im Index an ihrer neuen Stelle, die Seite behält die alte
  Geometrie. In einem Probeheft waren das vier von fünf Strichen.
* Manchmal hängt ein Strich am Nachbarwort (der Stamm vom t in „mit“). Zeitliche Reihenfolge und Lage zeigen,
  wohin er gehört.
* Der Kugelschreiber hat keinen Umriss in der Seite, seine Kurve steht nur im Index (gleichbleibende Breite).
  Beim Füller hängen Ansatz und Auslauf am eingestellten Stift: Die Enden haben rund 36 % und 30 % oder rund
  72 % und 65 % der größten Breite.
* `search/<Anhang>`: `04 10 01 1a 00` (= `{2: 1, 3: ""}` mit Längenpräfix).
* **Optional**: Ältere Dateien haben ein leeres `index.search.pb` und gar
  keinen `search/`-Ordner. Für neue Seiten lässt man den Eintrag weg,
  GoodNotes erkennt die Handschrift dann selbst.

---

## 7. Eigene Datei erzeugen – Vorgehen

Am sichersten ist es, eine **echte GoodNotes-Datei als Vorlage** zu nehmen,
die das gewünschte Papier hat (in GoodNotes leeres Notizbuch anlegen →
Teilen → Exportieren → `.goodnotes`), und darin nur Folgendes zu ändern:

1. **Striche anhängen**: Für jeden Strich ein Kopf/Körper-Paar ans Ende von
   `notes/<Seite>` schreiben:
   * neue UUID, Version `{1: 2, 2: Zufall}` (in Kopf `f2` und Körper `f15` gleich),
   * Kopf `f8` = Geräte-ID aus der Vorlage, `f9` = höchste vorhandene Nummer + 1,
     `f14 = 5381`, `f16 = 24`,
   * Körper wie in 4.3, Ebenen-Register `f7` = höchste Position + 1,
   * Geometrie als tpl → bv41.
2. **Weitere Seiten**: Papier-Ereignis (Art 2) und Seiten-Ereignis (Art 54)
   einer vorhandenen Seite klonen, mit neuen IDs (Seite gerade, Datei = Seite + 1),
   neuer Ereignis-UUID, logischer Uhr + 1 und Sortierschlüssel hinter dem größten.
   Dazu `notes/<Datei>` (leer oder mit Strichen) und ein Eintrag in `index.notes.pb`.
3. **Optional**: Titel-Register in Art 30 ersetzen (Zähler + 1). Die
   Dokument-ID überall gleich lang austauschen, damit GoodNotes die Datei
   nicht mit dem Original verwechselt. Vorschaubild neu zeichnen.
4. Alles wieder als ZIP packen, Endung `.goodnotes`.

### Was noch offen ist

* **In GoodNotes selbst konnte hier nicht getestet werden.** Die erzeugten
  Dateien sind strukturell wie die Originale aufgebaut und werden vom eigenen
  Leser und Renderer fehlerfrei gelesen. Ob GoodNotes sie importiert, muss
  der erste Test auf dem iPad zeigen. Wenn der Füller Probleme macht: den
  Kugelschreiber-Modus probieren (kein Umriss-Cache).
* Den Umriss-Cache des Füllers berechnet `goodnotes.py` selbst
  (Hüllkurve mit Breitenänderung, Hermite-Kubiken, Halbkreise). Er weicht
  minimal von GoodNotes' eigener Rechnung ab, sieht aber gleich aus.
* Unklar: Befehl `6` im Umriss-Cache (nur Klebeband), `f17` der Seite
  (zwei Farben, vermutlich Papier/Hintergrund), genaue Bedeutung von
  `32,0833` / `31,17` in der Papier-Ebene (Linienabstände der Vorlage).

---

## Werkzeug `goodnotes.py`

Nur Python 3 Standardbibliothek. Optional `lz4` (kleinere Dateien) und
`Pillow` (Bilder/Vorschau).

```bash
# Aufbau einer Datei anzeigen (Seiten, Papier, Canvas-Größe, Anzahl Striche)
python3 goodnotes/goodnotes.py info Vorlage.goodnotes

# Striche jeder Seite als PNG ausgeben (Kontrolle)
python3 goodnotes/goodnotes.py render Datei.goodnotes bilder/

# Striche schreiben: Vorlage leeren, eigene Tinte rein, neue Dokument-ID
python3 goodnotes/goodnotes.py write Vorlage.goodnotes striche.json Neu.goodnotes --leeren --neue-id
```

Ohne `--leeren` werden die Striche zur vorhandenen Seite **hinzugefügt**.
Gibt die JSON mehr Seiten an als die Vorlage hat, werden Seiten mit dem
Papier der letzten Seite angehängt.

### Eingabeformat für `write`

```json
{
  "titel": "Deutsch – Zusammenfassung",
  "einheit": "pt",
  "seitenbreite": 595,
  "seiten": [
    { "striche": [
        { "stift": "fueller", "farbe": "#1e1b1b",
          "punkte": [[60, 120, 1.2], [61.5, 118.2, 1.3], [63, 117, 1.1]] },
        { "stift": "kuli", "farbe": "#1f4fd1", "breite": 0.9,
          "punkte": [[60, 160], [80, 162]] }
    ] }
  ]
}
```

* `einheit`: `"pt"` (PDF-Punkte, wie in der Handschrift-App) oder `"canvas"`.
  Bei `"pt"` wird mit `seitenbreite` auf die Seitenbreite der Vorlage skaliert
  (ohne Angabe: Papierbreite der Vorlage).
* `punkte`: `[x, y, Breite]`, Breite = volle Strichbreite in derselben Einheit.
* `stift`: `"fueller"` (Breite je Punkt) oder `"kuli"` (feste `breite`).
* `farbe`: `"#rrggbb"`, `"#rrggbbaa"` oder `[r, g, b, a]` (0–1).

Die Handschrift-App berechnet ihre Striche schon in genau dieser Form
(`[x, y, Breite]` in pt je Seite). Ein Export „als .goodnotes“ kann also
direkt auf diesem Format aufbauen.
