import { Component, Input } from "@angular/core";
import { CommonModule } from "@angular/common";
import { SimulationStore } from "@services/simulation.store";
import type { FacultyView, FacultyCourseView } from "@core/types";
import { buttonVariants } from "@shared/variants";
import { CapacityBarComponent } from "@shared/capacity-bar.component";
import { Observable, BehaviorSubject } from "rxjs";
import { switchMap } from "rxjs/operators";

@Component({
  selector: "app-faculty-view",
  standalone: true,
  imports: [CommonModule, CapacityBarComponent],
  template: `
    <div class="space-y-6" *ngIf="view$ | async as view">
      <!-- Instructor Header -->
      <div class="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-lg font-bold text-gray-900">{{ view.instructorName }}</h3>
            <p class="text-sm text-gray-500 mt-0.5">Faculty Dashboard</p>
          </div>
          <div class="flex gap-4">
            <div class="text-center">
              <p class="text-2xl font-bold text-emerald-600">{{ view.totalStudents }}</p>
              <p class="text-xs text-gray-400">Students</p>
            </div>
            <div class="text-center">
              <p class="text-2xl font-bold text-blue-600">{{ view.totalPending }}</p>
              <p class="text-xs text-gray-400">Pending</p>
            </div>
            <div class="text-center">
              <p class="text-2xl font-bold text-gray-700">{{ view.courses.length }}</p>
              <p class="text-xs text-gray-400">Courses</p>
            </div>
          </div>
        </div>
      </div>

      <!-- No courses message -->
      <div
        *ngIf="view.courses.length === 0"
        class="bg-white border border-gray-200 rounded-xl p-12 text-center"
      >
        <p class="text-gray-400 text-sm">No sections found for this instructor.</p>
      </div>

      <!-- Course Cards -->
      <div *ngFor="let c of view.courses" class="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        <!-- Course Header -->
        <div class="px-5 py-3 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
          <div>
            <span class="text-sm font-bold text-gray-900">{{ c.course.code }}</span>
            <span class="text-xs text-gray-500 ml-2">{{ c.course.name }}</span>
          </div>
          <div class="flex items-center gap-3 text-xs text-gray-400">
            <span>{{ c.section.schedule }}</span>
            <span class="text-gray-300">|</span>
            <div class="w-28">
              <app-capacity-bar
                [enrolled]="c.stats.enrolled"
                [capacity]="c.stats.capacity"
                [waitlistDepth]="c.stats.waitlistDepth"
              />
            </div>
          </div>
        </div>

        <div class="p-5 space-y-4">
          <!-- Pending Approvals -->
          <div *ngIf="c.pending.length > 0">
            <h5 class="text-xs font-bold text-blue-600 uppercase tracking-wider mb-2">
              Pending Approvals ({{ c.pending.length }})
            </h5>
            <div class="space-y-2">
              <div
                *ngFor="let p of c.pending"
                class="flex items-center justify-between bg-blue-50 border border-blue-100 rounded-lg px-3 py-2"
              >
                <div>
                  <span class="text-sm font-bold text-gray-900">{{ p.student.name }}</span>
                  <span class="text-xs text-gray-500 ml-2">{{ p.student.major }} · Y{{ p.student.year }}</span>
                  <span class="text-[10px] text-blue-500 ml-2">resolves T+{{ p.resolveTick }}</span>
                </div>
                <div class="flex gap-1.5">
                  <button
                    [class]="btnSm('primary')"
                    (click)="approve(p.student.id, c.section.id)"
                  >
                    Approve
                  </button>
                  <button
                    [class]="btnSm('danger')"
                    (click)="deny(p.student.id, c.section.id)"
                  >
                    Deny
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Enrolled Roster -->
          <div *ngIf="c.enrolled.length > 0">
            <h5 class="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-2">
              Enrolled ({{ c.stats.enrolled }}/{{ c.stats.capacity }})
            </h5>
            <div class="grid grid-cols-2 gap-1.5">
              <div
                *ngFor="let e of c.enrolled"
                class="flex items-center justify-between bg-gray-50 rounded-md px-3 py-1.5"
              >
                <span class="text-xs text-gray-800">{{ e.student.name }}</span>
                <span class="text-[10px] text-gray-400">{{ e.student.major }} Y{{ e.student.year }}</span>
              </div>
            </div>
          </div>

          <!-- Empty enrolled -->
          <div *ngIf="c.enrolled.length === 0" class="text-xs text-gray-400 italic">
            No students enrolled yet.
          </div>

          <!-- Waitlist -->
          <div *ngIf="c.waitlisted.length > 0">
            <h5 class="text-xs font-bold text-amber-600 uppercase tracking-wider mb-2">
              Waitlist ({{ c.stats.waitlistDepth }})
            </h5>
            <div class="grid grid-cols-2 gap-1.5">
              <div
                *ngFor="let w of c.waitlisted"
                class="flex items-center justify-between bg-amber-50 rounded-md px-3 py-1.5"
              >
                <span class="text-xs text-gray-800">{{ w.student.name }}</span>
                <span class="text-[10px] text-amber-600 font-bold">#{{ w.position }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class FacultyViewComponent {
  private _instructor$ = new BehaviorSubject<string>("Dr. Turing");

  @Input() set instructorName(value: string) {
    this._instructor$.next(value);
  }

  view$: Observable<FacultyView | null>;

  constructor(private store: SimulationStore) {
    this.view$ = this._instructor$.pipe(
      switchMap((name) => this.store.getFacultyView$(name)),
    );
  }

  btnSm(v: string) {
    return buttonVariants({ variant: v as never, size: "sm" });
  }

  approve(studentId: string, sectionId: string): void {
    this.store.approveEnrollment(studentId, sectionId);
  }

  deny(studentId: string, sectionId: string): void {
    this.store.denyEnrollment(studentId, sectionId);
  }
}
