# Arbeitsprotokoll Tierwelt

Beim Weiterarbeiten zuerst lesen. Nach jeder Etappe kurz ergänzen.

## Projektauftrag
Weltkugel zum Heranzoomen: erst Kontinente, dann Länder, dann Naturgebiete, dazu die Ozeane und Meere. Antippen zeigt die dort lebenden Tiere nach Gruppen, mit Bild, deutschem und wissenschaftlichem Namen und Steckbrief.

## Messlatte
Von Claude aus dem Auftrag abgeleitet (Annahme):
1. Die Zoomstufen zeigen genau die passende Einteilung, jede Fläche ist antippbar.
2. Tiere stehen mit deutschem Namen in der Liste, sofern es einen gibt.
3. Der Steckbrief nennt seine Quellen, jedes Foto seinen Urheber.
4. Abgehakte Tiere gehen nie verloren, auch nicht bei gleichzeitigen Änderungen auf Handy und PC.
5. Keine Schlüssel und keine persönlichen Daten im öffentlichen Repository.

## Etappen
- **1.0 / 1.1 (29.12.2026):** App gebaut und veröffentlicht, deutsche Namen in allen Ländern, Wale verständlicher eingeordnet.
- **1.2 (29.12.2026):** Abgleich mit den neuen Appbuilder-Punkten. Blättern und Randwischen folgen dem Finger, nehmen Schwung mit und lassen sich anhalten; die Weltkugel federt an den Zoomgrenzen. Weniger Transparenz wird beachtet. Fotografen stehen auch bei Tieren aus „Gesehen“ am Bild. Suchmaschinen werden gebeten, die Seite nicht aufzunehmen.
- **1.3 (29.12.2026):** Design-Check aller Bildschirme. Hinweise auf der Karte lesbar, Steckbrief mit Namensleiste beim Scrollen, Ortswahl mit fester Höhe, Städtesuche über den Ortsnamen in „Hier“, zweispaltige Listen am PC. Steckbriefe auf Benedikts Wunsch im Blocksatz mit Silbentrennung.
- **1.4 (29.12.2026):** Technik-Check. Voller Speicher wird gemeldet, Abgleich läuft nacheinander und übernimmt keine beschädigte Datei, Start bei schlechtem Netz nach 3 Sekunden aus dem Cache, Zeitlimit für Abrufe, schnellerer Start. Das Programm liegt jetzt in `app.js`; die Versionsnummer steht in `app.js`, `index.html` und `sw.js`.
- **1.5 (29.12.2026):** Die App startet immer mit der ganzen Erde. Der letzte Ort wird nicht mehr gespeichert, der ruckelnde Flug dorthin beim Öffnen entfällt.

## Entscheidungen
- „Gesehen“ und die Standortfrage zeigen im Kopf die Erde, weil sie nicht zu einem einzelnen Ort gehören.
- Häufigste Arten zuerst, weitere beim Scrollen. Nur Naturräume, keine Ballungsräume. Eingeschleppte Arten werden markiert.
- Artendaten nur von iNaturalist, GBIF entfällt.
- Der Steckbrief ist eine scrollbare Seite statt einer Karte zum Umdrehen, weil die Texte zu lang sind.

## Rechts-Check (technisch, keine Rechtsberatung)
- Stufe A (privat), von Benedikt am 29.12.2026 bestätigt. Wird die App mit anderen geteilt, fehlen Anbieterangaben und Datenschutzerklärung.
- Keine Cookies, keine Statistik, keine fremden Schriften oder Skripte.
- Beim Öffnen geht ohne Antippen eine Anfrage an iNaturalist (Artenzahl). NASA-Bilder, Wikipedia und Wikidata folgen erst bei Nutzung.
- Viele Fotos sind nur für nicht kommerzielle Nutzung frei (CC BY-NC). Bei Werbung oder Verkauf müssten sie raus.

## Offen
- Gesten auf einem echten iPhone testen.
