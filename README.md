# JJK Hands

Kamera-App mit Handzeichen aus Jujutsu Kaisen. Du machst eine Geste vor der Kamera,
die App erkennt sie und legt den passenden Effekt live über dein Bild.

| Wo | Was |
| --- | --- |
| `app/` | Web-App mit Kamera, MediaPipe Hand-Tracking und 2D-Canvas-Effekten |
| `android/` | Android-Hülle (WebView + lokaler Asset-Server + Kamera-Rechte) |
| `dist/jjk-hands.apk` | fertige Android-App zum Installieren (Android 7+), entsteht mit dem Build-Skript (nicht im Git, ~12 MB) |

## Handzeichen

| Geste | Technik | Effekt |
| --- | --- | --- |
| Faust | **Blue** – Cursed Technique Lapse: Blue | blauer Ball an der Faust, Energie wird spiralförmig hineingezogen |
| Nur Zeigefinger hoch | **Red** – Cursed Technique Reversal: Red | roter Ball an der Fingerspitze, Schockwellen und Funken fliegen nach außen |
| Eine Faust + ein Zeigefinger | **Hollow Purple** – Imaginary Technique | blauer und roter Ball wandern zusammen, laden sich auf, dann lila Explosion mit Blitz und Schockwelle |
| Offene Hand (5 Finger) | **Unendlichkeit** – Infinity | sechseckige Schild-Ringe breiten sich vor der Handfläche aus |
| Beide Hände: Peace-Zeichen (Zeige- und Mittelfinger) | **Domain Expansion** – Unlimited Void | dunkler Sternenraum, Schriftzeichen 領域展開, Siegel, Lichtsäule, „MURYŌKU SORA · UNLIMITED VOID“ |

Jede Technik zeigt oben groß ihren Namen. Die Anleitung in der App erscheint beim
Start und lässt sich über den Knopf **Anleitung** ein- und ausblenden.

## Android-App installieren

1. `dist/jjk-hands.apk` auf das Handy kopieren.
2. APK öffnen, Installation aus unbekannten Quellen erlauben.
3. Beim ersten Start Kamerazugriff erlauben.
4. Handy aufrecht halten, Handfläche zur Kamera, etwa 40–70 cm Abstand. Gutes Licht hilft.

## Web-App am Rechner testen

```bash
cd app && python3 -m http.server 8080
# Chrome öffnen: http://localhost:8080
# ohne Kamera, mit Demo-Ablauf aller Gesten: http://localhost:8080/?sim=1
```

Der Demo-Modus erzeugt dieselben 21 Handpunkte wie MediaPipe, durchläuft alle
fünf Gesten nacheinander (25-Sekunden-Schleife) und nutzt den echten Klassifikator
und die echten Effekte.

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
- **`app/effects.js`** zeichnet alle Effekte prozedural auf ein 2D-Canvas mit
  additivem Leuchten (`globalCompositeOperation = 'lighter'`), Partikeln, Ringen und
  Gradienten. Die Effekte folgen der Handposition, die Domain Expansion legt sich
  über den ganzen Bildschirm.
- Die Android-Hülle startet einen kleinen HTTP-Server auf `127.0.0.1` und liefert die
  Dateien aus `assets/`. Dadurch läuft die Seite als sicherer Ursprung und der WebView
  erlaubt die Kamera.

## Grenzen

- Die Erkennung ist regelbasiert (Fingerstellung), kein trainiertes Modell für Handzeichen.
  Bei schlechtem Licht, schräger Hand oder verdeckten Fingern kann die Geste ausbleiben.
- Die Domain Expansion braucht beide Hände im Bild.
- Die APK ist mit einem Debug-Schlüssel signiert.
