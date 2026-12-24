# Meine Handschrift

Getippten Text in die eigene Handschrift verwandeln und als PDF für GoodNotes speichern.

**App:** https://nene04673-bit.github.io/handschrift-/

Auf dem iPad in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Die App läuft danach auch offline,
die Schrift bleibt auf dem eigenen Gerät.

## Was die App kann

* **Text → Handschrift** als PDF, als echte GoodNotes-Tinte (`.goodnotes`), als durchsichtiges Bild für OneNote
  und als SVG (normal, für Plotter/Cricut als einzelne Linien, oder animiert: die Schrift schreibt sich selbst).
* **Formatierung:** Überschriften, Listen, **fett**, ==markiert==, `__unterstrichen__`, `~~durchgestrichen~~`,
  `((eingekreist))`, `[rot]farbig[/]`, Pfeile `->` `=>`, Formeln `$a^2 + b^2 = c^2$` mit Brüchen und Wurzeln,
  Merksatz-Kästen (`> `), handgezeichnete Tabellen (`| a | b |`), Mindmaps (`[mindmap] … [/mindmap]`)
  und Lernkarten (`Begriff :: Erklärung`, auch im Format Karteikarte A6).
* **Arbeitsblatt ausfüllen:** PDF oder Foto öffnen, an eine Stelle tippen, Text eingeben – er erscheint dort
  in der eigenen Schrift. Speichern als PDF oder als GoodNotes-Datei mit dem Arbeitsblatt als Papier.
* **In GoodNotes weiterschreiben:** eine exportierte `.goodnotes`-Datei wählen, der Text wird unter die letzte
  beschriebene Zeile geschrieben, weitere Seiten werden angehängt.
* **Handschrift → Text:** liest GoodNotes' eigene Schrifterkennung aus einer `.goodnotes`-Datei und ordnet sie
  in Zeilen und Absätze.
* **Eigene Schriftart (.ttf):** die gelernte Schrift als installierbare Schriftart; die Varianten jedes
  Buchstabens wechseln sich automatisch ab, Buchstabenpaare werden als Ligaturen eingesetzt.

Zum Öffnen von PDFs nutzt die App [pdf.js](https://mozilla.github.io/pdf.js/) (Apache-2.0, in [`vendor/pdfjs`](vendor/pdfjs)).

## Schriften teilen

Im Tab „Schriften teilen“ kann man geteilte Handschriften übernehmen oder die eigene als Datei erstellen
und in den Ordner [`fonts/`](fonts) hochladen. Alles in diesem Repository ist öffentlich, deshalb bekommt eine
Schrift am besten ein Passwort: Die Datei ist dann verschlüsselt (AES-256-GCM, Schlüssel per PBKDF2 aus dem
Passwort), offen lesbar bleiben nur Name und Prüfsumme. Wer die Schrift benutzen will, gibt das Passwort einmal
pro Gerät ein.

**Schriften nie unverschlüsselt committen.** Zum Bearbeiten auf dem Rechner (das Passwort steht nirgends im Repository):

```sh
HS_PASSWORT='…' node tools/schrift-schutz.mjs oeffnen fonts/name.json name.klar.json
HS_PASSWORT='…' node tools/schrift-schutz.mjs sperren name.klar.json fonts/name.json
```

## Schriften mit echten Wörtern

Eine Schriftdatei kann neben einzelnen Zeichen auch Wörter aus echten Notizen enthalten. Daraus und aus ihren Teilen
setzt die App den Text zusammen („Schreiben mit echten Stücken“ in `index.html`, ab 30 solcher Aufnahmen). Felder je Variante:

* `m` je Strich: zu welchem Buchstaben er gehört, `[Buchstabe]` oder `[Buchstabe,Punkt,Buchstabe,Punkt,…]`
* `x` Buchstaben, die sich nicht herauslösen lassen, `y`/`o` kaum oder etwas undeutliche, `h` nicht in der Wortliste zeigen

Neben `prof` (Abstände und Schwankung dieser Hand) steht in `old`, welche Proben frühere Fassungen der Datei hatten. Beim
Aktualisieren ersetzt die App genau diese, alles Selbstgeschriebene bleibt. Wer eine Fassung ablöst, muss ihre Kennungen
(`varId` in `index.html`) dort ergänzen, sonst bleiben alte Proben auf den Geräten liegen.

## GoodNotes-Format

In [`goodnotes/FORMAT.md`](goodnotes/FORMAT.md) ist das `.goodnotes`-Dateiformat entschlüsselt beschrieben.
[`goodnotes/goodnotes.py`](goodnotes/goodnotes.py) liest solche Dateien und schreibt Handschrift als echte,
in GoodNotes bearbeitbare Striche hinein.
