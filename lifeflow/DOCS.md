# LifeFlow betreiben

## Zugriff

**Home Assistant Ingress.** LifeFlow verwendet Port 8099 intern. Die App akzeptiert Home Assistants individuelle Ingress-Präfixe über relative Pfade und verlangt zusätzlich ein LifeFlow-Konto. Die Home-Assistant-Sidebar wird über die App-Einstellungen in Home Assistant aktiviert. Bei Home Assistant über HTTPS kann `ingress_secure_cookie` aktiviert werden.

**Eigenständige Web-App.** In der App-Konfiguration `standalone: true` setzen und den Containerport `8100/tcp` auf einen verfügbaren Host-Port abbilden. Für einen direkten Zugang mit einem Zertifikat aus Home Assistant `ssl: true` aktivieren. `certfile: fullchain.pem` und `keyfile: privkey.pem` verweisen auf die vom Let’s-Encrypt-Add-on erzeugten Dateien relativ zu `/ssl`. LifeFlow liest das Verzeichnis schreibgeschützt. Öffne den separaten Zugang über den DNS-Namen des Zertifikats und den freigegebenen Port. Starte LifeFlow nach einer Erneuerung des Zertifikats neu.

Mit `ssl: false` läuft der separate Port über HTTP. Ein vorhandener HTTPS-Reverse-Proxy kann HTTP an diesen Port weiterleiten. Die optionale `public_url` gibt die HTTPS-Basis-URL an. Ein Beispiel mit Präfix ist `https://<eigene-domain>/lifeflow/`. Der Proxy leitet dieses Präfix unverändert weiter. Bei direktem HTTPS oder konfigurierter HTTPS-Basis-URL erhalten Session-Cookies das Attribut `Secure`. Bei lokaler Ausführung steuern `LIFEFLOW_HOST`, `LIFEFLOW_PORT` und `LIFEFLOW_PUBLIC_URL` denselben Zugriff. `GET /health` am jeweiligen Präfix meldet die laufende App-Version.

Auf iPhone oder iPad die eigenständige HTTPS-URL in Safari öffnen, das Teilen-Menü aufrufen und **Zum Home-Bildschirm** wählen. Auf Android in Chrome die App über das Browser-Menü installieren. Die Home-Assistant-Weboberfläche im Ingress ist als eingebetteter Zugriff vorgesehen. Der Service Worker speichert öffentliche statische Dateien. Kontodaten und Missionen werden nur über aktive Sitzungen vom Server bezogen. Bei einem Verbindungsverlust bleiben im geöffneten Tab bereits geladene Missionen sichtbar. Schreibaktionen werden nach erfolgreicher Serverantwort angezeigt.

## Karte am Handy

Ziehe mit einem Finger auf der Karte und zoome mit zwei Fingern. In den Einstellungen kannst du vertikal wischen. Kartenfilter und Missionsdetails lassen sich bei Bedarf mit Pfeiltasten weiterblättern. Die Browserseite bleibt dabei in ihrer Größe und Position.

LifeFlow fragt beim Öffnen einmal nach der aktuellen Geräteposition. Mit erteilter Browserfreigabe startet die Karte dort. Der hellblaue Marker zeigt deine Position. Über die Standorttaste lässt sich die Position erneut abrufen. HTTPS ist für den Standortzugriff auf dem Handy erforderlich.

## Einstellungen und Datenflüsse

| Einstellung | Verhalten |
| --- | --- |
| `setup_code` | Zufälliger Einrichtungscode mit mindestens 16 Zeichen, nur vor dem ersten Konto wirksam. |
| `standalone` | Schaltet den separaten Zugang auf Containerport 8100 ein. Der Host-Port wird im Netzwerkbereich zugeordnet. |
| `ssl`, `certfile`, `keyfile` | Direktes HTTPS für den separaten Zugang. Die Dateinamen sind relativ zu `/ssl`. |
| `public_url` | Eigenständige HTTPS-URL, optional mit Präfix. Steuert das Secure-Attribut und die Pfade. |
| `map_style`, `fallback_style` | MapLibre-Style-URLs. Standard sind OpenFreeMap Positron und Liberty. Für einen unabhängigen Ausfallpfad einen separaten kompatiblen Dienst wählen. |
| `geocoder` | Photon-Basis-URL. `api` und `reverse` werden relativ angehängt. |
| `overpass` | Optional. URL eines selbst betriebenen oder für diese Nutzung freigegebenen Overpass-Interpreters. Ohne URL werden POIs aus den Vektorkacheln verwendet. |
| `timezone` | IANA-Zeitzone für die Bedeutung der Terminfelder, standardmäßig `Europe/Vienna`. |
| `log_level` | `info`, `warn` oder `error`. |

MapLibre lädt Kartendaten direkt vom konfigurierten Anbieter. Dieser sieht die angeforderten Kacheln und die Netzwerkadresse des Geräts. Der LifeFlow-Server sendet Suchbegriffe und einen gerundeten Kartenmittelpunkt an Photon. Für den Ortsnamen in der Karte und die Adressauflösung sendet er die jeweiligen Koordinaten und an einen optional konfigurierten Overpass-Dienst nur den sichtbaren Kartenausschnitt oberhalb der POI-Zoomgrenze. Mehrere Clients teilen Cache und Anbieterlimits. Die Standardanbieter haben keine Verfügbarkeitsgarantie. Selbst gehostete Anbieter können über die App-Konfiguration verwendet werden. Die Navigation übergibt das Ziel per Nutzerklick an Apple Maps oder Google Maps. [OpenFreeMap](https://openfreemap.org/) · [OpenMapTiles](https://openmaptiles.org/schema/) · [Photon](https://github.com/komoot/photon) · [Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API)

## Konten, Missionen und API

- Das Hauptkonto verwaltet Einladungen im Bereich **Einstellungen → Team**, auch wenn es gerade Partner ist. Jede Einladung gilt 24 Stunden und kann genau einmal eingelöst werden. Einladungen für weitere Personen bleiben unabhängig gültig.
- Jedes Teamkonto wählt dort seine Rolle. Ein Partner kann Aufträge an andere Konten mit der Rolle Spieler vergeben. Nur der zugewiesene Spieler kann einen Auftrag starten, abschließen und erneut öffnen. Der jeweilige Ersteller kann eigene Aufträge als Partner bearbeiten. Beim Rollenwechsel bleiben Konto, Auftrag und Empfänger erhalten.
- Die Sitzung bleibt beim erneuten Öffnen 30 Tage gültig und wird bei Nutzung kurz vor Ablauf erneuert. Ingress setzt ein installationsspezifisches Cookie, das auch mit einem neuen Home-Assistant-Ingress-Pfad funktioniert.
- Datum und Uhrzeit sind unabhängig. Ein reines Datum bedeutet einen Tag ohne Uhrzeit. Eine Uhrzeit ohne Datum ist eine Zeitangabe ohne Kalendertag. Beide werden in der konfigurierten Zeitzone angezeigt. Systemzeitstempel sind UTC.
- Die relative API unter `api/v1/` stellt `session`, `setup`, `login`, `redeem`, `invite`, `role`, `password`, `logout`, `missions`, `search`, `reverse` und `places` bereit. Der Browser sendet `X-LifeFlow-Request: 1`. Die Session liegt in einem HttpOnly-Cookie. Eine stabile `requestId` macht die Auftragserstellung bei Wiederholung idempotent. `updatedAt` verhindert, dass veraltete Bearbeitungen neuere Zustände überschreiben.
- Bei einer Passwortänderung werden vorhandene Sitzungen beendet. Bei verlorenem Passwort kann ein Betreiber mit Zugriff auf das laufende Containerdateisystem `node /app/recover.js <Benutzername>` verwenden und das neue Passwort über Standardeingabe übergeben. Im Container wird `/data` verwendet. Bei typischen HAOS-Installationen braucht dieser Wartungsvorgang administrativen Zugriff auf den Add-on-Container oder eine Wiederherstellung aus einem gesicherten Stand.

## Aufträge planen und ausführen

- Beim Auswählen einer Mission zeichnet LifeFlow automatisch die ungefähre Auto-Straßenroute von deiner aktuellen Position zum Ziel und zeigt die geschätzte Autofahrzeit. Während die Route geladen wird oder wenn der Dienst ausfällt, zeigt LifeFlow eine beschriftete Luftlinie. Die Anzeige lässt sich unter **Route zum Ziel anzeigen** abschalten. **Navigation** öffnet die Karten-App im Automodus.
- Für ein **Zeitfenster** trägst du eine Start- und eine spätere Endzeit am selben Tag ein. Ohne Datum wird der heutige Tag in der eingestellten Zeitzone verwendet. Die Sanduhr zeigt die Zeit bis zum Beginn oder bis zum Ende.
- **Täglich wiederholen** erstellt ab dem gewünschten Datum pro Tag einen Auftrag mit eigenen Checklistenpunkten. Nach einer Auszeit wird der aktuelle Tag ergänzt. Änderungen an der ursprünglichen Vorlage gelten ab der nächsten Erzeugung. Über **Serie stoppen** beendest du weitere Wiederholungen und behältst bestehende Aufträge. In **Missionen** lassen sich Tagesaufträge ausblenden.
- Der Partner ergänzt beim Anlegen bis zu zwölf **Checklistenpunkte**. Nach der Annahme kann der Spieler sie einzeln abhaken. Bei jedem neu abgehakten Punkt bekommt der Partner eine Meldung. Die Mission lässt sich abschließen, sobald alle Punkte erledigt sind.
- Unter **Einstellungen** kannst du Schwarzweiß-2D oder 3D-Satellit und automatisches Licht, Tag oder Nacht auswählen. Sind Wetterdaten verfügbar, verwendet die Automatik den Sonnenauf- und Sonnenuntergang am Kartenausschnitt. Regen und Schnee erscheinen als dezente Effekte. Grüne Haken für abgeschlossene Ziele lassen sich getrennt einschalten.

Für Straßenrouten sendet LifeFlow Start und Ziel beim Auswählen eines Auftrags mit eingeschalteter Routenanzeige an den konfigurierten Routendienst. Der Standard ist der öffentliche, für gelegentliche interaktive Nutzung vorgesehene OSRM-Dienst von FOSSGIS. In der Home-Assistant-Konfiguration kann unter `route_service` ein eigener kompatibler Dienst eingetragen werden. [Routendienst](https://routing.openstreetmap.de/)

Für Wetter und Sonnenzeiten übermittelt der Server den gerundeten Kartenmittelpunkt an Open-Meteo. Die Satellitenansicht verwendet Bildkacheln von Esri und Gelände von Mapzen. Am PC öffnet LifeFlow ab 1000 Pixel Fensterbreite die große Karte neben der Missionsliste. [Open-Meteo](https://open-meteo.com/) · [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) · [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)

## Missionsmeldungen und Push

Das Glockensymbol zeigt dem Partner neue Ereignisse zu selbst erstellten Missionen. Beim Annehmen, Abschließen oder Wiederöffnen speichert LifeFlow die Uhrzeit und den Spieler. Über **Alle gelesen** lässt sich der Ungelesen-Zähler zurücksetzen. Der Zähler neben **Missionen** zählt die angezeigten Missionen einschließlich abgeschlossener Aufträge.

Handy-Push lässt sich über **Glocke → Handy-Push einschalten** in der eigenständigen HTTPS-Web-App pro Gerät aktivieren. Auf dem iPhone muss LifeFlow zuerst über Safari zum Home-Bildschirm hinzugefügt und von dort geöffnet werden. Push wird über den Dienst des jeweiligen Browsers zugestellt. Die Meldung auf dem Sperrbildschirm enthält weder den Missionstitel noch die Zieladresse. Die Push-Schlüssel bleiben in der LifeFlow-Datenbank. Auf dem laufenden HAOS-System wird die mitgelieferte Web-Push-Bibliothek verwendet.

Für die Aktualisierung der mitgelieferten JavaScript-Bibliothek lokal in `lifeflow` die exakten Abhängigkeiten über `npm ci` installieren und `npm run bundle:push` ausführen. Die Drittanbieter-Lizenzen stehen in `vendor/web-push-LICENSES.md`.

## Backup, Update und Wiederherstellung

Erstelle vor einem Update ein Home-Assistant-Backup der LifeFlow-App. SQLite speichert Haushalte, Konten, Sitzungen und Aufträge unter `/data/lifeflow.sqlite`. Bei einem manuellen Offline-Backup den Container vor dem Kopieren stoppen und das gesamte Datenverzeichnis sichern.

Neue Versionen werden über Home Assistants Supervisor angeboten, sobald die veröffentlichte `config.yaml` eine höhere Version enthält und der Store das Repository aktualisiert hat. Im App-Dialog lässt sich auch die automatische Aktualisierung einstellen. Bei einer Rückkehr zu einer älteren Version immer das passende Datenbackup wiederherstellen, da ältere Builds unbekannte Datenbankschemata ablehnen.

Zum Release gehören ein höherer gemeinsamer Versionsstand in der App-Konfiguration, `package.json`, Lockfile und Service Worker sowie ein Eintrag im Changelog. Die aktuelle Version und Zeitzone sind in LifeFlows Einstellungen sichtbar.
