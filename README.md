# LifeFlow

LifeFlow verbindet ein Team über eine Karte. Partner vergeben Aufträge an andere Konten mit der Rolle Spieler. Spieler sehen ihre Aufträge auf ihrem Gerät, starten sie und schließen sie ab. Beide Ansichten synchronisieren sich automatisch.

Ortsdaten und Namen werden nach festen Regeln eingeordnet, zum Beispiel Polytechnische Schule → Schule, SPAR/BILLA/HOFER → Lebensmittel, Ordination → Arzt, Apotheke → Apotheke und Fußballplatz → Sport. Karte, Suche und Aufträge verwenden dieselben Symbole. Ein freier Kartenpunkt hat einen neutralen Pin. Für Aufträge ohne bekannte Ortskategorie kann der Auftragstitel das Missionssymbol liefern.

## Home Assistant OS

1. Im App-Store unter **Repositories** die GitHub-URL dieses Repositorys hinzufügen. Der Supervisor muss die URL klonen können. Solange kein GitHub-Remote bereitsteht, kann das Verzeichnis `lifeflow/` für einen lokalen Test unter `/addons/lifeflow/` auf dem HAOS-System abgelegt werden. Danach den Store neu laden.
2. **LifeFlow** installieren. In der App-Konfiguration einen zufälligen `setup_code` mit mindestens 16 Zeichen setzen und die App starten.
3. **Weboberfläche öffnen** und das Hauptkonto anlegen. Den Einrichtungscode danach aus der Konfiguration entfernen. **In Seitenleiste anzeigen** lässt sich in Home Assistant aktivieren.
4. Im Hauptkonto **Einstellungen → Team → Person einladen** öffnen und den Code weitergeben. Die andere Person öffnet LifeFlow, wählt **Einladung einlösen** und legt ihr Konto an. Für jede weitere Person einen eigenen Code erzeugen.
5. Unter **Einstellungen → Team** wählen alle ihre Rolle. Beispiel: Alex ist Spieler, Kim ist Partner. Kim tippt in Kilb ein Ortssymbol an, wählt **Mission hier** und weist den Auftrag Alex zu. Bei einem Rollenwechsel bleiben Aufträge und Konten gespeichert.

Der lokale HAOS-Build ist für amd64 vorgesehen. Konfiguration, Web-App-Installation, Updates und Datenwiederherstellung stehen in [DOCS.md](lifeflow/DOCS.md).

## Entwicklungsstart

Node.js 24 genügt. Die produktiven Kartenbibliotheken sind im Repository gebündelt. Die folgenden Befehle setzen den Einrichtungscode ohne Eingabe in die Shell-History.

```bash
cd lifeflow
read -rsp 'Einrichtungscode: ' LIFEFLOW_SETUP_CODE
export LIFEFLOW_SETUP_CODE
npm start
```

LifeFlow ist danach lokal unter `http://127.0.0.1:8100/` erreichbar. Der Standard-Datenordner für lokale Entwicklung ist `lifeflow/data/`. Im Container liegen die dauerhaften Daten unter `/data`.

```bash
cd lifeflow
npm test
docker build --platform linux/amd64 -t lifeflow:0.2.1 .
```

Die dokumentierten Abnahmeprüfungen stehen in [TESTING.md](TESTING.md).
