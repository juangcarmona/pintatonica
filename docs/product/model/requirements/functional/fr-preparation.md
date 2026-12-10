---
id: "FR-PREPARATION"
type: "functional-requirement"
title: "Lightweight rehearsal and performance preparation"
status: "draft"
derived-from: ["UC-PREPARE","UC-SETLIST","CON-SINGLE-BAND"]
verification: [{"scenario": "An active member opens a confirmed rehearsal, updates its selected songs and lightweight focus/notes, and another member sees the saved preparation alongside timing and expected participants."}, {"scenario": "Any active member orders or updates a shared rehearsal/gig setlist with approximate duration and performance notes; viewers see the saved running order."}, {"scenario": "Unsaved or failed focus updates are not presented as successfully saved."}, {"scenario": "A public gig listing exposes neither internal focus nor private setlist preparation notes."}]
---

## Requirement

The product MUST support shared preparation for confirmed rehearsals answering when, who is expected/available, which songs and what needs work. Any active member MUST be able to view and update songs to work on and lightweight notes/focus for that rehearsal; saved updates MUST be available to other members.

Any active member MUST be able to create and edit lightweight ordered setlists for rehearsals and gigs, with approximate duration and useful musical/performance notes. Keep preparation private even when the related gig is public. Advanced event management and task/project-management machinery are excluded.

## Rationale

Make musical preparation useful collaboratively while keeping it lightweight.

Members MUST be able to select and order songs for an upcoming rehearsal, record its objectives and notes, explicitly mark it completed and consult a reverse-chronological history with rehearsal-specific recording links and notes. Completion is explicit rather than inferred from the date. Existing rehearsal timing and attendance remain available.
