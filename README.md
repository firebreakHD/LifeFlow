# LifeFlow

LifeFlow verbindet zwei getrennte Konten über eine Karte. Das Partnerkonto erstellt Aufträge. Das Hauptkonto sieht sie auf seinem Gerät, startet sie und schließt sie ab. Beide Ansichten synchronisieren sich automatisch.

Ortsdaten und Namen werden nach festen Regeln eingeordnet, zum Beispiel Polytechnische Schule → Schule, SPAR/BILLA/HOFER → Lebensmittel, Ordination → Arzt, Apotheke → Apotheke und Fußballplatz → Sport. Karte, Suche und Aufträge verwenden dieselben Symbole. Ein freier Kartenpunkt hat einen neutralen Pin. Für Aufträge ohne bekannte Ortskategorie kann der Auftragstitel das Missionssymbol liefern.

## Home Assistant OS

1. Im App-Store unter **Repositories** die GitHub-URL dieses Repositorys hinzufügen. Der Supervisor muss die URL klonen können. Solange kein GitHub-Remote bereitsteht, kann das Verzeichnis `lifeflow/` für einen lokalen Test unter `/addons/lifeflow/` auf dem HAOS-System abgelegt werden. Danach den Store neu laden.
2. **LifeFlow** installieren. In der App-Konfiguration einen zufälligen `setup_code` mit mindestens 16 Zeichen setzen und die App starten.
3. **Weboberfläche öffnen** und das Hauptkonto anlegen. Den Einrichtungscode danach aus der Konfiguration entfernen. **In Seitenleiste anzeigen** lässt sich in Home Assistant aktivieren.
4. Im Hauptkonto unter **Einstellungen** einen einmaligen Einladungscode erzeugen. Das Partnerkonto öffnet LifeFlow auf seinem Gerät, wählt **Einladung einlösen** und vergibt eigene Zugangsdaten.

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
docker build --platform linux/amd64 -t lifeflow:0.1.1 .
```

Die dokumentierten Abnahmeprüfungen stehen in [TESTING.md](TESTING.md).
