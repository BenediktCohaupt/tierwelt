# Tierwelt

Weltkugel mit den Tieren aller Kontinente, Länder, Naturgebiete und Meere, als Web-App für Handy und PC.

**App öffnen:** https://benediktcohaupt.github.io/tierwelt/

## Funktionen
- **Weltkugel:** Satellitenbild der Erde zum Drehen und Heranzoomen. Je nach Nähe erscheinen Kontinente und Ozeane, dann Ländergrenzen, dann Naturgebiete und Meere. Antippen öffnet die Artenliste.
- **Arten:** Artenzahlen nach Kontinent, Ozean und Tiergruppe, dazu die Suche nach einzelnen Tieren.
- **Gesehen:** selbst entdeckte Tiere abhaken, mit Fortschritt je Land.
- **Hier:** Tiere im Umkreis von 25 km, für den aktuellen Monat oder das ganze Jahr. Ein Tipp auf den Ortsnamen oben wechselt den Ort.
- **Steckbrief:** Foto, Maße, Schutzstatus, Aussehen, Lebensraum, Lebensweise und Beobachtungen je Monat.

## Auf dem Handy installieren
- **iPhone (Safari):** App öffnen → Share → „Add to Home Screen“
- **Android (Chrome):** App öffnen → Menü ⋮ → „App installieren“

## Abgleich einrichten (optional, einmal pro Gerät)
1. Schlüssel erstellen: https://github.com/settings/personal-access-tokens/new
   - Name `tierwelt`, Ablaufdatum z. B. 1 Jahr
   - Repository access: **Only select repositories** → `tierwelt-daten`
   - Permissions → Repository permissions → **Contents: Read and write**
   - „Generate token“, Schlüssel kopieren und im Passwort-Manager sichern
2. In der App: Optionen → Einrichten → Schlüssel einfügen → **Verbinden**

Ohne Schlüssel speichert die App nur auf dem jeweiligen Gerät. Bei gleichzeitigen Änderungen führt sie beide Stände zusammen. Ist die Datei bei GitHub beschädigt, hält der Abgleich an und die Liste auf dem Gerät bleibt unverändert.

## Quellen
- Arten, Fotos, Beobachtungen: [iNaturalist](https://www.inaturalist.org) (bestätigte Beobachtungen wild lebender Tiere; angezeigt werden nur Fotos mit freier Lizenz)
- Steckbriefe: deutsche Wikipedia (CC BY-SA 4.0), Maße und Schutzstatus: Wikidata
- Satellitenbild: NASA Blue Marble über NASA GIBS
- Länder, Meere, Naturgebiete: Natural Earth
- Naturräume in Deutschland: Waldökologische Naturräume 2020, © Thünen-Institut 2026, [Datenlizenz Deutschland Namensnennung 2.0](https://www.govdata.de/dl-de/by-2-0), vereinfacht

## Grenzen der Daten
Die Listen zeigen beobachtete Arten. Eine Art kann fehlen, obwohl sie dort lebt. Naturgebiete und Meere werden über mehrere Rechtecke abgefragt, die den Umriss annähern.

## Dateien
- `index.html`: Aufbau und Aussehen, `app.js`: Programm, `sw.js`, `manifest.webmanifest`, `icon-*.png`: Installation und Offline-Start
- `erde.jpg`, `geo.json`, `gebiete.json`: Satellitenbild und Grenzen
- `bau/`: Skripte, die die Kartendaten erzeugen (`geo.py <Rohdaten> <Ziel>`)
- Repository `tierwelt-daten`, Zweig `sync`: `state.json` mit den gesehenen Tieren

Stand, Entscheidungen und offene Punkte stehen in [ARBEITSPROTOKOLL.md](ARBEITSPROTOKOLL.md).

Wie die App Anfragen begrenzt und Eingaben prüft, steht in [SECURITY.md](SECURITY.md).
