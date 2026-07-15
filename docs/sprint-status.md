# Sprint Status

<!-- BMAD SM artifact: epic/story completion state vs docs/prd.md -->

Updated: 2026-07-14 (session 1 — MVP built and verified)

| Epic | Scope | Status |
|------|-------|--------|
| 1 — Foundations | monorepo, sql.js/Postgres TypeORM, JWT auth, mobile shell | ✅ done |
| 2 — Circles | create, 24h invite codes, roles, leave/remove, pause | ✅ done |
| 3 — Live location | batch ingest, socket fan-out, map UI, fg/bg tracking, offline queue | ✅ done |
| 4 — Places & alerts | places CRUD, hysteresis geofencing, Expo push (dev: console) | ✅ done (4.4 notification prefs deferred) |
| 5 — Safety | SOS countdown + PIN cancel, check-in, 48h trail + purge cron | ✅ done |
| 6 — Hardening & stores | adaptive cadence, EAS builds, store declarations, load tests | ⬜ not started |

## Verification evidence (session 1)
- `npm test -w @nestward360/api`: 19/19 green (e2e flow + geofence unit tests).
- Live smoke test over HTTP + WebSocket: location fan-out, SOS start/cancel, check-in, geofence arrive event all received.
- Mobile: `tsc --noEmit` clean; `expo export` produced Android bundle; dev server serves Nestward360 manifest (SDK 57).

## Next stories (Epic 6 + deferred)
1. 4.4 per-user notification preferences (mute member/place).
2. 6.1 adaptive location cadence (moving vs stationary) + battery testing on device.
3. 6.2 EAS dev build; verify background tracking + real push end-to-end on hardware.
4. 6.3 Play Console background-location declaration + privacy policy page.
