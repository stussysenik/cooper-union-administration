import { cva } from "class-variance-authority";

export const badgeVariants = cva(
  "inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold transition-colors duration-300",
  {
    variants: {
      status: {
        Open: "bg-gray-100 text-gray-500 border border-gray-200",
        Enrolled: "bg-emerald-50 text-emerald-700 border border-emerald-200",
        Waitlisted: "bg-amber-50 text-amber-700 border border-amber-200",
        HeldPendingApproval:
          "bg-blue-50 text-blue-700 border border-blue-200 animate-pulse",
        Denied: "bg-red-50 text-red-600 border border-red-200",
        DeniedTimeout: "bg-red-100 text-red-500 border border-red-300",
        Dropped: "bg-gray-100 text-gray-400 line-through border border-gray-200",
      },
    },
    defaultVariants: {
      status: "Open",
    },
  },
);

export const statusLabel = (status: string): string => {
  const labels: Record<string, string> = {
    Open: "Open",
    Enrolled: "Enrolled",
    Waitlisted: "Waitlisted",
    HeldPendingApproval: "Pending",
    Denied: "Denied",
    DeniedTimeout: "Timed Out",
    Dropped: "Dropped",
  };
  return labels[status] ?? status;
};

export const capacityBarVariants = cva("h-2 rounded-full transition-all duration-500 ease-out", {
  variants: {
    level: {
      empty: "bg-gray-200 w-[2%]",
      filling: "bg-emerald-500",
      nearlyFull: "bg-amber-500",
      full: "bg-red-500",
      overfull: "bg-red-600 animate-pulse",
    },
  },
  defaultVariants: {
    level: "empty",
  },
});

export function capacityLevel(fillRatio: number): "empty" | "filling" | "nearlyFull" | "full" | "overfull" {
  if (fillRatio >= 1.0) return "overfull";
  if (fillRatio >= 0.95) return "full";
  if (fillRatio >= 0.75) return "nearlyFull";
  if (fillRatio >= 0.1) return "filling";
  return "empty";
}

export const heatmapVariants = cva("rounded-md p-2 text-xs font-medium text-center", {
  variants: {
    intensity: {
      none: "bg-gray-100 text-gray-400",
      low: "bg-blue-50 text-blue-600",
      medium: "bg-amber-50 text-amber-600",
      high: "bg-red-50 text-red-600",
      extreme: "bg-red-100 text-red-700 font-bold ring-1 ring-red-300",
    },
  },
});

export function heatmapIntensity(ratio: number): "none" | "low" | "medium" | "high" | "extreme" {
  if (ratio === 0) return "none";
  if (ratio < 0.3) return "low";
  if (ratio < 0.7) return "medium";
  if (ratio < 1.5) return "high";
  return "extreme";
}

export const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-md text-xs font-medium transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        primary: "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm",
        secondary: "bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 shadow-sm",
        danger: "bg-red-600 hover:bg-red-700 text-white shadow-sm",
        ghost: "bg-transparent hover:bg-gray-100 text-gray-500 hover:text-gray-700",
      },
      size: {
        sm: "px-2.5 py-1 text-[11px]",
        md: "px-3.5 py-1.5 text-xs",
        lg: "px-4 py-2 text-sm",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  },
);
