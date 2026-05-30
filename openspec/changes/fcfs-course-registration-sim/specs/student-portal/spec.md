## ADDED Requirements

### Requirement: Student views course catalog
The student portal SHALL display all available course sections with their name, code, instructor, credits, capacity, enrolled count, and remaining seats. Each section SHALL show the student's current enrollment status if applicable.

#### Scenario: Student sees available and full sections
- **WHEN** Student A views the course catalog and CS101 has 0 remaining seats while MATH201 has 5 remaining seats
- **THEN** CS101 SHALL be displayed with a "Full" badge and disabled enrollment button, while MATH201 SHALL show "5 seats remaining" with an active enrollment button

#### Scenario: Student sees their own enrollment status
- **WHEN** Student A is enrolled in CS101 and waitlisted for MATH201
- **THEN** CS101 SHALL show a green "Enrolled" badge and MATH201 SHALL show an amber "Waitlisted (#3)" badge with live position count

### Requirement: Student enrollment flow as XState machine
The student's enrollment interaction SHALL be modeled as an XState machine with states: Browsing, CartBuilding, Submitting, QueueWaiting, Enrolled, Waitlisted, Denied, Dropped. Each transition SHALL correspond to a user action or server event.

#### Scenario: Successful enrollment flow
- **WHEN** Student A clicks "Enroll" on MATH201 while in Browsing state
- **THEN** the machine transitions through Submitting → QueueWaiting → Enrolled as the simulation processes the request

#### Scenario: Waitlist flow with real-time position tracking
- **WHEN** Student A clicks "Enroll" on a full section and enters QueueWaiting state
- **THEN** the UI SHALL display their current waitlist position (e.g., "Position 3 of 15") that updates in real time as the simulation progresses

#### Scenario: Advisor hold with countdown
- **WHEN** Student A's enrollment enters HeldPendingApproval state
- **THEN** the UI SHALL display "Awaiting advisor approval — resolving in 5 ticks" with a live countdown

### Requirement: Student sees enrollment timeline
The student portal SHALL display a chronological timeline of all enrollment events for the current student across all courses.

#### Scenario: Timeline shows enrollment history
- **WHEN** Student A has submitted CS101 at tick 5, been waitlisted at tick 6, promoted to enrolled at tick 15, and submitted MATH201 at tick 20
- **THEN** the timeline SHALL show all four events in chronological order with tick numbers and course details

### Requirement: Student cart submission
The student SHALL be able to build a cart of multiple course sections and submit them atomically. All courses in the cart SHALL be submitted with the same tick timestamp.

#### Scenario: Cart submission preserves atomicity
- **WHEN** Student A submits a cart containing CS101, MATH201, and PHYS101 at tick 50
- **THEN** all three enrollment requests SHALL be timestamped at tick 50 and processed in the order of the student's preference ranking
