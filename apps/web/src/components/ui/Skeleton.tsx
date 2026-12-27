import { cn } from "@/lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)]",
        className
      )}
    />
  );
}
