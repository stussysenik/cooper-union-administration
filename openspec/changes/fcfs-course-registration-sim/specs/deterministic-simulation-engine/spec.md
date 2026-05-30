## ADDED Requirements

### Requirement: Seed-derived determinism
The simulation engine SHALL accept a numeric seed and produce identical trajectories across replays. Every random variable (student preferences, enrollment order, advisor response times, advisor decisions) SHALL be derived deterministically from this seed.

#### Scenario: Same seed produces identical simulation
- **WHEN** the simulation is initialized with seed `42`
- **THEN** every tick produces state identical to any prior run with seed `42`

#### Scenario: Different seeds produce different trajectories
- **WHEN** the simulation is initialized with seed `42` and a second instance with seed `99`
- **THEN** the resulting enrollment outcomes, waitlist depths, and advisor decisions differ between the two runs

### Requirement: Tick-based simulation folding
The simulation engine SHALL expose `processTick(state: SimulationState) -> SimulationState` as a pure function. Each tick advances simulated time by one unit, processes all events scheduled for that timestamp, and returns the next state.

#### Scenario: Single tick processes multiple events
- **WHEN** tick 5 has three scheduled events (student A enrolls in CS101, student B enrolls in CS101, advisor approves student C for MATH201)
- **THEN** all three events are processed in timestamp order within that single tick invocation

#### Scenario: Empty tick produces identical state
- **WHEN** a tick occurs with no scheduled events
- **THEN** the returned state is structurally equal (not necessarily referentially equal) to the input state

### Requirement: Seed-to-behavior derivation
The engine SHALL derive all student behaviors from the seed at initialization time. Behaviors include: each student's ranked list of desired courses, the tick at which they attempt enrollment, whether each enrollment requires advisor approval, and if so, the advisor's response tick and approval decision.

#### Scenario: Student preferences are derived from seed
- **WHEN** seed `42` produces Student A with course preferences `[CS101, MATH201, PHYS101]`
- **THEN** no randomness is used to generate these preferences — they are a pure function of the seed

#### Scenario: Advisor outcomes are deterministic
- **WHEN** seed `42` determines that Student A's CS101 enrollment requires advisor approval with response at tick 12 and decision "approved"
- **THEN** every replay with seed `42` produces the same advisor outcome for that student-course pair

### Requirement: Effect.ts pure pipeline
The simulation engine SHALL be implemented as an `Effect<never, never, SimulationState>` pipeline. The pipeline SHALL NOT have any side effects, I/O, or non-determinism. It SHALL be testable without mocks or runtime infrastructure.

#### Scenario: Engine runs without I/O dependencies
- **WHEN** the engine pipeline is invoked
- **THEN** it returns a `SimulationState` without making HTTP calls, reading files, or accessing any external resource

#### Scenario: Engine is testable in isolation
- **WHEN** a test creates seed `42`, derives initial state, and calls `processTick(state)` 100 times
- **THEN** the final state can be asserted against a known expected state without any test double or mock setup
