---
id: CHG-FRANK-ZAPPA
type: product-change
title: Plan rehearsals and reserve the room Frank Zappa
status: applied
base-revision: 182a4a3fb0418b8a38271c0879e526fb6d3470d1
operations:
  add:
  - TERM-ROOM-RESERVATION
  - BR-ROOM-RESERVATIONS
  - UC-RESERVE-ROOM
  - FR-ROOM-RESERVATIONS
  - JRN-RESERVE-ROOM
  - SB-ROOM-CONFLICT
  modify:
  - FR-PREPARATION
  - FR-REPERTOIRE
  - UC-PREPARE
  - UC-REPERTOIRE
  - FR-NAVIGATION
  - TERM-AREA
  - CON-SINGLE-BAND
  - UC-ACCESS
  - BC-PINTATONICA
  - JRN-PREPARE-REHEARSAL
  - UC-CONFIRM
  - BR-REHEARSAL-CONFIRMATION
  - FR-SCHEDULING
  - TERM-CONFIRMED-REHEARSAL
  remove: []
---

## Problem

Rehearsal preparation lacks a directly editable block structure/chord sheet, an explicit completed-session history with recordings, and shared room occupancy planning.

## Intended Product Outcome

Members prepare ordered songs and objectives, maintain song structures and chord text, record completed rehearsals and recording links, and reserve the room Frank Zappa without overlaps.

## Rationale

Juan approved integration and deployment of the reviewed change on 2026-12-10 with “fusiona y desplegamos”. This authorizes applying the proposed product definition before merging the reviewed implementation. Guest/priority privileges remain excluded.

Juan requested the practical workflows shown in Pablo's screenshots and room reservations, then explicitly requested implementation. On 2026-12-09 he excluded privilege design and implementation and corrected the room name to Frank Zappa. Screenshots are evidence of desired workflows, not proof of Pablo's persistence or security.

## Affected Product Areas

Private rehearsal preparation/history, repertoire/song details, Backstage navigation and single-room reservations.

## Open Questions

None within this scope. Guest authentication, group priority and privileges remain explicitly deferred to a separate change; the existing member admission boundary remains in force.

## Product Acceptance

The definition expresses ordered preparation, structure blocks and chord text, completed-session history with linked recordings, and a room calendar whose conflict rules cover concurrent/direct writes. Existing musical data remains private and existing material is preserved. No new privileges are defined.

## Out of Scope

Guest permissions, room priority, automatic displacement, hosted recording/upload, notifications, Google Calendar synchronization, multi-band workspaces, implementation/design decisions and deployment. Product approval/application and integration remain distinct from reviewable implementation.
