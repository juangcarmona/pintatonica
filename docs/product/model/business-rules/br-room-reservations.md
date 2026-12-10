---
id: BR-ROOM-RESERVATIONS
type: business-rule
title: Exclusive room occupancy
status: draft
applies-to:
- UC-RESERVE-ROOM
uses-terms:
- TERM-ROOM-RESERVATION
---

## Rule

Active reservations for Frank Zappa MUST NOT overlap. The same rule holds for simultaneous saves, rescheduling and direct data requests. Adjacent reservations are allowed. A failed reschedule preserves the existing reservation; cancellation releases its time. Existing active members can maintain the shared calendar under the current admission boundary. No guest, owner-priority or displacement privilege is introduced.

## Rationale

A shared rehearsal room has one occupancy calendar independently of who is musically available.

## Examples

18:00–20:00 conflicts with 19:59–21:00; 20:00–21:00 is adjacent and allowed. If two people simultaneously reserve 18:00–20:00, only one save succeeds.

## Exceptions

No priority overrides. Guest authentication and privileges remain deferred.
