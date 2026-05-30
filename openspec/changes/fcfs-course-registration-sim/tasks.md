## 1. Project Scaffold

- [ ] 1.1 Initialize Angular 19 workspace with standalone components and Tailwind CSS
- [ ] 1.2 Install dependencies: effect, @effect/schema, xstate, @xstate/react, rxjs, hono, cva, class-variance-authority
- [ ] 1.3 Create directory structure: `src/app/core/`, `src/app/simulation/`, `src/app/student/`, `src/app/admin/`, `src/app/shared/`, `src/server/`
- [ ] 1.4 Configure tsconfig paths for `@core/*`, `@simulation/*`, `@student/*`, `@admin/*`, `@shared/*`

## 2. Core Domain Types (TDD: Types First)

- [ ] 2.1 Define `Student` schema in `src/app/core/types.ts` using Effect/Schema: id, name, major, year
- [ ] 2.2 Define `Course` and `Section` schemas: id, code, name, department, credits, capacity, schedule
- [ ] 2.3 Define `EnrollmentStatus` ADT: Open | HeldPendingApproval | Enrolled | Waitlisted | Denied | DeniedTimeout | Dropped
- [ ] 2.4 Define `EnrollmentEvent` schema: tick, studentId, sectionId, type, result
- [ ] 2.5 Define `SimulationState` schema: courses, sections, students, enrollments accum, eventLog, currentTick
- [ ] 2.6 Write **tests** verifying Schema encode/decode roundtrip for all types

## 3. Deterministic Seed Engine (TDD)

- [ ] 3.1 Implement deterministic PRNG (mulberry32) seeded from numeric seed
- [ ] 3.2 Implement `deriveStudentPreferences(seed, students, courses) → StudentPref[]` — produces ranked course list per student
- [ ] 3.3 Implement `deriveEnrollmentTiming(seed, students) → Map<studentId, tick>` — when each student submits
- [ ] 3.4 Implement `deriveAdvisorOutcomes(seed, studentPref) → AdvisorResult[]` — approval required, response tick, decision
- [ ] 3.5 Implement `initializeSimulation(seed, config) → SimulationState` — composes 3.2-3.4 into initial state with empty event log
- [ ] 3.6 Write **tests**: same seed produces identical student prefs, advisor outcomes, and enrollment timing
- [ ] 3.7 Write **tests**: different seeds produce different but valid outputs

## 4. FCFS Enrollment Engine (TDD: Pure Functions)

- [ ] 4.1 Implement `canEnroll(section, enrollment) → boolean` — checks capacity, prerequisites (stub), schedule conflicts (stub)
- [ ] 4.2 Implement `processEnrollment(state, event) → SimulationState` — single enrollment request, FCFS ordering, capacity check, waitlist fallback
- [ ] 4.3 Implement advisor approval state machine: `resolveAdvisorApproval(state, tick) → SimulationState` — processes all HeldPendingApproval that resolve at this tick
- [ ] 4.4 Implement waitlist promotion: `promoteWaitlist(state, sectionId) → SimulationState` — cascade promotion on seat release
- [ ] 4.5 Implement `processDrop(state, event) → SimulationState` — release seat, trigger waitlist promotion
- [ ] 4.6 Write **tests**: earlier timestamp wins seat over later timestamp
- [ ] 4.7 Write **tests**: simultaneous timestamps tie-break by student ID ordering
- [ ] 4.8 Write **tests**: advisor denial releases seat and promotes waitlisted student
- [ ] 4.9 Write **tests**: drop triggers waitlist cascade through multiple positions
- [ ] 4.10 Write **tests**: waitlist with advisor-approval chain — position 1 enters Held, no further promotion

## 5. Simulation Tick Pipeline (TDD)

- [ ] 5.1 Implement `processTick(state: SimulationState) → SimulationState` as Effect.ts pipeline — folds one tick
- [ ] 5.2 Implement event extraction: at each tick, extract all scheduled enrollment attempts for that tick and process them in order
- [ ] 5.3 Implement advisor resolution step within tick: after processing new enrollments, resolve any approvals due this tick
- [ ] 5.4 Implement `runSimulation(initialState, tickCount) → SimulationState[]` — folds processTick N times, returns array
- [ ] 5.5 Implement state snapshot buffer: `historicalStates: SimulationState[]` for timeline scrubber rewind
- [ ] 5.6 Write **tests**: run simulation from seed 42 for 100 ticks, verify event log is non-empty and internally consistent
- [ ] 5.7 Write **tests**: replay from seed 42 produces byte-identical event log to first run
- [ ] 5.8 Write **tests**: no section exceeds capacity at any tick

## 6. Hono.js WebSocket Transport

- [ ] 6.1 Create Hono server in `src/server/index.ts` with `/ws` WebSocket upgrade
- [ ] 6.2 Implement `POST /seed` — accepts seed config, initializes simulation, returns initial state ID
- [ ] 6.3 Implement simulation runner: server maintains canonical state, emits JSON state diff on each tick
- [ ] 6.4 Implement `POST /pause`, `POST /resume`, `POST /step`, `POST /reset` simulation control endpoints
- [ ] 6.5 Implement `POST /enroll` — accepts studentId + sectionIds, pushes enroll requests into event queue for next tick
- [ ] 6.6 Implement `POST /admin/courses` — CRUD for courses and sections
- [ ] 6.7 Write **test**: WebSocket client receives state updates on each tick (use Vitest with WS)

## 7. RxJS Simulation Store (Angular Service)

- [ ] 7.1 Implement `SimulationStore` Angular service: injectable, connects to WebSocket, exposes `simulation$: Observable<SimulationState>`
- [ ] 7.2 Implement `scan` accumulator on WS messages to maintain local state
- [ ] 7.3 Implement `shareReplay(1)` for multicast — student and admin views subscribe to same source
- [ ] 7.4 Implement derived selectors: `studentView$(studentId)`, `adminDashboard$`, `courseSection$(sectionId)`
- [ ] 7.5 Implement `SimulationControls` service: start, pause, resume, step, reset, setSpeed methods
- [ ] 7.6 Write **tests**: derived selectors return correct projections of SimulationState

## 8. Student Portal XState Machine

- [ ] 8.1 Implement `studentPortalMachine` with XState v5 `setup({ types: {} })`: Browsing, CartBuilding, Submitting, QueueWaiting, Enrolled, Waitlisted, Denied, Dropped
- [ ] 8.2 Implement `selectCourse` and `removeFromCart` transitions in Browsing/CartBuilding
- [ ] 8.3 Implement `submitCart` transition: emits enrollment events to simulation, transitions to QueueWaiting
- [ ] 8.4 Implement event-driven transitions: on simulation tick, check if any of student's enrollments changed status → update machine
- [ ] 8.5 Implement `dropCourse` transition: emits drop event
- [ ] 8.6 Write **tests**: machine transitions from Browsing → CartBuilding → Submitting → Enrolled for successful enrollment
- [ ] 8.7 Write **tests**: machine transitions from Browsing → CartBuilding → Submitting → QueueWaiting → Waitlisted for full course

## 9. Student Portal UI Components

- [ ] 9.1 Implement `StudentViewComponent` shell: subscribes to `studentView$`, renders current machine state
- [ ] 9.2 Implement `CourseCatalogComponent`: lists all sections with enrollment status badges, capacity bars, enroll/drop buttons
- [ ] 9.3 Implement `EnrollmentCartComponent`: shows selected courses before submission
- [ ] 9.4 Implement `EnrollmentTimelineComponent`: vertical timeline of student's enrollment events
- [ ] 9.5 Implement `StatusBadgeComponent`: renders CVA variant based on EnrollmentStatus
- [ ] 9.6 Implement `QueuePositionComponent`: shows live waitlist position with countdown for advisor holds

## 10. Admin Dashboard XState Machine

- [ ] 10.1 Implement `adminDashboardMachine` with XState v5: ViewingDashboard, ManagingCourses, ViewingReports
- [ ] 10.2 Implement `loadDashboardMetrics` transition: subscribes to `adminDashboard$` selector
- [ ] 10.3 Implement course CRUD transitions: createCourse, editCourse, deleteCourse, createSection, editSection, deleteSection
- [ ] 10.4 Implement simulation control transitions: pause, resume, stepForward, stepBackward, reset, setSpeed
- [ ] 10.5 Write **tests**: machine transitions between Dashboard → ManageCourses → ViewingReports and back
- [ ] 10.6 Write **tests**: createCourse transition updates context with new course

## 11. Admin Dashboard UI Components

- [ ] 11.1 Implement `AdminDashboardComponent` shell: subscribes to `adminDashboard$`, renders current machine state
- [ ] 11.2 Implement `EnrollmentMetricsComponent`: total enrolled, remaining capacity, waitlist depths, advisor-hold count
- [ ] 11.3 Implement `CourseManagementComponent`: ReactiveFormsModule forms for course/section CRUD
- [ ] 11.4 Implement `SimulationControlsComponent`: play/pause button, speed selector (1x/5x/20x), step forward/back, reset, seed input
- [ ] 11.5 Implement `PendingApprovalsComponent`: list of currently held enrollments with countdown timers
- [ ] 11.6 Implement `DemandHeatmapComponent`: grid of course sections colored by waitlist/capacity ratio

## 12. Real-Time Visualization Components

- [ ] 12.1 Implement `CapacityBarComponent`: animated bar with CVA fill-level variants, CSS transition on width change
- [ ] 12.2 Implement `TimelineScrubberComponent`: range input showing current tick, markers at significant events, supports drag to rewind
- [ ] 12.3 Implement `WaitlistDepthIndicatorComponent`: stacked bar showing enrolled + waitlisted with distinct colors
- [ ] 12.4 Implement `StatusBadgeComponent`: CVA variants with CSS animations (pulse for advisor hold)
- [ ] 12.5 Implement `EventLogListComponent`: scrollable list of recent enrollment events with auto-scroll

## 13. CVA Variant Definitions

- [ ] 13.1 Define `badgeVariants` in `src/app/shared/variants.ts`: enrolled (green), waitlisted (amber), denied (red), held (blue pulse), dropped (gray)
- [ ] 13.2 Define `capacityBarVariants`: empty, filling, nearlyFull, full, overfull
- [ ] 13.3 Define `heatmapCellVariants`: intensity scale from low (blue) to high (red)
- [ ] 13.4 Define `buttonVariants`: primary, secondary, danger, disabled
- [ ] 13.5 Define `timelineNodeVariants`: submitted, enrolled, waitlisted, denied, dropped — each with distinct icon and color

## 14. Integration & Polish

- [ ] 14.1 Wire student portal machine to Angular component tree with `@ngrx/component-store` or custom Observable bridge
- [ ] 14.2 Wire admin dashboard machine to Angular component tree
- [ ] 14.3 Implement student POV / admin POV toggle in app shell (simple route guard or component switch)
- [ ] 14.4 Add CSS transitions for capacity bar animation (0.3s ease on width)
- [ ] 14.5 Add CSS keyframe animation for advisor-hold pulse effect
- [ ] 14.6 Add demo seed presets: balanced, high-demand, advisor-heavy, empty-catalog
- [ ] 14.7 Verify full flow: seed → simulation runs → student submits cart → waitlist → advisor approves → enrolled, all visible in both POVs
- [ ] 14.8 Run `npm run test` — all unit tests pass
- [ ] 14.9 Run `npm run lint` — no lint errors
