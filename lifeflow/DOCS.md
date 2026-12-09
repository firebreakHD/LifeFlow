# LifeFlow betreiben

## Zugriff

**Home Assistant Ingress.** LifeFlow verwendet Port 8099 intern. Die App akzeptiert Home Assistants individuelle Ingress-Präfixe über relative Pfade und verlangt zusätzlich ein LifeFlow-Konto. Die Home-Assistant-Sidebar wird über die App-Einstellungen in Home Assistant aktiviert. Bei Home Assistant über HTTPS kann `ingress_secure_cookie` aktiviert werden.

**Eigenständige Web-App.** In der App-Konfiguration `standalone: true` setzen und den Containerport `8100/tcp` auf einen verfügbaren Host-Port abbilden. Für den installierbaren Zugriff im LAN oder VPN einen vorhandenen HTTPS-Reverse-Proxy auf diesen Port richten und `public_url` exakt auf die öffentliche HTTPS-Basis-URL setzen. Beispiel für ein Präfix ist `https://<eigene-domain>/lifeflow/`. Der Proxy leitet dieses Präfix unverändert weiter. Session-Cookies erhalten dann das Attribut `Secure`. Ohne TLS ist dieser Port für lokale Tests gedacht. Bei lokaler Ausführung steuern `LIFEFLOW_HOST`, `LIFEFLOW_PORT` und `LIFEFLOW_PUBLIC_URL` denselben Zugriff. `GET /health` am jeweiligen Präfix meldet die laufende App-Version.

Auf iPhone oder iPad die eigenständige HTTPS-URL in Safari öffnen, das Teilen-Menü aufrufen und **Zum Home-Bildschirm** wählen. Auf Android in Chrome die App über das Browser-Menü installieren. Die Home-Assistant-Weboberfläche im Ingress ist als eingebetteter Zugriff vorgesehen. Der Service Worker speichert öffentliche statische Dateien. Kontodaten und Missionen werden nur über aktive Sitzungen vom Server bezogen. Bei einem Verbindungsverlust bleiben im geöffneten Tab bereits geladene Missionen sichtbar. Schreibaktionen werden nach erfolgreicher Serverantwort angezeigt.

## Einstellungen und Datenflüsse

| Einstellung | Verhalten |
| --- | --- |
| `setup_code` | Zufälliger Einrichtungscode mit mindestens 16 Zeichen, nur vor dem ersten Konto wirksam. |
| `public_url` | Eigenständige HTTPS-URL, optional mit Präfix. Steuert das Secure-Attribut und die Pfade. |
| `map_style`, `fallback_style` | MapLibre-Style-URLs. Standard sind OpenFreeMap Positron und Liberty. Für einen unabhängigen Ausfallpfad einen separaten kompatiblen Dienst wählen. |
| `geocoder` | Photon-Basis-URL. `api` und `reverse` werden relativ angehängt. |
| `overpass` | Optional. URL eines selbst betriebenen oder für diese Nutzung freigegebenen Overpass-Interpreters. Ohne URL werden POIs aus den Vektorkacheln verwendet. |
| `timezone` | IANA-Zeitzone für die Bedeutung der Terminfelder, standardmäßig `Europe/Vienna`. |
| `log_level` | `info`, `warn` oder `error`. |

MapLibre lädt Kartendaten direkt vom konfigurierten Anbieter. Dieser sieht die angeforderten Kacheln und die Netzwerkadresse des Geräts. Der LifeFlow-Server sendet Suchbegriffe und einen gerundeten Kartenmittelpunkt an Photon, bei Adressauflösung die gewählten Koordinaten und an einen optional konfigurierten Overpass-Dienst nur den sichtbaren Kartenausschnitt oberhalb der POI-Zoomgrenze. Mehrere Clients teilen Cache und Anbieterlimits. Die Standardanbieter haben keine Verfügbarkeitsgarantie. Selbst gehostete Anbieter können über die App-Konfiguration verwendet werden. Die Navigation übergibt das Ziel per Nutzerklick an Apple Maps oder Google Maps. [OpenFreeMap](https://openfreemap.org/) · [OpenMapTiles](https://openmaptiles.org/schema/) · [Photon](https://github.com/komoot/photon) · [Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API)

## Konten, Missionen und API

- Das Hauptkonto lädt genau ein getrenntes Partnerkonto ein. Der Einladungscode ist einmalig und 24 Stunden gültig. Eine neue Einladung setzt den vorherigen Code außer Kraft.
- Das Partnerkonto erstellt, bearbeitet und löscht eigene Missionen. Das Hauptkonto ändert den Status in der Reihenfolge offen → aktiv → abgeschlossen → offen.
- Datum und Uhrzeit sind unabhängig. Ein reines Datum bedeutet einen Tag ohne Uhrzeit. Eine Uhrzeit ohne Datum ist eine Zeitangabe ohne Kalendertag. Beide werden in der konfigurierten Zeitzone angezeigt. Systemzeitstempel sind UTC.
- Die relative API unter `api/v1/` stellt `session`, `setup`, `login`, `redeem`, `invite`, `password`, `logout`, `missions`, `search`, `reverse` und `places` bereit. Der Browser sendet `X-LifeFlow-Request: 1`. Die Session liegt in einem HttpOnly-Cookie. Eine stabile `requestId` macht die Auftragserstellung bei Wiederholung idempotent. `updatedAt` verhindert, dass veraltete Bearbeitungen neuere Zustände überschreiben.
- Bei einer Passwortänderung werden vorhandene Sitzungen beendet. Bei verlorenem Passwort kann ein Betreiber mit Zugriff auf das laufende Containerdateisystem `node /app/recover.js <Benutzername>` verwenden und das neue Passwort über Standardeingabe übergeben. Im Container wird `/data` verwendet. Bei typischen HAOS-Installationen braucht dieser Wartungsvorgang administrativen Zugriff auf den Add-on-Container oder eine Wiederherstellung aus einem gesicherten Stand.

## Backup, Update und Wiederherstellung

Erstelle vor einem Update ein Home-Assistant-Backup der LifeFlow-App. SQLite speichert Haushalte, Konten, Sitzungen und Aufträge unter `/data/lifeflow.sqlite`. Bei einem manuellen Offline-Backup den Container vor dem Kopieren stoppen und das gesamte Datenverzeichnis sichern.

Neue Versionen werden über Home Assistants Supervisor angeboten, sobald die veröffentlichte `config.yaml` eine höhere Version enthält und der Store das Repository aktualisiert hat. Im App-Dialog lässt sich auch die automatische Aktualisierung einstellen. Bei einer Rückkehr zu einer älteren Version immer das passende Datenbackup wiederherstellen, da ältere Builds unbekannte Datenbankschemata ablehnen.

Zum Release gehören ein höherer gemeinsamer Versionsstand in der App-Konfiguration, `package.json`, Lockfile und Service Worker sowie ein Eintrag im Changelog. Die aktuelle Version und Zeitzone sind in LifeFlows Einstellungen sichtbar.
