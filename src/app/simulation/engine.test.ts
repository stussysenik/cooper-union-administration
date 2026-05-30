import { describe, it, expect } from "vitest";
import type { SimulationState } from "@core/types";
import {
  processEnrollment,
  resolveAdvisorApprovals,
  processDrop,
  promoteNextWaitlisted,
} from "@simulation/engine";

function emptyState(): SimulationState {
  return {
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
}

function makeState(overrides: Partial<SimulationState>): SimulationState {
  return { ...emptyState(), ...overrides };
}

describe("processEnrollment (FCFS)", () => {
  const section = { id: "cs101-01", courseId: "cs101", code: "CS101", instructor: "Dr. A", capacity: 2, schedule: "MWF 10:00" };
  const studentA = { id: "a", name: "Alice", major: "CS", year: 1 as const };
  const studentB = { id: "b", name: "Bob", major: "CS", year: 1 as const };
  const studentC = { id: "c", name: "Carol", major: "CS", year: 1 as const };

  const base = makeState({
    tick: 10,
    sections: new Map([["cs101-01", section]]),
    students: new Map([["a", studentA], ["b", studentB], ["c", studentC]]),
    behaviors: new Map([
      ["a", { studentId: "a", preferences: ["cs101-01"], submitTick: 10, advisorOverrides: new Map() }],
      ["b", { studentId: "b", preferences: ["cs101-01"], submitTick: 15, advisorOverrides: new Map() }],
      ["c", { studentId: "c", preferences: ["cs101-01"], submitTick: 20, advisorOverrides: new Map() }],
    ]),
    enrollments: new Map(),
    sectionQueues: new Map(),
  });

  it("enrolls student when capacity available", () => {
    const next = processEnrollment(base, "a", "cs101-01", 10);
    const status = next.enrollments.get("a")?.get("cs101-01");
    expect(status?._tag).toBe("Enrolled");
  });

  it("waitlists student when section is full", () => {
    const s1 = processEnrollment(base, "a", "cs101-01", 10);
    const s2 = processEnrollment(s1, "b", "cs101-01", 15);
    const s3 = processEnrollment(s2, "c", "cs101-01", 20);

    const aStatus = s3.enrollments.get("a")?.get("cs101-01");
    const bStatus = s3.enrollments.get("b")?.get("cs101-01");
    const cStatus = s3.enrollments.get("c")?.get("cs101-01");

    expect(aStatus?._tag).toBe("Enrolled");
    expect(bStatus?._tag).toBe("Enrolled");
    expect(cStatus?._tag).toBe("Waitlisted");
    if (cStatus?._tag === "Waitlisted") {
      expect(cStatus.position).toBe(1);
    }
  });

  it("logs enrollment events in order", () => {
    const s1 = processEnrollment(base, "a", "cs101-01", 10);
    const s2 = processEnrollment(s1, "b", "cs101-01", 15);

    expect(s2.eventLog).toHaveLength(2);
    expect(s2.eventLog[0]!.tick).toBe(10);
    expect(s2.eventLog[1]!.tick).toBe(15);
  });
});

describe("advisor approval", () => {
  const section = { id: "cs101-01", courseId: "cs101", code: "CS101", instructor: "Dr. A", capacity: 1, schedule: "MWF 10:00" };
  const studentA = { id: "a", name: "Alice", major: "CS", year: 1 as const };

  it("puts enrollment in HeldPendingApproval when advisor required", () => {
    const state = makeState({
      tick: 5,
      sections: new Map([["cs101-01", section]]),
      students: new Map([["a", studentA]]),
      behaviors: new Map([["a", {
        studentId: "a",
        preferences: ["cs101-01"],
        submitTick: 5,
        advisorOverrides: new Map([["cs101-01", { requiresApproval: true, resolveTick: 12, approved: true }]]),
      }]]),
      enrollments: new Map(),
      sectionQueues: new Map(),
    });

    const next = processEnrollment(state, "a", "cs101-01", 5);
    const status = next.enrollments.get("a")?.get("cs101-01");
    expect(status?._tag).toBe("HeldPendingApproval");
    if (status?._tag === "HeldPendingApproval") {
      expect(status.resolveTick).toBe(12);
    }
  });

  it("approves enrollment at resolve tick", () => {
    const state = makeState({
      tick: 5,
      sections: new Map([["cs101-01", section]]),
      students: new Map([["a", studentA]]),
      behaviors: new Map([["a", {
        studentId: "a",
        preferences: ["cs101-01"],
        submitTick: 5,
        advisorOverrides: new Map([["cs101-01", { requiresApproval: true, resolveTick: 12, approved: true }]]),
      }]]),
      enrollments: new Map([["a", new Map([["cs101-01", { _tag: "HeldPendingApproval" as const, resolveTick: 12 }]])]]),
      sectionQueues: new Map([["cs101-01", ["a"]]]),
    });

    const next = resolveAdvisorApprovals(state, 12);
    const status = next.enrollments.get("a")?.get("cs101-01");
    expect(status?._tag).toBe("Enrolled");
  });

  it("denies and releases seat for waitlist promotion", () => {
    const studentB = { id: "b", name: "Bob", major: "CS", year: 1 as const };
    const state = makeState({
      tick: 5,
      sections: new Map([["cs101-01", section]]),
      students: new Map([["a", studentA], ["b", studentB]]),
      behaviors: new Map([
        ["a", {
          studentId: "a",
          preferences: ["cs101-01"],
          submitTick: 5,
          advisorOverrides: new Map([["cs101-01", { requiresApproval: true, resolveTick: 12, approved: false }]]),
        }],
        ["b", {
          studentId: "b",
          preferences: ["cs101-01"],
          submitTick: 15,
          advisorOverrides: new Map([["cs101-01", { requiresApproval: false, resolveTick: 0, approved: true }]]),
        }],
      ]),
      enrollments: new Map([
        ["a", new Map([["cs101-01", { _tag: "HeldPendingApproval" as const, resolveTick: 12 }]])],
        ["b", new Map([["cs101-01", { _tag: "Waitlisted" as const, position: 1, sinceTick: 8 }]])],
      ]),
      sectionQueues: new Map([["cs101-01", ["a", "b"]]]),
    });

    const next = resolveAdvisorApprovals(state, 12);
    const aStatus = next.enrollments.get("a")?.get("cs101-01");
    const bStatus = next.enrollments.get("b")?.get("cs101-01");

    expect(aStatus?._tag).toBe("Denied");
    expect(bStatus?._tag).toBe("Enrolled");
  });
});

describe("processDrop", () => {
  const section = { id: "cs101-01", courseId: "cs101", code: "CS101", instructor: "Dr. A", capacity: 1, schedule: "MWF 10:00" };
  const studentA = { id: "a", name: "Alice", major: "CS", year: 1 as const };
  const studentB = { id: "b", name: "Bob", major: "CS", year: 1 as const };

  it("releases seat and promotes waitlisted student", () => {
    const state = makeState({
      tick: 5,
      sections: new Map([["cs101-01", section]]),
      students: new Map([["a", studentA], ["b", studentB]]),
      behaviors: new Map(),
      enrollments: new Map([
        ["a", new Map([["cs101-01", { _tag: "Enrolled" as const, enrolledTick: 5 }]])],
        ["b", new Map([["cs101-01", { _tag: "Waitlisted" as const, position: 1, sinceTick: 8 }]])],
      ]),
      sectionQueues: new Map([["cs101-01", ["a", "b"]]]),
    });

    const next = processDrop(state, "a", "cs101-01", 20);
    const aStatus = next.enrollments.get("a")?.get("cs101-01");
    const bStatus = next.enrollments.get("b")?.get("cs101-01");

    expect(aStatus?._tag).toBe("Dropped");
    expect(bStatus?._tag).toBe("Enrolled");
  });
});

describe("promoteNextWaitlisted", () => {
  const section = { id: "cs101-01", courseId: "cs101", code: "CS101", instructor: "Dr. A", capacity: 1, schedule: "MWF 10:00" };
  const studentB = { id: "b", name: "Bob", major: "CS", year: 1 as const };

  it("waitlist cascade: promoting position 1 shifts position 2 to 1", () => {
    const studentC = { id: "c", name: "Carol", major: "CS", year: 1 as const };
    const state = makeState({
      tick: 5,
      sections: new Map([["cs101-01", section]]),
      students: new Map([["b", studentB], ["c", studentC]]),
      behaviors: new Map([
        ["b", { studentId: "b", preferences: ["cs101-01"], submitTick: 5, advisorOverrides: new Map() }],
        ["c", { studentId: "c", preferences: ["cs101-01"], submitTick: 10, advisorOverrides: new Map() }],
      ]),
      enrollments: new Map([
        ["b", new Map([["cs101-01", { _tag: "Waitlisted" as const, position: 1, sinceTick: 8 }]])],
        ["c", new Map([["cs101-01", { _tag: "Waitlisted" as const, position: 2, sinceTick: 10 }]])],
      ]),
      sectionQueues: new Map([["cs101-01", ["b", "c"]]]),
    });

    const next = promoteNextWaitlisted(state, "cs101-01", 15);
    const bStatus = next.enrollments.get("b")?.get("cs101-01");
    const cStatus = next.enrollments.get("c")?.get("cs101-01");

    expect(bStatus?._tag).toBe("Enrolled");
    if (cStatus?._tag === "Waitlisted") {
      expect(cStatus.position).toBe(1);
    }
  });
});
