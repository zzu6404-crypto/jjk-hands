# JJK Hands

Kamera-App mit Handzeichen aus Jujutsu Kaisen. Du machst eine Geste vor der Kamera,
die App erkennt sie, färbt deine Hand passend ein und spielt einen Soundeffekt.

**Download:** [APK in den Releases](../../releases/latest) (`jjk-hands.apk`)

| Wo | Was |
| --- | --- |
| `app/` | Web-App mit Kamera, MediaPipe Hand-Tracking, Hand-Einfärbung, Effekten und Sound |
| `android/` | Android-Hülle (WebView + lokaler Asset-Server + Kamera-Rechte) |
| `dist/jjk-hands.apk` | fertige Android-App zum Installieren (Android 7+) |

## Handzeichen

| Geste | Technik | Was passiert |
| --- | --- | --- |
| Faust | **Blue** – Cursed Technique Lapse: Blue | deine Faust wird blau eingefärbt, ein blauer Ball zieht Energie spiralförmig hinein; tiefer Wirbel-Sound |
| Nur Zeigefinger hoch | **Red** – Cursed Technique Reversal: Red | dein Zeigefinger wird rot eingefärbt, roter Ball an der Spitze, Schockwellen und Funken; Knall und tiefer Boom |
| Eine Faust + ein Zeigefinger | **Hollow Purple** – Imaginary Technique | Faust wird blau, Zeigefinger rot, beide wandern zusammen und werden lila; bei der Explosion lila Blitz, Schockwelle, Kamerawackeln; lautes Aufladen und dann die Explosion |
| Offene Hand (5 Finger) | **Unendlichkeit** – Infinity | deine offene Hand wird cyan eingefärbt, sechseckige Schild-Ringe breiten sich aus; gläsernes Schimmern |
| Beide Hände: Peace-Zeichen (Zeige- und Mittelfinger) | **Domain Expansion** – Unlimited Void | Hände werden cyan/violett, dunkler Sternenraum, Schriftzeichen 領域展開, Siegel, Lichtsäule; tiefer Drone und Tempelglocke |

Jede Technik zeigt oben groß ihren Namen. Die Anleitung erscheint beim Start und lässt
sich über **Anleitung** ein- und ausblenden. **Ton: an/aus** schaltet die Soundeffekte stumm.

## Android-App installieren

1. APK von der Release-Seite herunterladen (oder `dist/jjk-hands.apk`).
2. APK öffnen, Installation aus unbekannten Quellen erlauben.
3. Beim ersten Start Kamerazugriff erlauben.
4. **Antippen und starten** – dieser Tipp schaltet auch den Ton ein (Browser/WebView erlauben Audio erst nach einem Tipp).
5. Handy aufrecht halten, Handfläche zur Kamera, etwa 40–70 cm Abstand. Gutes Licht hilft.

## Web-App am Rechner testen

```bash
cd app && python3 -m http.server 8080
# Chrome öffnen: http://localhost:8080
# ohne Kamera, mit Demo-Ablauf aller Gesten: http://localhost:8080/?sim=1
```

Der Demo-Modus erzeugt dieselben 21 Handpunkte wie MediaPipe, durchläuft alle
fünf Gesten nacheinander (25-Sekunden-Schleife) und nutzt den echten Klassifikator,
die echten Effekte, die Hand-Einfärbung und die Sounds.

## APK selbst bauen

Voraussetzungen: JDK 17, Android SDK mit `platforms;android-34` und `build-tools;34.0.0`.

```bash
./scripts/fetch-libs.sh          # MediaPipe-Dateien nach app/lib laden (falls nicht vorhanden)
ANDROID_SDK_ROOT=~/Android/Sdk ./android/build.sh
```

Der Build nutzt nur `aapt2`, `javac`, `d8`, `zipalign` und `apksigner` (kein Gradle).
Die APK wird mit einem Debug-Schlüssel signiert (`android/debug.keystore`) und ist
nur zum Sideloading gedacht, nicht für den Play Store.

## Wie es funktioniert

- **MediaPipe Hand Landmarker** (WASM, lokal in `app/lib/`) liefert bis zu zwei Hände
  mit je 21 Punkten, dazu „Left“/„Right“.
- **`app/gestures.js`** bestimmt pro Finger, ob er gestreckt ist: Abstand der Fingerspitze
  zum Handgelenk größer als der Abstand des Mittelfingergelenks zum Handgelenk (Faktor 1,12).
  Daraus wird pro Hand `fist`, `index`, `peace`, `open` oder `other`.
  Zwei Hände werden zusammen ausgewertet (z. B. Peace + Peace → Domain).
- **`app/handfx.js`** färbt die echte Hand im Kamerabild: Aus den 21 Punkten wird eine
  Hand-Silhouette gebaut (dicke runde Knochen + Punkte + Handflächen-Polygon). Ein
  Durchgang mit `globalCompositeOperation = 'color'` färbt die Kamerapixel ein und
  behält die Helligkeit, ein zweiter Durchgang mit `'lighter'` und Blur lässt die Hand leuchten.
- **`app/effects.js`** zeichnet Bälle, Partikel, Schockwellen, Ringe und die
  Domain Expansion prozedural auf das 2D-Canvas.
- **`app/sound.js`** erzeugt alle Sounds mit der Web Audio API (Oszillatoren, Rauschfilter,
  Hüllkurven). Es sind keine Audiodateien enthalten, die Sounds sind eigene Synthesen
  im Stil der Techniken (Wirbel, Knall, Aufladen, Explosion, Schimmer, Drone + Glocke).
- Die Android-Hülle startet einen kleinen HTTP-Server auf `127.0.0.1` und liefert die
  Dateien aus `assets/`. Dadurch läuft die Seite als sicherer Ursprung und der WebView
  erlaubt die Kamera.

## Grenzen

- Die Erkennung ist regelbasiert (Fingerstellung), kein trainiertes Modell für Handzeichen.
  Bei schlechtem Licht, schräger Hand oder verdeckten Fingern kann die Geste ausbleiben.
- Die Domain Expansion braucht beide Hände im Bild.
- Die Sounds sind Synthesen, keine Original-Audiospuren aus dem Anime.
- Die APK ist mit einem Debug-Schlüssel signiert.
