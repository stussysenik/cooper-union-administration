// Algebraic Data Types for the University Registration Simulation
// Mathematically: |EnrollmentStatus| = 7 variants (sum type)
// State = Courses × Sections × Students × Enrollments × EventLog

export type StudentId = string;
export type SectionId = string;
export type CourseId = string;

export interface Student {
  readonly id: StudentId;
  readonly name: string;
  readonly major: string;
  readonly year: 1 | 2 | 3 | 4;
}

export interface Course {
  readonly id: CourseId;
  readonly code: string;
  readonly name: string;
  readonly department: string;
  readonly credits: number;
}

export interface Section {
  readonly id: SectionId;
  readonly courseId: CourseId;
  readonly code: string;
  readonly instructor: string;
  readonly capacity: number;
  readonly schedule: string;
}

// Sum type: 7 variants. Each variant is a total state — no null checks needed.
export type EnrollmentStatus =
  | { readonly _tag: "Open" }
  | { readonly _tag: "HeldPendingApproval"; readonly resolveTick: number }
  | { readonly _tag: "Enrolled"; readonly enrolledTick: number }
  | { readonly _tag: "Waitlisted"; readonly position: number; readonly sinceTick: number }
  | { readonly _tag: "Denied"; readonly deniedTick: number }
  | { readonly _tag: "DeniedTimeout"; readonly timeoutTick: number }
  | { readonly _tag: "Dropped"; readonly droppedTick: number };

export type EnrollmentEventType =
  | "submit"
  | "approve"
  | "deny"
  | "timeout"
  | "promote"
  | "drop";

export interface EnrollmentEvent {
  readonly tick: number;
  readonly studentId: StudentId;
  readonly sectionId: SectionId;
  readonly type: EnrollmentEventType;
  readonly result: EnrollmentStatus;
}

export interface PendingApproval {
  readonly studentId: StudentId;
  readonly sectionId: SectionId;
  readonly resolveTick: number;
  readonly approved: boolean;
}

export interface StudentBehavior {
  readonly studentId: StudentId;
  readonly preferences: readonly SectionId[];
  readonly submitTick: number;
  readonly advisorOverrides: ReadonlyMap<
    SectionId,
    {
      readonly requiresApproval: boolean;
      readonly resolveTick: number;
      readonly approved: boolean;
    }
  >;
}

// The simulation state is an immutable value.
// Every transformation returns a new SimulationState.
// enrollments[studentId][sectionId] -> EnrollmentStatus
export interface SimulationState {
  readonly tick: number;
  readonly courses: ReadonlyMap<CourseId, Course>;
  readonly sections: ReadonlyMap<SectionId, Section>;
  readonly students: ReadonlyMap<StudentId, Student>;
  readonly behaviors: ReadonlyMap<StudentId, StudentBehavior>;
  readonly enrollments: ReadonlyMap<StudentId, ReadonlyMap<SectionId, EnrollmentStatus>>;
  readonly sectionQueues: ReadonlyMap<SectionId, readonly StudentId[]>;
  readonly pendingApprovals: ReadonlyMap<
    string,
    PendingApproval
  >;
  readonly eventLog: readonly EnrollmentEvent[];
}

// Projections from SimulationState
export interface StudentView {
  readonly student: Student;
  readonly pending: {
    readonly section: Section;
    readonly course: Course;
    readonly status: EnrollmentStatus;
  }[];
  readonly enrolled: {
    readonly section: Section;
    readonly course: Course;
    readonly status: "Enrolled";
  }[];
  readonly waitlisted: {
    readonly section: Section;
    readonly course: Course;
    readonly position: number;
  }[];
  readonly events: readonly EnrollmentEvent[];
}

export type SectionMetrics = {
  readonly section: Section;
  readonly course: Course;
  readonly enrolled: number;
  readonly capacity: number;
  readonly waitlistDepth: number;
  readonly heldCount: number;
  readonly fillRatio: number;
};

export type AdminView = {
  readonly tick: number;
  readonly totalStudents: number;
  readonly totalSections: number;
  readonly totalEnrollments: number;
  readonly totalWaitlisted: number;
  readonly metrics: readonly SectionMetrics[];
  readonly pendingApprovals: readonly PendingApproval[];
};

export interface FacultyCourseView {
  readonly section: Section;
  readonly course: Course;
  readonly enrolled: { readonly student: Student; readonly since: number }[];
  readonly pending: {
    readonly student: Student;
    readonly resolveTick: number;
    readonly predictedApproval: boolean;
  }[];
  readonly waitlisted: { readonly student: Student; readonly position: number }[];
  readonly stats: {
    readonly enrolled: number;
    readonly capacity: number;
    readonly waitlistDepth: number;
    readonly pendingCount: number;
  };
}

export interface FacultyView {
  readonly instructorName: string;
  readonly courses: readonly FacultyCourseView[];
  readonly totalStudents: number;
  readonly totalPending: number;
}
