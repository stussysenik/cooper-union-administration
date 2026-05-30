import { Component, Input } from "@angular/core";
import { NgIf } from "@angular/common";
import { capacityBarVariants, capacityLevel } from "@shared/variants";

@Component({
  selector: "app-capacity-bar",
  standalone: true,
  imports: [NgIf],
  template: `
    <div class="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
      <div
        [class]="barClass"
        [style.width.%]="fillPercent"
      ></div>
    </div>
    <div class="flex justify-between text-[10px] text-gray-500 mt-0.5">
      <span>{{ enrolled }}/{{ capacity }}</span>
      <span *ngIf="waitlistDepth > 0" class="text-amber-600 font-medium">
        +{{ waitlistDepth }} waiting
      </span>
    </div>
  `,
})
export class CapacityBarComponent {
  @Input() enrolled = 0;
  @Input() capacity = 0;
  @Input() waitlistDepth = 0;

  get fillPercent(): number {
    if (this.capacity === 0) return 0;
    return Math.min(100, (this.enrolled / this.capacity) * 100);
  }

  get barClass(): string {
    const fill = this.capacity > 0 ? this.enrolled / this.capacity : 0;
    return capacityBarVariants({ level: capacityLevel(fill) });
  }
}
