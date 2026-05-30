import { Component, Input, computed, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { SimulationStore } from "@services/simulation.store";
import type { StudentView, SimulationState, Section, Course, EnrollmentStatus } from "@core/types";
import { StatusBadgeComponent } from "@shared/status-badge.component";
import { CapacityBarComponent } from "@shared/capacity-bar.component";
import { buttonVariants } from "@shared/variants";
import { BehaviorSubject, Observable, combineLatest } from "rxjs";
import { switchMap, map } from "rxjs/operators";

interface SectionOption {
  section: Section;
  course: Course;
  enrolled: number;
  capacity: number;
  waitlist: number;
  already: EnrollmentStatus | null;
}

@Component({
  selector: "app-student-view",
  standalone: true,
  imports: [CommonModule, FormsModule, StatusBadgeComponent, CapacityBarComponent],
  template: `
    <div class="space-y-6" *ngIf="view$ | async as view">
      <!-- Student Info Card -->
      <div class="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-lg font-bold text-gray-900">{{ view.student.name }}</h3>
            <p class="text-sm text-gray-500">
              {{ view.student.major }} · Year {{ view.student.year }}
            </p>
          </div>
          <div class="text-right">
            <p class="text-xs text-gray-400">Student ID</p>
            <p class="text-sm text-gray-600 font-mono">{{ view.student.id }}</p>
          </div>
        </div>
      </div>

      <!-- Enrolled Courses -->
      <div *ngIf="view.enrolled.length > 0">
        <h4 class="text-sm font-bold text-emerald-600 uppercase tracking-wider mb-3">
          Enrolled ({{ view.enrolled.length }})
        </h4>
        <div class="grid gap-3">
          <div
            *ngFor="let e of view.enrolled"
            class="bg-emerald-50 border border-emerald-200 rounded-lg p-4"
          >
            <div class="flex items-center justify-between">
              <div>
                <span class="text-sm font-bold text-gray-900">{{ e.course.code }}</span>
                <span class="text-xs text-gray-500 ml-2">{{ e.course.name }}</span>
              </div>
              <span class="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-700">
                Enrolled
              </span>
            </div>
            <p class="text-xs text-gray-400 mt-1">
              {{ e.section.instructor }} · {{ e.section.schedule }}
            </p>
          </div>
        </div>
      </div>

      <!-- Waitlisted -->
      <div *ngIf="view.waitlisted.length > 0">
        <h4 class="text-sm font-bold text-amber-600 uppercase tracking-wider mb-3">
          Waitlisted ({{ view.waitlisted.length }})
        </h4>
        <div class="grid gap-3">
          <div
            *ngFor="let w of view.waitlisted"
            class="bg-amber-50 border border-amber-200 rounded-lg p-4"
          >
            <div class="flex items-center justify-between">
              <div>
                <span class="text-sm font-bold text-gray-900">{{ w.course.code }}</span>
                <span class="text-xs text-gray-500 ml-2">{{ w.course.name }}</span>
              </div>
              <span class="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-100 text-amber-700">
                Waitlist #{{ w.position }}
              </span>
            </div>
            <p class="text-xs text-gray-400 mt-1">
              {{ w.section.instructor }} · {{ w.section.schedule }}
            </p>
          </div>
        </div>
      </div>

      <!-- Browse & Enroll -->
      <div *ngIf="availableOptions$ | async as options">
        <h4 class="text-sm font-bold text-gray-600 uppercase tracking-wider mb-3">
          Browse Courses & Enroll
        </h4>
        <div class="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div class="px-5 py-2.5 bg-gray-50 border-b border-gray-100 flex items-center gap-2">
            <input
              type="text"
              [ngModel]="searchQuery()"
              (ngModelChange)="searchQuery.set($event)"
              placeholder="Filter by code, name, or instructor..."
              class="flex-1 bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
          <div class="divide-y divide-gray-50 max-h-80 overflow-y-auto">
            <div
              *ngFor="let opt of filteredOptions(options)"
              class="flex items-center justify-between px-5 py-2.5"
            >
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2">
                  <span class="text-xs font-bold text-gray-900">{{ opt.course.code }}</span>
                  <span class="text-[11px] text-gray-500 truncate">{{ opt.course.name }}</span>
                </div>
                <p class="text-[10px] text-gray-400 mt-0.5">
                  {{ opt.section.instructor }} · {{ opt.section.schedule }} · {{ opt.section.code }}
                </p>
              </div>
              <div class="flex items-center gap-3 ml-3">
                <div class="w-20">
                  <app-capacity-bar
                    [enrolled]="opt.enrolled"
                    [capacity]="opt.capacity"
                    [waitlistDepth]="opt.waitlist"
                  />
                </div>
                <button
                  *ngIf="!opt.already"
                  [class]="btnSm('primary')"
                  (click)="enroll(opt.section.id)"
                >
                  Enroll
                </button>
                <span
                  *ngIf="opt.already"
                  class="text-[10px] text-gray-400 italic"
                >
                  {{ alreadyLabel(opt.already._tag) }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Activity Timeline -->
      <div *ngIf="view.events.length > 0">
        <h4 class="text-sm font-bold text-gray-500 uppercase tracking-wider mb-3">
          Activity ({{ view.events.length }} events)
        </h4>
        <div class="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
          <div
            *ngFor="let event of recentEvents(view.events)"
            class="flex items-center gap-3 px-4 py-2 border-b border-gray-100 last:border-0"
          >
            <span class="text-[11px] text-gray-400 font-mono w-12">T+{{ event.tick }}</span>
            <span class="text-[11px] text-gray-500 w-16 capitalize">{{ event.type }}</span>
            <span class="text-[11px] text-gray-400 font-mono">{{ event.sectionId }}</span>
            <app-status-badge [status]="event.result" class="ml-auto" />
          </div>
        </div>
      </div>

      <!-- Empty state -->
      <div
        *ngIf="view.enrolled.length === 0 && view.waitlisted.length === 0"
        class="bg-white border border-gray-200 rounded-xl p-12 text-center shadow-sm"
      >
        <p class="text-gray-400 text-sm">No courses yet. Browse below and click Enroll to register.</p>
      </div>
    </div>
  `,
})
export class StudentViewComponent {
  private _studentId$ = new BehaviorSubject<string>("s0");

  @Input() set studentId(value: string) {
    this._studentId$.next(value);
  }

  searchQuery = signal("");

  view$: Observable<StudentView | null>;
  availableOptions$: Observable<SectionOption[]>;

  constructor(private store: SimulationStore) {
    this.view$ = this._studentId$.pipe(
      switchMap((id) => this.store.getStudentView$(id)),
    );
    this.availableOptions$ = combineLatest([
      this._studentId$,
      this.store.simulation$,
    ]).pipe(
      map(([sid, state]) => this.buildOptions(state, sid)),
    );
  }

  private buildOptions(state: SimulationState, studentId: string): SectionOption[] {
    const options: SectionOption[] = [];
    const studentEnrollments = state.enrollments.get(studentId);

    for (const [sectionId, section] of state.sections) {
      const course = state.courses.get(section.courseId);
      if (!course) continue;

      let enrolled = 0;
      let waitlist = 0;
      for (const [, studentMap] of state.enrollments) {
        const s = studentMap.get(sectionId);
        if (s?._tag === "Enrolled" || s?._tag === "HeldPendingApproval") enrolled++;
        else if (s?._tag === "Waitlisted") waitlist++;
      }

      const already = studentEnrollments?.get(sectionId) ?? null;
      options.push({ section, course, enrolled, capacity: section.capacity, waitlist, already });
    }

    return options.sort((a, b) => {
      if (a.already && !b.already) return 1;
      if (!a.already && b.already) return -1;
      return 0;
    });
  }

  filteredOptions(options: SectionOption[]): SectionOption[] {
    const q = this.searchQuery().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.course.code.toLowerCase().includes(q) ||
        o.course.name.toLowerCase().includes(q) ||
        o.section.instructor.toLowerCase().includes(q),
    );
  }

  enroll(sectionId: string): void {
    this.store.enrollStudent(this._studentId$.getValue(), sectionId);
  }

  alreadyLabel(tag: string): string {
    const labels: Record<string, string> = {
      Enrolled: "Enrolled",
      Waitlisted: "Waitlisted",
      HeldPendingApproval: "Pending",
      Denied: "Denied",
      Dropped: "Dropped",
      Open: "Open",
    };
    return labels[tag] ?? tag;
  }

  btnSm(v: string) {
    return buttonVariants({ variant: v as never, size: "sm" });
  }

  recentEvents(events: StudentView["events"]): StudentView["events"] {
    return events.slice(-30).reverse();
  }
}
