import { Injectable, computed, signal } from "@angular/core";
import { BehaviorSubject, Observable, interval, Subscription } from "rxjs";
import { map, shareReplay, distinctUntilChanged } from "rxjs/operators";
import type {
  SimulationState,
  StudentView,
  AdminView,
  FacultyView,
  SectionMetrics,
  Course,
  Section,
  CourseId,
  SectionId,
} from "@core/types";
import {
  processTick,
  runSimulation,
  createInitialState,
  projectStudentView,
  projectAdminView,
  projectFacultyView,
} from "@simulation/tick";
import {
  processAdvisorApprove,
  processAdvisorDeny,
  processEnrollment,
  addCourse,
  updateCourse,
  removeCourse,
  addSection,
  updateSection,
  removeSection,
} from "@simulation/engine";

export type SimSpeed = 1 | 5 | 20 | "paused";

export interface DemoConfig {
  seed: number;
  studentCount: number;
  sections: {
    id: string;
    courseId: string;
    code: string;
    instructor: string;
    capacity: number;
    schedule: string;
  }[];
}

const DEFAULT_SECTIONS = [
  { id: "cs101-01", courseId: "cs101", code: "CS101-01", instructor: "Dr. Turing", capacity: 15, schedule: "MWF 10:00" },
  { id: "cs101-02", courseId: "cs101", code: "CS101-02", instructor: "Dr. Hopper", capacity: 12, schedule: "MWF 14:00" },
  { id: "cs201-01", courseId: "cs201", code: "CS201-01", instructor: "Dr. Knuth", capacity: 10, schedule: "TR 11:00" },
  { id: "math101-01", courseId: "math101", code: "MATH101-01", instructor: "Dr. Gauss", capacity: 20, schedule: "MWF 09:00" },
  { id: "math201-01", courseId: "math201", code: "MATH201-01", instructor: "Dr. Noether", capacity: 15, schedule: "TR 14:00" },
  { id: "phys101-01", courseId: "phys101", code: "PHYS101-01", instructor: "Dr. Feynman", capacity: 10, schedule: "MWF 13:00" },
  { id: "engl101-01", courseId: "engl101", code: "ENGL101-01", instructor: "Dr. Morrison", capacity: 18, schedule: "TR 09:30" },
  { id: "hist101-01", courseId: "hist101", code: "HIST101-01", instructor: "Dr. Beard", capacity: 20, schedule: "MWF 11:00" },
  { id: "art101-01", courseId: "art101", code: "ART101-01", instructor: "Dr. Kahlo", capacity: 8, schedule: "TR 15:30" },
];

const DEFAULT_CONFIG: DemoConfig = {
  seed: 42,
  studentCount: 100,
  sections: DEFAULT_SECTIONS,
};

const REGISTRATION_START_TICK = 10;
const REGISTRATION_DURATION = 40;
const TICK_INTERVAL_MS = 50; // base interval at 1x speed

@Injectable({ providedIn: "root" })
export class SimulationStore {
  private readonly state$ = new BehaviorSubject<SimulationState>(
    createInitialState(DEFAULT_CONFIG, {
      seed: DEFAULT_CONFIG.seed,
      registrationStartTick: REGISTRATION_START_TICK,
      registrationDuration: REGISTRATION_DURATION,
    }),
  );

  readonly speed = signal<SimSpeed>("paused");
  readonly currentSeed = signal<number>(DEFAULT_CONFIG.seed);
  readonly currentTick = signal<number>(0);
  readonly isRunning = signal<boolean>(false);

  readonly simulation$: Observable<SimulationState> = this.state$.asObservable();
  readonly adminView$: Observable<AdminView> = this.state$.pipe(
    map(projectAdminView),
    distinctUntilChanged((a, b) => a.tick === b.tick),
    shareReplay(1),
  );

  private tickSubscription: Subscription | null = null;

  constructor() {
    this.simulation$.subscribe((s) => this.currentTick.set(s.tick));
  }

  getStudentView$(studentId: string): Observable<StudentView | null> {
    return this.state$.pipe(
      map((s) => projectStudentView(s, studentId)),
      shareReplay(1),
    );
  }

  getFacultyView$(instructorName: string): Observable<FacultyView | null> {
    return this.state$.pipe(
      map((s) => projectFacultyView(s, instructorName)),
      shareReplay(1),
    );
  }

  approveEnrollment(studentId: string, sectionId: string): void {
    const state = this.state$.getValue();
    const next = processAdvisorApprove(state, studentId, sectionId, state.tick);
    this.state$.next(next);
  }

  denyEnrollment(studentId: string, sectionId: string): void {
    const state = this.state$.getValue();
    const next = processAdvisorDeny(state, studentId, sectionId, state.tick);
    this.state$.next(next);
  }

  enrollStudent(studentId: string, sectionId: string): void {
    const state = this.state$.getValue();
    const next = processEnrollment(state, studentId, sectionId, state.tick);
    this.state$.next(next);
  }

  getState(): SimulationState {
    return this.state$.getValue();
  }

  setSpeed(speed: SimSpeed): void {
    this.speed.set(speed);
    if (speed === "paused") {
      this.pause();
    } else {
      this.startAutoTick(speed);
    }
  }

  setSeed(seed: number): void {
    this.currentSeed.set(seed);
    this.reset();
  }

  private startAutoTick(speed: number): void {
    this.pause();
    this.isRunning.set(true);
    this.speed.set(speed as SimSpeed);
    const intervalMs = TICK_INTERVAL_MS / speed;
    this.tickSubscription = interval(intervalMs).subscribe(() => {
      const next = processTick(this.state$.getValue());
      this.state$.next(next);
    });
  }

  pause(): void {
    this.tickSubscription?.unsubscribe();
    this.tickSubscription = null;
    this.isRunning.set(false);
    this.speed.set("paused");
  }

  stepForward(): void {
    this.pause();
    const next = processTick(this.state$.getValue());
    this.state$.next(next);
  }

  reset(): void {
    this.pause();
    this.state$.next(
      createInitialState(DEFAULT_CONFIG, {
        seed: this.currentSeed(),
        registrationStartTick: REGISTRATION_START_TICK,
        registrationDuration: REGISTRATION_DURATION,
      }),
    );
  }

  selectStudent(studentId: string): void {
    this.state$.next({ ...this.getState() }); // trigger re-render
  }

  addCourse(course: Course): void {
    const next = addCourse(this.state$.getValue(), course);
    this.state$.next(next);
  }

  updateCourse(courseId: CourseId, updates: Partial<Pick<Course, "code" | "name" | "department" | "credits">>): void {
    const next = updateCourse(this.state$.getValue(), courseId, updates);
    this.state$.next(next);
  }

  deleteCourse(courseId: CourseId): void {
    const next = removeCourse(this.state$.getValue(), courseId);
    this.state$.next(next);
  }

  addSection(section: Section): void {
    const next = addSection(this.state$.getValue(), section);
    this.state$.next(next);
  }

  updateSection(sectionId: SectionId, updates: Partial<Pick<Section, "code" | "instructor" | "capacity" | "schedule">>): void {
    const next = updateSection(this.state$.getValue(), sectionId, updates);
    this.state$.next(next);
  }

  deleteSection(sectionId: SectionId): void {
    const next = removeSection(this.state$.getValue(), sectionId);
    this.state$.next(next);
  }
}
