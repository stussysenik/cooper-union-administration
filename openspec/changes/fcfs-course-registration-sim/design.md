## Context

This is a greenfield project to build a deterministic university course registration simulation. The stack is Angular 19 (shell + DI + RxJS), XState v5 (UI mode machines), Effect.ts (pure domain logic), Hono.js (WebSocket transport), and CVA + Tailwind (styling). The simulation is a self-contained monolith: all state is derived from a numeric seed, no database, no external services.

## Goals / Non-Goals

**Goals:**
- Deterministic, replayable simulation of FCFS course registration with advisor approval
- Dual POV: student (my enrollments, queue position) and admin (aggregate metrics, CRUD)
- Real-time visualization of seats filling, waitlists forming, approvals resolving
- Pure functional core (Effect.ts) with no side effects in domain logic
- XState machines for all UI interaction flows
- Under 40 source files; every file has a single responsibility

**Non-Goals:**
- Real distributed concurrency or horizontal scaling (single-machine simulation)
- Authentication or authorization (student vs admin is a toggle, not real auth)
- Persistent storage (state resets on refresh; deterministic seed enables replay)
- Production deployment or cloud infrastructure
- Mobile or responsive layout (desktop-only dashboard)

## Decisions

### Decision 1: Seed-derived determinism vs. server-authoritative simulation

**Chosen:** All student behavior is pre-computed from seed at simulation init. No server-side randomness.

**Rationale:** The `Seed → StudentBehavior[]` derivation runs once, producing: each student's course preferences (ranked list), enrollment timestamps (when they "wake up" and submit), whether each course requires advisor approval, and the advisor's response time and decision. The simulation engine then folds over ticks, processing events in timestamp order. This makes the entire trajectory reproducible from a single integer.

**Alternative considered:** Server processing each tick with fresh randomness. Rejected because it breaks reproducibility and moves complexity to the server for no gain.

### Decision 2: Effect.ts as the pure domain, not just an HTTP client

**Chosen:** Effect.ts defines all domain types (via `Schema`), all business rules (pure functions), and the tick pipeline (via `Effect.gen`). No I/O lives in Effect.ts — the pipeline is `Effect<never, never, SimulationState>` (no errors, no dependencies).

**Rationale:** This directly mirrors Scala ZIO patterns: the simulation is a pure value. XState machines consume it via RxJS subscriptions. Hono.js just broadcasts the result.

**Alternative considered:** Using XState alone with actors for everything. Rejected because XState actors couple logic to framework; pure Effect.ts functions are trivially testable without XState runtime.

### Decision 3: WebSocket transport vs. polling vs. SSE

**Chosen:** Hono.js WebSocket broadcasting state diffs on each tick.

**Rationale:** The simulation produces small diffs (<1KB per tick) at configurable intervals (16ms to 1000ms). WebSocket is zero-overhead compared to polling. Hono.js has native WebSocket support via `app.get("/ws", upgradeWebSocket(...))`. The server holds the canonical `currentState` and pushes diffs to all clients. Clients apply diffs via RxJS `scan` to maintain local state.

**Alternative considered:** SSE. Rejected because we want bidirectional (student submits enrollment, which needs to push to the queue). REST polling. Rejected for latency.

### Decision 4: Angular 19 with standalone components vs. React

**Chosen:** Angular 19 standalone components with `inject()` for DI.

**Rationale:** Angular's DI system maps directly to our SRP architecture — XState machines, RxJS stores, and CVA variants are all injectable services. `ReactiveFormsModule` gives us type-safe admin CRUD forms. Angular's `computed()` signals work alongside RxJS `shareReplay()` for efficient memoization of derived views.

**Alternative considered:** React with Zustand. Rejected because Angular's DI and RxJS interop is a better fit for the "services everywhere" architecture.

### Decision 5: CVA for all styling, no CSS-in-JS

**Chosen:** `cva` + `class-variance-authority` with Tailwind utility classes. All component variants are defined as pure functions.

**Rationale:** Enrollment status (enrolled, waitlisted, denied, held), capacity levels (empty, filling, full, overfull), and advisor states all need consistent color/iconography. CVA's variant API gives us compile-time safety for these. Tailwind keeps styles colocated in component templates.

## Risks / Trade-offs

- **[Risk] Seed determinism means no realistic randomness** → **Mitigation**: The seed controls ALL behavior. Different seeds produce different-but-reproducible scenarios. The UX includes a seed picker.
- **[Risk] WebSocket on Hono.js is not battle-tested for production scale** → **Accept**: This is a simulation demo, not a production system. Hono WebSocket handles our <10 concurrent client scale trivially.
- **[Risk] XState v5 API is still evolving** → **Mitigation**: Pin exact version. Use `setup({ types: {} })` pattern.
- **[Risk] Effect.ts learning curve** → **Mitigation**: Only use `Schema` for types and `Effect.gen` for pipelines. No advanced Effect features needed.

## Open Questions

- None. All architectural decisions resolved.
