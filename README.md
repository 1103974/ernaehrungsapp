# Ernährung – Web-App fürs iPhone

Offline-fähige Web-App (PWA) für einen festen Wochenplan: Mahlzeiten abhaken, Einkauf, Vorkochen, Gewicht und Verlauf.
Reines HTML, CSS und JavaScript, kein Build-Schritt. Alle persönlichen Daten bleiben auf dem Gerät (localStorage).

**Installation:** Seite in Safari öffnen, Teilen, „Zum Home-Bildschirm“.

**Bei jeder Änderung:** `VERSION` in `sw.js` erhöhen, dieselbe Nummer bei `?v=` in `index.html` setzen und neue Dateien in `FILES` eintragen.

**Nie ändern:** den Speicherschlüssel `ernaehrungsapp.v1` in `db.js`. Neue Datenformate in `migrate()` umwandeln.
Dieses Repo ist öffentlich: keine Schlüssel und keine persönlichen Werte in den Code.
