import { describe, it, expect } from "vitest";
import { createPRNG, deriveStudentBehaviors } from "@simulation/seed";

describe("createPRNG", () => {
  it("produces deterministic sequence", () => {
    const rng1 = createPRNG(42);
    const rng2 = createPRNG(42);
    const seq1 = Array.from({ length: 10 }, () => rng1());
    const seq2 = Array.from({ length: 10 }, () => rng2());
    expect(seq1).toEqual(seq2);
  });

  it("different seeds produce different sequences", () => {
    const rng1 = createPRNG(42);
    const rng2 = createPRNG(99);
    const val1 = rng1();
    const val2 = rng2();
    expect(val1).not.toBe(val2);
  });

  it("produces values in [0, 1)", () => {
    const rng = createPRNG(42);
    for (let i = 0; i < 100; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("restarting from same seed produces identical sequence", () => {
    const rngA = createPRNG(123);
    const rngB = createPRNG(123);
    const seqA = [rngA(), rngA(), rngA()];
    const seqB = [rngB(), rngB(), rngB()];
    expect(seqA).toEqual(seqB);
  });
});

describe("deriveStudentBehaviors", () => {
  const studentIds = ["s1", "s2", "s3", "s4", "s5"];
  const sectionIds = ["cs101-01", "cs101-02", "math201-01", "phys101-01", "engl101-01"];
  const sectionMajors = new Map([
    ["cs101-01", "CS"],
    ["cs101-02", "CS"],
    ["math201-01", "MATH"],
    ["phys101-01", "PHYS"],
    ["engl101-01", "ENGL"],
  ]);
  const studentMajors = new Map([
    ["s1", "CS"],
    ["s2", "CS"],
    ["s3", "MATH"],
    ["s4", "PHYS"],
    ["s5", "CS"],
  ]);

  it("produces identical behaviors for same seed", () => {
    const config = { seed: 42, registrationStartTick: 10, registrationDuration: 50 };
    const b1 = deriveStudentBehaviors(studentIds, sectionIds, sectionMajors, studentMajors, config);
    const b2 = deriveStudentBehaviors(studentIds, sectionIds, sectionMajors, studentMajors, config);

    for (const sid of studentIds) {
      expect(b1.get(sid)!.preferences).toEqual(b2.get(sid)!.preferences);
      expect(b1.get(sid)!.submitTick).toBe(b2.get(sid)!.submitTick);
    }
  });

  it("different seeds produce different preferences", () => {
    const b1 = deriveStudentBehaviors(studentIds, sectionIds, sectionMajors, studentMajors, {
      seed: 42,
      registrationStartTick: 10,
      registrationDuration: 50,
    });
    const b2 = deriveStudentBehaviors(studentIds, sectionIds, sectionMajors, studentMajors, {
      seed: 99,
      registrationStartTick: 10,
      registrationDuration: 50,
    });

    let sameCount = 0;
    for (const sid of studentIds) {
      const p1 = b1.get(sid)!.preferences.join(",");
      const p2 = b2.get(sid)!.preferences.join(",");
      if (p1 === p2) sameCount++;
    }
    // Most students should have different preferences due to shuffle
    expect(sameCount).toBeLessThan(studentIds.length);
  });

  it("every student gets 3-6 preferences", () => {
    const behaviors = deriveStudentBehaviors(studentIds, sectionIds, sectionMajors, studentMajors, {
      seed: 42,
      registrationStartTick: 10,
      registrationDuration: 50,
    });
    for (const [, b] of behaviors) {
      expect(b.preferences.length).toBeGreaterThanOrEqual(3);
      expect(b.preferences.length).toBeLessThanOrEqual(6);
    }
  });

  it("submit ticks are within registration window", () => {
    const behaviors = deriveStudentBehaviors(studentIds, sectionIds, sectionMajors, studentMajors, {
      seed: 42,
      registrationStartTick: 10,
      registrationDuration: 50,
    });
    for (const [, b] of behaviors) {
      expect(b.submitTick).toBeGreaterThanOrEqual(10);
      expect(b.submitTick).toBeLessThan(70); // 10 + 50 = 60, plus any jitter
    }
  });
});
