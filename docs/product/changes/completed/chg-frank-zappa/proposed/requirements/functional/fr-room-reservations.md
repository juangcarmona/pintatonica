---
id: FR-ROOM-RESERVATIONS
type: functional-requirement
title: Shared room reservation calendar
status: draft
derived-from:
- UC-RESERVE-ROOM
- BR-ROOM-RESERVATIONS
verification:
- scenario-ref: SB-ROOM-CONFLICT
- scenario: Create, reload, reschedule across dates, cancel and reuse a room interval;
    retain the old booking when a conflicting reschedule fails.
- scenario: Direct unauthenticated, inactive and non-member reads/writes are denied;
    a member cannot forge an overlapping occupancy update.
---

## Requirement

Provide a private date-navigable reservation calendar for the single room Frank Zappa. Active members can record purpose, responsible contact, date and start/end time, optionally linking a confirmed rehearsal; update a reservation; and explicitly cancel it. A linked reservation uses the rehearsal timing and the two remain consistent. No active intervals may overlap, including simultaneous or direct writes. Validate same-date positive duration in Madrid time. Retain drafts after failure and detect stale updates. Do not equate personal availability, a confirmed rehearsal and a room booking. Preserve the existing private admission model without implementing guest privileges.

## Rationale

Coordinate shared use of the newly available room alongside musical rehearsal preparation.
