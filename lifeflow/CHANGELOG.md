# Changelog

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
