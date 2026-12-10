---
id: UC-RESERVE-ROOM
type: use-case
title: Reserve the room Frank Zappa
status: draft
primary-actor: ACT-MEMBER
bounded-context: BC-PINTATONICA
governed-by:
- BR-MEMBERSHIP
- BR-ROOM-RESERVATIONS
uses-terms:
- TERM-ROOM-RESERVATION
- TERM-CONFIRMED-REHEARSAL
---

## Goal

Know when the room is occupied and record a conflict-free reservation.

## Trigger

An admitted member opens Sala Frank Zappa or reserves the room for a confirmed rehearsal.

## Preconditions

Existing private admission is required. Guest access and privilege rules remain outside this change.

## Main Flow

1. Inspect reservations by date in a calendar.
2. Enter date, start/end time, purpose and responsible contact, optionally selecting a confirmed band rehearsal.
3. Save only if the requested interval is free.
4. Show the saved reservation, including its rehearsal link where applicable.
5. Reschedule or explicitly cancel when plans change.

## Alternative Flows

A reservation may be for a course or another room user without creating a musical workspace for them. A completed rehearsal retains its historical room association. Adjacent reservations are permitted.

## Failure Conditions

Conflicting, stale, invalid or denied saves must not claim success or lose the user's draft. A failed reschedule leaves the previous reservation intact. Direct requests cannot bypass occupancy validation.

## Postconditions

The shared calendar reflects the successfully saved occupancy, separate from member availability and rehearsal confirmation.
