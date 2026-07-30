# 🛟 Nestward360

**A cross-platform family safety app — private circles, live location on a shared map, place alerts, and SOS.**

Nestward360 is a Life360-style app built with **React Native + Expo** (one codebase for iOS and Android) and a **NestJS** backend with realtime WebSocket fan-out. It was planned and built with the [BMAD-METHOD](https://github.com/bmad-code-org/BMAD-METHOD) agentic workflow — the full planning chain (brief → PRD → architecture → sprint status) lives in [`docs/`](docs/).

> ⚠️ **This is an MVP / reference project, not a production safety product.** Don't rely on it in real emergencies.

## Features

- 👥 **Private Circles** — invite-only groups joined by short-lived 6-character codes. Location is shared only inside circles you chose to join.
- 🗺️ **Live map** — every member's position, battery level, and data freshness, streamed over Socket.IO in real time.
- 📍 **Places & alerts** — named geofences (Home, School…) with server-side arrive/leave detection (haversine + hysteresis to prevent alert flapping) and push notifications.
- 🆘 **SOS** — hold-to-trigger with countdown; alerts every circle over push + socket. Canceling requires a PIN, so a grabbed phone can't silence the alert.
- 👋 **Check-in** — one-tap "I'm here" ping to the circle.
- 🕐 **48-hour trail** — recent movement history, hard-deleted on schedule (retention enforced by deletion, not UI).
- ⏸️ **Visible pause** — stop sharing per circle anytime; members see an explicit "paused" state, never stale data pretending to be live.

## A tour of the app

All screenshots are captured from the app running locally with live data — two circles, six members, real Socket.IO events. (These are from the web preview build; the map canvas itself renders natively on iOS/Android, so on web the map screen shows live member cards instead.)

### Live circle view

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/03-map-family.png" width="260" alt="Map screen with member cards" /></td>
    <td align="center"><img src="docs/screenshots/04-member-trail.png" width="260" alt="Selected member showing 48h trail" /></td>
    <td align="center"><img src="docs/screenshots/05-live-toasts.png" width="260" alt="Realtime check-in and geofence toasts" /></td>
  </tr>
  <tr>
    <td align="center"><b>Everyone at a glance</b><br />Freshness, coordinates, and battery per member. Riley shows an explicit <i>paused</i> state — never stale data pretending to be live.</td>
    <td align="center"><b>48-hour trail</b><br />Tap a member for their recent movement. History older than 48h is hard-deleted server-side.</td>
    <td align="center"><b>Realtime events</b><br />A check-in and a server-side geofence arrival, pushed over Socket.IO the moment they happen.</td>
  </tr>
</table>

### SOS lifecycle

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/07-sos-countdown.png" width="260" alt="SOS hold-to-trigger countdown" /></td>
    <td align="center"><img src="docs/screenshots/06-sos-banner.png" width="260" alt="SOS banner seen by circle members" /></td>
    <td align="center"><img src="docs/screenshots/08-sos-pin.png" width="260" alt="PIN required to cancel SOS" /></td>
  </tr>
  <tr>
    <td align="center"><b>Hold to trigger</b><br />A long-press plus a 5-second countdown stops pocket-dial alerts without slowing down a real one.</td>
    <td align="center"><b>Every circle alerted</b><br />What the rest of the circle sees, instantly: banner, alert toast, and the member's live location.</td>
    <td align="center"><b>PIN to cancel</b><br />Canceling an active SOS requires the owner's PIN — someone grabbing the phone can't silence it.</td>
  </tr>
</table>

### Circles, invites, and places

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/10-circles.png" width="260" alt="Circles list with create and join" /></td>
    <td align="center"><img src="docs/screenshots/11-circle-admin.png" width="260" alt="Circle admin view with invite code" /></td>
    <td align="center"><img src="docs/screenshots/13-places.png" width="260" alt="Places with arrive/leave alerts" /></td>
  </tr>
  <tr>
    <td align="center"><b>Private circles</b><br />Create a circle or join one with a 6-character code — joining always happens on the joiner's own device.</td>
    <td align="center"><b>Admin view</b><br />Invite codes expire after 24h and can be regenerated; members can be removed, and anyone can leave.</td>
    <td align="center"><b>Places</b><br />Named geofences with arrive/leave detection done server-side (haversine + hysteresis, so no alert flapping).</td>
  </tr>
</table>

### Consent and control

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/12-pause-toggle.png" width="260" alt="Visible pause state in a circle" /></td>
    <td align="center"><img src="docs/screenshots/09-map-ski-trip.png" width="260" alt="Second circle on the switcher" /></td>
    <td align="center"><img src="docs/screenshots/02-register.png" width="260" alt="Register screen with consent copy" /></td>
  </tr>
  <tr>
    <td align="center"><b>Visible pause</b><br />Stop sharing per circle anytime. Members see "paused" — the honest state, by design.</td>
    <td align="center"><b>Per-circle sharing</b><br />Separate circles, separate audiences: the family doesn't follow you on the ski trip and vice versa.</td>
    <td align="center"><b>Consent up front</b><br />The very first screen states exactly what sharing means and that it can always be paused.</td>
  </tr>
</table>

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-login.png" width="260" alt="Login screen" /></td>
    <td align="center"><img src="docs/screenshots/14-settings.png" width="260" alt="Settings with SOS PIN and privacy summary" /></td>
  </tr>
  <tr>
    <td align="center"><b>Sign in</b><br />JWT auth with refresh tokens; tokens live in SecureStore on device.</td>
    <td align="center"><b>Settings</b><br />SOS PIN management and the privacy rules restated in plain language — including full account purge.</td>
  </tr>
</table>

## Safety & privacy by design

Location apps carry stalking and abuse risks, so these are product invariants, not features (full doc: [`docs/safety-privacy.md`](docs/safety-privacy.md)):

- **No covert tracking mode exists.** You always see who can see you.
- Joining a circle happens only on the joiner's own device, with informed consent shown up front.
- Invite codes expire after 24 hours.
- Location history is purged after 48 hours; account deletion purges everything.
- Coordinates never reach server logs.

## Architecture

```
apps/mobile (Expo RN, TS)          apps/api (NestJS, TS)
┌──────────────────────┐  REST     ┌─────────────────────────┐
│ expo-router screens  │──────────▶│ auth │ users │ circles  │
│ socket.io-client     │◀──WS──────│ locations │ places      │
│ react-native-maps    │           │ sos │ realtime gateway  │
│ expo-location task   │  push     │ NotificationService     │
│ expo-notifications   │◀──────────│  (Expo Push API)        │
└──────────────────────┘           └───────────┬─────────────┘
         packages/shared (DTOs, socket event types)
                                   ┌───────────▼─────────────┐
                                   │ dev: SQLite (sql.js)    │
                                   │ prod: Postgres + PostGIS│
                                   │       + Redis adapter   │
                                   └─────────────────────────┘
```

Details in [`docs/architecture.md`](docs/architecture.md). Dev mode needs **zero external services** — the DB is pure-WASM SQLite and pushes log to the console. Production switches to Postgres/PostGIS + Redis via `DATABASE_URL` / `REDIS_URL` (`docker-compose.yml` included).

## Quickstart

Requirements: Node 20+, npm. No Docker needed for dev.

```bash
git clone https://github.com/danielneustadter/nestward360.git
cd nestward360
npm install
npm run build -w @nestward360/shared
npm run start:dev -w @nestward360/api        # API on http://localhost:3000
```

**Phone (full experience, with map):** install [Expo Go](https://expo.dev/go), then

```bash
cd apps/mobile
npx expo start        # scan the QR; the app auto-detects your machine's LAN IP
```

Register two accounts (two phones is best), create a circle on one, join by invite code on the other — both appear live on the map. In Expo Go you get foreground tracking; background tracking and real push need an EAS dev build.

**Browser (quick look, no phone):**

```bash
cd apps/mobile
npx expo start --web  # map renders as member cards on web; everything else works
```

## Tests

```bash
npm test -w @nestward360/api    # 19 tests: full API flow e2e + geofence units, in-memory DB
```

CI runs build + tests + mobile typecheck on every push ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

## Project structure

```
apps/api          NestJS backend — REST + Socket.IO + geofencing + push
apps/mobile       Expo app — expo-router, react-native-maps, background location
packages/shared   Shared DTO / socket event types
docs/             BMAD planning artifacts (brief, PRD, architecture, sprint status)
_bmad/            BMAD-METHOD v6 install (agent workflow config)
```

## Roadmap

Epic 6 in [`docs/sprint-status.md`](docs/sprint-status.md): per-user notification preferences, adaptive location cadence for battery, EAS builds with real push, store-compliance work (background-location declarations, privacy policy).

## License

[MIT](LICENSE)
