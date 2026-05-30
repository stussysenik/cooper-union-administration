## ADDED Requirements

### Requirement: Animated capacity bars
Each enrolled/total capacity SHALL be rendered as an animated bar that fills from 0% to the current fill percentage. The bar SHALL use CVA variants for fill level: empty (<10%), filling (10-75%), nearly-full (75-99%), full (=100%), and overfull (>100% via waitlist).

#### Scenario: Capacity bar animates in real time
- **WHEN** CS101 fills from 10/25 to 25/25 over the course of 30 ticks
- **THEN** the capacity bar SHALL animate smoothly from 40% to 100% as ticks are processed

#### Scenario: Full section shows distinct visual state
- **WHEN** CS101 reaches 25/25 enrolled
- **THEN** the capacity bar SHALL render with the `full` CVA variant (red bar background), and the enrollment button SHALL be disabled

### Requirement: Waitlist queue depth visualization
Each section card SHALL display the current waitlist depth as a stacked indicator below the capacity bar. The waitlist count SHALL update in real time as students are added to or removed from the waitlist.

#### Scenario: Waitlist indicator updates
- **WHEN** CS101 has 5 waitlisted students and Student A is promoted from waitlist to enrolled
- **THEN** the waitlist indicator SHALL decrement from 5 to 4

### Requirement: Enrollment status badges with CVA variants
Each enrollment status SHALL render as a badge with a CVA variant: enrolled (green), waitlisted (amber), denied (red), held-pending-approval (blue with pulsing animation), dropped (gray).

#### Scenario: Status badge shows correct variant
- **WHEN** Student A's CS101 enrollment is Enrolled and MATH201 enrollment is Waitlisted(position=3)
- **THEN** the catalog SHALL render a green "Enrolled" badge for CS101 and an amber "Waitlisted #3" badge for MATH201

#### Scenario: Advisor hold badge pulses
- **WHEN** Student A's enrollment is in HeldPendingApproval state
- **THEN** the badge SHALL render in blue with a CSS pulsing animation and display the countdown: "Held — 5 ticks"

### Requirement: Timeline scrubber
The simulation SHALL include a timeline scrubber that displays the current tick position and allows dragging to any historical tick. The scrubber SHALL maintain a buffer of historical states to enable instant rewind without recomputation.

#### Scenario: Scrubber jumps to historical tick
- **WHEN** the simulation is at tick 100 and the user drags the scrubber to tick 30
- **THEN** the visualization SHALL instantly display the state as it was at tick 30 using the buffered state snapshot

#### Scenario: Scrubber shows event markers
- **WHEN** significant events occurred at ticks 15 (CS101 filled), 30 (50% total enrollment), and 60 (advisor batch resolved)
- **THEN** the scrubber track SHALL display markers at ticks 15, 30, and 60

### Requirement: Student timeline visualization
The student portal SHALL include a vertical timeline component showing all enrollment events for the current student. Each event SHALL display the tick number, course code, event type, and result.

#### Scenario: Timeline renders chronological events
- **WHEN** Student A has events at ticks 5 (submitted CS101), 10 (waitlisted CS101), 25 (submitted MATH201), 26 (enrolled MATH201), 40 (dropped CS101)
- **THEN** the timeline SHALL render five nodes in chronological order with connecting lines, each showing the event details

### Requirement: Demand heatmap for admin view
The admin dashboard SHALL render a grid-based heatmap where rows are courses, columns are sections, and cell color intensity represents demand (waitlist depth / capacity ratio).

#### Scenario: Heatmap cell intensity represents demand ratio
- **WHEN** CS101 section 01 has 25 capacity and 50 waitlisted (ratio 2.0) while MATH201 section 01 has 30 capacity and 3 waitlisted (ratio 0.1)
- **THEN** the CS101 cell SHALL render in bright red (high intensity) and the MATH201 cell in light blue (low intensity)
