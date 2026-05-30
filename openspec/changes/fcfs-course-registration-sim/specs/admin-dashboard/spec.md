## ADDED Requirements

### Requirement: Admin views enrollment dashboard
The admin dashboard SHALL display aggregate metrics for all course sections: total enrollment, remaining capacity, waitlist depth per section, and advisor-hold count. Metrics SHALL update in real time as the simulation progresses.

#### Scenario: Dashboard shows real-time fill rates
- **WHEN** the simulation runs from tick 0 to tick 100 and CS101 fills from 0/25 to 25/25 while MATH201 fills from 0/30 to 18/30
- **THEN** the dashboard SHALL animate the capacity bars from 0% to 100% for CS101 and from 0% to 60% for MATH201 in real time

#### Scenario: Waitlist pressure indicator
- **WHEN** CS101 has 25 enrolled and 47 waitlisted while MATH201 has 18 enrolled and 2 waitlisted
- **THEN** the dashboard SHALL highlight CS101 with a "High Demand" indicator and MATH201 with a "Moderate" indicator

### Requirement: Admin manages courses and sections
The admin portal SHALL support CRUD operations for courses and course sections. Creating a section SHALL require: course, section ID, instructor name, total capacity, and schedule block.

#### Scenario: Admin creates a new section
- **WHEN** Admin fills in the "Add Section" form with course MATH201, section "03", instructor "Dr. Smith", capacity 30, and schedule "MWF 10:00-10:50"
- **THEN** a new section appears in the catalog and dashboard, initialized with 0/30 enrolled

#### Scenario: Admin modifies section capacity during simulation
- **WHEN** Admin increases CS101 section 01 capacity from 25 to 30 while the simulation is paused at tick 50
- **THEN** the section SHALL show 5 additional seats available, and the next 5 waitlisted students SHALL be promoted when the simulation resumes

### Requirement: Admin views demand heatmap
The admin dashboard SHALL render a demand visualization showing which courses are most contested and which sections have the longest waitlists.

#### Scenario: Heatmap shows demand distribution
- **WHEN** CS101 has 47 waitlisted across 2 sections, MATH201 has 3 waitlisted, and PHYS101 has 0 waitlisted
- **THEN** the heatmap SHALL render CS101 in a high-intensity color, MATH201 in a low-intensity color, and PHYS101 as neutral

### Requirement: Admin simulation controls
The admin dashboard SHALL provide controls to: start/pause the simulation, set speed (1x, 5x, 20x), step forward one tick, step backward one tick, reset to initial state, and change the simulation seed.

#### Scenario: Admin pauses and steps through simulation
- **WHEN** Admin clicks "Pause" at tick 50, then clicks "Step Forward" three times
- **THEN** the simulation advances exactly 3 ticks to tick 53, processing all events at ticks 51, 52, and 53

#### Scenario: Admin rewinds simulation
- **WHEN** Admin clicks "Step Backward" at tick 10 while viewing the enrollment state at tick 10
- **THEN** the simulation SHALL revert to tick 9 state by reapplying ticks 0-8 from the event log

### Requirement: Admin overview of advisor approval queue
The admin dashboard SHALL show all currently pending advisor approvals with student name, course, tick requested, and ticks remaining until resolution.

#### Scenario: Pending approvals list
- **WHEN** three students have enrollments in HeldPendingApproval state with resolution ticks of 15, 22, and 40, and the current tick is 10
- **THEN** the dashboard SHALL show a list of three pending approvals with countdowns: 5, 12, and 30 ticks remaining
