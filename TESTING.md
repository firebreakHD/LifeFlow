# LifeFlow prüfen

## PC-Ansicht und Kartenmodi in 0.5.0

- Chromium am Handy und bei 1440 × 940 auf dem PC. Geprüft wurden automatische Autoroute mit ETA, Abschalten in den Einstellungen, gleichmäßige Missionszeilen und der kurze Abschluss ohne weitere Aktion.
- Echtes vertikales Wischen in den Handy-Einstellungen. Seitenposition, horizontales Scrollen und Seitenzoom blieben gesperrt. Die Empfängerauswahl war im einzelnen Spielerkonto verborgen und bei zwei Spielerkonten verfügbar.
- Echte Straßenroute mit Fahrzeit, eine Live-Wetterantwort und echte Satelliten- sowie Geländekacheln geprüft. Wetterarten und der Wechsel zwischen Tag und Nacht wurden mit Testwerten geprüft.
- amd64-Docker-Build und Ingress-Teststart geprüft.

## Routen und Tagesaufträge in 0.4.0

- API: Tagesaufträge je Datum eindeutig, gelöschter Tag bleibt gelöscht, Serien lassen sich stoppen, Checklisten starten neu und wiederholte Übermittlung erzeugt keine doppelte Meldung. Getestet mit der Home-Assistant-Zeitzone.
- Chromium mit zwei Konten, mobiler Spieleransicht und eingebundener echter Vektorkarte: Tagesauftrag anlegen, filtern, annehmen, Punkte abhaken, Meldungen anzeigen, abschließen und grüne Marker aktivieren. Auch Countdown, Goldkontur, Kartenstilwechsel und die Neonroute mit nachgestellten Routen- und Fehlerantworten geprüft.
- Der konfigurierte OSRM-Dienst lieferte über die LifeFlow-API eine echte Straßenroute von rund 1,23 km in St. Pölten.
- Bestehende Meldungen und Push-Warteschlange aus Datenbankschema 3 blieben beim Update erhalten. amd64-Docker-Build und Ingress-Healthcheck waren erfolgreich.

## Anmeldung und Missionsmeldungen in 0.3.0

- Chromium mit nachgestelltem Home-Assistant-Ingress im eingebetteten Fenster. Geprüft wurden erfolgreiche Anmeldung, fehlendes Sitzungscookie, vorübergehender HTTP 401 von Home Assistant und abgelaufene LifeFlow-Sitzung ohne Neuladeschleife.
- Zwei Browser-Sitzungen mit echter Karte und nachgestellten Suchantworten. Annahme und Abschluss erschienen beim Partner mit Zeitstempel und Ungelesen-Zähler. Auch der Missionszähler und das Gelesen-Markieren wurden geprüft.
- VAPID-Signatur und verschlüsselte Push-Nachricht lokal mit der mitgelieferten Bibliothek erzeugt und geprüft. Die Zustellung auf einem physischen Handy steht aus.

## Handy-Gesten und Standort in 0.2.2

- Chromium mit Touch- und Handy-Emulation: GPS beim Start mit simulierter Geräteposition, Pinch-Zoom der Karte, Ziehen direkt auf einem Ortssymbol und Ein- und Ausblenden von Orten am Kartenrand während des Ziehens.
- Gesten und Mausrad außerhalb der Karte ändern weder den Seitenzoom noch die Position des Einstellungsbereichs. Blätterpfeile erreichen weiterhin die unteren Einstellungen. Die Kartenfilter fassen Apotheken und Cafés mit ihren neuen Gruppen zusammen.
- Der Mehrbenutzer-Ablauf mit echter Karte wurde zusätzlich mit nachgestellten Suchantworten geprüft. Ein zusätzlicher Test auf einem physischen Handy steht aus.

## Ortsname aus den Kartenkacheln in 0.2.1

Chromium: Photon-Reverse-Abfragen während des Tests deaktiviert. Melk wurde aus den Kartenkacheln als Ort angezeigt und ein echtes Ortssymbol ließ sich anklicken.

## Team, Karte und HTTPS ab 0.2.0

- Chromium: echter Ort Kilb im Kartenkopf, Filter ein und aus, Klick auf ein POI-Symbol, Mission zwischen zwei Sitzungen, sichtbarer Rollenwechsel, Anmeldung nach Reload und Navigation am unteren Rand.
- API: mehrere parallele Einladungen, Empfängerprüfung, Rollenwechsel ohne Datenverlust und getrennte Aufträge.
- Upgrade: alte SQLite-Datei aus 0.1.1 mit Konten, Mission und Sitzung gestartet. Empfänger und Administrator wurden aus den früheren Rollen übernommen.
- amd64-Docker: separates HTTPS über Testzertifikat und Schlüssel aus `/ssl` mit URL-Präfix und Secure-Cookie. Home-Assistant-Ingress beantwortete gleichzeitig HTTP auf Port 8099.

## Startkorrektur 0.1.1

Der Build von 0.1.0 mit `--build-arg BUILD_FROM=alpine:3.23` reproduzierte `node: not found` und Exit-Code 127. Mit demselben Build-Argument startete 0.1.1 auf amd64 mit einer eingebundenen `/data/options.json`. Health-Endpoint, Weboberfläche und Hauptkonto-Setup waren am Ingress-Port 8099 erreichbar. Alle vier automatisierten Tests liefen erfolgreich. Die Prüfung erfolgte im Docker-Testcontainer.

## Abnahme 0.1.0

| Bereich | Ergebnis |
| --- | --- |
| JavaScript-Syntax und `npm test` | 4 Tests bestanden. Darin enthalten sind Wortregeln und OSM-Tags, Navigation, Setup, einmalige Partner-Einladung, Rollen, getrennte Haushalte, Dublettenschutz, Datumsvalidierung, Statuswechsel, CSRF-Header, Passwort-Hashes, Cookie-Attribute, Logout, Login-Limits und Neustart. |
| Ortsdienste in der API-Suite | Testserver prüft Photon-Namensregeln, sichtbaren Overpass-Ausschnitt, Koordinatenfilter, Cache und HTTP-429-Backoff. |
| Chromium und echte Dienste | Zwei Browserkontexte erstellten und synchronisierten einen Auftrag. Photon lieferte eine Polytechnische Schule in Wien, deren Symbol bis zum abgeschlossenen Auftrag erhalten blieb. OpenFreeMap renderte die Karte während kontinuierlichen Ziehens. Getestet wurden 320×568, 375×667, 390×844, 430×932, 844×390 und Desktop. |
| Ingress | Der Zwei-Konten-Ablauf lief über einen HTTPS-Testproxy mit verschachteltem Home-Assistant-Ingress-Pfad. |
| Eigenständige PWA | Chromium hat das HTTPS-Präfix, Manifest, Service-Worker-Scope, Secure-Cookie, den Cache für statische Dateien und die Offline-Anzeige nach erneutem Laden geprüft. |
| Container | amd64-Image gebaut. Health-Endpunkt, Kontoanlage, Neustart und erneute Anmeldung nach Wiederherstellung in ein separates Docker-Volume geprüft. |
| Übersetzung von Ortsdaten | Photon lieferte reale BILLA-, Friseur- und Restauranttreffer in St. Pölten und die Polytechnische Schule mit `amenity=school` in Wien. Die öffentliche Overpass-Instanz wies Anfragen aus der Testumgebung ab. Der Standard nutzt die echten Vektorkacheln. Gezielte Overpass-Abfragen sind bei erlaubtem Anbieter konfigurierbar. |
| HAOS und Mobilgeräte | Installation, Seitenleiste, Update im Supervisor und Installation auf einem echten iPhone oder Android-Gerät stehen zur Hardware-Abnahme aus. |

## Reproduzieren

```bash
cd lifeflow
find . -path './public/vendor' -prune -o -name '*.js' -print0 | xargs -0 -n 1 node --check
npm test
docker build --platform linux/amd64 -t lifeflow:0.1.0 .
```

Der Chromium-Test in `lifeflow/scripts/browser-check.cjs` benötigt Playwright, Chromium und eine frische Testdatenbank mit einem festgelegten Einrichtungscode. Er verwendet `LIFEFLOW_TEST_URL`, `LIFEFLOW_SETUP_CODE`, optional `CHROMIUM` für den Browser-Pfad und optional `HTTPS_PROXY` für externe Anbieter. Er legt Testkonten und einen Testauftrag an.

## Abnahme auf Home Assistant

1. App im Supervisor installieren, einen Einrichtungscode konfigurieren, starten und Ingress über **Weboberfläche öffnen** prüfen. Seitenleiste aktivieren und nach einem Neustart kontrollieren.
2. Eigenständigen Port und HTTPS-Proxy aktivieren. Auf einem zweiten Gerät eine Einladung einlösen. Einen Auftrag erstellen und vom ersten Gerät abschließen.
3. Auf Safari/iPhone und Chrome/Android die eigenständige URL installieren, aus dem App-Fenster anmelden und die Wiederöffnung sowie die Meldung bei Verbindungsverlust prüfen.
4. App-Backup erstellen, eine tatsächlich neuere Version über den Supervisor installieren und den bestehenden Auftrag überprüfen. Nach einem Restore des Backups muss derselbe Account Zugriff auf den vorherigen Zustand haben.
