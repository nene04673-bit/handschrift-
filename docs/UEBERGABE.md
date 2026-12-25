# Übergabe: Wie die App aufgebaut ist und wie man sie allein pflegt

Für dich, falls du ohne KI weitermachst, und für alle, die später helfen (Mensch oder KI).

## Das Wichtigste in Kürze

* Die App ist **eine einzige Datei**: `index.html`. Kein Baukasten, kein Übersetzen. In `vendor/` liegen zwei fertige
  Bibliotheken, die nur für PDFs geladen werden.
* Alles passiert auf dem Gerät. Es gibt keinen Server, der etwas berechnet, und keine KI in der App.
* Sie läuft weiter, auch wenn niemand etwas tut.
* Wer umziehen will: [`server/ANLEITUNG.md`](../server/ANLEITUNG.md).

## Was liegt wo

| Pfad | Inhalt |
|---|---|
| `index.html` | die ganze App: Aussehen oben, Bedienoberfläche in der Mitte, Programm unten |
| `sw.js` | Offline-Betrieb. Die Zahl in der ersten Zeile ist die Version der App |
| `umzug.json` | steht hier eine Adresse, zeigt die App allen „Die App ist umgezogen“ |
| `fonts/` | geteilte Schriften, verschlüsselt |
| `vendor/pdfjs/` | pdf.js von Mozilla, zeigt PDFs an |
| `vendor/pdf-lib/` | pdf-lib, schreibt in vorhandene PDFs |
| `server/` | eigener Server, Umzugsanleitung, Paketbauer |
| `goodnotes/` | Beschreibung des GoodNotes-Formats und ein unabhängiges Lesewerkzeug in Python |
| `tools/schrift-schutz.mjs` | Schriftdatei auf dem Computer ver- und entschlüsseln |
| `tests/` | automatische Tests |

## Kleine Änderungen ohne Computer

Geht komplett im Browser auf github.com, auch am iPad:

1. `index.html` öffnen, Stift-Symbol antippen, mit der Suche die Stelle finden (zum Beispiel den Text eines Knopfs), ändern.
2. In `sw.js` die Zahl in der ersten Zeile um eins erhöhen (`handschrift-v62` → `handschrift-v63`). Ohne das kann es länger
   dauern, bis Geräte die neue Fassung zeigen.
3. „Commit changes“. Nach ein paar Minuten ist sie live. Auf dem iPad die App ganz schließen und zweimal öffnen.

**Etwas kaputt gemacht?** Datei öffnen → **History** → einen älteren Stand anklicken → Datei dort herunterladen und als
`index.html` wieder hochladen. Schriften und Dokumente auf den Geräten sind davon nicht betroffen.

**Eine neue Fassung deiner Schrift teilen:** in der App „Schriften teilen → Meine Schrift teilen“, dasselbe Passwort wie bisher,
Datei erstellen. Auf GitHub im Ordner `fonts` unter demselben Dateinamen hochladen. Alle, die sie haben, bekommen einen Hinweis.

## Wo im Programm was steht

Die Abschnitte in `index.html` haben Überschriften der Form `/* ---------- Name ---------- */`. Danach suchen:

| Ich will … | Abschnitt |
|---|---|
| wissen, wie gespeichert wird | `Speicher`, `storage` |
| Größe und Lage der Buchstaben ändern | `automatic size/baseline matching`, `Proben geraderücken` |
| Buchstabenabstände ändern | `shape-based spacing` |
| ändern, wie Text zu Zeilen und Seiten wird | `text parsing + layout` |
| ändern, wie echte Wörter und Wortteile zusammengesetzt werden | `Schreiben mit echten Stücken` |
| PDF, GoodNotes, Xournal++, SVG, TTF | gleichnamige Abschnitte |
| Arbeitsblatt und Heft bearbeiten | `Arbeitsblatt oder GoodNotes-Heft ausfüllen`, das Lesen und Schreiben der Datei macht das Modul `GN` |
| Teilen, Passwörter, eigener Server | `shared fonts`, `Schriften mit Passwort` |
| Farben und Aussehen | ganz oben im `<style>`, Farben als `--ink`, `--paper`, `--tinte` … |

### Wichtige Begriffe

* **Schrift (Datei):** `{"format":"handschrift-font","name":…,"glyphs":{"a":{"v":[Variante, …]}}}`.
* **Variante:** `{"w":Breite,"s":[[x,y,Druck, x,y,Druck, …], …]}`, jeder innere Eintrag ein Strich. Maße in „em“,
  Grundlinie 0, nach oben positiv, kleine Buchstaben etwa 0,37 hoch.
* **Wort:** genauso, mit `"w":1` am Eintrag und dem ganzen Wort als Schlüssel.
* **Verschlüsselte Schrift:** `handschrift-locked`, AES-256-GCM, Schlüssel aus dem Passwort mit PBKDF2 (600 000 Runden).
  Ohne Passwort kommt niemand mehr heran, auch du nicht.
* **Sicherung:** `handschrift-backup`, enthält alles, was die App auf dem Gerät gespeichert hat.
* **Offenes Arbeitsblatt:** eigene Datenbank `handschrift-blatt` (Datei + Einträge), damit es ein Neuladen übersteht. Absichtlich nicht in der Sicherung.

## Testen

Einmalig (Computer mit [Node.js](https://nodejs.org) und Python): `npm install && npx playwright install chromium`

```sh
npm test                               # alles, etwa eine halbe Minute
node tests/export.test.mjs             # ein einzelner Bereich
BILDER=bilder node tests/ansicht.test.mjs   # zusätzlich Bildschirmfotos aller Ansichten
```

Die Tests benutzen eine künstliche Schrift aus `tests/kunstschrift.mjs`, keine echte Handschrift.

| Test | prüft |
|---|---|
| `export` | PDF, GoodNotes, Xournal++, PNG, SVG |
| `heft` | GoodNotes-Heft öffnen, ändern, speichern, wieder öffnen |
| `suchen` | Suchen und Ersetzen im Heft |
| `anfang` | erster Start ohne eigene Schrift: Einführung, Überschriften von Hand, Weg zum Schnellstart |
| `blatt` | PDF ausfüllen, auch gedreht und beschnitten, Original bleibt scharf |
| `bleibt` | angefangenes Arbeitsblatt oder Heft übersteht Neuladen, Schließen und Öffnen anderer Dateien |
| `fremd` | kaputte und bösartige Schriftdateien und Sicherungen: brauchbares wird übernommen, die App startet danach noch |
| `schnell` | Weitertippen rechnet nur ab der geänderten Zeile und ergibt trotzdem genau dasselbe Schriftbild |
| `hilfeseite` | Fragen und Antworten; alle dort genannten Knöpfe gibt es wirklich |
| `teilen` | Teilen-Menü: sofort, abgebrochen, zu spät, verboten |
| `ansicht` | alle Seiten und Fenster auf Tablet und Handy, hell und dunkel: nichts abgeschnitten |
| `umzug` | Hinweis auf der alten Adresse, Umzugsdatei auf der neuen |
| `offline` | ohne Netz, Server aus, Server hängt |
| `server` | Hochladen, Übernehmen, Ersetzen, Löschen über den eigenen Server |
| `test_server.py` | der Server allein, auch mit falschen und bösartigen Anfragen |

Zusätzlich, nur unter Linux: `node tests/webkit.mjs` spielt die App in WebKit durch, der Engine von Safari
(`sudo apt install webkit2gtk-driver xvfb`), `node tests/webkit.mjs firefox` dasselbe in Firefox. Das Teilen-Menü, den Apple Pencil und den Home-Bildschirm kann das nicht prüfen.

## Regeln, die sich bewährt haben

* Nie eine unverschlüsselte Schrift ins Repo legen. GitHub behält alte Stände für immer.
* Schlüssel im Gerätespeicher (`hw.…`) nicht umbenennen, sonst finden Geräte ihre Daten nicht mehr.
* Nach jeder Änderung an `index.html` die Version in `sw.js` erhöhen.
* Vor größeren Änderungen eine Sicherung in der App machen (Einstellungen → Sicherung).

## Was offen ist

* **GoodNotes-Import nicht auf einem echten iPad geprüft:** bearbeitete Hefte und der Export mit eigenem Papier folgen dem
  Dateiaufbau echter Hefte und lassen sich mit dem unabhängigen Leser öffnen. Ob GoodNotes sie klaglos importiert, zeigt nur ein
  Versuch. Das Original bleibt immer unverändert, die App speichert eine neue Datei.
* **OneNote, Samsung Notes, Notability** nehmen von außen keine echte Tinte an. Dort bleibt es bei PDF oder durchsichtigem Bild.
* **GoodNotes kann sein Format ändern.** Dann zuerst eine neue Exportdatei mit `python3 goodnotes/goodnotes.py info datei.goodnotes`
  ansehen und mit `goodnotes/FORMAT.md` vergleichen.
* In der Geschichte des GitHub-Projekts liegt noch eine frühere, unverschlüsselte Fassung der Schrift. Siehe Anleitung, letzter Schritt.
* Ein bearbeitetes GoodNotes-Heft als PDF speichern: die alten Seiten sind darin Bilder. Scharf bleibt nur der Weg über die
  GoodNotes-Datei. Ausgefüllte PDFs sind immer scharf.
* Idee: Blätter mit mehreren Schriften auf einer Seite.

## Wenn du später wieder eine KI fragst

Gib ihr diese Datei und den passenden Abschnitt aus `index.html` (die ganze Datei ist mit 600 KB für viele zu groß). Sag dazu:
„Ändere nur diesen Abschnitt, die Namen der Speicher-Schlüssel bleiben gleich.“ Danach die Tests laufen lassen.
