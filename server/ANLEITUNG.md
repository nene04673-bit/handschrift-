# Umziehen ohne KI, ohne Domain, ohne Kosten

Diese Anleitung ist so geschrieben, dass du sie allein abarbeiten kannst. Du musst dafür keinen Code anfassen.

## Zuerst: Du musst gar nichts tun

Die App läuft auf GitHub weiter, auch ohne KI-Abo und ohne dass jemand sie pflegt. Sie besteht aus fertigen Dateien,
braucht keine Datenbank und keine Schlüssel. Zieh nur um, wenn du von GitHub weg willst. Es eilt nicht.

## Zwei Dinge, die immer gelten

1. **Die Adresse muss mit `https://` anfangen.** Ohne https gehen Passwörter für Schriften, der Offline-Betrieb und
   „Bild kopieren“ nicht. `http://192.168…` im Heimnetz reicht also nur zum Anschauen.
2. **Die Adresse darf sich danach nicht mehr ändern.** Schriften und Dokumente liegen auf jedem Gerät im Speicher
   *dieser* Adresse. Bei einer neuen Adresse muss jeder einmal umziehen (mit der Umzugsdatei, siehe unten).
   Dienste mit wechselnden Adressen taugen deshalb nicht.

## Welcher Weg?

| | Kosten | Freunde können selbst hochladen | Läuft, wenn dein Server aus ist | Aufwand |
|---|---|---|---|---|
| **A. Auf GitHub bleiben** | 0 € | über GitHub | ja | keiner |
| **B. Cloudflare Pages** | 0 € | nein, du lädst Schriften mit hoch | ja | 10 Minuten, nur Browser |
| **C. Home-Server mit Tailscale** | 0 € | ja, mit Code | nein | etwa eine halbe Stunde |
| **D. Home-Server mit DuckDNS** | 0 € | ja, mit Code | nein | mehr, Router muss mitspielen |

**Meine Empfehlung:** C, wenn die App wirklich bei dir zu Hause liegen soll. B, wenn du einfach nur von GitHub weg willst.
Die App selbst ist überall gleich, du kannst später noch wechseln.

Schulnetze sperren manchmal ganze Adressbereiche. Probier die neue Adresse einmal auf einem Schul-iPad aus, bevor du
alle umziehen lässt.

## Das Paket

`handschrift-paket.zip` enthält alles für B, C und D:

```
handschrift/
  app/                  die App (das ist alles, was Cloudflare braucht)
  server.py             kleiner Server, braucht nur Python
  docker-compose.yml    falls du lieber Docker benutzt
  Dockerfile
  handschrift.service   Autostart unter Linux
  ANLEITUNG.md          dieser Text
  UEBERGABE.md          wie die App aufgebaut ist und wie man sie selbst ändert
```

Paket verloren? Auf GitHub **Code → Download ZIP**, entpacken, dann im Ordner `python3 server/paket.py`. Zum Ausprobieren geht
dort auch direkt `python3 server/server.py`.

Es ist keine Handschrift enthalten. Deine Schrift nimmst du so mit: Auf GitHub im Ordner `fonts` die Datei
`schrift-von-nene04673-bit.json` öffnen und herunterladen. Sie ist verschlüsselt, dein Passwort gilt weiter.

---

## Weg B: Cloudflare Pages

1. Entpack das Paket. Leg deine Schriftdatei nach `app/fonts/`.
2. Öffne `app/fonts/index.json` mit einem Texteditor und trag sie ein:
   `[{"file": "schrift-von-nene04673-bit.json"}]`. Bei mehreren: `[{"file": "a.json"}, {"file": "b.json"}]`
   (Wer Python hat: `APP=app python3 server.py --liste` macht das von selbst.)
3. Konto auf [dash.cloudflare.com](https://dash.cloudflare.com) anlegen, der Gratis-Tarif reicht.
4. **Workers & Pages** → **Create application** → bei Pages **Get started** → **Drag and drop your files**.
5. Einen Namen eingeben, zum Beispiel `meine-handschrift`. Den **Inhalt** des Ordners `app` hochladen
   (nicht `handschrift`), dann **Deploy site**.
6. Die App liegt jetzt unter `https://meine-handschrift.pages.dev`.

Neue Schrift oder neue Fassung: im selben Projekt noch einmal den ganzen Ordner `app` hochladen. Die Adresse bleibt.
Beschriftungen können sich bei Cloudflare ändern, die Reihenfolge bleibt meist gleich. Grenzen beim Ziehen und Ablegen:
1000 Dateien, je 25 MB. Die App hat keine zwanzig Dateien.

---

## Weg C: Home-Server mit Tailscale

Tailscale gibt deinem Server gratis eine feste https-Adresse der Form `https://NAME.tailXXXX.ts.net`. Du musst am Router
nichts öffnen, und es klappt auch bei Anschlüssen ohne eigene IPv4-Adresse. Freunde brauchen kein Tailscale,
für sie ist es eine normale Internetseite.

### 1. Server starten

**Mit Docker** (Synology, Unraid, Raspberry Pi mit Docker …): Ordner `handschrift` auf den Server kopieren, dann

```sh
cd handschrift
docker compose up -d --build
```

**Ohne Docker** unter Debian, Ubuntu, Raspberry Pi OS:

```sh
sudo cp -r handschrift /opt/
sudo cp /opt/handschrift/handschrift.service /etc/systemd/system/
sudo systemctl enable --now handschrift
```

**Nur ausprobieren** (auch unter Windows und Mac): `python3 server.py`

Prüfen, ob er läuft: `curl http://127.0.0.1:8080/api/info` muss `{"app": "handschrift", …}` zeigen.

### 2. Feste Adresse holen

1. Konto auf [tailscale.com](https://tailscale.com) anlegen (Personal, kostenlos).
2. Auf dem Server installieren und anmelden:
   ```sh
   curl -fsSL https://tailscale.com/install.sh | sh
   sudo tailscale up
   ```
3. **Jetzt** den Namen festlegen, später ändert er die Adresse: In der Tailscale-Verwaltung unter **Machines** den
   Server zum Beispiel in `handschrift` umbenennen. Unter **DNS** kannst du dir statt `tailXXXX` einen
   schöneren Zufallsnamen aussuchen.
4. Freigeben:
   ```sh
   sudo tailscale funnel --bg 8080
   ```
   Beim ersten Mal zeigt der Befehl einen Link, dort einmal zustimmen. Danach nennt er deine Adresse.
5. Mit dem Handy **im Mobilfunk** (WLAN aus) öffnen. Beim ersten Mal kann es ein paar Minuten dauern.

`--bg` heißt: läuft im Hintergrund weiter, auch nach einem Neustart. Nachsehen mit `tailscale funnel status`,
abschalten mit `sudo tailscale funnel reset`. Starte den Server einmal neu und prüf, ob die Adresse noch geht.

Die Adresse ist öffentlich. Wer sie kennt, kann die App öffnen, aber keine Schrift ohne Passwort benutzen.

---

## Weg D: Home-Server mit DuckDNS

Nur nötig, wenn du Tailscale nicht willst. Voraussetzung: Dein Anschluss hat eine eigene öffentliche IPv4-Adresse. Bei
vielen Glasfaser- und Kabelanschlüssen („DS-Lite“) ist das nicht so, dann erreichen dich nur Geräte mit IPv6.
In der Fritzbox steht das unter **Internet → Online-Monitor**.

1. Auf [duckdns.org](https://www.duckdns.org) anmelden, einen Namen anlegen, zum Beispiel `meinehandschrift`.
   Die Seite zeigt unter „install“, wie der Server seine Adresse regelmäßig meldet.
2. Server starten wie in C, Schritt 1.
3. Im Router die Anschlüsse **80** und **443** auf den Server weiterleiten.
4. [Caddy](https://caddyserver.com/docs/install) installieren. Die ganze Datei `/etc/caddy/Caddyfile`:
   ```
   meinehandschrift.duckdns.org {
       reverse_proxy 127.0.0.1:8080
   }
   ```
   Dann `sudo systemctl reload caddy`. Um das https-Zertifikat kümmert sich Caddy allein.

Damit ist Port 80/443 deines Heimnetzes offen. Halt den Server aktuell (`sudo apt update && sudo apt upgrade`).

---

## Schriften auf dem eigenen Server

* **Deine eigene Schrift:** Datei in den Ordner für Schriften legen, fertig. Sie erscheint sofort unter „Schriften teilen“.
  * Docker: `docker compose cp schrift-von-nene04673-bit.json handschrift:/daten/fonts/`
  * Linux-Dienst: `sudo cp schrift-von-nene04673-bit.json /var/lib/handschrift/fonts/`
  * Von Hand gestartet: `daten/fonts/`
* **Freunde laden selbst hoch:** Denk dir einen Upload-Code aus (mindestens 8 Zeichen) und trag ihn bei `UPLOAD_CODE` ein,
  in `docker-compose.yml` oder `handschrift.service`. Danach neu starten (`docker compose up -d` oder
  `sudo systemctl daemon-reload && sudo systemctl restart handschrift`). In der App steht dann unter „Schriften teilen“
  ein Feld für den Code.
* Der Server nimmt nur Schriften mit Passwort an. Ersetzen und löschen kann eine Schrift nur das Gerät, das sie
  hochgeladen hat, und du direkt im Ordner.
* **Sperrseite** wie auf GitHub: `SPERRE` auf `1` setzen.
* **Sichern:** den Ordner mit den Schriften ab und zu kopieren.

---

## Die Leute umziehen

Erst wenn die neue Adresse auf deinem iPad und bei einer zweiten Person funktioniert:

1. **Alte App umstellen.** Auf GitHub die Datei `umzug.json` öffnen, auf den Stift tippen, deine neue Adresse eintragen:
   `{"neu": "https://handschrift.tailXXXX.ts.net/"}` und mit „Commit changes“ speichern. Nach ein paar Minuten zeigt die
   alte App bei allen einen Hinweis mit Anleitung.
2. **Jeder macht einmal:** in der alten App **Einstellungen → Umziehen → Umzugsdatei speichern**. Dann die neue Adresse in
   Safari öffnen, **Teilen → Zum Home-Bildschirm**, die App von dort starten und „Ich habe schon eine Sicherung“ wählen.
   Schriften, Dokumente und Einstellungen sind danach da. In der alten App wird nichts gelöscht.
3. **Ein paar Wochen warten.** Solange die alte Seite steht, kann niemand etwas verlieren.
4. **GitHub aufräumen**, wenn alle umgezogen sind. Wichtig: Eine gelöschte Datei bleibt auf GitHub in der *Geschichte*
   des Projekts sichtbar. Früher lag deine Schrift dort unverschlüsselt. Ganz weg ist sie erst, wenn du das ganze Projekt
   löschst: **Settings → ganz unten → Delete this repository**. Lade dir vorher über **Code → Download ZIP** eine Kopie
   herunter. Danach ist die alte Adresse sofort tot, auch für alle, die noch nicht umgezogen sind.

## Wenn etwas nicht geht

| Problem | Lösung |
|---|---|
| Seite lädt gar nicht | Auf dem Server `curl http://127.0.0.1:8080/api/info`. Kommt nichts: `sudo systemctl status handschrift` oder `docker compose logs`. Kommt etwas: `tailscale funnel status`. |
| Geht zu Hause, aber nicht unterwegs | Bei C die Freigabe prüfen, bei D die Weiterleitung im Router. |
| „Verschlüsseln geht nur über eine https-Adresse“ | Du bist auf `http://…`. Nimm die https-Adresse. |
| Neue Fassung erscheint nicht | App ganz schließen und zweimal öffnen. Beim ersten Mal wird sie im Hintergrund geladen. |
| „Zu viele falsche Codes“ | Zehn Minuten warten oder den Server neu starten. |
| Schrift steht nicht in der Liste | Endet die Datei auf `.json`? Liegt sie im richtigen Ordner? Bei B: steht sie in `index.json`? |
| Schriften auf einem Gerät weg | Safari und das Symbol auf dem Home-Bildschirm haben getrennte Speicher. Schau im jeweils anderen nach. |

## Später eine neue Version einspielen

Nur die Dateien im Ordner `app` ersetzen, der Ordner mit den Schriften bleibt. Wenn du `index.html` selbst änderst,
erhöh in `sw.js` die Zahl in der ersten Zeile (`handschrift-v62` → `handschrift-v63`), sonst sehen Geräte weiter die alte Fassung.
Mehr zum Aufbau der App steht im Repo in `docs/UEBERGABE.md`.
