# CozySite

Eine statische Spielwiese mit Entenregen, Sammelbuch und einem Suchspiel gegen die Zeit.
Die Oberfläche unterstützt Deutsch, Englisch, Französisch und Spanisch.
Die Sprache folgt beim Laden der Browsereinstellung. Die manuelle Sprachwahl
und der Rekord gelten bis zum Neuladen. Impressum und Datenschutz sind
deutschsprachig.

## Lokale Vorschau

Im Projektordner mit Node.js starten und [CozySite](http://127.0.0.1:8173/) öffnen.

```sh
node tools/preview.cjs
```

Der Server lauscht nur auf der lokalen IPv4-Adresse. Strg+C beendet ihn.
Für eine zweite Vorschau kann man den Port angeben, etwa mit
`node tools/preview.cjs 8174`.
Die Website selbst benötigt weder Node.js noch einen Build. Für die
WebP-Konvertierung aus den unveränderten PNGs siehe [Konvertierungsskript](tools/convert-ducks.cjs).
Die Tag- und Nachtansichten für **Natur** sind in `images/clouds.webp`
enthalten. Sie werden beim Start gemeinsam geladen. Um sie nach Änderungen am
Wolkenmodell neu zu berechnen, mit installiertem `sharp` einmal
`node tools/render-clouds.cjs` ausführen. Die Textur der Wolkenschleier
für **Natur** entsteht mit `node tools/render-cirrus.cjs`. Für **Pur** und
**Comic** enthalten `images/cirrus-plain.svg` und `images/cirrus-comic.svg`
je vier gezeichnete Formen. Sie werden erst beim jeweiligen Stilwechsel geladen.
Bei Änderungen an den Webdateien die Versionsangaben in den HTML-Dateien
und bei geänderten Bildern auch die App-Version anpassen.

## Zeitreise

Fünfmal innerhalb von drei Sekunden auf den CozySite-Schriftzug klicken
oder tippen. Mit der Tastatur den Schriftzug fokussieren und fünfmal die
Eingabetaste drücken. **← Heute** führt zur aktuellen Seite zurück.
Die [lokale Classic-Version](http://127.0.0.1:8173/classic/) lässt sich
auch direkt öffnen. Der Pfad ist öffentlich erreichbar, in der Sitemap
ausgelassen und mit `noindex` gekennzeichnet.

Der Entenregen vom 11. August 2026 basiert auf dem Stand `e943983`.
HTML, Gestaltung und Verhalten liegen separat in `classic/` und werden
erst beim Wechsel geladen. Beide Versionen verwenden dieselben Schriften
und WebP-Bilder. Beim Umbenennen oder Entfernen dieser Dateien auch die
Verweise in `classic/` prüfen.

## Bedienung

- Die Enten lassen sich mit der Maus oder einem Finger greifen und ziehen.
  Der Regler steuert bis zu 150 Enten. Das Zahlenfeld erlaubt bis zu 400
  auf kleinen Bildschirmen und 1.000 ab 921 Pixeln Breite.
- **Entenregen → Größe nach Tiefe** ist beim Start und nach dem
  Zurücksetzen eingeschaltet. Die hinterste Ente erscheint 60 % kleiner,
  die vorderste 75 % größer. Bei gleichem Grundtempo benötigt die hinterste
  Ente rund dreimal so lange für einen Durchlauf wie die vorderste.
  Sie schwingt auch weniger weit zur Seite und nimmt etwas Farbe vom
  Tages- oder Nachthimmel an. Die zufällige Größen- und Tempovariation
  wirkt zusätzlich.
  Eine einzelne Ente und das große Schild-Event behalten ihre Größe.
  Zum direkten Vergleich den Regen pausieren und den Schalter umlegen.
  Beim Loslassen behalten Schwingen und Drehung auch am unteren Rand
  dasselbe Tempo wie weiter oben. `node tools/check-motion.cjs` vergleicht
  die Flugbahn nach mehrmaligem Greifen in verschiedenen Höhen.
- Das Auge blendet die Bedienleisten aus. Ein weiteres Antippen oder Escape
  holt sie zurück. Bei reduzierter Bewegung startet der Regen pausiert.
- Unter **Einstellungen → Grafik** lässt sich der Farbverlauf des Himmels
  zwischen 0 und 100 % einstellen. Bei 0 % ist der Hintergrund einfarbig.
  65 % ist die Voreinstellung. Bei 100 % geht das kräftigere Blau des
  Tageshimmels zum unteren Rand hin in Weiß über. Ein stärkerer Verlauf
  macht tagsüber das Blau am oberen Rand dunkler. Nachts bleibt die
  Farbe am oberen Rand gleich.
  Der Wert gilt für Tag, Nacht und das Suchspiel.
- **Grafik → Himmelsstil** bestimmt Wolken, Schleier, Wind und Sterne
  gemeinsam. Beim Wechsel bleiben die Positionen und der Bewegungsablauf
  erhalten. Das funktioniert auch bei pausiertem Regen.

  | Stil | Wolken und Schleier | Wind auf Auto | Sterne |
  | --- | --- | --- | --- |
  | Natur | Weiche Wolken und feine Fasern | Luftige Fäden | Warmer oder kühler Schimmer |
  | Pur | Flache, abgerundete Ebenen und Bänder | Zwei schmale Linien | Klare Lichtpunkte |
  | Comic | Runde Bögen mit Glanzlichtern und farbigen Unterseiten | Wirbel | Vierstrahlige Funken in Creme und Gold |

- Im Grafikmenü öffnet ein Klick auf **Wolken**, **Windspuren** oder
  **Sterne bei Nacht** die jeweiligen Regler. Der Schalter rechts blendet
  den Effekt aus und wieder ein. Die Einstellungen bleiben dabei erhalten.
  Pause hält alle Bewegungen an.
- Unter **Wolken** und **Windspuren** lässt sich das **Tempo** jeweils
  von 0 bis 300 % einstellen. Der Wind startet bei 100 %, die Wolken bei 20 %.
  Bei 0 % bleibt der jeweilige Effekt an Ort und Stelle sichtbar.
- Die Seite startet mit 16 **Wolken** im Stil **Natur** bei 300 % Größe,
  85 % Größenvariation und 100 % Formvariation. Unter 921 Pixeln Breite
  sind es fünf größere Wolken. Eine manuell gewählte Anzahl bleibt beim
  Drehen des Geräts erhalten. Einstellbar sind 1 bis 20
  Wolken, Größen von 40 bis 400 % und eine Größenvariation bis 95 %. Bei 0 %
  Formvariation haben alle Wolken dieselbe feste Silhouette. Je höher
  der Wert, desto stärker unterscheiden sich die zwölf Grundformen.
  Während die Wolken ziehen, wachsen einzelne Teile langsam und andere
  werden kleiner. Das Wolkentempo steuert auch diesen Formwandel.
- **Wolkenschleier** regelt die Stärke der feinen, hoch liegenden
  Federwolken zwischen 0 und 100 %. Sie starten bei 55 %, ziehen langsamer
  als die großen Wolken und werden bei Nacht schwächer. Bei 0 % bleiben
  nur die großen Wolken. Der Wolkenschalter und das Tempo gelten für beide.
- **Natur** kombiniert unregelmäßige, dichte Kerne mit durchscheinenden Rändern.
  Die einzelnen Teile behalten beim Skalieren ihre Proportionen. Bei **Pur**
  und **Comic** bleibt der Platz für die weichen Ränder frei.
  Jede Wolke liegt als Ganzes vor oder hinter einer anderen. Enten können
  zwischen den vier Teilen einer Wolke hindurchfallen. Die große „Du bist toll“-
  Ente erscheint vor allen Wolken.
- Nahe Wolken wirken größer. Die Größenvariation erlaubt es auch einer
  fernen Wolke, größer als eine nahe zu sein. Von den 16 Wolken der
  Startansicht ziehen zwei ganz vorn am oberen oder unteren Rand entlang.
- Die **Windspuren** folgen bei **Auto** dem Himmelsstil. Wer sie
  unabhängig davon wählen möchte, kann **Fäden**, **Dunst**, **Wirbel**
  oder **Brise** einstellen. **Brise** zeigt feine Partikel, die der
  Luftströmung folgen. Alle Varianten unterstützen
  1 bis 8 Spuren, Tempo und Windstärke. Bei gleicher Tempoeinstellung ist
  kräftiger Wind schneller und breiter als sanfter Wind.
- Unter **Sterne bei Nacht** lassen sich 1 bis 200 Sterne mit einer
  Grundgröße von 2 bis 18 Pixeln einstellen.
  Bei 0 % Größenvariation funkeln alle in gleicher Größe.
  Voreingestellt sind 60 Sterne, bis 600 Pixel Bildschirmbreite sind es 27.

## Sonderenten und Super-Events

Für den ganzen Himmel laufen zwei unabhängige Uhren. Neue Enten am oberen
Rand, mehr Enten, höhere Geschwindigkeit und das Zurücksetzen der Einstellungen
lösen keine Ziehung aus. Die Seite wählt beim ersten Besuch und nach jedem Termin
zufällig einen Abstand aus dem jeweiligen Bereich.

| Was erscheint? | Aktive Zeit zwischen zwei Terminen | Durchschnitt |
| --- | --- | --- |
| Eine Sonderente | 30 bis 150 Sekunden | 90 Sekunden |
| Eines von drei Super-Events | 10 bis 30 Minuten | 20 Minuten |

Die Uhren ruhen bei Pause, in einem ausgeblendeten Tab, im Sammelbuch,
im Suchspiel, während einer Vorschau oder eines Events und solange der
Hinweis nach zehn Minuten offen ist. Jeder Schalter pausiert seinen eigenen
Bereich. Nach dem Fortsetzen läuft nur die Restzeit weiter, auch beim
nächsten Besuch im selben Browser. Fallen beide Termine zusammen, hat das Event
Vorrang. Es werden keine verpassten Besuche nachgeholt.

Unter `cozysite.encounters.v1` im `localStorage` stehen die beiden Restzeiten
in Millisekunden. Die Seite speichert sie beim Pausieren, beim Verlassen,
nach einer Ziehung und während des Regens etwa alle zehn Sekunden.
Zeit bei geschlossener Seite zählt nicht mit. Bei blockiertem Speicher
gilt der Fortschritt nur für den laufenden Besuch. Wer die Website-Daten
löscht, startet mit neu ausgelosten Abständen.

Eine Sonderente kommt zusätzlich zum normalen Schwarm von oben ins Bild.
Sie wartet auf keinen freien Platz und fliegt vor den Wolken. Ihre Flugdauer
ist auf 8 bis 22 Sekunden begrenzt, damit man sie auch bei hohem Tempo noch
greifen kann. Angehobene Lieblinge bleiben weiter ganz vorne.

Beim normalen Besuch entscheidet zuerst die Seltenheitsstufe. Danach sind
alle Motive derselben Stufe gleich wahrscheinlich. Der aktuelle Katalog
enthält je zwei Sonderenten pro Stufe.

| Stufe | Anteil der Besuche | Chance für ein bestimmtes Motiv pro Besuch | Mittlere Wartezeit für dieses Motiv |
| --- | ---: | ---: | ---: |
| Ungewöhnlich | 60 % | 30 % | 5 Minuten |
| Selten | 30 % | 15 % | 10 Minuten |
| Sehr selten | 10 % | 5 % | 30 Minuten |

Das Sammelbuch zeigt die Chance pro Auswahl einer Sonderente. Bei den
sechs aktuellen Motiven sind das je nach Stufe **3 von 10**, **3 von 20**
oder **1 von 20**. Die gewöhnlichen Enten und das große Schild im Event
zählen bei dieser Angabe nicht mit. Ausgeblendete Motive lassen ihren
Termin aus. Die übrigen werden dadurch nicht häufiger.

Zehn Sekunden auf **Besondere Enten** schalten die Vorschau ein oder aus.
Zehn Sekunden auf **Super-Events** starten eine zufällige Eventvorschau.
Vorschauen bringen keine Funde. Auch beim Beenden der Vorschau bleiben
ihre bereits sichtbaren Enten für den Rest ihres Falls vom Sammeln ausgenommen.

## Sammelbuch

Eine fallende Ente antippen, anklicken oder greifen und ziehen. Sie zählt
beim Loslassen genau einmal pro Fall. Beim ersten Fund wird die Silhouette
im Buch farbig. Weitere Enten mit demselben Motiv erhöhen dessen Zähler.
Nach dem Loslassen fällt die Ente vor den Wolken und dem übrigen Schwarm
weiter. Sie bleibt mindestens 1,75-mal so groß wie der eingestellte
Größenwert, auch bei ausgeschalteter Perspektive oder einer einzelnen Ente.
Sie lässt sich beliebig oft wieder greifen. Bei mehreren angehobenen
Enten liegt die zuletzt losgelassene vorne. Alle anderen behalten ihre Größe
und ihre Tiefe. Erst mit dem nächsten Fall gilt wieder die normale Tiefe.
Im Suchspiel gibt es keine Sammelfunde. Über das Buchsymbol in der unteren
Leiste lassen sich die Motive ansehen. Die Farbe der Nummer entspricht
der Seltenheit. Der Rahmen markiert die Auswahl. Die Pfeiltasten wechseln die Seite,
Escape schließt das Buch. Währenddessen pausiert der Regen.

Die drei Leuchtstufen teilen sich einen Eintrag. Das große Schild zählt zur
Schildente. Die drei Zahlenenten erscheinen im Brillen-Event. Der Browser
speichert pro entdecktem Motiv den Zähler unter `cozysite.ducks.<id>` im
`localStorage` dieser Website. Einstellungen zurücksetzen lässt die Funde
unberührt. Andere Browser, Geräte und Domains haben eigene Sammlungen.
Wer die Website-Daten löscht, löscht auch den Sammelstand. Bei blockiertem
Speicher bleiben neue Funde bis zum Neuladen erhalten.

Das Auge neben dem großen Bild blendet eine Sonderente im Regen aus oder
wieder ein. Das funktioniert auch bei noch unbekannten Motiven. Während
sie ausgeblendet sind, erscheinen bereits fallende Exemplare als normale
Enten. Die übrigen behalten ihre Flugbahn. Der Schalter **Besondere Enten**
pausiert alle Sonderenten gemeinsam und merkt sich die Ausnahmen.
**Alle wieder anzeigen** im Buch löscht die Ausnahmen und aktiviert den
Schalter. Die normale Ente, Super-Events und das Suchspiel bleiben unabhängig.
Die ausgeblendeten IDs stehen getrennt von den Funden unter
`cozysite.hiddenDucks` und bleiben beim Zurücksetzen der Regler erhalten.

### Neue Enten mit der Glow-Vorschau vorbereiten

Nach dem Start der lokalen Vorschau [Glow-Vorschau öffnen](http://127.0.0.1:8173/tools/glow.html).
Mit **Brotente testen** lässt sich der Ablauf ohne eigene Datei ausprobieren.
Das Werkzeug läuft im Browser und gehört zum Ordner `tools`, den GitHub
Pages beim Veröffentlichen auslässt.

1. In Photoshop das Original mit Ebenen behalten. Eine Kopie des freigestellten
   Motivs in sRGB als transparentes PNG ohne Leuchten exportieren. Eine
   quadratische Fläche von 950 × 950 Pixeln oder größer verwenden. Die
   [normale Ente](images/ducks/non_glowing_version/duck.png) eignet sich als
   Vorlage für Größe und Position. Ihre sichtbare Silhouette ist rund
   872 Pixel breit und 786 Pixel hoch. Rundherum etwas Platz für Füße,
   Flügel und Zubehör lassen. Den zusätzlichen Glow-Rand erzeugt das Werkzeug.
2. Die Datei in die Vorschau ziehen und das Motiv bei Tag und Nacht prüfen.
   Der feste radiale Lichtschein ist auf die bisherigen runden Enten abgestimmt.
   Bei einem schmalen Tier, großen Lücken oder einem transparenten Gegenstand
   auch die Bildmitte kontrollieren. Die Vorschau zeigt die WebPs in ihrer
   relativen Größe. Durchsichtige Flächen im Motiv können den Schein zeigen.
3. Einen eindeutigen Bildnamen wie `party_duck` wählen. **Kompakt** erzeugt
   WebPs mit 512 × 512 Pixeln für den Körper und 662 × 662 Pixeln samt
   Leuchtrand. Das reicht für den normalen Regen einschließlich Anheben bei
   den voreingestellten Größen bis zur zweifachen Pixeldichte. **Groß** behält
   950 bzw. 1229 Pixel für große Events oder starke Vergrößerung bei.
   Die drei PNGs haben in beiden Fällen 950 bzw. 1229 Pixel.
4. **ZIP herunterladen** und in einem separaten Ordner entpacken. Das ZIP
   enthält sechs Dateien mit den Unterordnern für `images/ducks/`. Vor dem
   Kopieren den Namen auf Kollisionen prüfen. Bestehende Handarbeit wie
   die etwas anders ausgerichtete Shaker-Ente beibehalten. Das Werkzeug
   legt keinen Katalogeintrag an und veröffentlicht nichts.

Die beiden goldenen Verläufe sind aus den vorhandenen Vorlagen abgeleitet.
Für sechs der sieben Motive wich die Deckkraft der beiden erzeugten PNGs im
Chrome-Test an jedem Pixel um höchstens eine von 255 Stufen ab. Bei der
Shaker-Ente sitzt das Motiv in den handgemachten Varianten 3 Pixel weiter
links und 10 Pixel höher. Ihr Grundmotiv berührt außerdem den rechten Rand.
Die ursprünglichen Varianten bleiben daher die Referenz.

Der Browser kodiert die WebPs mit Qualität 0,9. Die Dateigröße kann je nach
Browser abweichen. Das ältere Skript `tools/convert-ducks.cjs` schreibt alle
WebPs erneut in voller PNG-Auflösung und würde kompakte Exporte ersetzen.

#### Lokaler Formatvergleich für die sieben bisherigen Motive

Verglichen wurden alle 21 Stufen aus den vorhandenen PNGs. Die letzte Spalte
zeigt den Median von sieben Durchläufen nach einem Aufwärmdurchlauf in Chrome
159 unter Windows. Pro Durchlauf wurden alle 21 Bilder nacheinander aus
lokalen Daten über `Image.decode()` geladen. Im normalen Regen lädt die
Website einzelne Motive bei Bedarf. Die Messung erfasst weder den Seitenstart
noch die Bildrate der Animation.

| Export | Pixel je Seite ohne / mit Glow | Alle 21 Dateien | Einlesen in Chrome |
| --- | ---: | ---: | ---: |
| WebP im bisherigen Stand | 950 / 1229 | 2,68 MB | 465 ms |
| WebP über Sharp, Qualität 90, Alpha 100 | 512 / 662 | 1,50 MB | 205 ms |
| AVIF über Sharp, Qualität 70, 4:4:4 | 512 / 662 | 0,73 MB | 184 ms |

Die Qualitätsregler verschiedener Formate sind nicht gleichwertig.
Beim kompakten WebP mit Sharp 0.35.5 blieb die Transparenz der verkleinerten
Vorlage exakt erhalten. Bei AVIF wechselten 58 von 344.064 Prüfpunkten
an den Kanten der Trefferflächen des Regens die Seite der Klickschwelle.
Beim Suchspiel waren es 21 von 458.752 Punkten für die sieben Grundmotive.
Das sind Unterschiede in den Masken und keine gemessenen Fehlklicks.
Für eine spätere Umstellung auf AVIF müssten Bildlader und Rückfall auf
WebP gemeinsam geprüft werden.

Die Glow-Vorschau erzeugte in Chrome aus den sieben Grundmotiven insgesamt
1,22 MB kompakte WebPs. Hier stammen Leuchtrand und Kodierung aus dem
Browser. Wegen dieser Unterschiede steht dieser Wert getrennt vom Vergleich
der vorhandenen Photoshop-Exporte.

### Weitere Motive hinzufügen

1. In [catalog.js](catalog.js) einen ähnlichen Eintrag in `DUCK_CATALOG`
   kopieren. Eine neue, eindeutige `id` vergeben und die vier Namen anpassen.
   **Veröffentlichte IDs nie ändern oder für ein anderes Motiv wiederverwenden.**
   Anzeigenummern folgen der Reihenfolge im Buch. Die Speicherung nutzt nur
   die ID. Auch vorübergehend entfernte Einträge behalten so ihren Zähler.
2. Unter `family` den Bildnamen ohne Endung eintragen. Zu `example_duck`
   gehören unter `images/ducks/` die Dateien
   `non_glowing_version/example_duck.png`,
   `halfglowing_version/example_duck_halfglow.png` und
   `glowing_vesion/example_duck_glow.png`. Für vorhandene Motive mit
   Verweisen aus Spiel oder Events den Familiennamen beibehalten.
   Die Glow-Vorschau liefert alle sechs Dateien bereits in den passenden
   Unterordnern. Bei selbst erstellten Varianten auch die WebPs exportieren.
3. Für eine Sonderente `rarity` auf `uncommon`, `rare` oder `epic` setzen.
   `RARITY_SHARES` in [catalog.js](catalog.js) legt die Anteile der Stufen
   fest. Zusammen müssen sie 1 ergeben. Weitere Motive teilen sich nur
   den Anteil ihrer Stufe. `SPECIAL_INTERVAL` und `EVENT_INTERVAL` enthalten
   die Zeitspannen in Sekunden. `common` bleibt für die normale Ente und
   `event` für die Zahlenenten reserviert.
4. `node tools/check-catalog.cjs` prüft IDs, Familien, Namen, Wahrscheinlichkeiten,
   Zeitsteuerung und Bilder. Mit `--times` simuliert es zusätzlich 50.000
   Sitzungen mit allen Motiven. Bei Veröffentlichung die Version in `index.html`
   aktualisieren. Die Sammlung ist von der App-Version unabhängig.

## Suchspiel

- Vor dem Start zwischen Leicht, Normal und Schwer sowie 30, 45 und
  60 Sekunden wählen. Voreingestellt sind Leicht und 45 Sekunden.
- Die abgebildete Ente antippen oder mit den Pfeiltasten auswählen und
  mit Eingabe bestätigen. Ein Treffer bringt 100 Punkte und 3 Sekunden
  bis zu einem Maximum von 60 Sekunden. Ein Fehlgriff kostet 5 Sekunden.
  Die Zielente hat beim Antippen Vorrang, auch wenn andere Enten sie
  vollständig verdecken. Eine Bewegungstoleranz von 100 ms berücksichtigt
  Stellen, an denen die Zielente gerade noch war. Ein Tipp auf eine freie
  Stelle bleibt ohne Zeitabzug.
  Der Stern zeigt den Punktestand und das nächste Ziel in 500er-Schritten.
  Die Rekorde gelten jeweils für eine Kombination aus Schwierigkeit und Zeit.
- Auf Leicht startet die Suche mit zwei Motiven. Der Schwarm wächst bis
  zur Gerätegrenze und wird schneller. Alle drei Runden kommt ein neues
  Motiv hinzu, bis alle sechs im Spiel sind. Normal und Schwer steigen in
  diese Entwicklung zwei bzw. fünf Stufen später ein.
- Das Spielfeld übernimmt Tageszeit und Farbverlauf des Himmels. Die
  Abprallpunkte richten sich nach den sichtbaren Rändern des jeweiligen
  Motivs. Beim Verlassen des Tabs pausiert die Runde. Escape beendet das Spiel.

## Darstellung bei großen Schwärmen

Ab 200 Enten kann WebGL 2 die Bilder gebündelt zeichnen. Unter 150 Enten
werden die dafür reservierten Texturen wieder freigegeben. Ohne geeignete
Grafikbeschleunigung und nach Verlust des WebGL-Kontexts übernimmt Canvas 2D.
Es nutzt vorverkleinerte Bilder und überspringt bei hoher Dichte vollständig
verdeckte Enten. Ihre Bewegung läuft weiter.

WebGL reserviert zuerst 16 Plätze mit je 512 × 512 Pixeln, bei Bedarf
64 weitere mit 256 × 256 Pixeln und danach bis zu vier Gruppen mit je
256 Plätzen à 96 × 96 Pixeln. Inklusive verkleinerter Stufen sind das etwa
21,3 MiB für 16, 42,7 MiB für 80, 54,7 MiB für 336 und 90,7 MiB für
1.104 unterschiedliche Bilder. Quellbilder, Zeichenfläche und Treiber
belegen zusätzlichen Speicher. Sterne und Wolkenteile nutzen dieselben
Plätze. Die Reihenfolge beim Zeichnen bleibt erhalten. Bei Platzmangel
haben die gegriffene Ente und das große Schild Vorrang vor anderen
großen Bildern. Dadurch können andere Motive etwas unschärfer werden.
Nach 180 Bildern mit weniger Bedarf werden freie Gruppen schrittweise
abgebaut. `node tools/check-renderer.cjs` testet die Belegung,
Vergrößerung, Reihenfolge und Freigabe mit einem simulierten Grafiktreiber.

Für die verkleinerten Kopien auf dem Canvas-2D-Weg sind 32 MiB der Zielwert.
Noch benutzte Bilder können den Wert überschreiten. Dauert ein Bild trotz
halbierter Auflösung im Mittel über 30 ms, kann der Browser fertig gedrehte
Enten für höchstens 20 MiB zusätzliche Bildpunkte zwischenspeichern.
Er zeichnet diese Kopien auf ganzen Pixeln der Zeichenfläche und erneuert
sie, sobald sich eine Ecke durch die Drehung um etwa einen halben Bildpunkt
verschiebt. Das kann bei langsamer Bewegung feine Abstufungen ergeben.
Gegriffene und nach vorn geholte Enten bewegen sich weiter stufenlos.
`node tools/check-sprites.cjs` prüft beide Speicher.

### Glow im Browser ausprobieren

Nach `node tools/preview.cjs 8175` starten der
[Browser-Glow](http://127.0.0.1:8175/?glow=browser) und die
[bisherigen Bilddateien](http://127.0.0.1:8175/?glow=file) jeweils bei Nacht.
Die Leuchtkraft lässt sich wie gewohnt ändern. Ohne Parameter bleibt der
Tag mit den bisherigen Dateien voreingestellt. Der Browser setzt Körper und
Leuchtrand beim Aufbau einer Bildkopie zusammen. Alle passenden Enten teilen
sich diese Kopie. Die Trefferfläche folgt dem Körper. Das separate Bild im
Wächter-Event verwendet weiterhin die vorhandene Datei. Bei allen sieben
Motiven in allen drei Stufen braucht der Regen so 7 WebPs mit 391.980 Bytes
statt 21 mit 2.684.724 Bytes. Im normalen Betrieb werden Motive einzeln
nach Bedarf geladen.

Der [Schwarmtest](http://127.0.0.1:8175/tools/flock.html) läuft unabhängig
vom Sammelbuch. Für den optischen Vergleich 30 Enten und 7 Motive wählen,
für den Lasttest 1.000 Enten und 300 oder 1.000 Motive. Nach einem Wechsel
**Neu starten** drücken. Blinzeln, Wolken und Sterne lassen sich im Lauf
umschalten. Die FPS-Anzeige zählt Animationsaufrufe und kann an die
Bildschirmfrequenz stoßen. P95 zeigt die Zeit, die 95 % der Abstände
zwischen den Aufrufen höchstens dauern. Kleinere Werte sind besser.

### Messung mit 1.000 Enten und vielen verschiedenen Motiven

Chrome 159 unter Windows, RTX 3070, 1366 × 768, Pixeldichte 1.
Jede Variante hat eine eigene Grafik mit farbiger Schleife, 128 Pixel
Körperbreite bzw. 166 Pixel samt Glow. Die Szene zeichnet auch verdeckte
Enten, 16 Wolken und 60 Sterne. Die Zeit vom Zeichenbeginn bis zum
synchron ausgelesenen Kontrollpixel enthält die Arbeit der Grafikkarte.
Die Tabelle zeigt die Mediane zweier Läufe in umgekehrter Reihenfolge,
jeweils 61 Bilder nach dem ersten Bild und drei Aufwärmbildern.
Der Test erzeugt die Motive vor der Messung lokal aus einer Vorlage.
Es gibt keinen Download von Hunderten einzelner Dateien.

| Motive | Glow aus Datei | Browser-Glow | Browser-Glow mit Blinzeln |
| ---: | ---: | ---: | ---: |
| 7 | 0,5–0,9 ms | 0,6–0,8 ms | 0,7–0,9 ms |
| 60 | 0,6–0,8 ms | 0,6–0,7 ms | 0,6–0,8 ms |
| 300 | 0,6–0,8 ms | 0,7–0,8 ms | 0,7–0,8 ms |
| 1.000 | 0,9 ms | 0,7–0,9 ms | 0,7–0,9 ms |

Beim früheren Stand `04daf54` führten 300 gleichzeitig sichtbare Motive
mit Datei-Glow im selben Test zu durchschnittlich 1.046 Bildübertragungen
und 14 Zeichenaufrufen je Bild. Der Median betrug 1.459 ms bei neun
Messbildern. Mit den zusätzlichen Plätzen blieben nach dem Aufbau in allen
obigen Messreihen null Übertragungen und ein Zeichenaufruf pro Bild.
Bei neu eintreffenden oder vergrößerten Motiven können Übertragungen anfallen.

Das erste Bild mit 1.000 verschiedenen Browser-Glows brauchte ohne Vorbereitung
231–468 ms. Der interaktive Test verteilt die Vorbereitung auf kurze Abschnitte.
Ein separater Lauf brauchte dafür insgesamt 412 ms in 43 Abschnitten,
der längste davon 8,4 ms. Für das erste Zeichnen einschließlich Himmel und
verkleinerter Texturen kamen 59 ms dazu. Das verteilt die Arbeit über die Zeit.
Eine spätere große Sammlung sollte neue Motive schon vor ihrem Eintritt
in den sichtbaren Bereich vorbereiten.

Mit installiertem Playwright und Chrome sowie laufendem Vorschau-Server
lassen sich die Messungen wiederholen.

```sh
node tools/bench-rain.cjs 8175
node tools/bench-rain.cjs 8175 --reverse
node tools/bench-rain.cjs 8175 --baseline
node tools/bench-rain.cjs 8175 --staged
node tools/bench-rain.cjs 8175 --page
node tools/bench-rain.cjs 8175 --page --cpu
node tools/bench-rain.cjs 8175 --page --cpu --compare-rotations
```

### Vollständige Seite mit sechs echten Sondermotiven

Der Modus `--page` aktiviert die Sonderenten-Vorschau bei Nacht mit der
jeweiligen Höchstzahl. Er zählt vier Sekunden lang Animationsaufrufe der
Seite mit Himmel und Bedienelementen. Auf der RTX 3070 lagen beide
Glow-Verfahren bei 99,9 Aufrufen pro Sekunde und 10,1 ms P95, sowohl mit
1.000 Enten bei 1366 × 768 als auch mit 400 bei 390 × 844 und Pixeldichte 2.
Die Zahl der wirklich ausgegebenen Bilder kann abweichen.

Mit deaktivierter Grafikbeschleunigung auf dem i7-13700F sank die interne
Auflösung des Regens auf dem Desktop auf 683 × 384. Der direkte Vergleich
mit 1.000 Enten nach 5,8 Sekunden Aufwärmzeit ergab folgende Werte.

| Leuchtrand | Ohne gespeicherte Drehungen | Mit gespeicherten Drehungen | P95 vorher / nachher |
| --- | ---: | ---: | ---: |
| Im Browser | 15,1 Aufrufe/s | 35,6 Aufrufe/s | 83,4 / 49,9 ms |
| In der Datei | 24,7 Aufrufe/s | 43,3 Aufrufe/s | 50,0 / 33,4 ms |

Die Softwaremessung schwankt deutlich. Bei einem weiteren Lauf mit
gespeicherten Drehungen waren es 26,4 bzw. 25,6 Aufrufe/s. Daraus lässt
sich kein verlässlicher Geschwindigkeitsvorteil einer Glow-Art ableiten.
Ein kleines Browserfenster auf dem PC simuliert keine Handy-Hardware.

### Weitere Motive und Animationen vorbereiten

- Für den großen Katalog kleine WebPs mit etwa 128 Pixeln für den Regen
  vorsehen, 512 Pixel nur bei Bedarf nachladen und unbenutzte große Bilder
  freigeben. Der aktuelle Lader behält bereits geladene Originale. 300
  gleichzeitig entpackte Bilder mit 950 × 950 Pixeln und vier Bytes pro Pixel
  ergeben rechnerisch gut 1 GiB, mit 128 × 128 Pixeln rund 19 MiB.
- Beim Anlegen eines Motivs die Augenpositionen relativ zur Bildgröße
  festhalten. Der Versuch nutzt für beide Augen aller Enten dasselbe
  kleine Lidbild, nur während der 140 ms eines Blinzelns. Für Winken einen
  freigestellten Flügel, seinen Drehpunkt und den Körper ohne diesen Flügel
  auf getrennten Ebenen aufheben. Das spart komplette Bilder jeder Pose.
- Sonnenstrahlen als gemeinsame Ebene in reduzierter Auflösung testen.
  Vor einer Umstellung auf älteren Mobilgeräten die erste Darstellung,
  längere Laufzeit, Bildabstände und Speicherbedarf prüfen.

Die Verfahren orientieren sich an den MDN-Empfehlungen zum
[gebündelten Zeichnen mit WebGL](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices#batch_draw_calls)
und [Vorbereiten wiederverwendeter Canvas-Bilder](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas#pre-render_similar_primitives_or_repeating_objects_on_an_offscreen_canvas).

### Früherer Vergleich mit bis zu 60 Sondermotiven

Lokaler WebGL-Test in Chrome auf einer GeForce RTX 3070 bei 1366 × 768 Pixeln.
Pro Bild wurden 1.000 Enten mit 82 Pixeln Grundgröße, sieben verschiedene
Wolkenteile und zwei unterschiedliche Sterngrafiken verwendet. Die Sondermotive
waren separate Bildkopien. Gemessen wurde die Zeit vom Zeichenbeginn bis zum
synchronen Auslesen eines Pixels. Die Werte sind Mediane aus zwei Durchläufen
mit je elf Bildern nach drei Aufwärmbildern. Die Messung erfasst ausschließlich
den Zeichenablauf bei bereits geladenen Bildern.

| Gleichzeitig verwendete Sondermotive | Vorher (`712bdba`) | Mit zweiter Textur (`ac8d6a8`) |
| ---: | ---: | ---: |
| 6 | 0,6 ms | 0,6 ms |
| 10 | 39,9 ms | 0,6 ms |
| 60 | 294,3 ms | 0,45 ms |

Sterne, Wolkenteile und Enten nutzen dieselbe Zeichenfläche. Canvas 2D
verwendet für die Wolken einen einfacheren Bildfilter. Bei anhaltend
langsamen Bildern kann die interne Auflösung auch bei wenigen Enten mit
eingeschalteten Wolken bis auf 0,75 Bildpunkte pro CSS-Pixel sinken.
Für große Schwärme gilt zusätzlich eine flächenabhängige Grenze.
Damit einzelne Aussetzer weniger Gewicht
haben, fließen pro Bild höchstens 50 ms in den Durchschnitt ein. Die
Bedienelemente bleiben scharf. Weniger Enten oder eine kleinere Größe geben
die Auflösung wieder frei.

### Lokaler Vergleich der Wolken

Chrome 159 unter Windows bei Tag, 1366 × 768 Pixel, Pixeldichte 1,
reguläre Enten mit 82 Pixeln Grundgröße, ohne Zufallsereignisse. Für
jede Kombination wurden nach 2,4 Sekunden Aufwärmzeit 2,7 Sekunden lang
die Aufrufe von `requestAnimationFrame` gezählt. Beide Fassungen mit Wolken
nutzen Natur (damals Watte), 16 Wolken, 300 % Größe, 85 % Größenvariation, 100 %
Formvariation und 20 % Tempo.

| Animationsaufrufe pro Sekunde | Enten | Ohne Wolken¹ | Vorher | Mit Tiefenverteilung und optimiertem Filter |
| --- | ---: | ---: | ---: | ---: |
| Mit Grafikbeschleunigung | 15 | 99,9 | 99,2 | 99,9 |
| Mit Grafikbeschleunigung | 1.000 | 99,9 | 99,9 | 99,9 |
| Ohne Grafikbeschleunigung | 15 | 60,0 | 19,4 | 59,3 |
| Ohne Grafikbeschleunigung | 1.000 | 41,6 | 33,0 | 39,4 |

¹ Ohne Wolken wurde hier der neuere Stand als Referenz verwendet.
Die Verteilung der Wolkengrößen ändert auch die zu zeichnende Fläche.
Im Softwaretest mit 15 Enten blieb die interne Auflösung bei voller
Größe, mit 1.000 Enten sank sie auf die Hälfte je Achse. Die kurzen
Einzelmessungen geben Anhaltspunkte für diesen Rechner. Sie messen
keine tatsächlich am Bildschirm ausgegebenen Bilder.

### Lokale Messung mit 1.000 Enten vor dem Ausbau der Grafikoptionen

Verglichen wurde die vorherige lokale Canvas-Version mit der Überarbeitung
bei 1366 × 768 Pixeln, Pixeldichte 1, aktiven Wolken, regulären Enten und
deaktivierten Zufallsereignissen. Pro Durchlauf wurden nach dem Aufwärmen
vier Sekunden lang die Aufrufe von `requestAnimationFrame` gezählt.

| Browser | Entengröße | Vorher pro Sekunde | Danach pro Sekunde |
| --- | ---: | ---: | ---: |
| Firefox 162 | 82 px | 18–24 | 100 |
| Opera GX | 82 px | 100 | 100 |
| Chrome 159 ohne GPU | 82 px | 9 | 51 |
| Chrome 159 ohne GPU | 220 px | 5 | 30 |
| Chrome 159 ohne GPU | 420 px | 3 | 26 |

Firefox und Opera GX liefen zweimal in wechselnder Reihenfolge. Der zusätzliche
Chrome-Test mit abgeschalteter Beschleunigung lief einmal je Bildgröße. In
diesem Test sank die interne Auflösung des Regens auf 683 × 384 Pixel.
Alle Tests liefen ohne sichtbares Browserfenster. Die Aufrufe messen die
Animationsschleife. Die Zahl der tatsächlich angezeigten Bilder und die
Leistung auf einem anderen Gerät können abweichen.

Ein weiterer Vergleich mit zweigeteilten Wolken und sanften Windspuren
ergab in Firefox und Opera GX jeweils rund 100 Animationsaufrufe pro Sekunde
bei 82 Pixeln Entengröße. Opera GX erreichte diesen Wert auch bei Nacht mit
Sternen, kräftigem Wind und maximaler Leuchtkraft. Beide Browser nutzten
WebGL 2. Gemessen wurde jeweils ein Durchlauf über vier Sekunden.

Beim Start mit regulären Enten lieferte der lokale Server in Chrome rund
0,27 MB in 13 Anfragen aus. Das schließt Schriften und Icons ein. Weitere
Motive werden bei Bedarf geladen. Der frühere Git-Stand `e943983` benötigte
im ersten Vergleich 12,75 MB in 33 Anfragen.

## Für später vorgemerkt

- Den Schriftzug und die Ente daneben als gemeinsames Logo überarbeiten.
- Weitere Tiere und Sondervarianten entwerfen.
- Zusätzliche Seltenheitsstufen wie „Legendär“ und „Mystisch“ für
  besonders seltene Motive erwägen. Anteile erst mit größerem Katalog
  anhand simulierter Besuche festlegen.
- Wurfphysik beim Greifen ausprobieren. Die letzte Bewegung vor dem
  Loslassen bestimmt die Richtung und Geschwindigkeit des Wurfs nach
  oben oder unten. Nach oben geworfene
  Enten sollen von selbst zurückfallen, auch wenn sie kurz über den oberen
  Bildrand fliegen. Nur am unteren Rand endet der Fall.
- Beim Hosting weitere HTTP-Header für den Schutz vor Einbettung prüfen.
- Dezente Wetterereignisse wie einen kurzen Schauer mit anschließendem
  Regenbogen ausprobieren.
- Kleine Sammelbelohnungen ohne tägliche Aufgaben überlegen.
- Statistiken haben niedrige Priorität.

## Sicherheit beim Veröffentlichen

Die verifizierte Domain verwendet [Enforce HTTPS](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https)
in den [Pages-Einstellungen](https://github.com/dhenschel/CozySite/settings/pages).
GitHub Pages veröffentlicht den Stamm von `main`. Die Ausschlüsse in
[`_config.yml`](_config.yml) halten unter anderem die lokalen Werkzeuge
und diese Anleitung aus dem Webauftritt heraus.

Die HTML-Dateien begrenzen per Content Security Policy die zulässigen
Ressourcen auf lokale Dateien. Die Hauptseite sperrt
[Web Worker](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/worker-src)
und nutzt zusätzlich
[Trusted Types](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/require-trusted-types-for)
in unterstützten Browsern. Der externe Unterstützungslink hat kein eingebettetes
Widget. Ein normaler Seitenaufruf benötigt keine Drittanbieteranfragen.

Nach dem Pages-Build prüft der folgende Befehl die Weiterleitungen, alle vier
HTML-Seiten einschließlich ihrer Schutzregeln und die Veröffentlichungsausschlüsse.
Dazu den veröffentlichten Git-Stand verwenden. Zwischengespeicherte Antworten
können kurz nach dem Veröffentlichen noch von diesem Stand abweichen.

```sh
node tools/check-live.cjs
```

Die zusätzlichen HTTP-Header in [tools/preview.cjs](tools/preview.cjs)
gelten nur für die Vorschau. Auf der Live-Seite müssten der Hostingdienst
oder ein vorgeschalteter Proxy sie ausliefern. Insbesondere wirkt
[frame-ancestors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors)
nur als HTTP-Header. Er verhindert in der Vorschau die Einbettung in fremde Seiten.
[OWASP](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html)
beschreibt die einzelnen Schutzmaßnahmen.

```http
Content-Security-Policy: frame-ancestors 'none'
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Permissions-Policy: camera=(), microphone=(), geolocation=()
Referrer-Policy: no-referrer
```
