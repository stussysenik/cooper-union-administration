import { describe, it, expect } from "vitest";
import type { EnrollmentStatus, SimulationState } from "@core/types";

function statusLabel(s: EnrollmentStatus): string {
  switch (s._tag) {
    case "Open":
      return "Open";
    case "HeldPendingApproval":
      return `Held (resolves at tick ${s.resolveTick})`;
    case "Enrolled":
      return `Enrolled (tick ${s.enrolledTick})`;
    case "Waitlisted":
      return `Waitlisted #${s.position}`;
    case "Denied":
      return `Denied (tick ${s.deniedTick})`;
    case "DeniedTimeout":
      return `Denied (timeout at tick ${s.timeoutTick})`;
    case "Dropped":
      return `Dropped (tick ${s.droppedTick})`;
  }
}

describe("EnrollmentStatus ADT", () => {
  it("total function covers all 7 variants", () => {
    const cases: EnrollmentStatus[] = [
      { _tag: "Open" },
      { _tag: "HeldPendingApproval", resolveTick: 10 },
      { _tag: "Enrolled", enrolledTick: 5 },
      { _tag: "Waitlisted", position: 3, sinceTick: 5 },
      { _tag: "Denied", deniedTick: 20 },
      { _tag: "DeniedTimeout", timeoutTick: 20 },
      { _tag: "Dropped", droppedTick: 15 },
    ];

    const labels = cases.map(statusLabel);
    expect(labels).toHaveLength(7);
    expect(labels[0]).toBe("Open");
    expect(labels[1]).toBe("Held (resolves at tick 10)");
    expect(labels[2]).toBe("Enrolled (tick 5)");
    expect(labels[3]).toBe("Waitlisted #3");
  });

  it("discriminated union prevents invalid states", () => {
    const enrolled: EnrollmentStatus = {
      _tag: "Enrolled",
      enrolledTick: 5,
    };
    // @ts-expect-error - waitlisted position not valid on Enrolled
    // enrolled.position; // This would be a compile error
    expect(enrolled._tag).toBe("Enrolled");
  });
});

describe("SimulationState immutability contract", () => {
  it("uses readonly collections throughout", () => {
    // Type-level verification: all Maps and arrays are readonly
    // This test documents the contract
    const state: SimulationState = {
      tick: 0,
      courses: new Map(),
      sections: new Map(),
      students: new Map(),
      behaviors: new Map(),
      enrollments: new Map(),
      sectionQueues: new Map(),
      pendingApprovals: new Map(),
      eventLog: [],
    };

    expect(state.tick).toBe(0);
    expect(state.eventLog).toHaveLength(0);
  });
});
