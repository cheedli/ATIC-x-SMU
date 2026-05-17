import { cn } from "@/lib/utils";

export function WakilMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn("h-7 w-7", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="6" className="fill-primary" />
      <path
        d="M7 11L11 22L16 14L21 22L25 11"
        className="stroke-accent"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="8" r="1.4" className="fill-accent" />
    </svg>
  );
}

export function WakilWordmark({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <WakilMark />
      <div className="flex flex-col leading-none">
        <span className="font-display text-xl font-semibold tracking-tight">Wakil</span>
        <span className="mono-caption text-[9px] tracking-[0.18em] uppercase">
          AI · ATIC · 2026
        </span>
      </div>
    </div>
  );
}
