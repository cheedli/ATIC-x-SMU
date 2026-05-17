/**
 * "Why this score" hover/click tooltip — renders the persisted rationale
 * JSON in a readable form. No external popover library: positioned via
 * group-hover + focus-within. Keyboard friendly (tab focuses the trigger,
 * the panel opens, escape closes by blurring).
 */
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DecisionRationale, SubScoreKey } from "@/lib/decision";

type RationaleNode = {
  agent?: string;
  headline?: string;
  interpretation?: string;
  drivers?: string[];
  ubo_count?: number;
  hits?: number;
  dfi_ready?: boolean;
  weakest?: string;
};

export function WhyThisScore({
  rationale,
  subKey,
  className,
}: {
  rationale: DecisionRationale;
  subKey: SubScoreKey;
  className?: string;
}) {
  const node = (rationale?.[subKey] ?? {}) as RationaleNode;
  if (!node || Object.keys(node).length === 0) {
    return null;
  }
  return (
    <span className={cn("relative inline-flex group", className)}>
      <button
        type="button"
        aria-label="Why this score"
        className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-foreground/30 bg-card text-foreground/60 hover:text-foreground hover:border-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <Info className="h-3 w-3" />
      </button>
      <span
        className="pointer-events-none absolute left-1/2 top-full z-30 mt-2 hidden w-64 -translate-x-1/2 rounded-2xl border-2 border-foreground bg-card p-3 text-left text-[11px] leading-snug shadow-[0_4px_0_0_var(--color-foreground)] group-hover:block group-focus-within:block"
      >
        {node.headline && (
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-foreground/60">
            {node.headline}
          </div>
        )}
        {node.interpretation && (
          <div className="mt-1 text-[11px] font-medium">{node.interpretation}</div>
        )}
        {node.drivers && node.drivers.length > 0 && (
          <ul className="mt-2 space-y-0.5 font-mono text-[10px] text-foreground/80">
            {node.drivers.slice(0, 3).map((d) => (
              <li key={d}>↳ {d}</li>
            ))}
          </ul>
        )}
        {typeof node.ubo_count === "number" && (
          <div className="mt-2 font-mono text-[10px] text-foreground/70">
            {node.ubo_count} UBOs · {node.hits ?? 0} hits
          </div>
        )}
        {node.weakest && (
          <div className="mt-2 font-mono text-[10px] text-foreground/70">
            Principe le plus faible : {node.weakest}
          </div>
        )}
        {typeof node.dfi_ready === "boolean" && (
          <div
            className={cn(
              "mt-2 inline-flex items-center gap-1 rounded-full border border-foreground px-2 py-0.5 text-[9px] font-bold uppercase",
              node.dfi_ready ? "bg-accent text-foreground" : "bg-muted text-foreground/70",
            )}
          >
            {node.dfi_ready ? "DFI-ready" : "Pré-DFI"}
          </div>
        )}
      </span>
    </span>
  );
}
