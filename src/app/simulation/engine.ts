import type {
  SimulationState,
  EnrollmentStatus,
  EnrollmentEvent,
  StudentId,
  SectionId,
  CourseId,
  Course,
  Section,
} from "@core/types";

// Pure helper: create a new map with an updated entry
function mapSet<K, V>(map: ReadonlyMap<K, V>, key: K, value: V): Map<K, V> {
  const next = new Map(map);
  next.set(key, value);
  return next;
}

function mapDelete<K, V>(map: ReadonlyMap<K, V>, key: K): Map<K, V> {
  const next = new Map(map);
  next.delete(key);
  return next;
}

function arrayAppend<T>(arr: readonly T[], item: T): T[] {
  return [...arr, item];
}

function arrayRemove<T>(arr: readonly T[], index: number): T[] {
  return [...arr.slice(0, index), ...arr.slice(index + 1)];
}

// Get enrollment status for a student-section pair
export function getEnrollment(
  state: SimulationState,
  studentId: StudentId,
  sectionId: SectionId,
): EnrollmentStatus {
  return state.enrollments.get(studentId)?.get(sectionId) ?? { _tag: "Open" };
}

// Set enrollment status, returning new immutable maps
function setEnrollment(
  state: SimulationState,
  studentId: StudentId,
  sectionId: SectionId,
  status: EnrollmentStatus,
): SimulationState {
  const studentMap = state.enrollments.get(studentId) ?? new Map();
  const nextStudentMap = mapSet(studentMap, sectionId, status);
  return {
    ...state,
    enrollments: mapSet(state.enrollments, studentId, nextStudentMap),
  };
}

// Push student onto section's FCFS queue
function enqueue(
  state: SimulationState,
  sectionId: SectionId,
  studentId: StudentId,
): SimulationState {
  const queue = state.sectionQueues.get(sectionId) ?? [];
  return {
    ...state,
    sectionQueues: mapSet(state.sectionQueues, sectionId, [...queue, studentId]),
  };
}

// Remove student from section's queue
function dequeue(
  state: SimulationState,
  sectionId: SectionId,
  studentId: StudentId,
): SimulationState {
  const queue = state.sectionQueues.get(sectionId) ?? [];
  return {
    ...state,
    sectionQueues: mapSet(
      state.sectionQueues,
      sectionId,
      queue.filter((id) => id !== studentId),
    ),
  };
}

// Count enrolled students in a section (not Held, not Waitlisted, not Dropped)
function enrolledCount(
  state: SimulationState,
  sectionId: SectionId,
): number {
  let count = 0;
  for (const [, studentMap] of state.enrollments) {
    const status = studentMap.get(sectionId);
    if (status?._tag === "Enrolled" || status?._tag === "HeldPendingApproval") {
      count++;
    }
  }
  return count;
}

// Check if section has available seats
function hasCapacity(state: SimulationState, sectionId: SectionId): boolean {
  const section = state.sections.get(sectionId);
  if (!section) return false;
  return enrolledCount(state, sectionId) < section.capacity;
}

// Log an event
function logEvent(
  state: SimulationState,
  event: EnrollmentEvent,
): SimulationState {
  return {
    ...state,
    eventLog: arrayAppend(state.eventLog, event),
  };
}

// Process a single enrollment attempt. Pure function.
export function processEnrollment(
  state: SimulationState,
  studentId: StudentId,
  sectionId: SectionId,
  tick: number,
): SimulationState {
  const currentStatus = getEnrollment(state, studentId, sectionId);

  // Already enrolled or in process
  if (currentStatus._tag !== "Open") return state;

  const behavior = state.behaviors.get(studentId);
  const advisorOverride = behavior?.advisorOverrides.get(sectionId);

  if (hasCapacity(state, sectionId)) {
    // Seat available
    if (advisorOverride?.requiresApproval) {
      const status: EnrollmentStatus = {
        _tag: "HeldPendingApproval",
        resolveTick: advisorOverride.resolveTick,
      };
      const s1 = setEnrollment(state, studentId, sectionId, status);
      const s2 = enqueue(s1, sectionId, studentId);
      return logEvent(s2, {
        tick,
        studentId,
        sectionId,
        type: "submit",
        result: status,
      });
    } else {
      const status: EnrollmentStatus = {
        _tag: "Enrolled",
        enrolledTick: tick,
      };
      const s1 = setEnrollment(state, studentId, sectionId, status);
      const s2 = enqueue(s1, sectionId, studentId);
      return logEvent(s2, {
        tick,
        studentId,
        sectionId,
        type: "submit",
        result: status,
      });
    }
  } else {
    // No seats — join waitlist
    let waitlistDepth = 0;
    for (const [, studentMap] of state.enrollments) {
      const s = studentMap.get(sectionId);
      if (s?._tag === "Waitlisted") waitlistDepth++;
    }
    const position = waitlistDepth + 1;
    const status: EnrollmentStatus = {
      _tag: "Waitlisted",
      position,
      sinceTick: tick,
    };
    const s1 = setEnrollment(state, studentId, sectionId, status);
    const s2 = enqueue(s1, sectionId, studentId);
    return logEvent(s2, {
      tick,
      studentId,
      sectionId,
      type: "submit",
      result: status,
    });
  }
}

// Resolve advisor approvals due at this tick
export function resolveAdvisorApprovals(
  state: SimulationState,
  tick: number,
): SimulationState {
  let next = state;

  for (const [sid, studentMap] of state.enrollments) {
    for (const [sectionId, status] of studentMap) {
      if (
        status._tag === "HeldPendingApproval" &&
        status.resolveTick === tick
      ) {
        const behavior = state.behaviors.get(sid);
        const override = behavior?.advisorOverrides.get(sectionId);

        if (override?.approved) {
          next = processAdvisorApprove(next, sid, sectionId, tick);
        } else {
          next = processAdvisorDeny(next, sid, sectionId, tick);
        }
      }
    }
  }

  return next;
}

export function processAdvisorApprove(
  state: SimulationState,
  studentId: StudentId,
  sectionId: SectionId,
  tick: number,
): SimulationState {
  const status: EnrollmentStatus = { _tag: "Enrolled", enrolledTick: tick };
  const s1 = setEnrollment(state, studentId, sectionId, status);
  return logEvent(s1, {
    tick,
    studentId,
    sectionId,
    type: "approve",
    result: status,
  });
}

export function processAdvisorDeny(
  state: SimulationState,
  studentId: StudentId,
  sectionId: SectionId,
  tick: number,
): SimulationState {
  const deniedStatus: EnrollmentStatus = { _tag: "Denied", deniedTick: tick };
  const s1 = setEnrollment(state, studentId, sectionId, deniedStatus);
  const s2 = dequeue(s1, sectionId, studentId);
  const s3 = logEvent(s2, {
    tick,
    studentId,
    sectionId,
    type: "deny",
    result: deniedStatus,
  });

  // Promote next waitlisted student
  return promoteNextWaitlisted(s3, sectionId, tick);
}

// Promote the next waitlisted student to fill a released seat
export function promoteNextWaitlisted(
  state: SimulationState,
  sectionId: SectionId,
  tick: number,
): SimulationState {
  const queue = state.sectionQueues.get(sectionId) ?? [];

  // Find first waitlisted student in queue
  let nextStudent: StudentId | null = null;
  for (const sid of queue) {
    const status = getEnrollment(state, sid, sectionId);
    if (status._tag === "Waitlisted") {
      nextStudent = sid;
      break;
    }
  }

  if (!nextStudent) return state; // No one to promote

  // Recalculate waitlist positions after removal
  const behavior = state.behaviors.get(nextStudent);
  const advisorOverride = behavior?.advisorOverrides.get(sectionId);

  if (advisorOverride?.requiresApproval) {
    const promotedStatus: EnrollmentStatus = {
      _tag: "HeldPendingApproval",
      resolveTick: advisorOverride.resolveTick,
    };
    const s1 = setEnrollment(state, nextStudent, sectionId, promotedStatus);
    const s2 = logEvent(s1, {
      tick,
      studentId: nextStudent,
      sectionId,
      type: "promote",
      result: promotedStatus,
    });
    return recalculateWaitlistPositions(s2, sectionId);
  } else {
    const promotedStatus: EnrollmentStatus = {
      _tag: "Enrolled",
      enrolledTick: tick,
    };
    const s1 = setEnrollment(state, nextStudent, sectionId, promotedStatus);
    const s2 = logEvent(s1, {
      tick,
      studentId: nextStudent,
      sectionId,
      type: "promote",
      result: promotedStatus,
    });
    return recalculateWaitlistPositions(s2, sectionId);
  }
}

// Drop a student from a section
export function processDrop(
  state: SimulationState,
  studentId: StudentId,
  sectionId: SectionId,
  tick: number,
): SimulationState {
  const currentStatus = getEnrollment(state, studentId, sectionId);
  if (currentStatus._tag === "Open" || currentStatus._tag === "Dropped") {
    return state;
  }

  const droppedStatus: EnrollmentStatus = { _tag: "Dropped", droppedTick: tick };
  const s1 = setEnrollment(state, studentId, sectionId, droppedStatus);
  const s2 = dequeue(s1, sectionId, studentId);
  const s3 = logEvent(s2, {
    tick,
    studentId,
    sectionId,
    type: "drop",
    result: droppedStatus,
  });

  // Only promote if the dropped student was actually occupying a seat
  if (currentStatus._tag === "Enrolled" || currentStatus._tag === "HeldPendingApproval") {
    return promoteNextWaitlisted(s3, sectionId, tick);
  }

  // Waitlisted students dropping: recalculate positions for remaining
  if (currentStatus._tag === "Waitlisted") {
    return recalculateWaitlistPositions(s3, sectionId);
  }

  return s3;
}

// Recalculate waitlist positions after a removal or promotion
function recalculateWaitlistPositions(
  state: SimulationState,
  sectionId: SectionId,
): SimulationState {
  let next = state;
  const queue = state.sectionQueues.get(sectionId) ?? [];

  let position = 1;
  for (const sid of queue) {
    const status = getEnrollment(next, sid, sectionId);
    if (status._tag === "Waitlisted") {
      if (status.position !== position) {
        const updated: EnrollmentStatus = {
          _tag: "Waitlisted",
          position,
          sinceTick: status.sinceTick,
        };
        next = setEnrollment(next, sid, sectionId, updated);
      }
      position++;
    }
  }

  return next;
}

// ---- Catalog CRUD mutations (pure, immutable) ----

export function addCourse(
  state: SimulationState,
  course: Course,
): SimulationState {
  return { ...state, courses: mapSet(state.courses, course.id, course) };
}

export function updateCourse(
  state: SimulationState,
  courseId: CourseId,
  updates: Partial<Pick<Course, "code" | "name" | "department" | "credits">>,
): SimulationState {
  const existing = state.courses.get(courseId);
  if (!existing) return state;
  return {
    ...state,
    courses: mapSet(state.courses, courseId, { ...existing, ...updates }),
  };
}

export function removeCourse(
  state: SimulationState,
  courseId: CourseId,
): SimulationState {
  let next = state;
  next = { ...next, courses: mapDelete(next.courses, courseId) };
  for (const [sectionId, section] of next.sections) {
    if (section.courseId === courseId) {
      next = removeSectionInternal(next, sectionId);
    }
  }
  return next;
}

export function addSection(
  state: SimulationState,
  section: Section,
): SimulationState {
  return { ...state, sections: mapSet(state.sections, section.id, section) };
}

export function updateSection(
  state: SimulationState,
  sectionId: SectionId,
  updates: Partial<Pick<Section, "code" | "instructor" | "capacity" | "schedule">>,
): SimulationState {
  const existing = state.sections.get(sectionId);
  if (!existing) return state;
  return {
    ...state,
    sections: mapSet(state.sections, sectionId, { ...existing, ...updates }),
  };
}

export function removeSection(
  state: SimulationState,
  sectionId: SectionId,
): SimulationState {
  return removeSectionInternal(state, sectionId);
}

function removeSectionInternal(
  state: SimulationState,
  sectionId: SectionId,
): SimulationState {
  let next = state;
  next = { ...next, sections: mapDelete(next.sections, sectionId) };
  next = { ...next, sectionQueues: mapDelete(next.sectionQueues, sectionId) };
  const nextEnrollments = new Map(next.enrollments);
  for (const [studentId, studentMap] of nextEnrollments) {
    nextEnrollments.set(studentId, mapDelete(studentMap, sectionId));
  }
  next = { ...next, enrollments: nextEnrollments };
  return next;
}
