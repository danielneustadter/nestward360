# Nestward360 Architecture

<!-- BMAD Architect artifact. Source PRD: docs/prd.md -->

## Overview

```
apps/mobile (Expo RN, TS)          apps/api (NestJS, TS)
┌──────────────────────┐  REST     ┌─────────────────────────┐
│ expo-router screens  │──────────▶│ auth │ users │ circles  │
│ TanStack Query       │           │ locations │ places      │
│ socket.io-client     │◀──WS──────│ alerts │ sos │ history  │
│ react-native-maps    │           │ Socket.IO gateway       │
│ expo-location task   │  push     │ NotificationService     │
│ expo-notifications   │◀──────────│  (Expo Push API)        │
└──────────────────────┘           └───────────┬─────────────┘
         packages/shared (DTOs, socket event types)
                                   ┌───────────▼─────────────┐
                                   │ TypeORM                 │
                                   │ dev: SQLite (zero-dep)  │
                                   │ prod: Postgres + PostGIS│
                                   │ prod: Redis (WS adapter)│
                                   └─────────────────────────┘
```

## Mobile (`apps/mobile`)

- **Expo SDK** with TypeScript; runs in Expo Go for the MVP demo (foreground tracking); background tracking requires an EAS dev build.
- **Navigation:** expo-router — `(auth)` group (login/register) and `(app)` group (map, circles, places, settings, sos).
- **State/data:** TanStack Query for REST; a socket provider joins circle rooms and patches query cache on `location:update`.
- **Map:** react-native-maps (Apple Maps on iOS, Google on Android — bundled in Expo Go).
- **Tracking:** `expo-location` foreground watcher (~15s/50m) + `expo-task-manager` background task; fixes queued (AsyncStorage) and batch-uploaded; includes battery level (`expo-battery`).
- **Tokens:** `expo-secure-store`; refresh handled in the API client interceptor.

## API (`apps/api`)

NestJS modules:

| Module      | Responsibility |
|-------------|----------------|
| `auth`      | register/login/refresh, JWT strategy, guards |
| `users`     | profile, device push tokens, account deletion (cascading purge) |
| `circles`   | CRUD, invite codes (6-char, 24h TTL), membership, roles, sharing pause |
| `locations` | batch ingest, latest-location cache, WS fan-out trigger, 48h trail queries |
| `places`    | circle-scoped geofences (center + radius m) |
| `alerts`    | geofence transition detection (hysteresis), PlaceEvent persistence, notification dispatch |
| `sos`       | SOS sessions (active/canceled/resolved), check-ins |
| `realtime`  | Socket.IO gateway: JWT handshake, `circle:<id>` rooms, event emit |

**Ingest flow:** device batch → validate (class-validator) → save trail rows + update `users.lastLocation` → geofence check vs circle places → emit `location:update` to circle rooms → push on place transition / SOS.

**Geofencing:** haversine distance vs place radius, with enter/exit hysteresis (must cross radius ±10% and be a state change vs. `member_place_state`). Dev: computed in JS. Prod: same logic; PostGIS `ST_DWithin` is a drop-in optimization.

## Data model

- `User` (id, email, passwordHash, name, avatarColor, sosPin, pushToken, lastLat/Lng/Accuracy/Battery/At, sharingPaused)
- `Circle` (id, name, inviteCode, inviteCodeExpiresAt)
- `CircleMember` (userId, circleId, role admin|member, joinedAt) — unique (userId, circleId)
- `LocationPoint` (id, userId, lat, lng, accuracy, battery, recordedAt) — 48h retention, hourly purge cron
- `Place` (id, circleId, name, lat, lng, radiusM, icon)
- `MemberPlaceState` (userId, placeId, inside bool, changedAt)
- `PlaceEvent` (id, userId, placeId, type arrive|leave, at)
- `SosEvent` (id, userId, circleId, status active|canceled|resolved, startedAt, endedAt)

## Realtime protocol (`packages/shared`)

Client→server: `circle:join` (after auth). Server→client, scoped to circle rooms:
`location:update {userId, lat, lng, battery, recordedAt, paused}` · `place:event {userId, placeName, type, at}` · `sos:started/canceled {userId, circleId}` · `checkin {userId, lat, lng, at}` · `member:joined/left`.

## Environments

- **Dev (this repo, zero deps):** SQLite file DB, in-memory socket adapter, push logged to console unless `EXPO_PUSH_ENABLED=1`.
- **Prod:** `docker-compose.yml` provides Postgres+PostGIS and Redis; `DATABASE_URL` switches TypeORM to Postgres; `@socket.io/redis-adapter` enables multi-instance fan-out; TLS terminated at the load balancer.

## Security

JWT (15m access / 30d refresh, rotation on use), bcrypt password hashing, class-validator on every DTO, throttler on auth + ingest routes, circle-membership guards on every circle-scoped route, no coordinates in logs (custom logger redaction).
