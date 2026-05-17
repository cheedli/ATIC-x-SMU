/**
 * Character-laden empty state. Same look as the existing
 * dashed-border cards, with a personality-laden FR line that varies
 * by context.
 */
import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  message,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  message?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border-2 border-dashed border-foreground/25 bg-card/40 px-6 py-8 text-center",
        className,
      )}
    >
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-foreground bg-card">
        {icon ?? <Sparkles className="h-5 w-5 text-foreground/60" />}
      </div>
      <div className="mt-3 font-display text-base font-semibold">{title}</div>
      {message && (
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          {message}
        </p>
      )}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
