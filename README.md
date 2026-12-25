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
  Lernkarten (`Begriff :: Erklärung`, auch im Format Karteikarte A6) und Lückentexte (`Hauptstadt ist {{Berlin}}`,
  Lösung unter „Anpassen“ einblendbar).
* **Karten abfragen:** Lernkarten, zweispaltige Tabellen und Lücken aus dem Dokument direkt in der App lernen, in der
  eigenen Handschrift. Fünf Fächer wie im Karteikasten: Gewusstes kommt nach 1, 3, 7, 16 und 35 Tagen wieder.
* **Prompt mit eigenem Schreibstil:** Vorlage für ChatGPT & Co. mit allen Formatierungen. Aus eigenen Texten zählt die
  App Satzlänge, Satzanfänge, Verbindungswörter und Kommas aus und schreibt daraus einen kurzen Steckbrief mit
  Beispielen. Das passiert auf dem Gerät, ohne KI.
* **Arbeitsblatt ausfüllen:** PDF oder Foto öffnen, an eine Stelle tippen, Text eingeben – er erscheint dort
  in der eigenen Schrift und rastet auf den Linien des Blatts ein. Speichern als PDF oder als GoodNotes-Datei mit dem
  Arbeitsblatt als Papier. Im PDF bleibt das Original scharf, mit Text und Formularfeldern.
* **GoodNotes-Heft bearbeiten:** eine exportierte `.goodnotes`-Datei unter „Arbeitsblatt“ öffnen. Die App zeigt das
  Heft mit Papier, Bildern und Tinte. Ein Wort antippen, um es zu ändern oder zu löschen (der Rest der Zeile rückt mit),
  oder an eine freie Stelle tippen und schreiben. Größe, Strichstärke, Farbe und Zeilenlage richten sich nach dem Heft.
  „Suchen“ findet Wörter im ganzen Heft und ersetzt sie auf Wunsch überall.
  Gespeichert wird eine neue `.goodnotes`-Datei, das Original bleibt unverändert.
* **In GoodNotes weiterschreiben:** eine exportierte `.goodnotes`-Datei wählen, der Text aus dem Editor wird unter die
  letzte beschriebene Zeile geschrieben, weitere Seiten werden angehängt.
* **GoodNotes-Export mit eigenem Papier:** kariert, A5, Querformat, Ränder und Farbe der Vorschau kommen als Papier mit.
* **Xournal++:** Export als `.xopp` mit echter Tinte für Windows, Mac und Linux.
* **Aus echten Notizen lernen:** eigene `.goodnotes`-Hefte auswählen, die App baut daraus eine Schrift aus echten
  Wörtern und Buchstaben (siehe [unten](#aus-echten-notizen-lernen)).
* **Handschrift → Text:** liest GoodNotes' eigene Schrifterkennung aus einer `.goodnotes`-Datei und ordnet sie
  in Zeilen und Absätze.
* **Eigene Schriftart (.ttf):** die gelernte Schrift als installierbare Schriftart; die Varianten jedes
  Buchstabens wechseln sich automatisch ab, Buchstabenpaare werden als Ligaturen eingesetzt.
* **Fehlende Wörter:** Der Schrift-Check zeigt häufige Wörter (auch aus den eigenen Dokumenten), die noch aus Stücken
  zusammengesetzt werden oder erst eine Aufnahme haben. Man schreibt sie direkt in der App oder auf einem Wörterblatt
  in GoodNotes.
* **Schnellstart:** 58 kurze Wörter nach Vorlage schreiben statt hunderter einzelner Buchstaben (etwa fünf Minuten). Die App
  zerlegt sie selbst in Buchstaben und setzt Text danach aus den eigenen Wörtern und Wortteilen zusammen. Pausen sind möglich.
* **Dokumente:** Suche in allen Texten und frühere Fassungen je Dokument (automatisch vor der ersten Änderung nach dem
  Öffnen, alle zehn Minuten und wenn viel Text auf einmal verschwindet).
* **Sicherung:** alles in einer Datei. Die App erinnert daran, wenn es noch keine gibt oder die letzte älter als vier
  Wochen ist und sich seitdem etwas geändert hat.
* **App anpassen** (Einstellungen): Name, Tinte, Papier und Textmarkerfarbe der App, Startseite, Schriftgröße im Textfeld
  und welche Knöpfe über dem Textfeld stehen. Gilt je Gerät (`hw.look.v1`) und steht in der Sicherung.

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

Der Schreibstil für den Prompt gehört zur Schrift (Feld `writing`) und steht deshalb nur in der verschlüsselten Datei.

## Auf eine neue Adresse oder den eigenen Server umziehen

Schritt für Schritt, kostenlos und ohne eigene Domain: [`server/ANLEITUNG.md`](server/ANLEITUNG.md). Kurz:

1. App an der neuen Adresse bereitstellen (`python3 server/paket.py` baut das Paket dafür).
2. Hier in `umzug.json` die neue Adresse eintragen: `{"neu": "https://…/"}`. Ab dann zeigt die alte App allen den Hinweis
   „Die App ist umgezogen“ mit einer Anleitung.
3. Alle speichern dort ihre Umzugsdatei und laden sie in der neuen App über „Ich habe schon eine Sicherung“.
4. Die alte Adresse erst abschalten, wenn alle umgezogen sind.

Auf dem eigenen Server (`server/server.py`, nur Python) laden Freunde Schriften direkt aus der App hoch, geschützt durch einen
Upload-Code. GitHub braucht es dann nicht mehr.

## Aufbau, Tests, Weiterentwicklung

[`docs/UEBERGABE.md`](docs/UEBERGABE.md)

## Schriften mit echten Wörtern

Eine Schriftdatei kann neben einzelnen Zeichen auch Wörter aus echten Notizen enthalten. Daraus und aus ihren Teilen
setzt die App den Text zusammen („Schreiben mit echten Stücken“ in `index.html`, ab 30 solcher Aufnahmen). Felder je Variante:

* `m` je Strich: zu welchem Buchstaben er gehört, `[Buchstabe]` oder `[Buchstabe,Punkt,Buchstabe,Punkt,…]`
* `x` Buchstaben, die sich nicht herauslösen lassen, `y`/`o` kaum oder etwas undeutliche, `h` nicht in der Wortliste zeigen

Welche Stücke nebeneinander kommen, entscheiden Naht-Kosten wie bei einer Sprachausgabe aus Aufnahmen (`edge`, `seam`,
`tile`): Druck, Größe, Fußhöhe und Neigung sollen an der Nahtstelle zusammenpassen. So muss kaum geglättet werden.

Ein Stift wird beim Aufdrücken nur bis zu einer festen Breite dicker, und die ist auf einer Seite überall gleich. Jede
Aufnahme wird deshalb auf dieselbe Obergrenze umgerechnet (`inkTop`, `inkCap`), Druckschwankungen gibt es nur darunter.
Auch die Abweichung vom üblichen Buchstabenabstand stammt aus den Aufnahmen (`gaps`), nicht aus dem Zufall.

Neben `prof` (Abstände und Schwankung dieser Hand) steht in `old`, welche Proben frühere Fassungen der Datei hatten. Beim
Aktualisieren ersetzt die App genau diese, alles Selbstgeschriebene bleibt. Wer eine Fassung ablöst, muss ihre Kennungen
(`varId` in `index.html`) dort ergänzen, sonst bleiben alte Proben auf den Geräten liegen.

## Aus echten Notizen lernen

Der Abschnitt `ZL` in `index.html` macht aus GoodNotes-Heften so eine Schrift, alles auf dem Gerät und ohne KI:

1. `EX.fromGoodnotes` liest je Wort die Striche und die Lesungen, die GoodNotes im Suchindex ablegt.
2. `ZL.run` lernt aus den Wörtern des Hefts, wie jeder Buchstabe dieser Hand aussieht (Strichrichtungen, Lage, Größe;
   lineare Trennung), sucht je Wort die beste Aufteilung der Striche und wiederholt das ein paar Mal. Jedes Wort beurteilt
   am Ende ein Modell, das dieses Wort nicht kennt.
3. `ZL.pack` stellt Wörter und einzelne Zeichen zusammen. Übernommen wird, was mit mindestens 90 % Sicherheit stimmt, den
   Rest kann man unter „Kurz prüfen“ bestätigen.

Gemessen an zwölf Heften mit geprüftem Text: 98 von 100 übernommenen Wörtern sind richtig gelesen. Druckschrift und halb
verbundene Schrift klappen am besten. Bei durchgehender Schreibschrift sitzt nicht jeder Schnitt zwischen zwei Buchstaben,
deshalb biegt die App dort die Enden aufeinander zu (`bend`) und zeigt einen Hinweis.

Als Starthilfe für seltene Buchstaben dienen Muster aus den Hershey Fonts („Sans 1-stroke“ und „Script 1-stroke“), umgewandelt
in ein eigenes Format:

> The Hershey Fonts were originally created by Dr. A. V. Hershey while working at the U. S. National Bureau of Standards.
> The format of the Font data in this distribution was originally created by James Hurt, Cognition, Inc., 900 Technology
> Park Drive, Billerica, MA 01821 (mit-eddie!ci-dandelion!hurt).

## GoodNotes-Format

In [`goodnotes/FORMAT.md`](goodnotes/FORMAT.md) ist das `.goodnotes`-Dateiformat entschlüsselt beschrieben.
[`goodnotes/goodnotes.py`](goodnotes/goodnotes.py) liest solche Dateien und schreibt Handschrift als echte,
in GoodNotes bearbeitbare Striche hinein.
