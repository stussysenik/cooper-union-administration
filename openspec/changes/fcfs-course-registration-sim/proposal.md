## Why

University course registration is a deceptively hard distributed-systems problem disguised as a CRUD app. FCFS enrollment with advisor approval introduces partial ordering (human-in-the-loop breaks total ordering), waitlist promotion is a state-mutation cascade, and the thundering-herd at registration-open time creates race conditions that naive REST architectures cannot handle. This change builds a deterministic, observable simulation that makes these problems visible — treating the registration queue as the first-class primitive — using Effect.ts for pure domain logic, RxJS for reactive streaming, XState v5 for UI orchestration, and Angular 19 for the shell.

## What Changes

- **Pure simulation engine** in Effect.ts: `(DeterministicSeed, Tick) → SimulationState` — a fold over time, fully reproducible
- **FCFS enrollment** with advisor-approval-as-visible-state: seats transition through Held → Enrolled or Held → Released, with deterministic advisor response times derived from seed
- **Waitlist engine** as a priority queue: when a seat releases, position N becomes position N-1 in a single atomic promotion
- **Student portal** (Angular + XState): browse catalog, build cart, submit enrollment, watch real-time queue position change via RxJS stream
- **Admin dashboard** (Angular + XState): CRUD courses/sections, watch enrollment fill-up in real time, view demand heatmap and waitlist pressure
- **WebSocket transport** via Hono.js: broadcasts state diffs from the simulation engine to all connected clients at each tick
- **CVA-styled components** for all UI: enrollment status badges, capacity bars, advisor-hold indicators, urgency levels

## Capabilities

### New Capabilities

- `deterministic-simulation-engine`: Pure functional engine that derives all student behavior (course preferences, advisor outcomes, enrollment timing) from a single numeric seed. Produces identical trajectories on replay. The engine is an Effect.ts pipeline: `Seed → StudentPrefs[] → RegistrationQueue → Tick Folding → SimulationState`.
- `fcfs-enrollment`: FCFS enrollment with advisor-approval state machine. Each seat has states: Open, HeldPendingApproval, Enrolled, Waitlisted. Advisor approval is a deterministic filter derived from seed with a tick-based timeout. Waitlist promotion is atomic cascade on seat release.
- `student-portal`: Student-facing view with XState-driven state: Browsing → CartBuilding → Submitting → QueueWaiting → Enrolled | Waitlisted | Denied. Real-time position updates via RxJS stream from shared simulation store.
- `admin-dashboard`: Admin view with XState-driven state: ViewingDashboard → ManagingCourses → ViewingReports. Real-time enrollment metrics, capacity fill bars, waitlist depth, demand heatmap. CRUD for courses and sections.
- `real-time-visualization`: Animated capacity bars, queue-depth indicators, timeline scrubber (rewind/forward simulation), status badges with CVA variants. Both student POV (my enrollments) and admin POV (aggregate view).

## Impact

- **New project**: Greenfield Angular 19 + Effect.ts + XState v5 + RxJS + Hono.js + CVA monorepo
- **Runtime dependencies**: @effect/schema, xstate, rxjs, @angular/core, hono, cva, class-variance-authority, tailwindcss
- **No database**: State is derived from seed + tick; no persistence needed for deterministic simulation
- **No external services**: Self-contained simulation; no cloud, no auth, no third-party APIs
