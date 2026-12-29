# Sicherheitsanforderungen

Tierwelt ist eine statische Web-App (GitHub Pages) ohne eigenen Server. Sie spricht nur diese Dienste an: iNaturalist (Arten, Fotos), Wikipedia, Wikidata, NASA GIBS (Satellitenbilder) und – optional – die GitHub-API zur Synchronisierung.

## 1. Begrenzung von Anfragen (Rate Limiting)
- Alle ausgehenden API-Aufrufe laufen über den Begrenzer `RL`: iNaturalist 12 Anfragen je 12 s, Wikipedia 3 je 3 s, Wikidata 3 je 5 s (GitHub max. 5/s).
- Antworten 429/503 und das GitHub-Limit werden mit Pause (Retry-After bzw. Reset-Zeit, sonst 0,8 s / 1,6 s / 3,2 s) höchstens dreimal wiederholt.
- Jeder Abruf hat ein Zeitlimit (20 s, GitHub 40 s). Mit aktivem Filter lädt ein Tipp höchstens fünf Seiten nach.
- Artenzahlen werden sieben Tage zwischengespeichert, abgelöste Anfragen abgebrochen; Änderungen werden 1,5 s gesammelt, bevor sie hochgeladen werden.
- Es gibt keine eigene API und keinen kostenpflichtigen Dienst, über den Kosten entstehen könnten.

## 2. Eingabeprüfung
- Alle Daten von außen – lokaler Speicher, synchronisierter Stand, eingefügte Sicherung, API-Antworten – werden vor der Nutzung bereinigt (`cleanS`, `cleanT`): nur bekannte Felder, Schlüssel nach festem Muster, Zahlen begrenzt, Texte gekürzt.
- Eingabefelder haben Längenbegrenzungen; Zahlen haben Ober- und Untergrenzen.
- GitHub-Zugangsdaten werden beim Eintippen auf ihr Format geprüft. Nur Fine-grained Tokens (`github_pat_`) werden angenommen.
- Ein beschädigter Stand bei GitHub wird nicht übernommen.
- Fremde Texte werden vor der Anzeige maskiert (`esc`), Bilder nur von erlaubten Adressen (`okImg`); eine Content-Security-Policy erlaubt Verbindungen nur zu den oben genannten Diensten und Skripte nur aus eigenen Dateien, nicht eingebettet in die Seite.

- Der Standort wird auf zwei Nachkommastellen (etwa 1 km) gerundet, nur auf diesem Gerät gespeichert und nur für die Umkreissuche an iNaturalist gesendet.

## 3. Keine Schlüssel im Code
- Im Quellcode und in der Git-Historie stehen keine API-Schlüssel oder Tokens (geprüft am 29.12.2026).
- Der GitHub-Token wird nur von der Nutzerin bzw. dem Nutzer eingetragen, liegt nur im lokalen Speicher des Geräts und wird nie hochgeladen.
- Empfohlen: Fine-grained Token nur für ein Repository, nur „Contents: Read and write“, mit Ablaufdatum.

## Prüfliste vor jeder Änderung
- [ ] Neue Anfrage an einen Dienst? → in `RL` und in der Content-Security-Policy eintragen.
- [ ] Neues gespeichertes Feld? → in `cleanS` aufnehmen und begrenzen.
- [ ] Neue Anzeige von fremden Texten? → `esc()` verwenden, Bildadressen über `okImg()`.
- [ ] Skripte nur in `app.js`, keine `onclick`-Attribute im HTML.
- [ ] Version in `app.js`, `index.html` und `sw.js` gemeinsam erhöhen.
- [ ] Kein Schlüssel, Token oder Passwort im Code.
