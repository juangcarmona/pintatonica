# Frank Zappa Backstage extension

## Scope and authority

Juan requested implementation of the workflows shown in Pablo's screenshots and reservations for the room **Frank Zappa**, explicitly deferring privileges on 2026-12-09. Existing authority: `UC-PREPARE`, `UC-REPERTOIRE`, `UC-CONFIRM`, `FR-PREPARATION`, `FR-REPERTOIRE`, `FR-NAVIGATION`, `BR-MEMBERSHIP`, `QR-SECURITY` and `BR-PUBLIC-SELECTION` in the [accepted model](../../product/model/).

[CHG-FRANK-ZAPPA](../../product/changes/completed/chg-frank-zappa/change.md) records the additional intent, including `UC-RESERVE-ROOM`, `BR-ROOM-RESERVATIONS` and `FR-ROOM-RESERVATIONS`. Juan explicitly authorized merge and deployment on 2026-12-10; the validated Product Change was approved and applied through ProductShape before integration. The accepted model now includes that delta. The notes below describe implementation and verification; production publication and live-user acceptance require separate evidence.

## Implementation

- Ensayos supports creating an agreed date/time directly, selecting expected attendees, ordering songs, sharing objectives/notes and linking session recordings. Availability-derived confirmation remains available and does not reserve the room automatically. Completed sessions move to a reverse-chronological history and can be reopened. An elapsed but unclosed session stays visible for closure. A remote completion preserves a dirty local preparation for conflict handling.
- Repertorio adds ordered, repeated, renameable structure blocks and directly editable chord text. Existing arrangement text/resources remain readable. Confirmed deletion archives the song outside the active catalogue and public projection; existing rehearsal/setlist references retain the musical identity.
- Sala Frank Zappa provides a date-navigable monthly calendar, purpose/contact, create/update/cancel, optional rehearsal links and draft/conflict protection. Linked reservations use the rehearsal's date/time, have one stable identity per rehearsal and do not drift through direct rehearsal edits. Cancelling leaves the rehearsal intact. Room times use the existing Madrid civil-time convention; reservations fit within one date, with minute precision and adjacent intervals allowed.
- Admission and revocation remain Google identity plus active membership. A contact name is descriptive, not an access grant. No guest, owner-priority, override or invitation policy is introduced. Recordings remain external links with their provider permissions.

## Occupancy invariant

A reservation and the affected `roomDays/{date}` documents commit in one Firestore transaction. Each day stores one binary character per civil minute. A release/acquisition carries bounded prefix/span/suffix witnesses; rules check their lengths, allowed characters and equality to the previous/intermediate/final occupancy, and tie both directions to the changed reservation revision. A reservation cannot be written without its matching day update, nor can a day be reset or replayed without the matching reservation transition. Date moves release/acquire both days atomically; failed moves retain the original booking. Same-day moves first release their own interval, then acquire the requested interval. Concurrent writers retry against the day document; an overlapping retry is rejected.

The single-room day is deliberately a serialization point, suited to the requested small shared calendar. The mask and witnesses are internal and never exposed in the product UI. No backend server, admin credentials, new dependency or paid service is introduced. Existing bookings do not need a data migration; new room collections initialize on first save. Existing songs and rehearsals tolerate absent new optional fields.

## Reproduction

Use Node >=22.12 with TypeScript stripping available (verified locally with Node 24.11.1), pnpm 10.34.6 and Java 21. The host's distro Node 22 lacks TypeScript support; a cached Node 24 runtime was used without changing package dependencies.

1. `pnpm install --frozen-lockfile`
2. `pnpm verify` (the applied change is archived; the accepted model is validated by `pnpm product:validate`)
3. For browser evidence, start `pnpm firebase:emulators` and wait for both Auth/Firestore readiness. Use only `demo-pintatonica`.
4. Start `pnpm dev --host 127.0.0.1` with complete demo public configuration and `PUBLIC_FIREBASE_USE_EMULATORS=true` (see `.env.example`). No real credentials or member identities are needed.
5. Run `PLAYWRIGHT_CHANNEL=chromium pnpm verify:frank-zappa`; predecessor coverage uses `node src/tooling/web/verify-member-navigation.mjs`, `node src/tooling/web/verify-preparation-runtime.mjs` and `node src/tooling/web/verify-repertoire-runtime.mjs` with the same browser channel.

The harnesses seed/reset only local demo data; run them sequentially against that emulator. Evidence is ignored under `artifacts/runtime/`, including `frank-zappa/runtime.json` and mobile/desktop screenshots for both light/dark system preferences. The existing paper/ink palette stays the same under both preferences.

## Verified locally on 2026-12-09

- `pnpm verify`: passed; 9 design, 18 security-helper, 60 web and 16 emulator-backed rules tests (103 total), plus typecheck/build and ProductShape validation/integrity/doctor. No typecheck errors, warnings or hints; no design violations.
- `pnpm security:check`: passed, including history, index, working-tree and ignored-file scanning.
- `prodshape change validate CHG-FRANK-ZAPPA`: zero errors/warnings; accepted model unchanged.
- New browser harness: mobile 390×844 and desktop 1440×1000; light/dark screenshots visually reviewed. Block renaming/order/repetition, chord/legacy persistence, manual rehearsal creation, ordered preparation, linked booking/reload, conflict drafts, adjacency, reschedule/cancel, completed history/recordings, reopening and retained archived songs all passed. A remote completion preserves a dirty local draft and triggers conflict handling. No horizontal overflow or page errors.
- Existing navigation, preparation and repertoire browser harnesses: both widths passed, including six-area admission/revocation/direct-entry/history, unsaved-leave choices, failed saves, two-member conflicts and public/private projection boundaries.

- Follow-up mobile/tablet qualification: the full browser journey also passed at 820×1180 (tablet portrait) and 1180×820 (tablet landscape), with touch emulation and Spanish browser locale; mobile 390×844 and desktop 1440×1000 were rerun in the same suite. Saved reading-view and full-page screenshots cover rehearsal preparation, song details, room bookings and history with editors collapsed. These are local Chromium/emulator results, not physical-device qualification.

## Integration authorization on 2026-12-10

Juan requested “fusiona y desplegamos” after reviewing the implementation and mobile/tablet results. The ProductShape apply dry run reported 6 additions, 14 modifications and no removals, followed by application through the installed CLI. Runtime/application code is unchanged by this integration closeout. Repository identity was verified as `juangcarmona/pintatonica`, numeric ID `1404000753`. Native Cloudflare main-branch deployment remains the frontend publication mechanism; Firestore rules require an authenticated Firebase operator session for the existing `pintatonica-band` project. No membership or privilege provisioning is authorized by this deployment.

## Delivery boundary

Build, automated tests and local emulator/browser evidence qualify the branch. They do not prove GitHub CI, merge, deployed Firestore rules, Cloudflare publication, live Google sign-in or connected-user acceptance. Frontend and rules must both be deployed after review; no production write, deployment or membership provisioning is part of this implementation run.
