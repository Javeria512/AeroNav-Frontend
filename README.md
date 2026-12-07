# AERONAV — Mobile App (React Native CLI)

GPS-free drone navigation using satellite map matching.
This folder contains the **mobile app frontend** for the FYP, built with
React Native CLI (no Expo) and plain JavaScript, based on the AERONAV
design walkthrough (mobile screens only).

## Screens

| # | Screen | File | What it shows |
|---|--------|------|---------------|
| 1 | Home | `src/screens/HomeScreen.js` | Stats, draft to continue, New simulation, recent runs, notifications sheet |
| 2 | Maps | `src/screens/MapsScreen.js` | Offline maps, search, status filter, add / actions / rename sheets |
| 3 | Select area | `src/screens/SelectAreaScreen.js` | Drag corners to pick an area, resolution, download progress |
| 4 | Projects | `src/screens/ProjectsScreen.js` | Every simulation with its result, search and filter |
| 5 | Settings | `src/screens/SettingsScreen.js` | Navigation rules, localization, appearance (Dark/Light/System), notifications |
| 6 | New simulation · Video | `src/screens/NewSimVideoScreen.js` | Step 1 – video, name, altitude, camera FOV, GPS log |
| 7 | New simulation · Route | `src/screens/NewSimRouteScreen.js` | Step 2 – tap the map to add checkpoints |
| 8 | New simulation · Processing | `src/screens/NewSimProcessingScreen.js` | Step 3 – live progress from the Lab PC |
| 9 | Navigation | `src/screens/NavigationScreen.js` | Step 4 – camera, map, turn cue, playback |
| 10 | Report | `src/screens/ReportScreen.js` | Step 5 – verdict, accuracy, checks, replay / export |

Every screen supports the **dark** and **light** themes from the design
(Settings › Appearance).

## Navigation flow

```
Bottom tabs:  Home | Maps | Simulation | Projects
                                 │
                                 └─ opens New simulation (Step 1)

Home ── sun icon ─────────────► Settings
Home ── New simulation ───────► Video ─► Route ─► Processing ─► Navigation ◄─► Report
Home ── CONTINUE card ────────► Route
Maps ── "+" / map actions ────► Select area
Projects / Home rows ─────────► Report (or Processing / Route for running / draft runs)
```

All screen names are registered in `src/navigation/AppNavigator.js`.

## Folder structure

```
Fyp Drone/
├── android/                 Android native project
├── ios/                     iOS native project
├── src/
│   ├── assets/
│   │   ├── fonts/           Barlow, Barlow Condensed, JetBrains Mono
│   │   └── images/          satellite map, drone frame, map thumbnails
│   ├── components/          reusable UI pieces (buttons, badges, sheets, ...)
│   ├── context/             ThemeContext (dark / light / system)
│   ├── data/                mockData.js – sample data from the designs
│   ├── navigation/          AppNavigator (stack) + BottomTabs
│   ├── screens/             one file per screen
│   └── styles/              colors, fonts, spacing
├── App.js                   app entry: providers + navigation
├── index.js                 registers App with React Native
└── package.json
```

## Libraries used

| Library | Why |
|---------|-----|
| `@react-navigation/native` | Core of React Navigation (navigation container, themes) |
| `@react-navigation/native-stack` | Moving between screens like a stack of cards |
| `@react-navigation/bottom-tabs` | The Home / Maps / Simulation / Projects tab bar |
| `react-native-screens` | Native screen containers (required by React Navigation) |
| `react-native-safe-area-context` | Keeps content away from the notch and home bar |
| `react-native-svg` | Drawing route lines, markers and the logo on maps |
| `lucide-react-native` | The line icons used in the design |

## How to run (Android)

1. Install dependencies (only the first time):
   ```bash
   npm install
   ```
2. Start an Android emulator from Android Studio (or plug in a phone with USB debugging).
3. Start Metro (the JavaScript server) in one terminal:
   ```bash
   npm start
   ```
4. In a second terminal, build and install the app:
   ```bash
   npm run android
   ```

iOS needs a Mac: run `cd ios && pod install`, then `npm run ios`.

## Useful commands

```bash
npm test          # smoke test: renders the whole app
npm run lint      # code style checks
npx react-native-asset   # re-link fonts after adding a new .ttf to src/assets/fonts
```

## Where to connect the real backend

The app only shows sample data right now (`src/data/mockData.js`).
When the Lab PC / workstation API is ready, replace those arrays with
data loaded from the API — the screens only read the same fields.
