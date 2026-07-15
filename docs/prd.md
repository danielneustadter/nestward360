# Nestward360 PRD

<!-- BMAD PM artifact. Source brief: docs/brief.md -->

## MVP Definition

A family Circle can see each other live on a map, get notified on arrivals/departures at named Places, and trigger an SOS. Everything else is post-MVP.

## Functional Requirements

- **FR1** Users register/sign in with email + password; sessions use JWT access/refresh tokens.
- **FR2** Users create Circles and invite others via a short-lived 6-char invite code.
- **FR3** Circle members see all members' latest location, battery %, and data freshness on a shared map.
- **FR4** Location updates propagate to online circle members in ≤5s (WebSocket).
- **FR5** Any member can pause their own sharing per circle; the paused state is visible to all members.
- **FR6** Circle admins define Places (name + center + radius); arrive/leave transitions push notifications to members.
- **FR7** A member can trigger SOS (long-press + countdown, PIN cancel); all members are alerted with live location.
- **FR8** A member can send a one-tap check-in ("I'm here") to the circle.
- **FR9** Members can view another member's 48-hour location trail; older data is purged automatically.
- **FR10** Users can delete their account, purging all their location data.

## Non-Functional Requirements

- **NFR1** Consent & transparency rules in [safety-privacy.md](safety-privacy.md) are hard requirements.
- **NFR2** Location ingest validates payloads and is rate-limited; no coordinates in server logs.
- **NFR3** Mobile app targets iOS + Android from one Expo codebase; API is stateless/horizontally scalable (Redis adapter) in production.
- **NFR4** Local dev runs with zero external services (SQLite); production uses Postgres/PostGIS + Redis.

## Epics & Phases

### Phase 0 — Foundations (Epic 1)
- 1.1 Monorepo: `apps/api` (NestJS), `apps/mobile` (Expo TS), `packages/shared` (DTOs/types).
- 1.2 Persistence: TypeORM entities; SQLite for dev, Postgres-ready; docker-compose for prod parity.
- 1.3 Auth: register, login, JWT access/refresh, hashed passwords (argon2/bcrypt), auth guard.
- 1.4 Mobile shell: expo-router navigation, auth screens, secure token storage, API client.

### Phase 1 — Circles & Live Location (Epics 2–3) ← core MVP
- 2.1 Create circle; creator is admin.
- 2.2 Join via invite code (expires in 24h, regenerable); leave circle; admin removes member.
- 2.3 Member list with roles.
- 3.1 `POST /locations/batch` ingest (coords, accuracy, battery, timestamp).
- 3.2 Socket.IO gateway: JWT handshake, per-circle rooms, `location:update` fan-out.
- 3.3 Map screen: member markers with avatar/initials, battery, "x min ago" staleness.
- 3.4 Device tracking: foreground watcher + background task (expo-location/task-manager), batched upload with offline queue.
- 3.5 Sharing pause toggle per circle; others see "paused" state.

### Phase 2 — Places & Alerts (Epic 4)
- 4.1 Places CRUD (circle-scoped; admin manages).
- 4.2 Server-side geofence evaluation on ingest → PlaceEvent (arrive/leave) with hysteresis to prevent flapping.
- 4.3 Push notifications via Expo Push; device token registration.
- 4.4 Per-user notification preferences (mute member/place).

### Phase 3 — Safety Features (Epic 5)
- 5.1 SOS: long-press → 5s countdown → alert (push bypasses mutes + socket event + map banner); cancel with PIN.
- 5.2 Check-in ping.
- 5.3 48h history trail: storage, polyline view, nightly purge job.

### Phase 4 — Hardening & Store Readiness (Epic 6)
- 6.1 Adaptive location cadence (moving vs stationary) for battery.
- 6.2 Store compliance: iOS purpose strings, Android prominent disclosure + Play Console background-location declaration.
- 6.3 Load test ingest; E2E suite; privacy policy; account deletion flow polish.

## Post-MVP Backlog (not planned)

Driving detection & reports, crash detection, place suggestions, SMS fallback for SOS, premium tiers, web app, E2E-encrypted location option.
