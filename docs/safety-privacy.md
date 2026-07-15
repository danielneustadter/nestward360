# Nestward360 — Safety & Privacy by Design

<!-- Hard requirements; referenced by prd.md NFR1. Location apps carry stalking/abuse risk; these rules are non-negotiable product invariants. -->

## Consent & Transparency (anti-covert-tracking)

1. **No invisible tracking mode exists.** There is no feature, flag, or admin capability that shares a user's location without that user having joined a circle themselves and being able to see it in their app.
2. Joining a circle shows exactly what will be shared (live location, battery, place events, 48h history) before confirming.
3. Every user can always see the list of people who can see them (circle member lists).
4. **Pause is always available and always visible.** Pausing location sharing takes effect immediately; other members see an explicit "paused" state rather than stale data masquerading as live.
5. Leaving a circle is unilateral and immediate; it stops all sharing and removes the member's history from that circle's view.

## Anti-Abuse Mechanics

- Invite codes expire after 24h and are regenerated on demand (limits code leakage).
- Joining requires action **on the joiner's own device** — you cannot add someone else's account to a circle.
- Account deletion (FR10) purges all location rows, place states, and events for that user.

## Minors

- Store-policy age gate at registration.
- Circles are for known family/close contacts only; no public discovery, no nearby-strangers features, ever.

## Data Minimization & Retention

- Location trail retention is **48 hours**, enforced by an hourly purge job — not just hidden in the UI.
- Only the latest fix is kept on the user record; accuracy and battery are the only metadata stored with fixes.
- No location data in analytics or logs (logger redaction), no sale or sharing of data with third parties.

## Security

- TLS for all transport (WSS for sockets) in production.
- JWT access 15m / refresh 30d with rotation; bcrypt-hashed passwords; SOS cancel protected by a separate PIN.
- Rate limiting on auth and ingest; server-side validation of all payloads; circle-membership authorization guard on every circle-scoped endpoint and socket room.

## SOS Reliability

- SOS delivery bypasses notification mutes/preferences.
- Delivered over both push and socket; banner persists in-app until resolved/canceled.
- Cancel requires the user's SOS PIN (prevents an attacker silencing a victim's alert from a grabbed phone).
