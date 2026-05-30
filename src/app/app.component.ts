import { Component, signal, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { SimulationStore } from "@services/simulation.store";
import { StudentViewComponent } from "@student/student-view.component";
import { AdminViewComponent } from "@admin/admin-view.component";
import { FacultyViewComponent } from "./faculty/faculty-view.component";
import { CatalogViewComponent } from "./admin/catalog.component";
import { buttonVariants } from "@shared/variants";

type ViewMode = "admin" | "catalog" | "faculty" | "student";

const INSTRUCTORS = [
  "Dr. Turing",
  "Dr. Hopper",
  "Dr. Knuth",
  "Dr. Gauss",
  "Dr. Noether",
  "Dr. Feynman",
  "Dr. Morrison",
  "Dr. Beard",
  "Dr. Kahlo",
];

@Component({
  selector: "app-root",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    StudentViewComponent,
    AdminViewComponent,
    FacultyViewComponent,
    CatalogViewComponent,
  ],
  template: `
    <div class="min-h-screen bg-gray-50 text-gray-900">
      <!-- Header -->
      <header class="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-10">
        <div class="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <div>
            <h1 class="text-lg font-bold text-emerald-700 tracking-tight">
              Cooper Union
            </h1>
            <p class="text-[10px] text-gray-400">Registration Administration System</p>
          </div>

          <!-- POV Toggle -->
          <div class="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
            <button
              [class]="tabClass('admin')"
              (click)="setView('admin')"
            >
              Registrar
            </button>
            <button
              [class]="tabClass('catalog')"
              (click)="setView('catalog')"
            >
              Catalog
            </button>
            <button
              [class]="tabClass('faculty')"
              (click)="setView('faculty')"
            >
              Faculty
            </button>
            <button
              [class]="tabClass('student')"
              (click)="setView('student')"
            >
              Student
            </button>
          </div>
        </div>

        <!-- Status bar -->
        <div class="max-w-7xl mx-auto px-6 pb-2.5 flex items-center gap-4 text-xs text-gray-400">
          <span>
            Tick: <span class="text-gray-700 font-bold">{{ store.currentTick() }}</span>
          </span>
          <span>
            Seed: <span class="text-gray-700">{{ store.currentSeed() }}</span>
          </span>
          <span
            [class.text-emerald-600]="store.isRunning()"
            [class.text-gray-400]="!store.isRunning()"
            class="font-medium"
          >
            {{ store.isRunning() ? 'Running' : 'Paused' }}
            <span *ngIf="store.speed() !== 'paused'"> x{{ store.speed() }}</span>
          </span>

          <!-- Student selector -->
          <ng-container *ngIf="viewMode() === 'student'">
            <label class="ml-auto text-gray-400">Student ID:</label>
            <input
              type="text"
              [ngModel]="selectedStudent()"
              (ngModelChange)="selectedStudent.set($event); updateHash()"
              placeholder="s0"
              class="w-16 bg-white border border-gray-300 rounded px-2 py-0.5 text-gray-700 text-xs"
            />
          </ng-container>

          <!-- Faculty selector -->
          <ng-container *ngIf="viewMode() === 'faculty'">
            <label class="ml-auto text-gray-400">Instructor:</label>
            <select
              [ngModel]="selectedInstructor()"
              (ngModelChange)="selectedInstructor.set($event); updateHash()"
              class="bg-white border border-gray-300 rounded px-2 py-0.5 text-gray-700 text-xs"
            >
              <option *ngFor="let i of instructors" [value]="i">{{ i }}</option>
            </select>
          </ng-container>
        </div>
      </header>

      <!-- Main content -->
      <main class="max-w-7xl mx-auto px-6 py-6">
        @if (viewMode() === 'student') {
          <app-student-view [studentId]="selectedStudent()" />
        } @else if (viewMode() === 'faculty') {
          <app-faculty-view [instructorName]="selectedInstructor()" />
        } @else if (viewMode() === 'catalog') {
          <app-catalog-view />
        } @else {
          <app-admin-view />
        }
      </main>
    </div>
  `,
})
export class AppComponent implements OnInit {
  viewMode = signal<ViewMode>("admin");
  selectedStudent = signal<string>("s0");
  selectedInstructor = signal<string>("Dr. Turing");

  readonly instructors = INSTRUCTORS;

  constructor(public store: SimulationStore) {
    this.parseHash();
    window.addEventListener("hashchange", () => this.parseHash());
  }

  ngOnInit(): void {
    this.parseHash();
  }

  private parseHash(): void {
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    const slash = hash.indexOf("/");
    const mode = slash === -1 ? hash : hash.slice(0, slash);
    const param = slash === -1 ? "" : hash.slice(slash + 1);

    const modeMap: Record<string, ViewMode> = {
      registrar: "admin",
      catalog: "catalog",
      faculty: "faculty",
      student: "student",
    };

    const resolved = modeMap[mode] ?? "admin";
    this.viewMode.set(resolved);

    if (resolved === "faculty" && param) {
      this.selectedInstructor.set(decodeURIComponent(param));
    }
    if (resolved === "student" && param) {
      this.selectedStudent.set(param);
    }
  }

  setView(mode: ViewMode): void {
    this.viewMode.set(mode);
    this.updateHash();
  }

  updateHash(): void {
    const mode = this.viewMode();
    let hash = "";
    if (mode === "admin") hash = "#registrar";
    else if (mode === "catalog") hash = "#catalog";
    else if (mode === "faculty") hash = `#faculty/${encodeURIComponent(this.selectedInstructor())}`;
    else if (mode === "student") hash = `#student/${this.selectedStudent()}`;
    if (window.location.hash !== hash) {
      history.replaceState(null, "", hash || window.location.pathname);
    }
  }

  tabClass(mode: ViewMode): string {
    const isActive = this.viewMode() === mode;
    return isActive
      ? "px-3 py-1 rounded-md text-xs font-medium bg-white text-gray-900 shadow-sm"
      : "px-3 py-1 rounded-md text-xs font-medium text-gray-500 hover:text-gray-700";
  }
}
