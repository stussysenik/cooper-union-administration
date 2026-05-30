import type { StudentId, SectionId, StudentBehavior } from "@core/types";

// mulberry32: deterministic 32-bit PRNG. Pure function.
// Each call returns [value, nextState].
export type PRNG = () => number;

export function createPRNG(seed: number): PRNG {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick a random element from array using PRNG
function pick<T>(arr: readonly T[], rng: PRNG): T {
  return arr[Math.floor(rng() * arr.length)]!;
}

// Shuffle array in-place (Fisher-Yates), returns new array
function shuffle<T>(arr: readonly T[], rng: PRNG): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = result[i]!;
    result[i] = result[j]!;
    result[j] = tmp;
  }
  return result;
}

// Generate a ranked list of k sections, biased by major
function derivePreferences(
  studentId: StudentId,
  major: string,
  sectionIds: readonly SectionId[],
  sectionMajors: ReadonlyMap<SectionId, string>,
  rng: PRNG,
): SectionId[] {
  const allSections = [...sectionIds];
  const majorSections = allSections.filter(
    (s) => sectionMajors.get(s) === major,
  );
  const otherSections = allSections.filter(
    (s) => sectionMajors.get(s) !== major,
  );

  // Prioritize major-matching sections, shuffle within groups
  const prefs = [...shuffle(majorSections, rng), ...shuffle(otherSections, rng)];

  // Each student wants 3-6 courses
  const count = Math.floor(rng() * 4) + 3;
  return prefs.slice(0, Math.min(count, prefs.length));
}

// Derive when this student submits enrollment
function deriveSubmitTick(
  registrationStartTick: number,
  registrationDuration: number,
  rng: PRNG,
): number {
  // Most students submit early (exponential-ish distribution)
  // 70% in first 20% of window, 25% in middle, 5% late
  const roll = rng();
  if (roll < 0.7) {
    return registrationStartTick + Math.floor(rng() * registrationDuration * 0.2);
  } else if (roll < 0.95) {
    return registrationStartTick + Math.floor(rng() * registrationDuration * 0.5);
  } else {
    return registrationStartTick + Math.floor(rng() * registrationDuration);
  }
}

// Derive advisor override: does this student-section pair need approval?
function deriveAdvisorOverride(
  studentId: StudentId,
  sectionId: SectionId,
  submitTick: number,
  rng: PRNG,
): {
  requiresApproval: boolean;
  resolveTick: number;
  approved: boolean;
} {
  const roll = rng();
  // 20% of enrollments require advisor approval
  if (roll > 0.2) {
    return { requiresApproval: false, resolveTick: 0, approved: true };
  }

  // Advisor responds 2-8 ticks after submission
  const resolveTick = submitTick + 2 + Math.floor(rng() * 7);
  // 80% approval rate
  const approved = rng() < 0.8;

  return { requiresApproval: true, resolveTick, approved };
}

export interface SeedConfig {
  readonly seed: number;
  readonly registrationStartTick: number;
  readonly registrationDuration: number;
}

export function deriveStudentBehaviors(
  studentIds: readonly StudentId[],
  sectionIds: readonly SectionId[],
  sectionMajors: ReadonlyMap<SectionId, string>,
  studentMajors: ReadonlyMap<StudentId, string>,
  config: SeedConfig,
): ReadonlyMap<StudentId, StudentBehavior> {
  const rng = createPRNG(config.seed);
  const results = new Map<StudentId, StudentBehavior>();

  for (const sid of studentIds) {
    const major = studentMajors.get(sid) ?? "Undeclared";
    const submitTick = deriveSubmitTick(
      config.registrationStartTick,
      config.registrationDuration,
      rng,
    );
    const preferences = derivePreferences(sid, major, sectionIds, sectionMajors, rng);

    const advisorOverrides = new Map<
      SectionId,
      { requiresApproval: boolean; resolveTick: number; approved: boolean }
    >();
    for (const pref of preferences) {
      advisorOverrides.set(pref, deriveAdvisorOverride(sid, pref, submitTick, rng));
    }

    results.set(sid, {
      studentId: sid,
      preferences,
      submitTick,
      advisorOverrides,
    });
  }

  return results;
}
