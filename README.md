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
Die Website selbst benötigt weder Node.js noch einen Build. Für neue
Motive gibt es die [Entenwerkstatt](http://127.0.0.1:8173/tools/studio.html).
Die [Logo-Galerie](http://127.0.0.1:8173/tools/logos.html) zeigt vier
Entwürfe mit Tag- und Nachtansicht sowie eigenständigen SVG-Downloads.
Die Werkzeuge und ihre Downloads gehören nicht zur Startseite.
Für die Offline-Ausgabe `node tools/export-kit.cjs` ausführen. Im Ordner
`output/CozySite-Werkzeuge/` führt `Start.html` durch alle drei Werkzeuge.
Die drei verlinkten HTML-Dateien können jeweils einzeln geöffnet werden.

**Verstecktes Testmenü**

Auf der [lokalen Startseite](http://127.0.0.1:8173/) innerhalb von vier
Sekunden **achtmal auf den Einstellungen-Knopf** in der unteren Leiste
drücken. Alternativ die Einstellungen öffnen und achtmal auf die Überschrift
tippen. Bei einem Wechsel des Ziels beginnt die Zählung von vorn.
Das Menü lädt erst dann. Es enthält die normalen und weihnachtlichen
Sonderenten und eine Taste für jedes Super-Event. Escape schließt es.

Mit **Ente zeigen** erscheint ein einzelnes Motiv im oberen Bilddrittel.
Zum Prüfen von Details den Regen vorher pausieren. Die Vorschauente lässt
sich greifen und bleibt bis zum Ende ihres Falls vom Sammeln ausgeschlossen.
Bei pausiertem Regen kann von den Events nur der Sturzflug starten.
Die bisherige Zehn-Sekunden-Geste bleibt erhalten. Die URL-Optionen
`?event=fall` und `?glow=…` werden nur auf dem eigenen Rechner
(`localhost`, `127.0.0.1`, `[::1]`) ausgewertet. Das Testmenü liegt
unter `tools/` und gehört nicht zur Veröffentlichung.

Die Tag- und Nachtansichten für **Natur** sind in `images/clouds.webp`
enthalten. Sie werden beim Start gemeinsam geladen. Um sie nach Änderungen am
Wolkenmodell neu zu berechnen, mit installiertem `sharp` einmal
`node tools/render-clouds.cjs` ausführen. Die Textur der Wolkenschleier
für **Natur** entsteht mit `node tools/render-cirrus.cjs`. Für **Pur** und
**Comic** enthalten `images/cirrus-plain.svg` und `images/cirrus-comic.svg`
je vier gezeichnete Formen. Sie werden erst beim jeweiligen Stilwechsel geladen.
Die sechs bewegten Windpinsel entstehen mit `node tools/render-wind.cjs`.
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
  Ein Klick, ein langsames Ablegen oder kurzes Stillhalten vor dem Loslassen
  lässt die Ente normal weiterfallen. Lässt du sie mit Schwung los, fliegt
  sie in Richtung der letzten Bewegung. Du kannst sie im Flug wieder fangen.
  Beim Wurf nach oben fliegt sie in einem Bogen, dreht sich dabei weiter
  und geht nach dem höchsten Punkt sanft in ihr gewohntes Falltempo über.
  Auch über den oberen Bildschirmrand hinaus
  geworfene Enten kommen wieder ins Bild. Beim Wurf nach unten behält die
  Ente den Schwung länger und bremst erst später ab. Erst wenn sie
  unten oder bei einem kräftigen seitlichen Wurf ganz zur Seite hinausfliegt,
  endet ihr Fall. Eine Pause hält den Wurf an. In der Pause kannst du die
  Ente verschieben, ohne sie zu werfen.
- Der Regler steuert bis zu 150 Enten. Das Zahlenfeld erlaubt bis zu 400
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
  `node tools/check-throw.cjs 8177` prüft das Werfen und Fangen per Maus
  und Touch auf dem lokalen Vorschau-Server.
- Das Auge blendet die Bedienleisten aus. Ein weiteres Antippen oder Escape
  holt sie zurück. Bei reduzierter Bewegung startet der Regen pausiert.
- **Entenregen → Leuchtkraft** bietet Aus, Sanft und Kräftig. Unter
  **Leuchtfarbe** stehen sechs Farben und eine freie Farbauswahl bereit.
  Im bunten Feld öffnet sich die Farbauswahl mit Live-Vorschau. Den Farbton
  am Regenbogen einstellen und im Farbfeld Helligkeit und Sättigung wählen
  oder direkt einen Hex-Code wie `#87CEFF` eingeben. **Abbrechen** oder
  **Esc** stellt die bisherige Farbe und Leuchtkraft wieder her.
  Wer bei ausgeschaltetem Licht eine Farbe wählt, aktiviert Sanft.
  Der Wechsel zu Tag bzw. Nacht stellt die zugehörige Leuchtstufe wieder
  her und behält die gewählte Farbe bis zum Zurücksetzen oder Neuladen.
- **Bewegung → Blinzeln** animiert geeignete Motive. Die Enten blinzeln
  unabhängig voneinander und im Schnitt etwa alle acht Sekunden.
  Bei reduzierter Bewegung startet das Blinzeln ausgeschaltet.
  Wenn du mit der Maus auf **Unterstützen** zeigst oder den Link per
  Tastatur fokussierst, winkt eine kleine Ente mit offenen Augen.
  Bei reduzierter Bewegung schaut sie ohne Animation über den Rand.
- Auf Touchgeräten mit Vibrationsunterstützung gibt es unter **Entenregen**
  den Schalter **Vibration**. Er gilt für Sehtest, Nachtwache, das große
  Schild und den langen Druck auf den Sonderenten-Schalter. Die übrigen
  Events lösen keine Vibration aus. Ausgeschaltet bleibt die Vibration mit
  `cozysite.vibrationOff` auch bei späteren Besuchen und in der klassischen
  Ansicht stumm. Einschalten oder Zurücksetzen löscht diesen Eintrag.
- Unter **Einstellungen → Wetter** lässt **Automatisch** zufällige Wetterwechsel
  zu. **Klar** schließt sie aus. **Regen**, **Gewitter**, **Schnee** und
  **Sturm** bleiben auch ohne aktivierte Super-Events bestehen. Nur die
  automatische Ziehung schaltet Wetterfotos frei. Die Intensität reicht von
  10 bis 100 %, der Startwert ist 65 %. Blitze gehören zum Gewitter und
  bleiben bei reduzierter Bewegung im Betriebssystem aus. Der Browser
  speichert Änderungen unter
  `cozysite.weather.v1`. Zurücksetzen löscht den Eintrag.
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
  Nahe Wolken bleiben beim erneuten Einfliegen groß. Bei aktiver **Größe
  nach Tiefe** begrenzen Wolkenbreite und eingestellte Entengröße, welche
  Enten eine Wolke verdecken kann. Die Reihenfolge bleibt beim Verformen
  stabil.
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
| Ein Super-Event | 10 bis 30 Minuten | 20 Minuten |

Alle zehn Events teilen sich dieselbe Uhr. Bei **Automatisch** entfällt
ein Anteil von 40 % auf das Wetter. Die bisherigen sechs Events behalten
ihr Verhältnis untereinander. Bei festem Wetter oder **Klar** stehen nur
diese sechs zur Auswahl.

| Event | Automatisch | Festes Wetter oder Klar |
| --- | ---: | ---: |
| Regen, Gewitter, Schnee, Sturm | je 10 % | je 0 % |
| An der Scheibe | 15 % | 25 % |
| Weihnachten | 6 % | 10 % |
| Sehtest, Nachtwache, Du bist toll, Sturzflug | je 9,75 % | je 16,25 % |

Die Gewichte stehen in `EVENT_WEIGHTS` in `script.js`. Bei reduzierter
Bewegung entfallen Sturzflug und Scheibe. Die übrigen Gewichte werden
proportional auf 100 % verteilt. Die Abstände bleiben gleich.

Beide Uhren starten erst nach dem ersten Fund der klassischen Ente.
Sie ruhen bei Pause, in einem ausgeblendeten Tab, im Sammelbuch,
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
enthält zwölf ungewöhnliche, neun seltene und sechs sehr seltene Sonderenten.

| Stufe | Anteil der Besuche | Chance für ein bestimmtes Motiv pro Besuch | Mittlere Wartezeit für dieses Motiv |
| --- | ---: | ---: | ---: |
| Ungewöhnlich | 60 % | 5 % | 30 Minuten |
| Selten | 30 % | 3⅓ % | 45 Minuten |
| Sehr selten | 10 % | 1⅔ % | 90 Minuten |

Das Sammelbuch zeigt die Chance pro Auswahl einer Sonderente. Bei den
27 aktuellen Motiven sind das je nach Stufe **1 von 20**, **1 von 30**
oder **1 von 60**. Die gewöhnlichen Enten und das große Schild im Event
zählen bei dieser Angabe nicht mit. Ausgeblendete Motive lassen ihren
Termin aus. Die übrigen werden dadurch nicht häufiger.

Zehn Sekunden auf **Besondere Enten** schalten die Vorschau ein oder aus.
Zehn Sekunden auf **Super-Events** starten eine zufällige Eventvorschau.
Vorschauen bringen keine Funde. Auch beim Beenden der Vorschau bleiben
ihre bereits sichtbaren Enten für den Rest ihres Falls vom Sammeln ausgenommen.

### Wetter

Die vier Wetter-Events bauen sich fünf aktive Sekunden lang auf und klingen
in den letzten acht Sekunden aus. Für **Sturm** sind 42 Sekunden vorgesehen,
für **Regen** und **Gewitter** jeweils 50, für **Schnee** 60. Bei einem
zufälligen Besuch schaltet das Sammelbuch nach drei aktiven Sekunden das
zugehörige Foto frei. Die vier Motive stehen auf der zweiten Eventseite.
Escape bei geschlossenen Menüs, ein Moduswechsel oder das Abschalten der
Super-Events beendet den Wetterbesuch. Im lokalen Vorschaumenü lassen sich
alle vier Varianten ausprobieren. Anschließend gilt wieder die gewählte
Einstellung. Weihnachten hat weiterhin seinen eigenen Schneesturm und seine
eigenen Enten. Währenddessen setzt das Dauerwetter aus.

**Gestaltung und Aufwand**

- `weather.js` nutzt den Takt des Entenregens. Es gibt keinen zweiten
  Animationsloop. Die Farbe des Himmels wird bei Wetterwechseln in jedem
  Bild neu gemischt. Der Farbverlauf braucht nur eine Fläche von
  2 × 128 Pixeln. Erst beim Gewitter wird eine Maske aus den sichtbaren
  Wolkengrafiken für die Blitze erzeugt. Die längere Kante misst 384 Pixel,
  bei hoher Last 240.
- `weather-motion.js` und `precipitation.js` teilen sich eine wandernde
  Böe. Kleine, pro Ente versetzte Wirbel lockern die Bewegung auf.
  Der gleiche Versatz gilt für Darstellung und Trefferprüfung. Gehaltene
  Enten bleiben am Zeiger. Die Wolken folgen einer ruhigeren Strömung.
  Nur ihre horizontale Bewegung wird beschleunigt. Vorbild für die
  räumlich zusammenhängende
  Bewegung ist das [Windfeld in GPU Gems 3, Kapitel 6](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-6-gpu-generated-procedural-wind-animations-trees).
- Vier Tiefenebenen verwenden kleine wiederverwendbare Regenpinsel mit
  unterschiedlichen Glanzstellen, Größen und Geschwindigkeiten. Beim
  Wechsel blenden Tropfen und Flocken einzeln ein und aus. Die
  [Regenstudien von Garg und Nayar](https://www.cs.columbia.edu/CAVE/databases/rain_streak_db/rain_database.html)
  dienten als visuelle Referenz. Die Flocken nutzen die Kristalle aus
  `winter.js`. Die Pinsel werden nach [MDNs Canvas-Empfehlungen](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas)
  vorgezeichnet. Die Niederschlagsfläche liegt je nach Last bei höchstens
  0,54, 0,86 oder 1,52 Millionen Pixeln.
- `weather-light.js` lädt erst fürs Gewitter. Pro Blitz wird einmal eine
  geeignete Stelle mit dichter Wolke und Platz darunter gesucht. Erst
  leuchtet die Wolke von innen, dann tritt der verzweigte Blitz durch
  die Unterkante. Ohne passende Wolke kommt er vom oberen Bildrand.
  Alle Teile derselben Wolke teilen sich einen Tiefenwert. Er bestimmt
  Reichweite, Dicke und Helligkeit sowie im natürlichen Stil die Zahl der
  Verästelungen. Der Blitz liegt hinter der auslösenden Wolke. Der
  Lichtschein liegt direkt davor und folgt ihrer Form und Bewegung.
  Helligkeit und Streuung variieren mit der Dicke und Textur der
  Wolke. Eine visuelle Referenz ist die
  [Beschreibung der Wolkenblitze durch NOAA](https://www.nssl.noaa.gov/education/svrwx101/lightning/types/).
  Zwischen zwei Entladungen liegen 5,3 bis 10 aktive Sekunden. Bei
  reduzierter Bewegung bleiben die Blitze auch nach manuellem Fortsetzen
  aus. Es gibt keine Folge heller Vollbilder. Orientierung bietet der
  [W3C-Hinweis zu Lichtblitzen](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html).
  Bei 34 % der Entladungen sucht der Blitz eine sichtbare Ente im
  passenden Bereich. Ein Treffer erhöht die Geschwindigkeit für den Rest
  dieses Flugs einmalig auf das 1,65-Fache.

### An der Scheibe

Die Ente fliegt in rund 2,6 Sekunden aus dem Schwarm auf die Scheibe zu.
Beim Aufprall drückt sich der geschlossene Schnabel einseitig nach oben.
Die Ente kneift die Augen zu und öffnet beim Abrutschen nur eines wieder.
Erst wenn sie vollständig unter dem Bildschirmrand verschwunden ist,
verblassen die Wischspuren auf dem Glas. Die Szene dauert insgesamt
etwa neun aktive Sekunden.
Der Entenregen läuft weiter und lässt sich wie gewohnt bedienen.
Der Aufprall schaltet ein Eventfoto frei. Er zählt nicht als Entenfund.

Erst beim Start lädt die Seite `glass-event.js`. Das Modul zeichnet die
Ente und ihre Spuren als Vektorgrafik, ohne weitere Dateien zu laden.
Die zusätzliche Zeichenfläche beschränkt sich auf die Flugbahn und ist
auf rund 1,4 Millionen Pixel begrenzt. Nur diese Fläche nutzt den Hinweis
`willReadFrequently`. In Chrome vermied das beim ersten Aufprall lange
Bildpausen. Der übrige Schwarm behält seinen gewählten Renderer.

Die Szene pausiert mit dem Regen. Escape bei geschlossenen Menüs,
das Abschalten der Super-Events oder ein Wechsel zu reduzierter Bewegung
beenden sie sofort.

### Weihnachten

Weihnachten kann das ganze Jahr über als zufälliges Super-Event erscheinen.
Die Schneeflocken und die Bilder für den Weihnachtsregen laden erst bei
Bedarf. Der Sturm dauert 45 aktive Sekunden. Der Schneefall nimmt 7 Sekunden
lang zu, hält 30 Sekunden seine volle Stärke und klingt in 8 Sekunden ab.
Böen treiben die Flocken in verschiedenen Tiefen durchs Bild.
Natur, Pur und Comic haben jeweils eigene
Kristalle. Beim Pausieren, im Sammelbuch, im Suchspiel und in ausgeblendeten
Tabs bleibt auch der Schnee stehen. Escape oder das Abschalten der
Super-Events beendet neue Weihnachtsbesuche und lässt den Schnee ausklingen.

Die drei Seltenheiten bestimmen, wie ein Weihnachtsmotiv ins Bild kommt.

| Seltenheit | Bisherige Motive | Ablauf pro Weihnachtsevent |
| --- | --- | --- |
| Ungewöhnlich | Weihnachtsmütze, Zuckerstange, Weihnachtspulli | Von Sekunde 2 bis 7 steigt der Anteil der Weihnachtsmotive bei neuen Flügen auf 100 %. Von Sekunde 37 bis 43 sinkt er auf null. Pro Durchlauf gibt es bis zu acht verschiedene Motive. |
| Selten | Winterkleidung, Schneemann | Drei einzelne Besuche nach 9, 20 und 31 Sekunden. Erst wenn alle Motive einmal gezogen wurden, beginnt die Auswahl von vorn. |
| Sehr selten | Eiswürfel | Eine einzige Auslosung mit einer Chance von 1 zu 3. Bei Erfolg kommt genau eine Ente zwischen Sekunde 13 und 27. Weitere Motive dieser Stufe teilen sich die Chance. |

Der Schalter **Besondere Enten** gilt weiterhin für den normalen Regen.
Größe, Anzahl, Tempo und Zurücksetzen lösen keine neue Weihnachtsziehung
aus. Jede Ente behält ihr Motiv bis zum Ende ihres Falls, auch wenn
der Sturm vorher beginnt oder endet. Im Testmenü kann man den Eiswürfel
auch einzeln aufrufen. Testenten zählen selbst nach dem Ende der
Vorschau nicht im Sammelbuch.

Für den Eiswürfel dient eine Ansicht leicht von oben mit zwei sichtbaren
Seitenflächen und einer vorderen senkrechten Kante als Vorlage. Wichtig
sind echte halbtransparente Pixel in den freien Eisflächen. Die Ente selbst
bleibt deckend. Die vier WebP-Größen übernehmen den Alphakanal des PNG.
Für `xmas_ice_duck` begrenzen beide Renderer den Glow auf den Rand.
Dadurch kann man auch nachts noch andere Enten hinter dem Eis erkennen.
Der Entenkörper ist in der Vorlage 651 statt 872 Pixel breit. Der Würfel
wird deshalb mit dem Faktor 1,34 gezeichnet. Bei extremen Größen hat die
kurze Bildschirmseite Vorrang. Im Sammelbuch verbirgt eine geschlossene
Silhouette das Innere des Würfels bis zum ersten Fund.

Für die erste Auswahl wurden `christmas_duck.png`, `candy_cane_beak_duck.png`,
`christmas_sweater_duck_v3.png`, `winter_duck.png` und
`snowman_carrot_duck_v3.png` sowie eine neue Eiszeichnung verwendet.
Die eigenständigen Vorlagen der Website heißen `xmas_*_duck.png`.
Die alten Entwürfe müssen für die Website nicht mitgeliefert werden.

### Sturzflug

Mit [der lokalen Vorschau](http://127.0.0.1:8173/?event=fall) und **Sturzflug
starten** lässt sich der Flug gezielt wiederholen. Die Vorschau pausiert die
beiden Uhren und zählt keine Funde. Ein Klick, ein Tipp oder Escape beendet
den Flug. Mit aktivierter Einstellung für reduzierte Bewegung bleibt der
Sturzflug von der zufälligen Auswahl ausgeschlossen.

Der Mauszeiger folgt einer fallenden Ente. Erst beim simulierten Klick
pausiert der Regen. Der Flug dauert mit Einstieg und Rückkehr etwa 13,2
Sekunden. Zwischen den Wolken werden Hügel und ein Fluss sichtbar.
Mit **Windspuren** lassen sich auch die Geschwindigkeitslinien im Flug
abschalten. Im Teich treiben vier Enten um die freie Landestelle. Vor der
Rückkehr bleibt das Bild eine Sekunde lang dunkel. Bei einem
Tabwechsel bricht der Flug ab. Pause und Einstellungen bleiben erhalten.

Die drei Flugmodule und die Rückenansicht mit angehobenen Flügeln
(`images/ducks/web/back_version/duck_back_wings_up.webp`, 384 × 384)
werden erst bei Bedarf geladen. Das Brillen-Event behält seine eigene
Rückenansicht. Die Ente mit angehobenen Flügeln ist im Regen als
**Ente von hinten** (ungewöhnlich, Sammel-ID `ruecken`) zu finden.
Die Enten im Sturzflug selbst bringen keine Funde.
Die Enten im Teich teilen sich eine verkleinerte Kopie
der normalen Ente mit einer Wasserfärbung an den Füßen. Die Landschaft
wird einmal pro Flug gezeichnet, nur die Perspektive ändert sich laufend.

## Sammelbuch

Zu Beginn regnet es nur klassische Enten. Eine davon antippen oder nach
dem Ziehen loslassen. Damit öffnen sich das Sammelbuch und die zufälligen
Begegnungen. Die klassische Ente ist automatisch der erste Standard.
Jedes Motiv wird einmal freigeschaltet und bleibt danach im Buch farbig.
Alte Funde bleiben auch dann erhalten, wenn zuerst eine besondere Ente
gesammelt wurde. In diesem Fall fehlt noch der Klick auf die klassische Ente.
Nach dem Loslassen fällt die Ente vor den Wolken und dem übrigen Schwarm
weiter. Sie bleibt mindestens 1,75-mal so groß wie der eingestellte
Größenwert, auch bei ausgeschalteter Perspektive oder einer einzelnen Ente.
Sie lässt sich beliebig oft wieder greifen. Bei mehreren angehobenen
Enten liegt die zuletzt losgelassene vorne. Alle anderen behalten ihre Größe
und ihre Tiefe. Erst mit dem nächsten Fall gilt wieder die normale Tiefe.
Im Suchspiel gibt es keine Sammelfunde. Über das Buchsymbol in der unteren
Leiste lassen sich die Motive ansehen. Die Farbe der Nummer entspricht
der Seltenheit. Der Rahmen markiert die Auswahl. Die Pfeiltasten wechseln die Seite,
Escape schließt das Buch. Währenddessen pausiert der Regen. Ein neuer Fund
erscheint zuerst groß und fliegt anschließend zum Buch.

Oben rechts öffnet der Kapitelname das Inhaltsverzeichnis mit **Enten**,
**Weihnachten**, **Events** und **Eigene Motive**. Neue Varianten ohne
Sonderkollektion stehen automatisch unter **Enten**. Die Suche findet
bekannte Namen und gedruckte Nummern wie `#003`. Noch unbekannte Namen
bleiben dabei verborgen. Das Verzeichnis lädt keine Bilder. Kleine Sammlungen zeigen die Seitenzahl
im jeweiligen Kapitel. Bei mehr als sechs Buchseiten führt die Eingabe
direkt zur gewünschten Seite im gesamten Buch. Beim Umblättern dreht sich
ein durchgehendes Blatt mit Vorder- und Rückseite um die Bindung.
Bei schnellem Blättern laden
die Bilder der Zielseite erst nach einer kurzen Pause. Mit reduzierter
Bewegung entfallen Flug und Drehung.

Im Kapitel **Events** stehen zunächst nur Fragezeichen anstelle der Bilder.
Sobald ein Event im normalen Regen zu sehen ist, wird einmalig sein Foto
freigeschaltet. Antippen des großen Abzugs öffnet das Foto in voller Größe.
Ein Klick auf die Ente ist für das Foto nicht nötig. Lokale Vorschauen,
versteckte Testauslösungen und gescheiterte Downloads ergeben keine Fotos.
Für die Zeit vor Einführung dieser Funktion gibt es keine Ereignishistorie.

Pro Motiv genügt die Markierung `cozysite.events.<id>` im lokalen Speicher.
Es gibt keine Aufnahmen der Nutzerbildschirme. Die vorbereiteten Fotos aus
`images/events/` werden nur für entdeckte Motive beim Öffnen der jeweiligen
Albumseite geladen. Ein neues Event braucht eine stabile ID in
`EVENT_WEIGHTS`, die Übersetzung `moment-<id>` in `i18n.js`, ein Foto
`images/events/<id>.webp` (800 × 640) und den Aufruf
`duckAlbum.rememberEvent(id)` beim ersten sichtbaren Szenenmoment.

Die drei Leuchtstufen teilen sich einen Eintrag. Das große Schild zählt zur
Schildente. Die drei Zahlenenten erscheinen im Brillen-Event. Der Browser
speichert den ersten Fund als `1` unter `cozysite.ducks.<id>` im
`localStorage` dieser Website. Vorhandene positive Zähler gelten als Fund
und werden weder erhöht noch überschrieben. Die ID beim Umbenennen,
Umsortieren oder Ändern der Seltenheit beibehalten. Einstellungen zurücksetzen lässt die Funde
unberührt. Andere Browser, Geräte und Domains haben eigene Sammlungen.
Wer die Website-Daten löscht, löscht auch den Sammelstand. Bei blockiertem
Speicher bleiben neue Funde bis zum Neuladen erhalten.

### Standardente und besondere Enten

**Als Standard** wählt ein entdecktes oder eigenes Motiv für den normalen
Regen. Ein gelbes Lesezeichen kennzeichnet die Auswahl. Der Standard
erscheint auch bei ausgeschalteten besonderen Enten und wird in der
Sonderauswahl übersprungen. Die klassische Ente bleibt immer wählbar.

**Als besondere Ente** schaltet einen Gast für den normalen Regen ein
oder aus. Bei den regulären Sonderenten geht das auch vor dem ersten Fund.
**Besondere Enten** pausiert alle Gäste. **Alle wieder einblenden** setzt
die Ausnahmen für reguläre Sonderenten zurück und aktiviert den Schalter.
Ihre IDs stehen unter `cozysite.hiddenDucks`, der gewählte Standard unter
`cozysite.rainDefault`.

Wer die klassische Ente, freigeschaltete Eventmotive oder eigene Bilder
als besondere Enten aktiviert, erhält bei jeder Sonderziehung zusätzlich
einen zufälligen Gast aus dieser Liste (`cozysite.companionDucks`).
Die Chancen der regulären Sonderenten bleiben gleich. Eventfotos sind
reine Erinnerungen.

### Eigene PNGs im Browser

Das Bildsymbol mit Plus im Sammelbuch öffnet die Auswahl für ein statisches
PNG (maximal 12 MiB und 4096 × 4096 Pixel). Die Vorschau zeigt das
zugeschnittene Bild. Namen prüfen und **Hinzufügen** wählen. Das Bild ist
sofort als Standard oder als besonderer Gast verfügbar. Das Sammelbuch
zählt es nicht als Fund. Es erscheint auch nicht im Suchspiel.

`personal-ducks.js` speichert in `IndexedDB` unter `cozysite.personal` nur
den Namen, eine zufällige ID, den Zeitpunkt und vier verkleinerte Fassungen
mit 96, 128, 256 und 512 Pixeln. Das Original bleibt bei der Person, die es
ausgewählt hat. Es gibt keinen Upload zum Server. Ein anderes Browserprofil
oder eine andere Adresse hat einen eigenen Speicher. Beim Entfernen des
aktiven Motivs wird die klassische Ente wieder zum Standard.

### Eine Ente aus einem einzigen Bild erstellen

[Motivbuch mit 20 Vorlagen](tools/motive.html) im Projekt per Doppelklick
öffnen. Dort lassen sich die Originalente speichern, die Beschreibungen
einzeln kopieren und neue PNGs auf hellem und dunklem Himmel prüfen.
Die folgenden Werkstattschritte dienen dem offiziellen Katalog.

[Entenwerkstatt öffnen](http://127.0.0.1:8173/tools/studio.html) oder die
exportierte `CozySite-Entenwerkstatt.html` im Browser öffnen. Alles läuft
lokal. Für die spätere Bearbeitung das Original und das Paket aufheben.

1. Wer erst eine Idee hat, kann unter **Noch kein Bild?** die unveränderte
   Originalente herunterladen. Die gewünschte Änderung eintragen und die
   Bildbeschreibung zusammen mit der Vorlage an Codex schicken. Die Werkstatt
   selbst sendet keine Bilder oder Eingaben an einen Bilddienst.
2. Ein transparentes PNG ohne Leuchtrand wählen, hineinziehen oder einfügen.
   Ideal sind etwa 950 Pixel oder mehr für das Motiv. Bis 4096 × 4096 Pixel
   und 48 MiB sind möglich. Eine bestehende Freistellung reicht, dafür
   wird keine Photoshop-Datei benötigt. Das [Original](images/ducks/non_glowing_version/duck.png)
   zeigt die gewünschte Größe von Augen, Schnabel und Füßen.
3. **Beispiel laden** zeigt den Ablauf an der Brotente. Bei eigenen Bildern
   passt die Werkstatt den Rand an und erhält das Seitenverhältnis. Bei
   angeschnittenen Flügeln oder Füßen die Quelle korrigieren.
4. Unter **Im Regen** bleibt dein Motiv in der Mitte, umgeben von
   unterschiedlich großen Originalenten vor und hinter den Wolken.
   So kannst du beurteilen, welche Details bei der normalen Größe von
   82 Pixeln erkennbar bleiben. **Großansicht** führt zurück zur
   Einzelansicht. Die Leuchtfarbe gilt nur für die Vorschau. Auf der
   Website wählen die Besucher ihre Leuchtfarbe selbst.
5. Augen in Zeitlupe ausprobieren. Es gibt einfaches Blinzeln,
   Doppelblinzeln und abwechselndes Zwinkern. Die Erkennung sucht zwei runde,
   dunkle Augen mit Lichtpunkt auf hellem Gefieder. Unter **Augen anpassen**
   lassen sich Position und Größe korrigieren. Bei einer Brille, abweichender
   Fellfarbe oder geschlossenen Augen die Vorschau prüfen und das Blinzeln
   bei Bedarf deaktivieren. Die vorhandenen Masken passen zu den weißen Enten.
6. Namen, Seltenheit und bei Bedarf Übersetzungen sowie Kennungen eintragen.
   **Entenpaket speichern** speichert das normierte PNG mit den Einstellungen
   als `.cozyduck`. Es kann wieder geöffnet und mit Codex ins Projekt
   übernommen werden. Das Speichern allein verändert die Website nicht.

### Ein Paket oder PNG ins Projekt übernehmen

Das lokale Importwerkzeug benötigt Node.js und `sharp`. Im Projekt genügt
bei Bedarf `npm install --no-save --no-package-lock sharp`. Zuerst die
Vorschau der zu schreibenden Dateien und die Sammel-ID prüfen.

```sh
node tools/ducks.cjs add "meine-ente.cozyduck"
node tools/ducks.cjs add "meine-ente.cozyduck" --write
node tools/check-catalog.cjs
```

Mehrere fertige Pakete lassen sich gemeinsam vorab prüfen und in derselben
Reihenfolge übernehmen. Dabei gelten die Angaben in den einzelnen Paketen.
Bei doppelten Sammel-IDs, Bildnamen, belegten Dateien oder defekten Bildern
wird der Stapel nicht in den Katalog aufgenommen.

```sh
node tools/ducks.cjs add "sonne.cozyduck" "mond.cozyduck"
node tools/ducks.cjs add "sonne.cozyduck" "mond.cozyduck" --write
node tools/check-catalog.cjs
```

Alternativ kann Codex direkt ein PNG übernehmen. Der folgende Aufruf ist
zunächst eine Vorschau. `--write` führt den Import aus.

```sh
node tools/ducks.cjs add "mond.png" --de "Mondente" --en "Moon duck" --fr "Canard lunaire" --es "Pato lunar" --id mond --family mond_duck --rarity rare --blink 5
```

Für die Weihnachtskollektion in der Werkstatt **Weihnachten** auswählen
oder beim Import eines einzelnen PNG oder Pakets `--collection christmas`
ergänzen. Der Katalog steuert Buch, Testmenü und Event gemeinsam. Die
Sammel-ID bleibt auch bei späteren Änderungen am Bild oder der Seltenheit
gleich. Als Beispiel eignet sich die folgende Vorschau für eine weitere
ungewöhnliche Ente.

```sh
node tools/ducks.cjs add "rentier.png" --collection christmas --rarity uncommon --id xmas-rentier --family xmas_rentier_duck --de "Rentierente" --en "Reindeer duck" --fr "Canard renne" --es "Pato reno"
```

- Der Import legt das PNG unter `images/ducks/non_glowing_version/` und
  die vier WebPs unter `images/ducks/web/{96,128,256,512}/` an. Der
  Katalogeintrag und die Versionskennung für `catalog.js` folgen automatisch.
  Kein Leuchtbild und keine zweite Bildserie für die Augen erforderlich.
- Manche PNGs haben selbst im Körper fast überall Alphawerte von 251 bis
  254. Wenn mehr als ein Viertel der verkleinerten Bildfläche in diesem
  Bereich liegt, setzt der WebP-Export diese Pixel auf 255. So kann der
  Renderer verdeckte Enten überspringen. Niedrigere Alphawerte und die
  PNG-Vorlage bleiben erhalten. Dieselbe Regel gilt für Bildbögen.
- Der Import ergänzt automatisch einen **Bildbogen** für jeweils 16
  Sondermotive in Katalogreihenfolge. Beim 32. Motiv muss er nur die
  Vorlagen 17 bis 32 lesen. Er verkleinert die PNGs vor dem Zusammenfügen
  und kodiert jeden neuen Bogen einmal. Der Bogen und die neuen Motive
  werden gemeinsam in den Katalog aufgenommen. Die Vorschau kündigt
  vollständige Gruppen an, schreibt aber keine Dateien.
- Neue Bögen landen mit einem inhaltsabhängigen Dateinamen unter
  `images/ducks/web/sheets/`. Der erzeugte `DUCK_SHEETS`-Abschnitt in
  `catalog.js` enthält die Reihenfolge. `node tools/check-catalog.cjs`
  prüft Reihenfolge und Dateiinhalt. Bei manuellen Änderungen der
  Reihenfolge oder fehlenden Bögen genügt
  `node tools/ducks.cjs build --sheets-only`. Der Befehl überprüft
  alle Gruppen und lässt einzelne WebPs unberührt. Nicht mehr genutzte
  Bögen werden aufgelistet und bleiben für ältere Seiten im Cache
  verfügbar. Die ersten 16 der aktuell 27 Sondermotive teilen sich einen
  Bildbogen. Die übrigen elf lädt der Browser bei Bedarf einzeln.
- Beim PNG-Import übernimmt `--still` ein Motiv ohne automatische Augen.
  `--original` erhält die ursprünglichen Ränder innerhalb des Quadrats.
  `--blink` gibt den mittleren Abstand in Sekunden von 2 bis 15 vor.
  Mit `--blink-style wink` zwinkert die Ente, mit `--blink-style double`
  blinzelt sie zweimal. Ohne Angabe bleibt es bei einfachem Blinzeln.
  Für neue Motive gilt in der Werkstatt derselbe Standard von acht
  Sekunden wie im Regen. Pakete mit eigenem Abstand behalten ihn.
  Pakete ohne Angabe übernehmen beim Abspielen den Standard.
- **Veröffentlichte Sammel-IDs dauerhaft beibehalten.** Dateiname, Namen,
  Reihenfolge und Seltenheit können in [catalog.js](catalog.js) geändert
  werden. Der Import überschreibt keine vorhandenen Motive. Für eine neue
  Fassung desselben Motivs das Master-PNG ersetzen, die Augenpositionen
  kontrollieren und `node tools/ducks.cjs build` ausführen. Die App-Version
  sowie die Versionsangaben in `index.html` für die Veröffentlichung erhöhen.
- `uncommon`, `rare` und `epic` sind die verfügbaren Stufen. Die Anteile in
  `RARITY_SHARES` müssen zusammen 1 ergeben. Weitere Motive teilen sich den
  Anteil ihrer Stufe. `common` und `event` bleiben reserviert.
  `node tools/check-catalog.cjs --times` simuliert die Verteilung.
- Die alte [Glow-Vorschau](http://127.0.0.1:8173/tools/glow.html) bleibt
  für den Vergleich mit früheren Photoshop-Dateien und den separaten
  ZIP-Export erhalten. `tools/convert-ducks.cjs` ist nur für diese alten
  Vollbilder gedacht. Das Wächter-Event verwendet sein vorhandenes Bild.

#### Früherer Formatvergleich der sieben Motive mit eigenen Leuchtdateien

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

## Suchspiel

- Vor dem Start zwischen Leicht, Normal und Schwer wählen. Voreingestellt
  sind Leicht und 45 Sekunden. Jeder Treffer bringt 100 Punkte.
- Bei 30, 45 oder 60 Sekunden Startzeit bringt ein Treffer 3 Sekunden
  bis zu einem Maximum von 60 Sekunden. Eine falsche Ente kostet 5 Sekunden.
- Mit 10 Sekunden Startzeit gelten die [kurzen Zeitregeln des DS-Vorbilds](https://www.mariowiki.com/Wanted%21).
  Ein Treffer bringt 5 Sekunden bis zu einem Maximum von 50 Sekunden.
  Eine falsche Ente kostet 10 Sekunden. Auf Leicht stehen die Enten
  in den ersten beiden Runden still. In den längeren Spielen startet
  der Schwarm sofort in Bewegung.
- Die abgebildete Ente antippen oder mit den Pfeiltasten auswählen und
  mit der Eingabetaste bestätigen. Auf den durchlaufenden Bahnen erscheinen
  Enten am gegenüberliegenden Rand wieder. Bei geteilten Enten lassen
  sich beide Teile antippen.
  Die Zielente hat beim Antippen Vorrang, auch wenn andere Enten sie
  vollständig verdecken. Eine Bewegungstoleranz von 100 ms berücksichtigt
  Stellen, an denen die Zielente gerade noch war. Ein Tipp auf eine freie
  Stelle bleibt ohne Zeitabzug.
  Der Stern zeigt den Punktestand und das nächste Ziel in 500er-Schritten.
  Die Rekorde gelten jeweils für eine Kombination aus Schwierigkeit und Zeit.
- Auf Leicht startet die Suche mit zwei Motiven. Mehr Enten, Überlappungen
  und später auch senkrechte und sich kreuzende Bahnen erhöhen die
  Schwierigkeit. Der Schwarm wächst bis zu einer Grenze, die zur Größe des
  Spielfelds passt. Das Tempo bleibt bei gleicher Spielfeldgröße konstant.
  Normal und Schwer starten zwei bzw. fünf Stufen später.
- Auch diagonale Bahnen behalten ihre Richtung beim Randwechsel.
  Ab Runde 9 auf Leicht, Runde 7 auf Normal und Runde 4 auf Schwer
  fliegt etwa jede zehnte Ente diagonal. Der Anteil wächst pro Runde um
  fünf Prozentpunkte bis auf die Hälfte. Zu den ersten 45°-Bahnen kommen
  nach vier weiteren Runden auch 30° und 60° hinzu. Selbst an den Ecken
  zählen alle sichtbaren Teile einer Ente als derselbe Treffer.
- Die Liste `groups` in `game.js` legt fest, welche Motive überhaupt im
  Spiel auftauchen dürfen. Pro Runde kommt höchstens ein Motiv aus jeder
  Gruppe vor. So treten z. B. die beiden Getränke nie gegeneinander an.
  Seltene Enten wie die mit dem Shaker oder der Limo müssen schon im
  Sammelbuch entdeckt sein. Neue Varianten bleiben standardmäßig draußen.
  Das Spiel selbst schreibt keine Funde ins Buch.
- Das Spielfeld übernimmt Tageszeit und Farbverlauf des Himmels.
  Beim Verlassen des Tabs pausiert die Runde. Escape beendet das Spiel.

## Darstellung bei großen Schwärmen

[Normale Website](http://127.0.0.1:8173/) ·
[Nacht mit Browser-Glow](http://127.0.0.1:8173/?glow=browser) ·
[Vergleich mit den alten Leuchtbildern](http://127.0.0.1:8173/?glow=file) ·
[Schwarmtest ohne Sammelfunde](http://127.0.0.1:8173/tools/flock.html)

Der normale Regen verwendet jetzt den Browser-Glow. Das Vergleichsbild aus
der Datei gilt für die sieben ursprünglichen Motive bei Gold. Eigene Farben
verwenden immer den Browser-Glow. Ein Farbwechsel verändert die Größe und die
Trefferfläche des Körpers nicht. Das Wächter-Event behält sein eigenes Bild.

### Was bei einer neuen Ente passiert

1. Die Startseite kennt die Namen und die Augenpositionen aus `catalog.js`.
   Sie lädt das Motiv erst für eine tatsächlich benötigte Ansicht. Die
   normale Startente bekommt direkt eine 256er-Datei mit 11.918 Bytes.
   Vorschaubilder im Buch, Spiel und Werkstatt haben eigene Ladewege.
2. `duck-art.js` fasst Anfragen für dasselbe Motiv zusammen. Vier Bilder
   können gleichzeitig laden. Entscheidend für die Auflösung sind die Zahl
   verschiedener sichtbarer Körper und die größte Darstellung des jeweiligen
   Körpers. Bis 16 Motive ist die Obergrenze 512 Pixel, bis 64 sind es 256,
   ab 65 sind es 128. Ab 256 Motiven bleibt die Vorschau bei 96 Pixeln,
   bis weniger als 160 übrig sind. Dadurch wechseln die Dateien nahe der
   Grenze seltener. Die normale Ente bekommt mindestens 256 Pixel.
3. Das große Schild, die gehaltene Ente und die letzten beiden nach vorn
   geholten Favoriten bekommen Vorrang. Während eine schärfere Datei lädt,
   bleibt das vorhandene Bild sichtbar. Bleibt ein Download aus, kann die
   Seite beim ersten Laden auf das PNG zurückgreifen. Die Zeit einer neu
   eintreffenden Sonderente beginnt erst, wenn sie zu sehen ist.
4. Eine kleine, zeitweise aus dem Bild gewehte Ente darf ihr Motiv behalten.
   Normalerweise verfällt eine ungenutzte Quelle nach etwa 20 Sekunden, bei
   hohem Speicherbedarf früher. Wird ein sehr großer Schwarm zurückgesetzt
   oder stark verkleinert, werden seine übrigen Bildquellen auch im
   pausierten Zustand beim nächsten Zeichnen freigegeben.
5. Für viele gleichzeitig fehlende 96er-Bilder prüft der Lader die
   Bildbögen. Braucht er mindestens zwölf der 16 Motive, genügt eine
   Anfrage. Für jedes benötigte Motiv entsteht ein eigener Ausschnitt aus
   dem einmal dekodierten Bogen. Einzelne Besucher, die Sammlung und
   vergrößerte Enten verwenden die Einzeldateien. Bei falschen Maßen,
   Fehlern oder fehlender [Unterstützung für Bildausschnitte](https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap#creating_sprites_from_a_sprite_sheet)
   werden ebenfalls Einzelbilder geladen. Bei einem Fehler bleiben bereits
   gelungene Ausschnitte erhalten. Ein defekter Bogen wird in derselben
   Sitzung nicht erneut angefragt.

Ein Katalog mit 1.000 Einträgen ist der günstige Fall, solange nur wenige
Motive gebraucht werden. Für 1.000 tatsächlich gleichzeitig benötigte Motive
ergeben sich bei vier Bytes pro Pixel rechnerisch 3,36 GiB für 950er-PNGs,
62,5 MiB für 128er- und 35,16 MiB für 96er-Bilder. Die Dateigröße auf dem
Server und der Speicherbedarf nach dem Dekodieren sind zwei unterschiedliche
Größen. Die 32 MiB im Bildlader sind ein Richtwert. Gerade verwendete
Quellen dürfen darüber liegen, um wiederholtes Laden zu vermeiden.

### Zeichnen, Licht und Bewegung

- **Ab 200 Enten** kann WebGL 2 den Schwarm, die Augen, die Sterne und
  die Wolkenteile gemeinsam zeichnen. Bis die Grafikkarte bereit ist, bleibt
  das bisherige Bild stehen. Unter 150 Enten werden die reservierten
  Texturen freigegeben. Bei fehlender Unterstützung, einem Fehler beim
  Einrichten oder Verlust des Grafikkontexts übernimmt Canvas 2D.
- **WebGL 2** hält den Körper einmal vor. Der Leuchtrand entsteht beim
  Zeichnen aus Stärke und Farbe. Die Farbwahl ändert nur drei Zahlen für
  den gesamten Schwarm. Der Speicher wächst in Gruppen mit 8 × 512,
  24 × 256 und bis zu viermal 256 × 96 Pixeln Kantenlänge. Die zugehörigen
  Texturen mit ihren Verkleinerungsstufen belegen rechnerisch 10,7 bis
  66,7 MiB für bis zu 1.056 verschiedene Bilder. Beim vorigen Stand waren
  es 21,3 bis 90,7 MiB. Nach 180 Bildern mit weniger Bedarf werden leere
  Gruppen abgebaut. Die Reihenfolge vor und hinter den Wolken bleibt erhalten.
- **Canvas 2D** hält eine wiederverwendbare Lichtmaske je Größe und
  Stärke und zeichnet eine Kopie je benötigter Kombination aus Motiv,
  Größe und Tiefe. 32 MiB sind der Zielwert für diese Kopien. Auf langsameren
  Geräten kann die interne Auflösung des Regens schrittweise sinken und
  sich nach mehreren stabilen Sekunden wieder erholen. Die Bedienelemente
  und die Koordinaten zum Greifen bleiben unverändert.
- **Große Lichtränder** nutzen in der 2D-Vorschau eine Maske von höchstens
  512 Pixeln. Der Körper behält seine eigenen Bilddaten. Bei beiden
  Lichtstärken und allen sieben Größenstufen zusammen sinkt der Platz für
  die Masken rechnerisch von 22,19 auf 2,66 MiB. Im Vergleich bei 1.024 und
  1.229 Pixeln blieben alle vollständig deckenden Körperpixel unverändert.
  Die Transparenz wich in Chrome um höchstens eine von 255 Stufen ab.
  Der separate ZIP-Export berechnet den Lichtverlauf in voller Auflösung.
- **Bei langsamer Softwaredarstellung** stehen weitere Reserven zur Verfügung.
  Bei gedrosselter Auflösung können weiche Windspuren auf derselben
  Fläche wie die Enten laufen. Das spart zwei zusätzliche, hochaufgelöste
  Zeichenflächen bei der Standardmenge Wind. Dauert ein Bild bei halber
  Auflösung im Mittel noch über 30 ms, nutzt die Seite zusätzlich maximal
  20 MiB für vorgedrehte Kopien. Die runden Lichtränder
  brauchen weniger Platz als ein gedrehtes Quadrat. Die Kopien werden auf
  ganze Bildpunkte gesetzt und erst bei einer sichtbaren Winkeländerung
  erneuert. Die vorbereitete Drehung greift leicht in Bewegungsrichtung
  vor. Die Winkelabweichung bleibt am Rand unter einem halben internen
  Bildpunkt, auch bei der Richtungsumkehr. Gegriffene und nach vorn
  geholte Enten bleiben stufenlos beweglich.
- **Verdeckte Enten** bewegen sich weiter. Bei großer Überdeckung prüft
  die Seite, welche Flächen vordere Körper vollständig verdecken. Nur
  sicher undurchsichtige Kerne zählen. Eine 128 × 128 Bit große
  Trefferfläche braucht 2 KiB. Das Suchspiel benutzt vier bis sechs
  genauere Trefferflächen mit zusammen 32 bis 48 KiB.
- **Blinzeln** verwendet fünf kleine Bilder für alle Augen gemeinsam.
  Ein normales Blinzeln dauert 190 ms. Bei weniger als sechs Bildpunkten
  Augendurchmesser entfällt es. Für die Zeitlupe berechnet nur die
  Werkstatt zusätzliche Zwischenbilder. Die kleine Ente bei Unterstützen
  hat einen separaten SVG-Flügel, der sich beim Winken um seinen Ansatz
  dreht. Beide Augen bleiben offen. Für ein winkendes
  Motiv im Regen wäre ein Körper ohne den Flügel, ein freigestellter
  Flügel und sein Drehpunkt nötig. Das Paketformat enthält derzeit die
  Augenbewegungen. [web.dev zu Bewegungen ohne Layoutänderung](https://web.dev/articles/animations-guide)
  erläutert die Wahl von Transformationen und Deckkraft.

Die genannten Speichergrößen beschreiben einzelne Bildpuffer. Dazu kommen
u. a. die Zeichenfläche, die Browseroberfläche und der Grafiktreiber.
Es gibt keinen portablen Messwert für den gesamten Grafikspeicher einer
einzelnen Website. Die Aufteilung und das Bündeln der Zeichenaufrufe
orientieren sich an [MDN zu WebGL](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices).
Der Start nutzt, falls vorhanden,
[paralleles Kompilieren](https://developer.mozilla.org/en-US/docs/Web/API/KHR_parallel_shader_compile).
Kleine Bildquellen werden mit vorbereiteten Farbwerten direkt übertragen.
Für ImageBitmap gilt dabei die
[WebGL-Regel für vormultiplizierte Farbwerte](https://registry.khronos.org/webgl/specs/latest/1.0/#PIXEL_STORAGE_PARAMETERS).
Das Freigeben erfolgt mit [ImageBitmap.close](https://developer.mozilla.org/en-US/docs/Web/API/ImageBitmap/close).
Auf dem 2D-Weg folgt die Wiederverwendung den
[Canvas-Empfehlungen von MDN](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas).

### Lokaler Vergleich mit 1.000 Enten

Gemessen in Chrome 159 unter Windows bei 1366 × 768 und Pixeldichte 1.
Die Werte sind lokale Stichproben auf einem PC mit GeForce RTX 3070.
Der erste Test zeichnet dieselbe Szene mit bereits vorbereiteten Motiven.
Er liest zur Zeitmessung ein einzelnes Pixel synchron aus. Das passiert nur
im Prüfwerkzeug. Zwei Durchläufe mit vertauschter Reihenfolge ergaben
folgende Werte für das erste Bild mit Browser-Glow.

| Verschiedene Motive | Vorher (`0dac1ba`) | Neuer Grafikcode |
| ---: | ---: | ---: |
| 300 | 111,5–114,2 ms | 85,4–97,1 ms |
| 1.000 | 255,2–291,5 ms | 197,4–217,9 ms |

Bei 1.000 Motiven dauerten die folgenden Bilder mit Blinzeln im Median
0,8–0,9 ms. Nach drei Aufwärmbildern wurden 61 Bilder ausgewertet. Für
den Schwarm genügte in jedem davon ein Zeichenaufruf ohne erneute
Übertragung der Motive. Der lokale Schwarmtest kann die Vorbereitung
auf kurze Abschnitte verteilen. In einem Lauf waren es 27 Abschnitte mit
maximal 7,3 ms und insgesamt 309 ms Vorbereitung, danach 47,7 ms für das
erste Bild. Das reduziert das Blockieren der Bedienung und kostet insgesamt
etwas Zeit. Siehe dazu [web.dev zu langen Aufgaben](https://web.dev/articles/optimize-long-tasks).

Der zweite Test erzeugt für 300 oder 1.000 Varianten der Standardente
jeweils ein anderes farbiges Muster. Er lädt die Bilder über den echten
Bildlader. Die Muster lassen sich aus den Bildpunkten wieder auslesen.
So prüft der Test die Zuordnung jedes einzelnen Motivs. Damit beim
erneuten Fallen alle Motive vertreten bleiben, behält jeder Platz im
Test dasselbe Motiv. Die Seltenheitslogik der Website bleibt unverändert.

**Laden der Motive** · Für alle 1.000 gleichzeitig benötigten Motive
wurden im Test 62 Bildbögen und acht einzelne Bilder gebraucht.
Bei vier parallelen Ladevorgängen und einer künstlichen Verzögerung von
60 ms vor jeder lokalen Antwort ergab sich in einem Vergleich mit WebGL 2
folgendes Ergebnis. Die Zeit läuft ab dem Anfordern des großen Schwarms
bis zur letzten benötigten Bildquelle. Die übrige Website ist bereits offen.

| Test mit 1.000 Motiven | Bildanfragen | Dateigröße | Zeit |
| --- | ---: | ---: | ---: |
| Einzeldateien | 1.000 | 4,37 MB | 16,55 s |
| 62 Bögen plus 8 Einzelbilder | 70 | 2,98 MB | 1,48 s |

Die Testmotive haben sehr viele gemeinsame Bildteile. Andere Zeichnungen
können zu anderen Dateigrößen führen. Die Verzögerung simuliert einen
Anteil der Netzwerklaufzeit. Die verfügbare Bandbreite, Browsercache,
Mobilfunk und Serverlast sind hier nicht nachgebildet. Der erste
Versuch mit Bildbögen dauerte 4,21 s. Das einmalige Dekodieren vor dem
Ausschneiden verringerte die Arbeit wesentlich. Ein Test mit 300 Motiven
und einem absichtlich fehlenden Bogen erforderte 46 statt 30 Anfragen,
einschließlich der fehlgeschlagenen. Alle 300 Enten waren verfügbar.

**Laufender Regen** · Gemessen wurde die ganze Seite samt Nacht, Himmel,
Blinzeln, Bildbögen und Bedienelementen nach 5,6 Sekunden Aufwärmzeit
über vier Sekunden. Die folgenden Bereiche stammen aus zwei Durchläufen
je Kombination. P95 bezeichnet den Abstand, den 95 Prozent der
Animationsaufrufe nicht überschritten.

| Verschiedene Motive | WebGL 2 · Aufrufe/s | P95 | Ohne Grafikbeschleunigung · Aufrufe/s | P95 |
| ---: | ---: | ---: | ---: | ---: |
| 300 | 87,4 | 12,0–12,1 ms | 54,0–58,3 | 16,8–33,3 ms |
| 1.000 | 87,4–87,7 | 11,9–12,0 ms | 57,8–59,3 | 16,7–16,8 ms |

Die Softwaremessung nutzt die halbe interne Auflösung. Die Ergebnisse
schwanken mit der Systemlast. Es werden Browseraufrufe gezählt. Wie viele
Bilder tatsächlich auf dem Display erscheinen, wird dabei nicht gemessen.
Insbesondere beim ersten Laden gab es längere Abstände bis über 100 ms.
Der Farbwechsel löste keine neuen Bildanfragen oder Texturübertragungen aus.
Die Zeit vom Farbwechsel bis zum zweiten Animationsaufruf betrug mit
WebGL 2 rund 22–23 ms. Mit reiner Software waren es 126–140 ms. Nach der
Rückkehr zur pausierten Standardansicht blieb im Bildlader nur das Grundmotiv.
Mit `--repeat` wechselt die Seite viermal ohne Neuladen von 15 auf 1.000 Enten
und zurück. Bei jeweils vier Wechseln mit und ohne WebGL wurden
alle 1.000 Testbilder freigegeben. Nach dem Verkleinern blieben je nach Szene
16 bis 19 Zeichenkopien und keine gespeicherten Drehungen übrig. Der Test
zählt die vom Bildlader angeforderten Dateien und die im Browser beobachteten
Netzanfragen getrennt.

**Schwächere Geräte** · Bei 390 × 844 Pixeln, doppelter Pixeldichte und
vierfach gedrosseltem Hauptthread in Chrome auf demselben PC erreichte die
Website mit beschleunigter Grafik in einer Stichprobe 86,3 Aufrufe/s bei
400 Enten. Ohne Grafikbeschleunigung kamen zwei Durchläufe in umgekehrter
Reihenfolge mit zehn normalen Enten auf 36,4–45,3 und mit 400 Enten
aus sechs Motiven auf 19,8–20,2 Aufrufe/s. Dabei betrug die Auflösung des
Entenregens 0,75 bzw. 0,5 Pixel pro CSS-Pixel. Das ist eine bewusste
Extremsituation. Ein älteres Handy sollte separat geprüft werden.

### Bildqualität und erste Übertragung

- Der reguläre Start mit der neuen Farbauswahl rief im Test 22 Dateien ab.
  Vorher waren es 17. Die Summe der lokalen Dateigrößen sank von 700
  auf 611 kB. Mit lokal
  geschätzter gzip-Komprimierung der HTML-, CSS- und JS-Dateien und
  unveränderten übrigen Dateien waren es rund 510 statt jetzt 367 kB.
  Netzwerkprotokoll, Servereinstellungen und Browsercache sind dabei
  nicht berücksichtigt. Die Offline-Werkzeuge sind davon unabhängig.
- Die Datei für beide Wolkenfarben sank von 264.716 auf 147.826 Bytes.
  Beide Spalten teilen sich 52 Transparenzstufen, einschließlich ganz
  durchsichtig und ganz undurchsichtig. Die Klickgrenze für einen einzelnen
  Wolkenteil blieb im Pixelvergleich erhalten. An überlappenden Rändern
  kann sich die kombinierte Durchlässigkeit geringfügig unterscheiden.
  Die Wolkenschleier sanken von 51.548 auf 17.778 Bytes. Beim gemeinsamen
  Vergleich der vier Himmel bei Tag und Nacht am PC und bei Handybreite
  betrug der mittlere Farbunterschied jeweils weniger als 0,6 von 255.
- Bei den 14 vorhandenen Leuchtbildern betrug die größte mittlere
  Abweichung zum Browser-Glow 1,373 von 255 für die sichtbaren Farbanteile
  und 0,334 für die Transparenz. Die Trefferfläche zählt nur den Körper.
  Bei 360 Kombinationen von Größe, Drehung und Leuchtstufe wurde kein
  Lichtpixel abgeschnitten. Zwölf dichte Testszenen waren mit und ohne
  Überspringen verdeckter Enten pixelgleich. In einer der stark überdeckten
  Szenen auf 390 × 844 Pixeln mit 400 Enten und Grundgröße 420 musste
  die Software nur 21 von 400 Enten zeichnen. Die Bewegung der
  verdeckten Enten wird weiterhin berechnet.
- Im Sammelbuch mit 1.000 Einträgen löste schnelles Blättern über
  24 Seiten im Test 14 Bildanfragen aus. Ohne das kurze Warten auf die
  Zielseite wären bei sieben Bildern pro Seite bis zu 168 möglich.
  Beim Seitenwechsel bleibt die Höhe des Buchs gleich.

### Prüfen und weitergeben

Der schnelle Test und die HTML-Exporte brauchen nur Node.js.
Die Dateien landen ohne weiteren Parameter unter `output/`. Abhängige
Bilder und Schriften sind eingebettet. Nach Änderungen an Motiven,
Katalog oder Anzeige die passenden Werkzeuge neu exportieren.

```sh
node tools/test.cjs
node tools/export-kit.cjs
```

Für den Einzelexport genügt jeweils einer der folgenden Befehle.

```sh
node tools/export-studio.cjs
node tools/export-logos.cjs
node tools/export-bench.cjs
```

Für Bildprüfungen `sharp`, für die Browserprüfungen `playwright` und
Chrome verwenden. Der Browserteil läuft in separaten Testprofilen.
Dafür etwa `node tools/preview.cjs 8177` in einem zweiten Fenster starten.
Der folgende Sammelaufruf prüft u. a. Katalog, Import in eine temporäre Kopie,
Augen, Bildlader, Bildbögen, Grafikwechsel, Licht, Sammelbuch, Suchspiel,
Sturzflug, Weihnachten, **An der Scheibe**, das Wetter, die Eventverteilung, das
Fotokapitel und die Werkstatt.
Die aus der Werkstatt exportierte Testente wird im Testbrowser
in den Regen gesetzt, eingesammelt und nach einem Seltenheitswechsel im
Sammelbuch wiedergefunden. Der echte Katalog wird dabei nicht verändert.
Ohne `--browser` entfällt der Browser, ohne `--art` entfallen die
Bildprüfungen mit Sharp. Für **An der Scheibe** allein genügt
`node tools/check-glass.cjs 8177`.

```sh
node tools/test.cjs --art --browser 8177
node tools/check-studio-offline.cjs
node tools/check-phone.cjs
node tools/check-phone.cjs --2d
```

Den Wettertest startet `node tools/check-weather.cjs 8177`. Für eine
Leistungsmessung nacheinander ausführen.

```sh
node tools/benchmark-weather.cjs 8177
node tools/benchmark-weather.cjs 8177 --switch
node tools/benchmark-weather.cjs 8177 --switch --phone --cpu
```

Der Test wechselt nacheinander zwischen klarem Himmel, Regen, Schnee,
Sturm, Gewitter und erneut klarem Himmel. Pro Durchgang werden nach
einer Einlaufzeit 2,3 Sekunden ausgewertet. `gapP95` ist das
95. Perzentil der Abstände zwischen Animationsframes in Millisekunden,
`submitP95` misst nur den synchronen Aufruf der Zeichenfunktion. Beide
Werte beschreiben den lokalen Testbrowser. Das Handyformat simuliert
Bildfläche und Pixeldichte, die Rechenleistung stammt weiterhin vom PC.

Mit `--switch` erfasst der Test auch den Moment der Umschaltung. Er wechselt
zweimal von Gewitter zu Schnee, dann auf Sturm und Klar. Die Spalte `peak`
zeigt den längsten Bildabstand im jeweiligen Abschnitt. `--default` nutzt
die normale Entenzahl. Ohne diesen Zusatz gilt das Maximum der Ansicht.
Bei mindestens 300 Enten ohne WebGL startet die Zeichenfläche mit höchstens
einem Pixel pro CSS-Pixel und kann bei anhaltender Last weiter schrumpfen.

Lokale Stichprobe für Stand `7366c0c` in Chrome bei 65 % Intensität mit `--switch`. Für die
Tabelle zählen die ersten beiden Messfenster, also der Einstieg ins
Gewitter und der Wechsel zu Schnee. Die Werte sind jeweils die längsten
Abstände zwischen zwei Animationsbildern. Ein noch ausklingender Blitz
kann im Schneefenster als `flash` erscheinen.

| Ansicht | Erstes Gewitter | Wechsel zu Schnee |
| --- | ---: | ---: |
| 1366 × 768, WebGL, 1.000 Enten | 10,2 ms | 10,2 ms |
| 390 × 844, DPR 2, GPU aus, 400 Enten | 33,4 ms | 33,4 ms |

Im zweiten Lauf sank die interne Auflösung auf 0,75 Pixel pro CSS-Pixel.
Beim Übergang von Sturm zu klarem Himmel trat dort auch ein Abstand
von 50 ms auf. Diese Einzelmessungen hängen von Gerät und Auslastung ab.

Für eine vergleichbare Messung immer nur einen Leistungstest gleichzeitig
laufen lassen. `--previous` liest den vorigen Stand per Git, ohne Dateien
im Projekt auszutauschen. Die Messungen am vollständigen Fenster und
am Zeichenverfahren haben verschiedene Einheiten.

```sh
node tools/check-start.cjs 8177 --previous
node tools/bench-rain.cjs 8177
node tools/bench-rain.cjs 8177 --previous
node tools/bench-rain.cjs 8177 --reverse
node tools/bench-rain.cjs 8177 --staged
node tools/bench-rain.cjs 8177 --page
node tools/bench-rain.cjs 8177 --page --cpu
node tools/bench-rain.cjs 8177 --page --slow
node tools/bench-rain.cjs 8177 --page --slow --cpu
node tools/bench-rain.cjs 8177 --page --slow --cpu --reverse
node tools/check-stream.cjs 8177 300 --motion
node tools/check-stream.cjs 8177 1000 --motion
node tools/check-stream.cjs 8177 1000 --motion --cpu
node tools/check-stream.cjs 8177 1000 --sheets --motion
node tools/check-stream.cjs 8177 1000 --sheets --motion --cpu
node tools/check-stream.cjs 8177 1000 --sheets --motion --repeat
node tools/check-stream.cjs 8177 1000 --sheets --motion --repeat --cpu
node tools/check-stream.cjs 8177 1000 --delay
node tools/check-stream.cjs 8177 1000 --sheets --delay
node tools/check-stream.cjs 8177 300 --missing
node tools/check-coverage.cjs 8177 --phone
node tools/check-coverage.cjs 8177 --cpu
```

Für das eigene Handy `CozySite-Handytest.html` in einem Browser mit
JavaScript öffnen. Im Vordergrund lassen, die Ausrichtung beibehalten und
die Ergebnisse der drei Stufen vergleichen. Falls der Dateibetrachter des
Geräts keine Skripte ausführt, wird ein Browser benötigt. Der Test erzeugt
separate Bildkopien mit verschiedenfarbigen Schleifen direkt vor Ort.
Er misst eine kontrollierte Szene bei fester Auflösung mit 30, 400 und
1.000 Enten samt Leuchten, Blinzeln, Wolken, Schleiern, Wind und Sternen.
Der Test misst die Animation nach der Vorbereitung der Bilder. Die Stufen
verwenden 7, 60 und 300 Motive. Die Option Canvas 2D erzwingt dieses
Zeichenverfahren. Der Browser kann es weiterhin beschleunigen.
Die Website begrenzt die reguläre Handyansicht weiterhin auf
400. Umstieg auf Softwaredarstellung, thermische Drosselung und Akkulaufzeit
lassen sich am besten auf dem betreffenden Gerät untersuchen. Chrome
beschreibt die [Grenzen der Simulation am PC](https://developer.chrome.com/docs/devtools/device-mode).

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

- Den Glow in Helligkeit und Reichweite getrennt abstimmen. Dafür weiter
  transparente Originale ohne Leuchtrand verwenden. Zuerst bei gleichem
  Radius die Helligkeit testen. Danach größere Radien mit 1.000 Enten in
  WebGL und Canvas 2D vergleichen, auch auf einem älteren Handy. Körpergröße,
  Greifbereich und Sammel-ID sollen unverändert bleiben.
- Eine eigene lokale Ausgabe für Wallpaper Engine prüfen. Himmel und
  Entenregen wiederverwenden, Bedienelemente standardmäßig ausblenden,
  die Bildrate an die Vorgabe des Hosts anpassen und bei Pause auch die
  Uhren anhalten. Die Website bleibt unabhängig davon nutzbar.
- Optional die jetzt frei wählbaren Leuchtfarben als Sammelbelohnung anbieten.
- Weitere Tiere und Sondervarianten entwerfen.
- Zusätzliche Seltenheitsstufen wie „Legendär“ und „Mystisch“ für
  besonders seltene Motive erwägen. Anteile erst mit größerem Katalog
  anhand simulierter Besuche festlegen.
- Beim Hosting weitere HTTP-Header für den Schutz vor Einbettung prüfen.
- Kleine Sammelbelohnungen ohne tägliche Aufgaben überlegen.
- Statistiken haben niedrige Priorität.

### Eventideen und Zeichenliste

Die folgenden Szenen sind Entwürfe. Für den ersten Versuch reicht pro
Motiv ein transparentes PNG mit etwa 950 Pixeln oder mehr für die Figur.
Himmel, Licht und bewegte Effekte bleiben separat. Die Ente soll auch als
kleines Motiv im Sammelbuch gut zu erkennen sein.

| Reihenfolge | Was passiert? | Was braucht die Zeichnung? |
| --- | --- | --- |
| 1. Aufwind | Ein kurzer Schauer zieht durch. Eine Ente sinkt am Schirm, hält kurz in der Luft an und steigt dann gegen den ganzen Schwarm nach oben. Am Tag bleibt kurz ein blasser Regenbogen zurück. | Frontalansicht mit offenem, korallrotem Schirm, dessen gebogener Griff in einem Flügel liegt. Augen, Schnabel und Füße bleiben frei. Keine Tropfen ins PNG malen. |
| 2. Flugschule | Die vorhandene Rückenente fliegt mit einer Reihe Küken durch die Wolken. Das letzte verpasst die Kurve. Die anderen warten, bis es aufgeschlossen hat. | Ein gelbes Küken in Rückenansicht mit winzigen Flügeln. Dasselbe Bild kann mehrfach mit leicht versetzter Bewegung auftauchen. Für einen ersten Bewegungstest genügt die vorhandene Rückenente in zwei Größen. |
| 3. Gute Nacht | Eine müde Ente schwebt nachts ins Bild. Über ihr leuchten einige Sterne nacheinander als Entenumriss auf. Der letzte Stern sinkt als kleines Nachtlicht zur Mütze. | Eine Ente mit geschlossenen Augen und blauer Zipfelmütze. Den Bommel freihalten, die Sterne separat zeichnen und das automatische Blinzeln für dieses Motiv ausschalten. |
| 4. Fenstergruß | Die Scheibe beschlägt an einer Stelle. Eine Ente wischt mit dem Flügel ein kleines Herz frei, schaut hindurch und rutscht langsam nach unten. | Eine neugierige Ente von vorn. Für den bewegten Flügel den Körper und diesen Flügel zusätzlich getrennt aufheben. Das Herz entsteht in der Animation. |

Als Erstes den Aufwind mit einer einzigen Schirmente erproben. Die
komplette Figur kann am Griff schaukeln. Eine zweite Pose wäre erst für
einen zusammenklappenden Schirm nötig. Für die spätere Umsetzung die
Effekte erst zum Event laden, die persönlichen Grafikeinstellungen
berücksichtigen und auf zusätzliche Sammelaufgaben verzichten.

Für das Feld **Was soll sich verändern?** in der
[Entenwerkstatt](http://127.0.0.1:8173/tools/studio.html) eignet sich
dieser erste Entwurf mit der Originalente als Vorlage.

> Die Ente hält mit dem Flügel auf der rechten Bildseite den gebogenen
> Griff eines geöffneten korallroten Regenschirms. Der kurze Stiel läuft
> seitlich am Gesicht vorbei. Das leicht geneigte Schirmdach schwebt
> knapp über dem Kopf und ist nur etwas breiter als die Ente. Beide Augen,
> Schnabel und Füße bleiben sichtbar. Lass Regen und Windspuren weg.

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
