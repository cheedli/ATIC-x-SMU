/**
 * Positivus-styled skeleton placeholder. Black border, lime pulse.
 * Use anywhere a generic spinner would have lived.
 */
import { cn } from "@/lib/utils";

export function Skeleton({
  className,
  rounded = "lg",
}: {
  className?: string;
  rounded?: "sm" | "md" | "lg" | "xl" | "2xl" | "full";
}) {
  const roundedMap = {
    sm: "rounded-sm",
    md: "rounded-md",
    lg: "rounded-lg",
    xl: "rounded-xl",
    "2xl": "rounded-2xl",
    full: "rounded-full",
  } as const;
  return (
    <div
      className={cn(
        "relative overflow-hidden border-2 border-foreground/15 bg-muted",
        roundedMap[rounded],
        className,
      )}
      aria-hidden
    >
      <span
        className="absolute inset-0 animate-pulse"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, color-mix(in oklab, var(--color-accent) 40%, transparent) 50%, transparent 100%)",
          backgroundSize: "200% 100%",
        }}
      />
    </div>
  );
}
