---
id: SB-ROOM-CONFLICT
type: structured-behaviour
title: Simultaneous room reservations do not overlap
status: draft
illustrates:
- UC-RESERVE-ROOM
- BR-ROOM-RESERVATIONS
given:
- Two admitted members see Frank Zappa free on the same date from 18:00 to 20:00
when: Both attempt to reserve that interval simultaneously
then:
- Exactly one reservation is committed
- The other member sees a conflict and retains their draft
- The calendar contains no overlapping active reservations
---

## Intent

Make exclusive occupancy verifiable beyond UI checks.

## Boundaries

No priority or guest privilege is implied.
