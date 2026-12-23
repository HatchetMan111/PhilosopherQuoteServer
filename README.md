# Philosopher Quotes – Proxmox VE Installer

Ein vollständiger, verifizierter Proxmox-VE-One-Liner-Installer im Stil der
Community-Scripts für **Philosopher Quotes**: eine mehrsprachige, lokal
gehostete Zitat-Sammlung auf Basis des offenen Datensatzes
[`gmalmeida/philosopher-quotes`](https://github.com/gmalmeida/philosopher-quotes).

![Vorschaubild der Web-UI von Philosopher Quotes](docs/preview.png)

<details>
<summary>Mobile Vorschau (390×844)</summary>

![Mobile Vorschau der Philosopher Quotes Web-UI](docs/preview-mobile.png)

</details>

- **4.731 Zitate × 5 Sprachen** (Englisch, Deutsch, Französisch, Portugiesisch, Spanisch) = **23.655 Einträge**
- **160 Philosoph:innen**, **31 Schulen**, **17 Themen**
- FastAPI-Backend + React/Vite-Frontend (Produktions-Build, kein Dev-Server) + PWA
- Eigener unprivilegierter LXC-Container, eigener Systemuser, eigener systemd-Service
- Keine Cloud-Abhängigkeiten, kein Tracking, keine Secrets im Repository

## Community-Scripts-Check (Phase 1)

Am **2026-12-22** geprüft: Es gibt **kein** offizielles Script in
[`community-scripts/ProxmoxVE`](https://github.com/community-scripts/ProxmoxVE)
für Philosopher Quotes, Sagius oder eine Zitat-Sammlung (`ct/`-Verzeichnis und
README geprüft). Daher wurde ein eigenständiger Installer nach
Community-Scripts-Vorbild gebaut.

## One-Liner

Auf dem Proxmox-Host als `root` (Proxmox-Shell oder `ssh root@<host>`):

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/HatchetMan111/PhilosopherQuoteServer/main/install/philosopher-quotes.sh)"
```

Nicht-interaktiv (Defaults + Umgebungsvariablen, ideal für Automation):

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/HatchetMan111/PhilosopherQuoteServer/main/install/philosopher-quotes.sh)" -- --non-interactive
```

Mit eigenen Werten:

```bash
CTID=150 CPU=2 RAM=2048 DISK=8 bash -c "$(curl -fsSL https://raw.githubusercontent.com/HatchetMan111/PhilosopherQuoteServer/main/install/philosopher-quotes.sh)" -- --non-interactive
```

Update einer bestehenden Installation:

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/HatchetMan111/PhilosopherQuoteServer/main/install/philosopher-quotes.sh)" -- --update --id <CTID>
```

## Was der Installer tut

1. Prüft Root-Rechte und Proxmox-Werkzeuge (`pct`, `pvesh`, `pveam`, `pvesm`, `qm`, `curl`).
2. Validiert CT-ID, CPU, RAM und Disk; nimmt die nächste freie ID von `pvesh get /cluster/nextid`.
3. Wählt Storage über `pvesm status --content rootdir`:
   - Thin-Pools (`lvmthin`, `zfspool`, `btrfs`) zuerst – aber nur, wenn nach der Disk **mindestens 25 % des Gesamtplatzes, mindestens jedoch 5 GB** frei bleiben;
   - sonst `dir`/`lvm` mit mindestens `DISK` GB frei;
   - reicht nirgends genug Platz, bricht das Script **vor** `pct create` ab.
4. Lädt das Debian-12-Template (`pveam update`, `pveam available`, `pveam download local`).
5. Erstellt einen **unprivilegierten** LXC-Container mit
   `--features nesting=1,keyctl=1`, `--onboot 1`, `--start 1` und DHCP an `vmbr0`.
6. Installiert im Container `git`, Python 3 (venv) sowie Node.js 22 inkl. npm über die offizielle NodeSource-Repository-Quelle und lädt den App-Code aus diesem Repository.
7. Klont den Zitat-Datensatz von `gmalmeida/philosopher-quotes` (shallow) nach
   `/opt/philosopher-quotes/dataset` und schreibt den Commit nach `dataset_commit.txt`.
8. Baut das Frontend echt im Container (`npm ci && npm run build`) – inklusive Generierung von `dist/sw.js` – und erstellt die Python-venv (`app/requirements.txt`).
9. Legt den Systemuser `philosopher-quotes` an, setzt Dateirechte und installiert die Unit `philosopher-quotes.service` (Autostart, `Restart=always`).
10. Verifiziert `systemctl is-active`, `/health` sowie `/`, `/manifest.webmanifest`, `/sw.js` und die PWA-Icons per HTTP vom Host.
11. Gibt URL, Health-Endpunkt, CTID, Ressourcen, Storage und den Update-Befehl aus.

### Optionen

| Option | Bedeutung |
|---|---|
| `--non-interactive` | keine Rückfragen, Defaults/Umgebungsvariablen verwenden |
| `--update` | bestehende Installation aktualisieren (benötigt `--id` oder `CTID`) |
| `--id <CTID>` | Container-ID (Default: nächste freie ID) |
| `--cpu <n>` | vCPU-Kerne (Default: 2) |
| `--ram <MB>` | RAM in MB (Default: 2048) |
| `--disk <GB>` | Disk in GB (Default: 8) |
| `--storage <name>` | Storage explizit vorgeben (Reserve dann in eigener Verantwortung) |
| `--ip <CIDR>` / `--gw <IP>` | statische IPv4 + Gateway (Default: DHCP) |
| `--bridge <br>` | Netzwerk-Bridge (Default: `vmbr0`) |
| `--password <pw>` | Root-Passwort des Containers (optional; wird in der Zusammenfassung angezeigt) |
| `--debug` | `set -x` für vollständige Fehlersuche |
| `-h`, `--help` | Hilfe |

Umgebungsvariablen: `CTID`, `CPU`, `RAM`, `DISK`, `UNPRIV`, `BRIDGE`, `STATIC_IP`,
`GATEWAY`, `STORAGE`, `CT_PASSWORD`.

## Architektur

| Baustein | Wert |
|---|---|
| Container | LXC, unprivilegiert (Default), Debian 12, Hostname `philosopher-quotes` |
| Features | `nesting=1,keyctl=1` |
| Autostart | `onboot=1` |
| Netzwerk | `eth0` an `vmbr0`, DHCP (oder statisch per Option) |
| App-Port | **8783**, gebunden an `0.0.0.0` |
| Installationspfad | `/opt/philosopher-quotes` |
| Dienst | `philosopher-quotes.service` (User/Group `philosopher-quotes`, `Restart=always`) |
| Backend | FastAPI + Uvicorn, `/health` → HTTP 200 JSON |
| Frontend | React 18 + Vite 5 (Build mit Node.js 22 von NodeSource), Produktions-Build in `frontend/dist`, vom Backend ausgeliefert |
| Datensatz | `gmalmeida/philosopher-quotes`, per Shallow-Clone beim Installieren/Update |
| API | `/api/meta`, `/api/quotes`, `/api/random`, `/api/authors`, `/api/quote/{id}` |

Der Container braucht nur während Installation/Update Internetzugang
(Debian-Pakete, npm-Registry, GitHub). Im Betrieb werden keine externen
Ressourcen geladen.

## Ressourcen

| Profil | vCPU | RAM | Disk | Hinweis |
|---|---|---|---|---|
| Leicht | 1 | 1024 MB | 6 GB | nur Betrieb; Build kann langsam/knapp sein |
| Mittel (Default) | 2 | 2048 MB | 8 GB | empfohlen inkl. `npm ci && npm run build` |
| Build / großzügig | 4 | 4096 MB | 12 GB | schnellerer Build, mehr Reserve |

Die Defaults des Scripts sind **2 vCPU / 2048 MB RAM / 8 GB Disk**. Das Script
lehnt RAM < 256 MB und Disk < 2 GB ab. `--cpu`, `--ram`, `--disk` überschreiben
die Werte bei der Installation.

## Installation Schritt für Schritt

1. Per SSH oder Proxmox-Shell als `root` auf dem Proxmox-VE-Host anmelden.
2. Optional vorher `pvesm status --content rootdir` und `pvesh get /cluster/nextid` prüfen.
3. Den One-Liner oben einfügen und mit Enter starten.
4. Bei interaktivem Lauf die angebotenen Defaults mit Enter bestätigen (CT-ID, CPU, RAM, Disk, unprivileged, IP, optionales Root-Passwort). Für Automation `--non-interactive` und ggf. Umgebungsvariablen nutzen.
5. Warten, bis die Zusammenfassung erscheint (Installation inkl. npm-Build dauert typischerweise einige Minuten).
6. Die angezeigte URL `http://<CT-IP>:8783/` im Browser öffnen.
7. Optional das Handy über dieselbe URL im LAN hinzufügen (Details unter PWA & HTTPS).

## Update

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/HatchetMan111/PhilosopherQuoteServer/main/install/philosopher-quotes.sh)" -- --update --id <CTID>
```

Das Update lädt den neuesten App-Stand aus diesem Repository, aktualisiert den
Zitat-Datensatz, baut das Frontend neu, aktualisiert die Python-Abhängigkeiten,
installiert die Unit erneut, setzt Dateirechte und startet den Service neu.
Anschließend läuft dieselbe Verifikation wie bei der Installation.

## Deinstallation

```bash
pct stop <CTID>
pct destroy <CTID> --purge
```

Danach bei Bedarf `pvesm status` prüfen (der Container belegt keinen Storage
mehr). Vor destruktiven Aktionen auf dem Host ein Backup/Snapshot einplanen.

## PWA & HTTPS (wichtig)

Die App ist als PWA gebaut:

- Manifest `/manifest.webmanifest` mit `name`, `short_name`, `start_url: /`,
  `scope: /`, `display: standalone`, `theme_color`, `background_color`;
- Icons 192×192, 512×512 und maskable 512×512, Apple-Touch-Icon 180×180, Favicon;
- `viewport` mit `viewport-fit=cover`, `theme-color` und Apple-Mobile-Metas;
- Service Worker `/sw.js` (nur im Produktions-Build registriert): precacht
  App-Shell, JS/CSS-Bundles und Icons, versionierte Caches
  (`philoquotes-<hash>`), löscht alte Caches, fällt bei SPA-Navigationen auf
  `index.html` zurück und cached **niemals** `/api/*`, `/health` oder non-GET-Anfragen;
- `manifest.webmanifest`, `sw.js` und Icons werden mit `Cache-Control: no-cache`
  ausgeliefert.

**Secure-Context-Grenze im LAN:** Service Worker, Offline-Cache und der
Chrome-Installationsdialog funktionieren nur in einem sicheren Kontext
(`https://…` oder `http://localhost`). Über `http://<CT-IP>:8783` im LAN
funktionieren Manifest, Icons, Favicon, Theme-Farbe und der iOS-Web-Clip
(„Zum Home-Bildschirm hinzufügen“), aber **nicht** der Service Worker und damit
kein Offline-Betrieb. Für vollständige PWA-Installierbarkeit einen
HTTPS-Reverse-Proxy (Caddy/nginx mit interner CA, Let's Encrypt oder Tailscale)
vor `http://<CT-IP>:8783` setzen. Der Installer richtet bewusst keinen
Reverse-Proxy und keine TLS-Zertifikate ein.

Der Service-Worker-/Offline-Test in `harness/ui_check.py` nutzt deshalb
`http://localhost:8783` (per SSH-Tunnel
`ssh -L 8783:<CT-IP>:8783 root@10.120.1.11`).

## UI & Bedienung

- **Startseite:** Zitat des Augenblicks („Another thought“), Statistiken, Themen-Kacheln, Schnellzugriffe.
- **Entdecken:** Suche (Volltext über Zitat + Autor, AND-Token), Filter nach Autor, Schule und Thema, Pagination („Mehr laden“), Direktlinks wie `/explore?author=socrates`.
- **Autor:innen:** durchsuchbare Liste aller 160 Personen mit Zitatanzahl, Klick filtert die Entdecken-Ansicht.
- **Favoriten:** lokal im Browser (`localStorage`, Schlüssel `pq.favorites`), keine Anmeldung.
- **Übersetzungen:** Modal mit allen fünf Sprachfassungen desselben Zitats (gleiche ID).
- **Sprachen:** Englisch, Deutsch, Französisch, Portugiesisch, Spanisch (Auswahl wird gespeichert).
- **Design:** Hell-/Dunkelmodus (gespeichert), responsiv für Smartphone, Tablet und Desktop.
- **Kopieren:** nutzt `navigator.clipboard` und fällt im LAN-HTTP auf eine Textarea-Kopie zurück.

### Responsive-/PWA-Messwerte (Playwright)

Geprüft gegen die lokale Instanz (`http://localhost:8783`) mit
`harness/ui_check.py` – **823 Prüfungen bestanden, 0 fehlgeschlagen**:

- Mobile 320 / 360 / 375 / 390 / 414 / 430 px: `documentElement.scrollWidth` und
  `body.scrollWidth` ≤ Viewport, `window.scrollTo(200,0)` → `scrollX 0`,
  keine sichtbaren Überläufer, alle Inputs/Selects ≥ 16 px, Touch-Ziele ≥ 40 px;
- Desktop/Tablet 768 / 1024 / 1280 / 1440 / 1920 px: Sidebar sichtbar,
  Bottom-Nav ausgeblendet, keine Überläufe, `:focus-visible` per Tab sichtbar,
  Hover-Zustände nur unter `@media (hover: hover)`;
- `html, body { overflow-x: clip; overscroll-behavior-x: none; }`;
- PWA: Manifest, Meta-Tags, Icons (natürliche Größen 192/512/maskable, Apple 180),
  Service Worker aktiv, versionierter Cache, keine API-Einträge im Cache,
  Offline-Reload von `/about` liefert die App-Shell;
- Funktion: Filter/Pagination, Favoriten, Übersetzungs-Modal (5 Sprachen,
  Schließen per Button/Escape), Autorensuche, Sprach- und Theme-Wechsel.

Screenshots werden lokal in `harness/screenshots/` abgelegt (nicht im Git
versioniert): `mobile-320-*`, `mobile-390-*`, `desktop-768-*`,
`desktop-1280-*`, `desktop-1440-*`.

### Lokale Tests

| Prüfung | Befehl | Ergebnis |
|---|---|---|
| API-/SPA-/PWA-Tests | `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python3 -m pytest -q tests/test_api.py` | **13 passed** |
| UI/PWA-Playwright | `python3 harness/ui_check.py --base-url http://localhost:8783 --screenshots harness/screenshots` | **823 passed, 0 failed** |
| Mock-PVE-Harness | `bash harness/run.sh` | **169 passed, 0 failed** (25 Cases) |
| Syntax/Shellcheck | `bash -n install/philosopher-quotes.sh && shellcheck -S warning install/philosopher-quotes.sh` | **OK** |
| Frontend-Build | `cd frontend && npm ci && npm run build` | **OK** (`dist/sw.js` generiert) |

## Tests & Verifikation

### Lokale Verifikation (2026-12-22/23)

- `bash -n` und `shellcheck -S warning` für `install/philosopher-quotes.sh` und `harness/run.sh`: sauber.
- Mock-Harness (`harness/run.sh`) mit gemocktem `pct`/`pvesh`/`pveam`/`pvesm`/`qm`/`curl`:
  25 Cases, **169 Assertions bestanden**. Abgedeckt: Storage-Auswahl mit
  Thin-Pool-Reserve (ProxSmartHome-Szenario → `local`), ausreichender Thin-Pool
  → `local-lvm`, altes Bytes-Format, kein Platz → Abbruch vor `pct create`,
  Template-/Validierungsfehler, belegte CT-/VM-IDs, interaktives Update-Angebot,
  `--update`, gestoppter CT, Fehlerkette mit `systemctl status`/`journalctl`,
  Verifikationsfehler, `--debug`.
- API-Tests: 13 bestanden (Health, Meta, Suche, Filter, Pagination, Autoren,
  Übersetzungen, SPA-Fallback, Manifest/Webmanifest, SW, Icons/no-cache).
- UI/PWA-Check: 823 bestanden, 0 fehlgeschlagen (siehe oben).
- Frontend-Build im Produktionsmodus: `vite build` + `generate-sw.mjs` (11 precachte Einträge, Content-Hash im Cache-Namen).

### Live-Test auf ProxSmartHome (10.120.1.11)

**Real auf Proxmox VE 9.1.1 (Kernel 6.17.2-2-pve) getestet am 2026-12-23 auf
`ProxSmartHome` (`10.120.1.11`, GUI `https://10.120.1.11:8006/`), Commit
`ec4cb0ca34258dc5a587d56beb626c3ffcea86bc` des veröffentlichten One-Liners
(SHA-256 `180957d52dedf4556971c0c469adac7660b6833c3acf08ca08250eecec3e70dc`):**

- **Vorflug:** `pvesm status --content rootdir` zeigte `local-lvm` (Thin-Pool)
  mit zu wenig Reserve für die 25-%-Regel und `local` mit 26,6 GB freiem Platz.
  Der Installer wählte automatisch `local` und wies auf den Fallback hin.
- **Installation über den veröffentlichten One-Liner:**
  `bash -c "$(curl -fsSL https://raw.githubusercontent.com/HatchetMan111/PhilosopherQuoteServer/main/install/philosopher-quotes.sh)" -- --non-interactive`
  → **Exit 0**, vollständiges Log `/root/pq-install.log` (668 Zeilen), inkl.
  Template-Download, Node.js 22 von NodeSource, `npm ci && npm run build`,
  Python-venv, Datensatz-Clone und Service-Verifikation.
- **Container/Netz:** CT **109** `philosopher-quotes` auf **10.120.1.103:8783**,
  2 vCPU, 2048 MB RAM, 8 GB Disk auf `local`; `unprivileged: 1`,
  `onboot: 1`, `features: nesting=1,keyctl=1`,
  `rootfs: local:109/vm-109-disk-0.raw,size=8G`,
  `net0: name=eth0,bridge=vmbr0,ip=dhcp,type=veth`.
- **Dienst/Betrieb:** `systemctl is-active philosopher-quotes` = `active`;
  Prozess läuft als eigener User `philosopher-quotes` (UID 999, Uvicorn auf
  `0.0.0.0:8783`), nicht als root.
- **HTTP-/Health-Checks vom Host:** `/health` = 200
  (`total_quotes: 23655`, `authors: 160`, Sprachen en/de/fr/pt/es,
  `dataset_commit: f13907a91c42d47b3fe21b73d2c902dcc525adfe`);
  `/`, `/explore`, `/about`, `/manifest.webmanifest`, `/sw.js`,
  `/icons/icon-192.png`, `/icons/icon-512.png`,
  `/icons/icon-maskable-512.png`, `/icons/apple-touch-icon-180.png`,
  `/favicon.ico`, `/api/meta` jeweils **200**; Manifest, SW und Icons mit
  `Cache-Control: no-cache`.
- **Reboot-Test:** `pct reboot 109` → Service nach 2 Polls wieder `active`,
  `/health` = 200, `/` = 200, IP unverändert `10.120.1.103`, `onboot: 1` und
  `unprivileged: 1` weiterhin gesetzt (Script-Exit 0, Log
  `/tmp/pq-live-reboot.log`).
- **Update-Test:** derselbe veröffentlichte One-Liner mit
  `-- --update --id 109 --non-interactive` → **Exit 0** („Update abgeschlossen“,
  Log `/root/pq-update.log`); Konfiguration unverändert (`unprivileged: 1`,
  `onboot: 1`, `features: nesting=1,keyctl=1`, 2 vCPU/2048 MB/8 GB auf
  `local`), Datensatz-Commit unverändert
  `f13907a91c42d47b3fe21b73d2c902dcc525adfe`, App-Commit
  `ec4cb0ca34258dc5a587d56beb626c3ffcea86bc`; Service `active`, Health und
  alle PWA-Endpunkte erneut 200.
- **Live-UI/PWA-Check:** per SSH-Tunnel
  `ssh -N -L 127.0.0.1:8783:10.120.1.103:8783 root@10.120.1.11` gegen
  `http://localhost:8783` (Secure Context für den Service Worker):
  `python3 harness/ui_check.py --base-url http://localhost:8783 --screenshots /tmp/pq-live-shots`
  → **823 bestanden, 0 fehlgeschlagen**.
  Geprüft: alle Routen (`/`, `/explore`, `/authors`, `/favorites`, `/about`),
  Mobile 320/360/375/390/414/430 px, Tablet/Desktop
  768/1024/1280/1440/1920 px, Favoriten, Filter/Pagination, Übersetzungs-Modal
  (5 Sprachen), Autoren-Suche, Sprach-/Theme-Wechsel, `:focus-visible`,
  Hover nur unter `@media (hover: hover)`, Manifest/Icons/Apple-Touch-Icon,
  Service Worker aktiv und kontrollierend, versionierter Cache
  (`philoquotes-8435e5b18b4b`), keine API-Einträge im Cache, Offline-Reload
  von `/about` rendert die App-Shell. Screenshots bei 320/390/768/1440 px
  gesichtet.
- **PWA-Status:** Manifest, Icons (192/512/maskable, Apple 180) und `/sw.js`
  liefern auch im LAN über `http://10.120.1.103:8783` HTTP 200; vollständiger
  Service Worker, Offline-Betrieb und Chrome-Install-Prompt sind wegen der
  Secure-Context-Regel nur über `https://…` oder `http://localhost` (SSH-Tunnel)
  verfügbar. Im LAN-HTTP funktionieren Manifest, Icons und iOS-Web-Clip.
  Details siehe Abschnitt „PWA & HTTPS“.
- **Vorschaubilder:** `docs/preview.png` (1440×900) und
  `docs/preview-mobile.png` (390×844) wurden direkt gegen die Live-Instanz
  über den SSH-Tunnel aufgenommen und sind oben im README eingebunden.
- Die Live-Instanz **CT 109** läuft nach dem Test weiter; Entfernen bei Bedarf
  mit `pct stop 109 && pct destroy 109 --purge`.

## Sicherheit & Datenschutz

- App läuft als eigener Systemuser `philosopher-quotes` (Login-Shell `/usr/sbin/nologin`), nicht als root.
- LXC ist standardmäßig **unprivileged**; `nesting=1,keyctl=1` werden nur für den Container benötigt.
- Keine Secrets, Tokens oder `.env`-Dateien im Repository; der Installer legt keine Zugangsdaten im Repo ab.
- Keine externen Skripte, Fonts, CDNs oder Telemetrie in der App; der Datensatz wird beim Installieren/Update einmalig von GitHub geladen und lokal ausgeliefert.
- Favoriten und Einstellungen bleiben ausschließlich im `localStorage` des Browsers.
- Der Dienst ist im LAN per HTTP erreichbar; für verschlüsselten Zugriff HTTPS-Reverse-Proxy vorschalten.
- Vor Änderungen am Proxmox-Host Backup/Snapshot einplanen; fremde Container/VMs werden nicht angefasst.
- Zitattexte sind gemeinfrei; Kuratierung/Metadaten/Übersetzungen stehen unter **CC-BY 4.0**, Attribution: **Sagius (https://sagius.app)**.

## Stolpersteine

- **Thin-Pool-Reserve:** `local-lvm` wird abgelehnt, solange nach der Disk nicht 25 % (min. 5 GB) frei bleiben. Auf ProxSmartHome greift deshalb automatisch `local`. `--storage` erzwingt einen Storage ohne Reserveprüfung.
- **Kein Platz:** Das Script bricht vor `pct create` ab. Mit `pvesm status --content rootdir` prüfen, aufräumen oder `--disk` anpassen.
- **Internet im Container:** Installation/Update brauchen Zugang zu Debian-Repos, NodeSource (`deb.nodesource.com`), npm-Registry und GitHub. Ohne DNS/Internet schlägt der Build fehl (Fehlerkette mit Phase/Befehl wird ausgegeben).
- **Build dauert:** `npm ci && npm run build` läuft im Container; 2 vCPU / 2 GB RAM sind ausreichend, 4 vCPU / 4 GB beschleunigen den Build.
- **DHCP-IP kann wechseln:** Nach Reboot ggf. neue IP über `pct exec <CTID> -- hostname -I` ermitteln; für feste Adresse `--ip <CIDR> --gw <IP>` oder DHCP-Reservierung nutzen.
- **Port 8783:** Bei Installation mit statischer IP oder im LAN darauf achten, dass Port 8783 nicht belegt ist.
- **Update braucht CTID:** `--update --id <CTID>` (oder `CTID=<CTID>`); ohne ID bricht der nicht-interaktive Lauf ab.
- **Git-Ownership:** Der Installer hinterlegt `safe.directory` für `/opt/philosopher-quotes` und den Datensatz, damit Root-Updates auf dem Dienstbenutzer-Repo funktionieren.
- **PWA über LAN-HTTP:** Manifest/Icons/iOS-Web-Clip funktionieren, Service Worker/Offline/Chrome-Install-Prompt benötigen HTTPS oder `localhost`.
- **Root-Passwort:** Wird nur gesetzt, wenn angegeben/generiert; in der Zusammenfassung erscheint es im Klartext – danach ändern (`pct enter <CTID>` → `passwd`).

## Repository-Aufbau

```
install/philosopher-quotes.sh   Proxmox-One-Liner-Installer
deploy/philosopher-quotes.service systemd-Unit
app/                            FastAPI-Backend (dataset.py, main.py, requirements.txt)
frontend/                       React 18 + Vite 5 Frontend (src, public, scripts/generate-sw.mjs)
docs/preview.png                Vorschaubild der Web-UI (1440×900)
docs/preview-mobile.png         Mobiles Vorschaubild (390×844)
tests/test_api.py               Pytest-API-/SPA-/PWA-Tests
harness/run.sh                  Mock-PVE-Harness (25 Cases)
harness/ui_check.py             Playwright Mobile-/Desktop-/PWA-Check
harness/fixtures/               pvesm-Tabellen für Storage-Tests
tools/make_icons.py             Icon-Generator (Pillow)
```

## Lizenz

- **Code dieses Repositories:** MIT – siehe [`LICENSE`](LICENSE).
- **Zitat-Datensatz:** Zitate gemeinfrei; Kuratierung, Metadaten und
  Übersetzungen unter **CC-BY 4.0**, Attribution
  **Sagius (https://sagius.app)**, Quelle
  [`gmalmeida/philosopher-quotes`](https://github.com/gmalmeida/philosopher-quotes).
