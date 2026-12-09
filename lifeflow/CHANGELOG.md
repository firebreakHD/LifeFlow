# Changelog

## 0.5.0

- Breite PC-Ansicht mit Hauptmenü, Seitenleiste und großer Karte. Die Handyansicht bleibt kompakt.
- Automatische Neonroute zum ausgewählten Auftrag mit ungefährer Entfernung und geschätzter Autofahrzeit. Die Route lässt sich in den Kontoeinstellungen abschalten.
- Missionszeilen mit festen Bereichen für Ziel, Datum und Uhrzeit. Empfänger erscheinen erst bei mehreren Spielerkonten. Der Abschluss endet mit einer kurzen Animation.
- Schwarzweiße 2D-Karte und 3D-Satellitenkarte mit Gelände. Automatisches Licht oder fest gewählter Tag beziehungsweise Nacht. Leichte Regen- und Schneeeffekte.
- Einstellungen vertikal scrollbar ohne sichtbare Leiste und ohne Seitenzoom.

## 0.4.0

- Pinke Neonroute mit ungefährer Entfernung. Bei Ausfall des Routendiensts bleibt eine gestrichelte, beschriftete Luftlinie sichtbar.
- Aktive Aufträge oben in der Liste, mit Goldkontur auf der Karte und in der Liste. Erledigte Ziele sind optional als grüne Haken sichtbar.
- Optionale Zeitfenster mit Sanduhr und Countdown. Tagesaufträge erscheinen für jeden neuen Tag mit eigener Checkliste.
- Jeder neu abgehakte Punkt erscheint in den Meldungen des Partners und kann zusätzlich einen Handy-Push auslösen.
- Helle, farbige und dunkle 2D-Kartenstile sowie angepasste Formulare und Bestätigungsfenster ohne sichtbare Scrollleisten.

## 0.3.0

- Die Anmeldung bestätigt das Sitzungscookie, bevor die Karte erscheint. LifeFlow zeigt bei einer unterbrochenen Home-Assistant-Sitzung einen Hinweis ohne Neuladeschleife.
- Meldungen für Annahme, Abschluss und erneutes Öffnen einer Mission, mit Zeitstempel und Ungelesen-Zähler.
- Optionaler Handy-Push für die eigenständige HTTPS-Web-App.
- Missionskarten mit farbigen Statusmarken und einem dezenten Zähler in der unteren Navigation.

## 0.2.2

- Karten-Ziehen und Pinch-Zoom funktionieren auch über anklickbaren Ortssymbolen. Die übrige Oberfläche bleibt fest. Lange Anzeigen lassen sich mit Pfeiltasten durchblättern.
- Mit freigegebenem Standort startet die Karte bei der eigenen Position und zeigt einen hellblauen Positionsmarker.
- Ortssymbole behalten beim Ziehen ihre Kartenposition. Neue Kartenorte erscheinen am Rand, sobald die zugehörigen Kacheln geladen sind.
- Parkzonen ausgeblendet. Apotheken erscheinen unter Arzt / Gesundheit, Cafés und Bäckereien unter Essen.

## 0.2.1

- Der Ortsname kann auch direkt aus den Kartenkacheln angezeigt werden, wenn der Suchdienst vorübergehend ausfällt.

## 0.2.0

- Anklickbare Kartenorte über der Basiskarte, Ortsname an der Kartenmitte und neu gestaltete Kartenfilter.
- Handy-Navigation am unteren Rand mit Platz für den Systembereich.
- Mehrere Teammitglieder, selbst gewählte Rollen und Aufträge mit festem Empfänger.
- Bestehende Konten und Missionen werden beim Update übernommen. Anmeldungen bleiben beim erneuten Öffnen verfügbar.
- Optionaler direkter HTTPS-Zugang mit Zertifikat und Schlüssel aus `/ssl`.

## 0.1.1

- Korrigiert den Containerstart bei Home-Assistant-Builds mit vorgegebenem Basisimage. Das LifeFlow-Image liefert Node.js und SQLite mit.

## 0.1.0

- Eigenständige LifeFlow-Web-App und Home-Assistant-Ingress.
- Separate Konten, Partner-Einladung, serverseitige Rollen und persistente Missionen in SQLite.
- Gemeinsame Ortskategorien und Symbole, darunter Schule, Lebensmittel, Arzt, Apotheke und Sport.
- Automatischer Abruf von Kartenorten und synchronisierte Missionsstatus.
- Installierbare Web-App über die eigenständige HTTPS-URL.
