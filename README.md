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
