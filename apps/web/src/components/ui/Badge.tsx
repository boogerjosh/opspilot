import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium tracking-tight tabular-nums",
  {
    variants: {
      variant: {
        neutral:
          "bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]",
        indigo:
          "bg-[var(--accent-subtle)] text-[var(--accent-text)] border-[var(--accent-border)]",
        success:
          "bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]",
        warning:
          "bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]",
        danger:
          "bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
