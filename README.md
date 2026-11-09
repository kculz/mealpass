# MealPass

Offline-first meal registration and verification for church conferences. The app is built with React Native, Expo Router, TypeScript, and NativeWind (Tailwind CSS).

## Run locally

```sh
npm install
npm run start
```

Use `npm run android`, `npm run ios`, or `npm run web` to open a target. Run `npm run typecheck` before handing off changes.

## Current checkpoint: Phase 5 — Meal verification

The app includes light, dark, and system appearance modes; responsive admin and attendant navigation; first-administrator and conference setup; bcrypt password authentication with a SecureStore-backed session; role-protected routes; and an offline SQLite schema with a versioned migration.

Administrators can edit conference dates, venue, enabled meals, serving times, and the partial-payment rule; create reusable packages with consecutive or individually selected dates; register new or existing participants; generate exact date-and-meal entitlements; review participant profiles and payment history; record additional payments; and see live conference, meal, payment, and balance summaries. Authorization is checked in both route guards and feature services.

Administrators can search and preview active participant cards, print individual or filtered batches, and share card PDFs from iOS or Android. Version-1 QR payloads contain only a random card ID; replacing a lost card rotates that ID and records an audit event. The participant card links are available from both the Cards workspace and active registration details.

Administrators can create local attendant accounts. Attendants select an enabled meal, scan a QR card or look up a participant by name or registration number, and receive a clear approval or rejection. Both entry paths use the same local verification service, which checks registration and conference status, conference dates, payment eligibility, entitlement, and duplicate redemption inside a SQLite transaction. Successful claims are audited and appear in recent scans.

Amounts are stored as whole-number minor currency units; the app does not infer a currency. Phase 5 workflows are implemented, but camera scanning, permissions, and haptics still need physical-device validation. Reports, exports, backups, and release builds are not implemented yet.

## Planned phases

1. Foundation and UI — complete
2. Offline SQLite database and authentication — initial implementation
3. Conferences, participants, packages, registrations, entitlements, and payments — implemented
4. QR cards and printing — implemented; device validation pending
5. Camera/manual meal verification and atomic redemption — implemented; device validation pending
6. Reports, audit history, exports, backup, and restore
7. Release readiness and installable builds

The original product requirements and acceptance scenarios are in [MealPass_Development_Starter.md](./MealPass_Development_Starter.md).
