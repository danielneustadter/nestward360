# SafeCircle

A Life360-style family safety app: private Circles share live location on a map, get arrive/leave alerts for named Places, and can trigger SOS. Cross-platform via React Native + Expo; custom NestJS backend.

**Planning docs (BMAD-METHOD):** [docs/brief.md](docs/brief.md) → [docs/prd.md](docs/prd.md) → [docs/architecture.md](docs/architecture.md) · Safety invariants: [docs/safety-privacy.md](docs/safety-privacy.md)

BMAD v6 is installed in `_bmad/` with Claude Code skills in `.claude/skills/` — run the `bmad-help` skill from this folder to drive the agent workflow (SM → Dev → QA story cycle against `docs/prd.md`).

## Layout

```
apps/api        NestJS backend (REST + Socket.IO)
apps/mobile     Expo React Native app (iOS + Android)
packages/shared Shared DTO / socket event types
docs/           BMAD planning artifacts
```

## Run it (dev, zero external services)

```bash
npm install
npm run build -w @safecircle/shared
npm run start:dev -w @safecircle/api        # API on http://localhost:3000, SQLite (sql.js) DB in apps/api/data/
```

Mobile (Expo Go on your phone, same Wi-Fi as your machine):

```bash
cd apps/mobile
# point the app at your machine's LAN IP:
#   set EXPO_PUBLIC_API_URL=http://<your-lan-ip>:3000  (or edit .env)
npx expo start
```

Scan the QR with Expo Go. Register two accounts (two phones or phone + second Expo Go session), create a circle on one, join by invite code on the other, and both appear live on the map.

> Background tracking and real push notifications need an EAS dev build (`npx expo run:android`); in Expo Go you get foreground tracking and console-logged pushes.

## Tests

```bash
npm test -w @safecircle/api        # unit + e2e (in-memory DB)
```

## Production notes

`docker-compose.yml` provides Postgres+PostGIS and Redis. Set `DATABASE_URL` to switch TypeORM to Postgres and `REDIS_URL` to enable the multi-instance Socket.IO adapter. See [docs/architecture.md](docs/architecture.md).
