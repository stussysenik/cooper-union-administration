import { Component, signal, computed } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { SimulationStore } from "@services/simulation.store";
import { CapacityBarComponent } from "@shared/capacity-bar.component";
import { buttonVariants } from "@shared/variants";
import { Observable } from "rxjs";
import { map } from "rxjs/operators";
import type { SimulationState, Course, Section, SectionMetrics } from "@core/types";

interface CatalogCourse {
  course: Course;
  sections: { section: Section; enrolled: number; waitlistDepth: number }[];
  totalEnrolled: number;
  totalCapacity: number;
  totalWaitlist: number;
}

@Component({
  selector: "app-catalog-view",
  standalone: true,
  imports: [CommonModule, FormsModule, CapacityBarComponent],
  template: `
    <div class="space-y-6" *ngIf="catalog$ | async as catalog">
      <!-- Search & Filters -->
      <div class="bg-white border border-gray-200 rounded-xl p-4 shadow-sm space-y-3">
        <div class="flex items-center gap-3">
          <div class="relative flex-1">
            <input
              type="text"
              [ngModel]="searchQuery()"
              (ngModelChange)="searchQuery.set($event)"
              placeholder="Search courses by code, name, or instructor..."
              class="w-full bg-gray-50 border border-gray-200 rounded-lg pl-9 pr-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
            <span class="absolute left-3 top-2.5 text-gray-400 text-sm">&#128269;</span>
          </div>
          <button
            [class]="btnMd('primary')"
            (click)="showAddCourse.set(!showAddCourse())"
          >
            + Add Course
          </button>
        </div>

        <!-- Department filters -->
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-xs text-gray-400 mr-1">Departments:</span>
          <button
            *ngFor="let dept of departments()"
            [class]="filterPillClass(dept)"
            (click)="toggleDept(dept)"
          >
            {{ dept }}
          </button>
          <button
            *ngIf="selectedDepts().size > 0"
            (click)="clearDepts()"
            class="text-[11px] text-gray-400 hover:text-gray-600"
          >
            Clear
          </button>
        </div>
      </div>

      <!-- Add Course Form -->
      <div
        *ngIf="showAddCourse()"
        class="bg-white border border-emerald-300 rounded-xl p-5 shadow-sm"
      >
        <h4 class="text-sm font-bold text-emerald-700 uppercase tracking-wider mb-3">New Course</h4>
        <div class="grid grid-cols-4 gap-3">
          <div>
            <label class="text-[10px] text-gray-400 uppercase block mb-1">Course Code</label>
            <input
              type="text"
              [(ngModel)]="newCourse.code"
              placeholder="e.g. BIO101"
              class="w-full bg-gray-50 border border-gray-200 rounded px-3 py-1.5 text-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label class="text-[10px] text-gray-400 uppercase block mb-1">Name</label>
            <input
              type="text"
              [(ngModel)]="newCourse.name"
              placeholder="Course name"
              class="w-full bg-gray-50 border border-gray-200 rounded px-3 py-1.5 text-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label class="text-[10px] text-gray-400 uppercase block mb-1">Department</label>
            <input
              type="text"
              [(ngModel)]="newCourse.department"
              placeholder="e.g. BIO"
              class="w-full bg-gray-50 border border-gray-200 rounded px-3 py-1.5 text-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label class="text-[10px] text-gray-400 uppercase block mb-1">Credits</label>
            <input
              type="number"
              [(ngModel)]="newCourse.credits"
              class="w-full bg-gray-50 border border-gray-200 rounded px-3 py-1.5 text-sm text-gray-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </div>
        <div class="flex gap-2 mt-3">
          <button [class]="btnSm('primary')" (click)="addNewCourse()">Create</button>
          <button [class]="btnSm('ghost')" (click)="showAddCourse.set(false)">Cancel</button>
        </div>
      </div>

      <!-- Stats -->
      <div class="grid grid-cols-4 gap-4">
        <div class="bg-white border border-gray-200 rounded-xl p-4 text-center shadow-sm">
          <p class="text-2xl font-bold text-gray-900">{{ filteredCourses().length }}</p>
          <p class="text-xs text-gray-400 mt-0.5">Courses</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4 text-center shadow-sm">
          <p class="text-2xl font-bold text-emerald-600">{{ totalSections() }}</p>
          <p class="text-xs text-gray-400 mt-0.5">Sections</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4 text-center shadow-sm">
          <p class="text-2xl font-bold text-blue-600">{{ totalSeats() }}</p>
          <p class="text-xs text-gray-400 mt-0.5">Total Capacity</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4 text-center shadow-sm">
          <p class="text-2xl font-bold text-gray-600">{{ departments().length }}</p>
          <p class="text-xs text-gray-400 mt-0.5">Departments</p>
        </div>
      </div>

      <!-- Empty state -->
      <div
        *ngIf="filteredCourses().length === 0"
        class="bg-white border border-gray-200 rounded-xl p-12 text-center shadow-sm"
      >
        <p class="text-gray-400 text-sm">{{ searchQuery() ? 'No courses match your search.' : 'No courses in the catalog.' }}</p>
      </div>

      <!-- Course Cards -->
      <div *ngFor="let c of filteredCourses()" class="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        <!-- Course Header -->
        <div class="px-5 py-3 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
          <div class="flex-1">
            <div *ngIf="editingCourse() === c.course.id; else showCourseHeader">
              <div class="flex items-center gap-2 flex-wrap">
                <input
                  type="text"
                  [(ngModel)]="editCourseData.code"
                  placeholder="Code"
                  class="w-20 bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-900"
                />
                <input
                  type="text"
                  [(ngModel)]="editCourseData.name"
                  placeholder="Name"
                  class="flex-1 min-w-[150px] bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-900"
                />
                <input
                  type="text"
                  [(ngModel)]="editCourseData.department"
                  placeholder="Dept"
                  class="w-16 bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-900"
                />
                <input
                  type="number"
                  [(ngModel)]="editCourseData.credits"
                  placeholder="Credits"
                  class="w-16 bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-900"
                />
                <button [class]="btnXs('primary')" (click)="saveCourse(c.course.id)">Save</button>
                <button [class]="btnXs('ghost')" (click)="editingCourse.set('')">Cancel</button>
              </div>
            </div>
            <ng-template #showCourseHeader>
              <div class="flex items-center gap-3">
                <span class="text-sm font-bold text-gray-900">{{ c.course.code }}</span>
                <span class="text-sm text-gray-500">{{ c.course.name }}</span>
                <span class="text-[10px] text-gray-400 bg-gray-200 px-1.5 py-0.5 rounded">{{ c.course.department }}</span>
                <span class="text-[10px] text-gray-400">{{ c.course.credits }} credits</span>
              </div>
            </ng-template>
          </div>
          <div class="flex items-center gap-1.5 ml-3">
            <button [class]="btnXs('ghost')" (click)="startEditCourse(c.course)">Edit</button>
            <button [class]="btnXs('ghost')" (click)="deleteCourseFn(c.course.id)">Delete</button>
            <button [class]="btnXs('secondary')" (click)="startAddSection(c.course)">
              + Section
            </button>
          </div>
        </div>

        <!-- Add Section Form -->
        <div
          *ngIf="addingSectionFor() === c.course.id"
          class="px-5 py-3 border-b border-gray-100 bg-blue-50/50"
        >
          <div class="flex items-center gap-2 flex-wrap">
            <input
              type="text"
              [(ngModel)]="newSection.code"
              placeholder="Section code"
              class="w-28 bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-900"
            />
            <input
              type="text"
              [(ngModel)]="newSection.instructor"
              placeholder="Instructor"
              class="w-32 bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-900"
            />
            <input
              type="number"
              [(ngModel)]="newSection.capacity"
              placeholder="Capacity"
              class="w-20 bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-900"
            />
            <input
              type="text"
              [(ngModel)]="newSection.schedule"
              placeholder="Schedule"
              class="w-28 bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-900"
            />
            <button [class]="btnXs('primary')" (click)="addNewSection(c.course)">Add</button>
            <button [class]="btnXs('ghost')" (click)="addingSectionFor.set('')">Cancel</button>
          </div>
        </div>

        <!-- Sections List -->
        <div class="px-5 py-3 space-y-2">
          <div
            *ngFor="let s of c.sections"
            class="flex items-center justify-between py-2 border-b border-gray-50 last:border-0"
          >
            <!-- Display or Edit mode -->
            <div *ngIf="editingSection() === s.section.id; else showSection" class="flex items-center gap-2 flex-1">
              <input
                type="text"
                [(ngModel)]="editSectionData.code"
                class="w-24 bg-gray-50 border border-gray-200 rounded px-2 py-1 text-xs"
              />
              <input
                type="text"
                [(ngModel)]="editSectionData.instructor"
                class="w-28 bg-gray-50 border border-gray-200 rounded px-2 py-1 text-xs"
              />
              <input
                type="number"
                [(ngModel)]="editSectionData.capacity"
                class="w-16 bg-gray-50 border border-gray-200 rounded px-2 py-1 text-xs"
              />
              <input
                type="text"
                [(ngModel)]="editSectionData.schedule"
                class="w-24 bg-gray-50 border border-gray-200 rounded px-2 py-1 text-xs"
              />
              <button [class]="btnXs('primary')" (click)="saveSection(s.section.id)">Save</button>
              <button [class]="btnXs('ghost')" (click)="editingSection.set('')">Cancel</button>
            </div>
            <ng-template #showSection>
              <div class="flex items-center gap-3 flex-1">
                <span class="text-xs font-medium text-gray-700 w-24">{{ s.section.code }}</span>
                <span class="text-xs text-gray-500 w-28">{{ s.section.instructor }}</span>
                <span class="text-xs text-gray-400 w-24">{{ s.section.schedule }}</span>
              </div>
            </ng-template>
            <div class="flex items-center gap-3">
              <div class="w-24">
                <app-capacity-bar
                  [enrolled]="s.enrolled"
                  [capacity]="s.section.capacity"
                  [waitlistDepth]="s.waitlistDepth"
                />
              </div>
              <div class="flex gap-1">
                <button
                  [class]="btnXs('ghost')"
                  (click)="startEditSection(s.section)"
                  *ngIf="editingSection() !== s.section.id"
                >
                  Edit
                </button>
                <button
                  [class]="btnXs('ghost')"
                  (click)="deleteSectionFn(s.section.id)"
                  *ngIf="editingSection() !== s.section.id"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>

          <div *ngIf="c.sections.length === 0" class="text-xs text-gray-400 italic py-2">
            No sections. Click "+ Section" to add one.
          </div>
        </div>
      </div>
    </div>
  `,
})
export class CatalogViewComponent {
  searchQuery = signal("");
  selectedDepts = signal<Set<string>>(new Set());
  showAddCourse = signal(false);
  editingCourse = signal("");
  editingSection = signal("");
  addingSectionFor = signal("");

  newCourse = { code: "", name: "", department: "", credits: 3 };
  editCourseData = { code: "", name: "", department: "", credits: 3 };
  newSection = { code: "", instructor: "", capacity: 15, schedule: "" };
  editSectionData = { code: "", instructor: "", capacity: 15, schedule: "" };

  catalog$: Observable<CatalogCourse[]>;

  private _allCourses = signal<CatalogCourse[]>([]);

  constructor(private store: SimulationStore) {
    this.catalog$ = this.store.simulation$.pipe(
      map((state) => this.buildCatalog(state)),
    );
    this.catalog$.subscribe((data) => this._allCourses.set(data));
  }

  private buildCatalog(state: SimulationState): CatalogCourse[] {
    const map = new Map<string, CatalogCourse>();
    for (const [id, course] of state.courses) {
      map.set(id, {
        course,
        sections: [],
        totalEnrolled: 0,
        totalCapacity: 0,
        totalWaitlist: 0,
      });
    }
    for (const [, section] of state.sections) {
      const entry = map.get(section.courseId);
      if (!entry) continue;
      let enrolled = 0;
      let wait = 0;
      for (const [, studentMap] of state.enrollments) {
        const s = studentMap.get(section.id);
        if (s?._tag === "Enrolled" || s?._tag === "HeldPendingApproval") enrolled++;
        else if (s?._tag === "Waitlisted") wait++;
      }
      entry.sections.push({ section, enrolled, waitlistDepth: wait });
      entry.totalEnrolled += enrolled;
      entry.totalCapacity += section.capacity;
      entry.totalWaitlist += wait;
    }
    return [...map.values()];
  }

  departments = computed(() => {
    const depts = new Set<string>();
    for (const c of this._allCourses()) {
      depts.add(c.course.department);
    }
    return [...depts];
  });

  filteredCourses = computed(() => {
    let courses = this._allCourses();
    const q = this.searchQuery().toLowerCase();
    if (q) {
      courses = courses.filter(
        (c) =>
          c.course.code.toLowerCase().includes(q) ||
          c.course.name.toLowerCase().includes(q) ||
          c.sections.some((s) => s.section.instructor.toLowerCase().includes(q)),
      );
    }
    if (this.selectedDepts().size > 0) {
      courses = courses.filter((c) =>
        this.selectedDepts().has(c.course.department),
      );
    }
    return courses;
  });

  totalSections = computed(() =>
    this.filteredCourses().reduce((s, c) => s + c.sections.length, 0),
  );

  totalSeats = computed(() =>
    this.filteredCourses().reduce((s, c) => s + c.totalCapacity, 0),
  );

  private _catalogData = signal<CatalogCourse[]>([]);

  ngOnInit(): void {
    this.catalog$.subscribe((data) => this._catalogData.set(data));
  }

  toggleDept(dept: string): void {
    const set = new Set(this.selectedDepts());
    if (set.has(dept)) set.delete(dept);
    else set.add(dept);
    this.selectedDepts.set(set);
  }

  clearDepts(): void {
    this.selectedDepts.set(new Set());
  }

  filterPillClass(dept: string): string {
    return this.selectedDepts().has(dept)
      ? "text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-medium cursor-pointer"
      : "text-[11px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 cursor-pointer hover:bg-gray-200";
  }

  btnSm(v: string) {
    return buttonVariants({ variant: v as never, size: "sm" });
  }

  btnMd(v: string) {
    return buttonVariants({ variant: v as never, size: "md" });
  }

  btnXs(v: string) {
    return buttonVariants({ variant: v as never, size: "sm" }) + " text-[10px] px-2 py-0.5";
  }

  addNewCourse(): void {
    if (!this.newCourse.code || !this.newCourse.name || !this.newCourse.department) return;
    const id = this.newCourse.code.toLowerCase().replace(/\s+/g, "") + "-" + Date.now();
    this.store.addCourse({ id, ...this.newCourse, credits: +this.newCourse.credits || 3 });
    this.newCourse = { code: "", name: "", department: "", credits: 3 };
    this.showAddCourse.set(false);
  }

  startEditCourse(course: Course): void {
    this.editingCourse.set(course.id);
    this.editCourseData = {
      code: course.code,
      name: course.name,
      department: course.department,
      credits: course.credits,
    };
  }

  saveCourse(courseId: string): void {
    this.store.updateCourse(courseId, {
      code: this.editCourseData.code,
      name: this.editCourseData.name,
      department: this.editCourseData.department,
      credits: +this.editCourseData.credits || 3,
    });
    this.editingCourse.set("");
  }

  deleteCourseFn(courseId: string): void {
    this.store.deleteCourse(courseId);
  }

  startAddSection(course: Course): void {
    this.addingSectionFor.set(course.id);
    this.newSection = { code: "", instructor: "", capacity: 15, schedule: "" };
  }

  addNewSection(course: Course): void {
    if (!this.newSection.code || !this.newSection.instructor) return;
    const id = this.newSection.code.toLowerCase().replace(/\s+/g, "-") + "-" + Date.now();
    this.store.addSection({
      id,
      courseId: course.id,
      code: this.newSection.code,
      instructor: this.newSection.instructor,
      capacity: +this.newSection.capacity || 15,
      schedule: this.newSection.schedule,
    });
    this.addingSectionFor.set("");
  }

  startEditSection(section: Section): void {
    this.editingSection.set(section.id);
    this.editSectionData = {
      code: section.code,
      instructor: section.instructor,
      capacity: section.capacity,
      schedule: section.schedule,
    };
  }

  saveSection(sectionId: string): void {
    this.store.updateSection(sectionId, {
      code: this.editSectionData.code,
      instructor: this.editSectionData.instructor,
      capacity: +this.editSectionData.capacity || 15,
      schedule: this.editSectionData.schedule,
    });
    this.editingSection.set("");
  }

  deleteSectionFn(sectionId: string): void {
    this.store.deleteSection(sectionId);
  }
}
