import { Component, Input } from "@angular/core";
import { badgeVariants, statusLabel } from "@shared/variants";
import type { EnrollmentStatus } from "@core/types";

@Component({
  selector: "app-status-badge",
  standalone: true,
  template: `
    <span [class]="variantClass">
      {{ displayLabel }}
    </span>
  `,
})
export class StatusBadgeComponent {
  @Input() status!: EnrollmentStatus;
  @Input() detail?: string;

  get variantClass(): string {
    return badgeVariants({ status: this.status._tag });
  }

  get displayLabel(): string {
    let label = statusLabel(this.status._tag);
    if (this.status._tag === "Waitlisted") {
      label += ` #${this.status.position}`;
    }
    if (this.status._tag === "HeldPendingApproval") {
      label += ` · ${this.detail ?? ""}`;
    }
    return label;
  }
}
