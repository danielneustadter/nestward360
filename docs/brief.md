# Project Brief: Nestward360

<!-- BMAD Analyst artifact -->

## Executive Summary

Nestward360 is a cross-platform (iOS + Android) family safety app in the style of Life360: private groups ("Circles") share live location on a shared map, get alerts when members arrive at or leave named Places, and can trigger an SOS in an emergency. Built with React Native + Expo and a custom NestJS backend.

## Problem Statement

Families and close groups want ambient awareness of each other's whereabouts and safety without constant "where are you?" texts. Existing options are either platform-locked (Find My, Google Family Link), privacy-hostile (data resale concerns), or paywalled for basics.

## Target Users

- **Parents of teens** — arrival/departure alerts for school, home, practice.
- **Partners & roommates** — coordination and peace of mind.
- **Caregivers of elderly relatives** — passive check-ins, SOS.

## Core Value Proposition

1. **Private Circles** — location is shared only with people you explicitly joined a circle with; sharing is always visible and pausable.
2. **Places & alerts** — geofenced arrivals/departures pushed in real time.
3. **Safety tools** — SOS with live location broadcast, one-tap check-in.
4. **Consent-first** — no covert tracking mode exists, by design (see [safety-privacy.md](safety-privacy.md)).

## MVP Success Criteria

- A circle of 2+ members sees each other's live position on a map with battery + freshness.
- Arrive/leave alerts fire within 30s of a geofence transition.
- SOS reaches all circle members via push in <10s.
- A new user goes from install → in a circle → visible on map in <3 minutes.

## Non-Goals (MVP)

Driving reports, crash detection, roadside assistance, insurance/data monetization, ads, web app, premium tiers.

## Constraints

- Dev machine: Windows (no Docker) → local dev uses SQLite + in-process geofencing; production target is Postgres/PostGIS (see [architecture.md](architecture.md)).
- Background location in Expo Go is limited on iOS; production tracking requires an Expo dev build / EAS build.
