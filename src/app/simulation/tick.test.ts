import { describe, it, expect } from "vitest";
import { processTick, runSimulation, createInitialState } from "@simulation/tick";
import type { SimulationState } from "@core/types";

const demoConfig = {
  seed: 42,
  studentCount: 20,
  sections: [
    { id: "cs101-01", courseId: "cs101", code: "CS101-01", instructor: "Dr. Turing", capacity: 15, schedule: "MWF 10:00" },
    { id: "cs201-01", courseId: "cs201", code: "CS201-01", instructor: "Dr. Knuth", capacity: 12, schedule: "TR 11:00" },
    { id: "math101-01", courseId: "math101", code: "MATH101-01", instructor: "Dr. Gauss", capacity: 20, schedule: "MWF 09:00" },
    { id: "math201-01", courseId: "math201", code: "MATH201-01", instructor: "Dr. Noether", capacity: 15, schedule: "TR 14:00" },
    { id: "phys101-01", courseId: "phys101", code: "PHYS101-01", instructor: "Dr. Feynman", capacity: 10, schedule: "MWF 13:00" },
  ],
};

function initState(seed: number): SimulationState {
  return createInitialState(demoConfig, { seed, registrationStartTick: 10, registrationDuration: 40 });
}

describe("processTick", () => {
  it("advances tick by 1", () => {
    const state = initState(42);
    const next = processTick(state);
    expect(next.tick).toBe(1);
  });

  it("processes enrollments at student's submit tick", () => {
    const state = initState(42);
    // Run to tick 15 when many students should have submitted
    const final = runSimulation(state, 50);
    expect(final.eventLog.length).toBeGreaterThan(0);
    // At least one enrollment event
    const submits = final.eventLog.filter((e) => e.type === "submit");
    expect(submits.length).toBeGreaterThan(0);
  });

  it("preserves determinism across replays", () => {
    const s1 = runSimulation(initState(42), 50);
    const s2 = runSimulation(initState(42), 50);

    expect(s1.tick).toBe(s2.tick);
    expect(s1.eventLog.length).toBe(s2.eventLog.length);

    for (let i = 0; i < s1.eventLog.length; i++) {
      expect(s1.eventLog[i]).toEqual(s2.eventLog[i]);
    }
  });

  it("different seeds produce different event logs", () => {
    const s1 = runSimulation(initState(42), 50);
    const s2 = runSimulation(initState(99), 50);

    // Not byte-for-byte identical
    const sameLength = s1.eventLog.length === s2.eventLog.length;
    const allMatch = s1.eventLog.every(
      (e, i) => JSON.stringify(e) === JSON.stringify(s2.eventLog[i]),
    );

    // Either different length or different content
    expect(sameLength && allMatch).toBe(false);
  });

  it("no section exceeds capacity at any tick", () => {
    const initialState = initState(42);
    let state = initialState;

    for (let t = 0; t < 100; t++) {
      state = processTick(state);

      for (const [sectionId, section] of state.sections) {
        let enrolledCount = 0;
        for (const [, studentMap] of state.enrollments) {
          const status = studentMap.get(sectionId);
          if (status?._tag === "Enrolled" || status?._tag === "HeldPendingApproval") {
            enrolledCount++;
          }
        }
        expect(enrolledCount).toBeLessThanOrEqual(section.capacity);
      }
    }
  });
});

describe("runSimulation", () => {
  it("returns state at correct tick after N ticks", () => {
    const state = initState(42);
    const final = runSimulation(state, 30);
    expect(final.tick).toBe(30);
  });

  it("produces consistent event log across runs", () => {
    const final1 = runSimulation(initState(42), 60);
    const final2 = runSimulation(initState(42), 60);

    expect(final1.eventLog).toEqual(final2.eventLog);
  });
});
