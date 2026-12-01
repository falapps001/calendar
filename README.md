# Calendar

A compact personal calendar and to-do list for Android, iPhone and laptop. It is an installable web app
(PWA) that works offline and syncs between devices. Everything runs on free tiers: GitHub Pages for
hosting, a dedicated Firebase project (Authentication with email & password, Firestore) for sync,
Open-Meteo for weather.

There is **no build step**. The files are served as they are; the Firebase SDK is loaded from Google's
CDN at a pinned version.

👉 Setup guide (Bahasa Indonesia): **[PANDUAN.md](PANDUAN.md)**

## Features
- Calendar views: Year, Month, Week, 3 Days, Day, Schedule (infinite scroll), swipe to move, pinch to zoom
- Events: categories with colours, all-day and overnight events, repeats (daily, weekdays, weekly,
  monthly by date / nth weekday / last weekday, yearly, custom days, ends never / on date / after N),
  edit one / this-and-following / all occurrences, drag to move, drag edges to change duration, duplicate
- Tasks: do-on and due dates with optional times, List (sort by date, category, urgency) and Eisenhower
  matrix, tasks shown in the calendar and the time grid
- Japan and Indonesia public holidays and the Islamic calendar as tickable overlays, Hijri ±1 adjustment
- Weather for any city (Open-Meteo), search, backup / restore (JSON), light and dark (pure black) themes

## Files
| File | What it does |
|---|---|
| `index.html`, `style.css`, `app.js` | UI |
| `store.js` | Saves data on the device (IndexedDB) |
| `sync.js` | Incremental sync: only changed records are sent and only recent changes are read |
| `firebase.js`, `firebase-config.js` | Login and Firestore |
| `weather.js` | Forecast and city search (Open-Meteo) |
| `holidays.json` | Official corrections for the built-in holiday calculation |
| `scripts/update_holidays.py`, `.github/workflows/holidays.yml` | Weekly refresh of Japan's holidays from the Cabinet Office |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline support and installing as an app |
| `firestore.rules` | Each account can only read and write its own data |

## Data layout
All data lives under `users/{uid}/` in Firestore:
`calendar/{type}:{id}` holds one event, task or category (`{ t, j, del, ts, u }`), plus `settings:main`;
`calendarDevices/{id}` lists the devices. Deleted records stay as small tombstones so deletions sync.

Tests: `npm test` runs the sync tests (Node.js 20 or newer, no dependencies).
