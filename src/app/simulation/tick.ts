import type { SimulationState, StudentView, AdminView, SectionMetrics, SectionId, FacultyView, FacultyCourseView } from "@core/types";
import { processEnrollment, resolveAdvisorApprovals, getEnrollment } from "./engine";
import { deriveStudentBehaviors, type SeedConfig } from "./seed";

// T1: (SimulationState, Tick) → SimulationState
// The fold operation over time.
export function processTick(state: SimulationState): SimulationState {
  const tick = state.tick;
  let next = { ...state };

  // 1. Process new enrollment submissions for this tick
  for (const [studentId, behavior] of state.behaviors) {
    if (behavior.submitTick === tick) {
      for (const sectionId of behavior.preferences) {
        // Stop submitting if already enrolled in enough (success or held)
        const status = getEnrollment(next, studentId, sectionId);
        if (status._tag === "Enrolled" || status._tag === "HeldPendingApproval") {
          break; // Stop processing further preferences for this student
        }
        if (status._tag === "Open") {
          next = processEnrollment(next, studentId, sectionId, tick);
          const newStatus = getEnrollment(next, studentId, sectionId);
          // If enrolled or held, stop processing further preferences
          if (newStatus._tag === "Enrolled" || newStatus._tag === "HeldPendingApproval") {
            break;
          }
        }
      }
    }
  }

  // 2. Resolve advisor approvals due at this tick
  next = resolveAdvisorApprovals(next, tick);

  // 3. Advance tick
  return { ...next, tick: tick + 1 };
}

// Run simulation for N ticks, returning final state
export function runSimulation(initialState: SimulationState, ticks: number): SimulationState {
  let state = initialState;
  for (let i = 0; i < ticks; i++) {
    state = processTick(state);
  }
  return state;
}

// Run simulation returning all intermediate states (for timeline scrubber)
export function runSimulationWithHistory(
  initialState: SimulationState,
  ticks: number,
): SimulationState[] {
  const history: SimulationState[] = [initialState];
  let state = initialState;
  for (let i = 0; i < ticks; i++) {
    state = processTick(state);
    history.push(state);
  }
  return history;
}

// T2a: SimulationState → StudentView (projection)
export function projectStudentView(
  state: SimulationState,
  studentId: string,
): StudentView | null {
  const student = state.students.get(studentId);
  if (!student) return null;

  const allStatuses = state.enrollments.get(studentId);
  if (!allStatuses) {
    return {
      student,
      pending: [],
      enrolled: [],
      waitlisted: [],
      events: state.eventLog.filter((e) => e.studentId === studentId),
    };
  }

  const enrolled: StudentView["enrolled"] = [];
  const waitlisted: StudentView["waitlisted"] = [];
  const pending: StudentView["pending"] = [];

  for (const [sectionId, status] of allStatuses) {
    const section = state.sections.get(sectionId);
    if (!section) continue;
    const course = state.courses.get(section.courseId);
    if (!course) continue;

    if (status._tag === "Enrolled") {
      enrolled.push({ section, course, status: "Enrolled" });
    } else if (status._tag === "Waitlisted") {
      waitlisted.push({ section, course, position: status.position });
    } else {
      pending.push({ section, course, status });
    }
  }

  return {
    student,
    pending,
    enrolled,
    waitlisted,
    events: state.eventLog.filter((e) => e.studentId === studentId),
  };
}

// T2b: SimulationState → AdminView (aggregate projection)
export function projectAdminView(state: SimulationState): AdminView {
  let totalEnrollments = 0;
  let totalWaitlisted = 0;
  const metrics: SectionMetrics[] = [];

  for (const [sectionId, section] of state.sections) {
    const course = state.courses.get(section.courseId);
    if (!course) continue;

    let enrolled = 0;
    let waitlistDepth = 0;
    let heldCount = 0;

    for (const [, studentMap] of state.enrollments) {
      const status = studentMap.get(sectionId);
      if (!status) continue;
      switch (status._tag) {
        case "Enrolled":
          enrolled++;
          totalEnrollments++;
          break;
        case "HeldPendingApproval":
          heldCount++;
          break;
        case "Waitlisted":
          waitlistDepth++;
          totalWaitlisted++;
          break;
      }
    }

    metrics.push({
      section,
      course,
      enrolled,
      capacity: section.capacity,
      waitlistDepth,
      heldCount,
      fillRatio: section.capacity > 0 ? enrolled / section.capacity : 0,
    });
  }

  return {
    tick: state.tick,
    totalStudents: state.students.size,
    totalSections: state.sections.size,
    totalEnrollments,
    totalWaitlisted,
    metrics: [...metrics].sort((a, b) => b.waitlistDepth - a.waitlistDepth),
    pendingApprovals: [], // populated elsewhere
  };
}

// T2c: SimulationState → FacultyView (instructor projection)
export function projectFacultyView(
  state: SimulationState,
  instructorName: string,
): FacultyView {
  const courseViews: FacultyCourseView[] = [];

  for (const [sectionId, section] of state.sections) {
    if (section.instructor !== instructorName) continue;
    const course = state.courses.get(section.courseId);
    if (!course) continue;

    const enrolled: FacultyCourseView["enrolled"] = [];
    const pending: FacultyCourseView["pending"] = [];
    const waitlisted: FacultyCourseView["waitlisted"] = [];

    for (const [studentId, studentMap] of state.enrollments) {
      const status = studentMap.get(sectionId);
      if (!status) continue;
      const student = state.students.get(studentId);
      if (!student) continue;

      if (status._tag === "Enrolled") {
        enrolled.push({ student, since: status.enrolledTick });
      } else if (status._tag === "HeldPendingApproval") {
        const behavior = state.behaviors.get(studentId);
        const override = behavior?.advisorOverrides.get(sectionId);
        pending.push({
          student,
          resolveTick: status.resolveTick,
          predictedApproval: override?.approved ?? false,
        });
      } else if (status._tag === "Waitlisted") {
        waitlisted.push({ student, position: status.position });
      }
    }

    courseViews.push({
      section,
      course,
      enrolled,
      pending,
      waitlisted,
      stats: {
        enrolled: enrolled.length,
        capacity: section.capacity,
        waitlistDepth: waitlisted.length,
        pendingCount: pending.length,
      },
    });
  }

  return {
    instructorName,
    courses: courseViews,
    totalStudents: courseViews.reduce((s, c) => s + c.stats.enrolled, 0),
    totalPending: courseViews.reduce((s, c) => s + c.stats.pendingCount, 0),
  };
}

// Build demo data: courses, sections, students
export interface DemoConfig {
  readonly seed: number;
  readonly studentCount: number;
  readonly sections: readonly {
    id: string;
    courseId: string;
    code: string;
    instructor: string;
    capacity: number;
    schedule: string;
  }[];
}

export function createInitialState(config: DemoConfig, seedConfig: SeedConfig): SimulationState {
  const courses = new Map([
    ["cs101", { id: "cs101", code: "CS101", name: "Introduction to Computer Science", department: "CS", credits: 4 }],
    ["cs201", { id: "cs201", code: "CS201", name: "Data Structures & Algorithms", department: "CS", credits: 4 }],
    ["math101", { id: "math101", code: "MATH101", name: "Calculus I", department: "MATH", credits: 4 }],
    ["math201", { id: "math201", code: "MATH201", name: "Linear Algebra", department: "MATH", credits: 3 }],
    ["phys101", { id: "phys101", code: "PHYS101", name: "Physics I: Mechanics", department: "PHYS", credits: 4 }],
    ["engl101", { id: "engl101", code: "ENGL101", name: "English Composition", department: "ENGL", credits: 3 }],
    ["hist101", { id: "hist101", code: "HIST101", name: "World History", department: "HIST", credits: 3 }],
    ["art101", { id: "art101", code: "ART101", name: "Introduction to Studio Art", department: "ART", credits: 3 }],
  ]);

  const sections = new Map<SectionId, (typeof config.sections)[number]>();
  const sectionMajors = new Map<string, string>();

  for (const s of config.sections) {
    sections.set(s.id, s);
    const course = courses.get(s.courseId);
    if (course) {
      sectionMajors.set(s.id, course.department);
    }
  }

  const majors = ["CS", "MATH", "PHYS", "ENGL"];
  const students = new Map<string, { id: string; name: string; major: string; year: 1 | 2 | 3 | 4 }>();
  const studentMajors = new Map<string, string>();

  for (let i = 0; i < config.studentCount; i++) {
    const id = `s${i}`;
    const major = majors[i % majors.length]!;
    students.set(id, {
      id,
      name: `Student ${i}`,
      major,
      year: ((i % 4) + 1) as 1 | 2 | 3 | 4,
    });
    studentMajors.set(id, major);
  }

  const sectionIds = [...sections.keys()];
  const behaviors = deriveStudentBehaviors(
    [...students.keys()],
    sectionIds,
    sectionMajors,
    studentMajors,
    seedConfig,
  );

  return {
    tick: 0,
    courses,
    sections,
    students,
    behaviors,
    enrollments: new Map(),
    sectionQueues: new Map(),
    pendingApprovals: new Map(),
    eventLog: [],
  };
}
