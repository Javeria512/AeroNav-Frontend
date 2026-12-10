# AERONAV — Mobile App (React Native CLI)

GPS-free drone navigation using satellite map matching.
This folder contains the **mobile app** of the FYP, built with React Native
CLI (no Expo) and plain JavaScript. It is a client of the **AERONAV
workstation** — the FastAPI backend in `D:\FYP\backend` that runs on the
Lab PC and does the heavy work (map preparation, DINOv2 retrieval,
LightGlue matching, odometry, route decisions and the report).

Every screen shows real data from the workstation. There is no mock data.

## Screens

| # | Screen | File | What it does (and which endpoints it uses) |
|---|--------|------|---------------|
| 1 | Home | `src/screens/HomeScreen.js` | Lab PC status, stats, draft to continue, recent runs, notifications sheet (`/health`, `/maps`, `/simulations`) |
| 2 | Maps | `src/screens/MapsScreen.js` | Offline maps with live preparation progress; upload a GeoTIFF, rename, delete, retry, start a simulation on a map (`/maps…`) |
| 3 | Select area | `src/screens/SelectAreaScreen.js` | Satellite basemap you can pan and zoom, place search, drag the corners, size estimate, download (`/basemap`, `/geocode`, `/maps/estimate`, `/maps/download`) |
| 4 | Projects | `src/screens/ProjectsScreen.js` | Every simulation, search, filter, pull to refresh; long-press: rename, run again, delete (`/simulations…`) |
| 5 | Settings | `src/screens/SettingsScreen.js` | Lab PC address + connection, navigation rules, localization settings, reset to defaults, appearance, notifications (`/settings`, `/settings/defaults`) |
| 6 | New simulation · Video | `src/screens/NewSimVideoScreen.js` | Step 1 – upload a drone video (or reuse one), name, altitude, camera FOV, optional GPS log (`/videos…`, `/gpslogs…`) |
| 7 | New simulation · Route | `src/screens/NewSimRouteScreen.js` | Step 2 – choose a ready map, tap to add checkpoints, move / delete points, start on the Lab PC (`POST/PUT /simulations`) |
| 8 | New simulation · Processing | `src/screens/NewSimProcessingScreen.js` | Step 3 – live progress every second: stages, frames, time left, the live frame ↔ map-tile match with its lines, cancel (`/simulations/{id}/progress`, `/live/*.jpg`, `/cancel`) |
| 9 | Navigation | `src/screens/NavigationScreen.js` | Step 4 – replay: analysed camera frame, map with planned / flown / replanned paths, cue (FORWARD / LEFT / RIGHT / STOP), seek bar with events, 1×/2×/4× (`/report`, `/track`, `/frames/{k}.jpg`) |
| 10 | Report | `src/screens/ReportScreen.js` | Step 5 – verdict, accuracy, map with drone / GPS / replanned paths, checks, route points; replay; share a summary or download JSON / CSV / KML (`/report`, `/export`, `/track.csv`, `/track.kml`) |

Every screen supports the **dark** and **light** themes (Settings › Appearance).

## Navigation flow

```
Bottom tabs:  Home | Maps | Simulation | Projects
                                 │
                                 └─ opens New simulation (Step 1, empty)

Home ── sun icon ─────────────► Settings
Home ── New simulation ───────► Video ─► Route ─► Processing ─► Navigation ◄─► Report
Home ── CONTINUE card ────────► Route (the newest draft)
Maps ── "+" / map actions ────► Select area, or New simulation on that map
Projects / Home rows ─────────► Report (finished) · Processing (running) · Route (draft)
```

All screen names are registered in `src/navigation/AppNavigator.js`.

## How the app talks to the workstation

```
src/api/client.js        address of the Lab PC, JSON requests, file uploads, ApiError
src/api/aeronav.js       one small function per endpoint (getMap, createSimulation, ...)
src/context/DataContext.js       maps, simulations, settings and health for every screen;
                                 polls every 2 s while something runs (10 s otherwise),
                                 builds the notifications, remembers the address
src/context/SimulationContext.js the simulation being created in Steps 1–3 (the "draft")
```

- Requests go to `<address>/api/...`. Errors from the backend
  (`{"detail": "..."}`) are shown as they are, e.g. "Choose a map.".
- Uploads (video, GPS log, GeoTIFF) send the file as the raw request body
  with the file name in the URL, which is what the backend expects. Big
  videos are streamed from the phone, not loaded into memory.
- On Android the upload runs in a small native module,
  `android/app/src/main/java/com/aeronav/FileUploadModule.kt` (OkHttp,
  64 KB pieces, progress events, cancel). React Native's own
  `XMLHttpRequest` upload writes one byte at a time on Android: a 10 MB
  video took more than 5 minutes and the progress was wrong. With the
  module it takes about 15 seconds. iOS and the tests use `XMLHttpRequest`.
- Pictures (map previews, thumbnails, live match pictures, replay frames)
  are loaded straight from the workstation with `apiUrl(path)`.
- The address, the appearance, the notification switch and "last read"
  of the notifications are stored on the phone (AsyncStorage).

## Run it

### 1. Start the backend (Lab PC)

```powershell
cd D:\FYP\backend; .\run.ps1                       # emulator on the same PC
cd D:\FYP\backend; .\run.ps1 -BindHost 0.0.0.0     # a real phone in the same Wi-Fi
```

With `-BindHost 0.0.0.0` Windows may ask to allow Python through the
firewall: allow it for private networks.

### 2. Start the app (Android)

```powershell
npm install                 # only the first time
npm start                   # Metro (JavaScript server), keep it open
npm run android             # second terminal: build and install the app
```

### 3. Point the app at the Lab PC

Settings › Workstation › tap the Lab PC card:

| Where the app runs | Address |
|---|---|
| Android emulator on the Lab PC | `http://10.0.2.2:8000` (default) |
| iOS simulator on a Mac running the backend | `http://127.0.0.1:8000` (default) |
| A real phone | `http://<Lab PC Wi-Fi IP>:8000` — find the IP with `ipconfig` |

The badge turns green ("Connected") when the backend answers.

iOS needs a Mac: run `cd ios && pod install`, then `npm run ios`.

## Folder structure

```
AeroNav-Frontend/
├── android/                 Android native project (cleartext HTTP allowed: the Lab PC is http://;
│                            FileUploadModule.kt = fast file uploads)
├── ios/                     iOS native project
├── src/
│   ├── api/                 client.js (requests, uploads) + aeronav.js (endpoints)
│   ├── assets/fonts/        Barlow, Barlow Condensed, JetBrains Mono
│   ├── components/          reusable UI pieces (buttons, badges, sheets, MapPreview, SlippyMap, ...)
│   ├── context/             ThemeContext, DataContext, SimulationContext
│   ├── navigation/          AppNavigator (stack) + BottomTabs + openProject helpers
│   ├── screens/             one file per screen
│   ├── styles/              colors, fonts, spacing
│   └── utils/               geo (Mercator, UTM, distances), format, status, storage, file picker
├── __tests__/               Jest tests
├── App.js                   app entry: providers + navigation
├── index.js                 registers App with React Native
└── package.json
```

## Libraries used

| Library | Why |
|---------|-----|
| `@react-navigation/native`, `native-stack`, `bottom-tabs` | Screens, stack and the tab bar |
| `react-native-screens`, `react-native-safe-area-context` | Native screen containers, notch / home bar insets |
| `react-native-svg` | Route lines, markers, match lines and the logo |
| `lucide-react-native` | The line icons used in the design |
| `@react-native-async-storage/async-storage` | Remembers the Lab PC address and preferences |
| `@react-native-documents/picker` | Choosing a video, GPS log (.srt) or GeoTIFF on the phone |

## Tests and checks

```powershell
npm test          # Jest: geo / format / API client / uploads + the app with a fake workstation
npm run lint      # ESLint + Prettier rules
```

## Known limits

- **Video playback**: the replay shows the analysed frames (2 per second
  by default) from the workstation, not the original video. The original
  video can be opened in the phone's player from Step 1.
- **No PDF export** on the phone: the report can be shared as text or
  downloaded as JSON, CSV or KML (Google Earth).
- **Notifications** appear inside the app (toast + bell list) while it
  is open; there are no push notifications when the app is closed.
- **Gallery videos** picked with the Android photo picker arrive with a
  number as the file name (for example `1000000030.mp4`); type a
  simulation name in Step 1.
- **iOS** was not built or tested (needs a Mac). The code has no
  Android-only parts except the default address.
- The phone and the Lab PC must be on the same network; the backend has
  no login, so use it only on a trusted network.
