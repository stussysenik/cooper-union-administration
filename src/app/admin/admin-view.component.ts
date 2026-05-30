import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { SimulationStore, type SimSpeed } from "@services/simulation.store";
import { CapacityBarComponent } from "@shared/capacity-bar.component";
import { buttonVariants, heatmapVariants, heatmapIntensity } from "@shared/variants";
import { Observable } from "rxjs";
import type { AdminView, SectionMetrics } from "@core/types";

@Component({
  selector: "app-admin-view",
  standalone: true,
  imports: [CommonModule, FormsModule, CapacityBarComponent],
  template: `
    <div class="space-y-6" *ngIf="view$ | async as view">
      <!-- Controls -->
      <div class="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
        <div class="flex items-center gap-2 flex-wrap">
          <button [class]="btnSm('primary')" (click)="store.setSpeed(1)">
             1x
          </button>
          <button [class]="btnSm('primary')" (click)="store.setSpeed(5)">
             5x
          </button>
          <button [class]="btnSm('primary')" (click)="store.setSpeed(20)">
             20x
          </button>
          <button [class]="btnSm('secondary')" (click)="store.pause()">
             Pause
          </button>
          <button [class]="btnSm('secondary')" (click)="store.stepForward()">
             Step
          </button>
          <button [class]="btnSm('ghost')" (click)="store.reset()">
             Reset
          </button>
          <div class="ml-auto flex items-center gap-2">
            <label class="text-xs text-gray-400">Seed</label>
            <input
              type="number"
              [ngModel]="store.currentSeed()"
              (ngModelChange)="store.setSeed($event)"
              class="w-20 bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-700"
            />
          </div>
        </div>
      </div>

      <!-- Stats bar -->
      <div class="grid grid-cols-4 gap-4">
        <div class="bg-white border border-gray-200 rounded-xl p-4 text-center shadow-sm">
          <p class="text-2xl font-bold text-gray-900">{{ view.tick }}</p>
          <p class="text-xs text-gray-400 mt-0.5">Tick</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4 text-center shadow-sm">
          <p class="text-2xl font-bold text-emerald-600">{{ view.totalEnrollments }}</p>
          <p class="text-xs text-gray-400 mt-0.5">Enrolled</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4 text-center shadow-sm">
          <p class="text-2xl font-bold text-amber-600">{{ view.totalWaitlisted }}</p>
          <p class="text-xs text-gray-400 mt-0.5">Waiting</p>
        </div>
        <div class="bg-white border border-gray-200 rounded-xl p-4 text-center shadow-sm">
          <p class="text-2xl font-bold text-gray-600">{{ view.totalSections }}</p>
          <p class="text-xs text-gray-400 mt-0.5">Sections</p>
        </div>
      </div>

      <!-- Demand Heatmap -->
      <div class="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
        <h4 class="text-sm font-bold text-gray-600 uppercase tracking-wider mb-3">Demand Heatmap</h4>
        <div class="grid grid-cols-3 gap-3">
          <div
            *ngFor="let m of view.metrics"
            [class]="heatCell(m)"
          >
            <p class="font-bold text-sm">{{ m.course.code }}</p>
            <p class="text-xs mt-0.5">{{ m.enrolled }}/{{ m.capacity }}</p>
            <p class="text-xs" *ngIf="m.waitlistDepth > 0">+{{ m.waitlistDepth }} waiting</p>
          </div>
        </div>
      </div>

      <!-- Section Details -->
      <div class="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
        <h4 class="text-sm font-bold text-gray-600 uppercase tracking-wider mb-4">All Sections</h4>
        <div class="space-y-4">
          <div
            *ngFor="let m of view.metrics"
            class="border-b border-gray-100 pb-4 last:border-0 last:pb-0"
          >
            <div class="flex items-center justify-between mb-1.5">
              <div>
                <span class="text-sm font-bold text-gray-900">{{ m.course.code }}</span>
                <span class="text-xs text-gray-400 ml-2">{{ m.course.name }}</span>
              </div>
              <span class="text-xs text-gray-400">{{ m.section.instructor }}</span>
            </div>
            <app-capacity-bar
              [enrolled]="m.enrolled"
              [capacity]="m.capacity"
              [waitlistDepth]="m.waitlistDepth"
            />
            <p class="text-[11px] text-gray-400 mt-0.5">
              {{ m.section.schedule }}
              <span *ngIf="m.heldCount > 0" class="text-blue-500 ml-2 font-medium">
                {{ m.heldCount }} pending approval
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class AdminViewComponent {
  view$: Observable<AdminView>;

  constructor(public store: SimulationStore) {
    this.view$ = this.store.adminView$;
  }

  btnSm(v: string) {
    return buttonVariants({ variant: v as never, size: "sm" });
  }

  heatCell(m: SectionMetrics): string {
    const ratio = m.capacity > 0 ? m.waitlistDepth / m.capacity : 0;
    return heatmapVariants({ intensity: heatmapIntensity(ratio) });
  }
}
