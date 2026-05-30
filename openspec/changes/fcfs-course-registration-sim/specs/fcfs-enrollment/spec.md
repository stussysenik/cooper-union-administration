## ADDED Requirements

### Requirement: FCFS enrollment queue per section
Each course section SHALL maintain an ordered registration queue. Enrollment requests SHALL be processed in timestamp order. The system SHALL enforce FCFS: an earlier request must be processed before a later request for the same section.

#### Scenario: Earlier request gets seat before later request
- **WHEN** Student A requests CS101 section 01 at tick 10 and Student B requests CS101 section 01 at tick 15, and the section has exactly 1 remaining seat
- **THEN** Student A receives the seat and Student B is placed on the waitlist

#### Scenario: Simultaneous requests break tie by student ID ordering
- **WHEN** Student A and Student B both request CS101 at tick 10 and the section has exactly 1 remaining seat
- **THEN** the system SHALL break the tie using a deterministic comparison of student IDs, producing the same outcome on every replay

### Requirement: Advisor approval state machine
Each enrollment that requires advisor approval SHALL transition through a HeldPendingApproval state. The seat SHALL be reserved but not assigned until the advisor's decision resolves. If approved, the seat SHALL transition to Enrolled. If denied, the seat SHALL be released and the next student in the waitlist SHALL be promoted.

#### Scenario: Advisor approves enrollment
- **WHEN** Student A's enrollment is in HeldPendingApproval state and the advisor's deterministic response at tick 20 is "approved"
- **THEN** at tick 20, Student A transitions to Enrolled and the seat count decrements by 1 permanently

#### Scenario: Advisor denies enrollment
- **WHEN** Student A's enrollment is in HeldPendingApproval state and the advisor's response at tick 20 is "denied"
- **THEN** at tick 20, the seat is released, Student A transitions to Denied, and the waitlisted student at position 1 is promoted to HeldPendingApproval (if they also require approval) or Enrolled (if they do not)

#### Scenario: Advisor response timeout releases seat
- **WHEN** Student A's enrollment is in HeldPendingApproval state and the advisor response tick exceeds the configurable timeout (default: never, but configurable per section)
- **THEN** the seat SHALL be released and Student A SHALL transition to DeniedTimeout

### Requirement: Waitlist as ordered priority queue
Each course section SHALL maintain a waitlist as an ordered list. When a seat is released (via drop or advisor denial), the student at waitlist position 1 SHALL be promoted. All other waitlisted students SHALL have their positions decremented by 1.

#### Scenario: Student drops and waitlist promotes
- **WHEN** Enrolled Student A drops CS101, releasing 1 seat, and Student B is waitlisted at position 1
- **THEN** Student B transitions from Waitlisted(position=1) to Enrolled (or HeldPendingApproval if requires advisor), Student C moves from position 2 to position 1, and all subsequent waitlist positions shift down by 1

#### Scenario: Waitlist promotion with advisor approval chain
- **WHEN** a seat is released and the waitlisted students at positions 1, 2, and 3 all require advisor approval
- **THEN** student at position 1 transitions to HeldPendingApproval (not Enrolled), and no further promotion occurs until their advisor decision resolves

### Requirement: Enrollment timestamp ordering
The system SHALL maintain a global event log ordered by tick. Each enrollment action (submit, approve, deny, drop) SHALL be recorded with its tick number, student ID, course section ID, and event type.

#### Scenario: Event log records enrollment actions
- **WHEN** Student A enrolls in CS101 at tick 10 and drops at tick 50
- **THEN** the event log contains `{type: "enroll", tick: 10, studentId: "A", sectionId: "CS101-01"}` and `{type: "drop", tick: 50, studentId: "A", sectionId: "CS101-01"}`
