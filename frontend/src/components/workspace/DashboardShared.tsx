/**
 * Shared building blocks for every agent's `emit_dashboard` result UI.
 *
 * Rakib and Hakim (and later Tahir / Khariq) all end their runs with the same
 * `findings` (severity-ranked) and `recommendations` (urgency-grouped) shape,
 * so the panels and tone tables live here.
 *
 * No emoji. SVG/lucide only.
 */
import { AlertTriangle, Clock, CalendarClock, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DashboardFinding, DashboardRecommendation } from "@/lib/api";

export const SEVERITY_TONE: Record<
  string,
  { dot: string; border: string; bg: string; label: string }
> = {
  critical: { dot: "bg-destructive", border: "border-destructive", bg: "bg-destructive/5", label: "Critique" },
  high: { dot: "bg-[#E2C275]", border: "border-[#E2C275]", bg: "bg-[#E2C275]/8", label: "Élevée" },
  medium: { dot: "bg-foreground/70", border: "border-foreground/30", bg: "bg-background", label: "Modérée" },
  low: { dot: "bg-foreground/40", border: "border-foreground/15", bg: "bg-background", label: "Faible" },
};

export const URGENCY: Record<string, { label: string; icon: typeof Clock }> = {
  immediate: { label: "Immédiat", icon: AlertTriangle },
  "30_days": { label: "Sous 30 jours", icon: Clock },
  quarterly: { label: "Ce trimestre", icon: CalendarClock },
  next_ic: { label: "Prochain CI", icon: CalendarDays },
};

export const URGENCY_ORDER = ["immediate", "30_days", "quarterly", "next_ic"] as const;

export function FindingsPanel({
  findings,
  emptyLabel = "Aucune constatation enregistrée.",
}: {
  findings: DashboardFinding[];
  emptyLabel?: string;
}) {
  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-destructive" />
        <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
          Constatations · classées par sévérité
        </div>
      </div>
      <ul className="mt-3 space-y-2">
        {findings.length === 0 && (
          <li className="rounded-lg border border-dashed border-foreground/20 px-3 py-2 font-mono text-[11px] text-muted-foreground">
            {emptyLabel}
          </li>
        )}
        {findings.map((f, i) => {
          const tone = SEVERITY_TONE[f.severity] ?? SEVERITY_TONE.medium;
          return (
            <li
              key={`${f.title}-${i}`}
              className={cn("rounded-xl border-2 px-3 py-2.5", tone.border, tone.bg)}
            >
              <div className="flex items-center gap-2">
                <span className={cn("h-2 w-2 rounded-full", tone.dot)} />
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground">
                  {tone.label}
                </span>
                {f.metric && (
                  <span className="ml-auto font-mono text-[10px] font-semibold uppercase tracking-wider text-foreground/65">
                    {f.metric}
                  </span>
                )}
              </div>
              <div className="mt-1.5 text-[13px] font-semibold leading-snug text-foreground">
                {f.title}
              </div>
              {f.detail && (
                <p className="mt-1 text-[12px] leading-relaxed text-foreground/90">
                  {f.detail}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function RecommendationsPanel({
  recommendations,
}: {
  recommendations: DashboardRecommendation[];
}) {
  const grouped: Record<string, DashboardRecommendation[]> = {};
  for (const r of recommendations ?? []) {
    const key = URGENCY[r.urgency] ? r.urgency : "quarterly";
    grouped[key] = grouped[key] ?? [];
    grouped[key].push(r);
  }
  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4 text-accent" />
        <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
          Recommandations · regroupées par urgence
        </div>
      </div>
      <div className="mt-3 space-y-3">
        {URGENCY_ORDER.map((key) => {
          const items = grouped[key];
          if (!items || items.length === 0) return null;
          const meta = URGENCY[key];
          const Icon = meta.icon;
          return (
            <div key={key}>
              <div className="flex items-center gap-2">
                <Icon className="h-3.5 w-3.5 text-foreground" />
                <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
                  {meta.label}
                </div>
                <div className="ml-auto font-mono text-[10px] font-semibold text-foreground/70">
                  {items.length}
                </div>
              </div>
              <ol className="mt-2 space-y-1.5">
                {items.map((r, i) => (
                  <li
                    key={`${r.title}-${i}`}
                    className="rounded-lg border border-foreground/20 bg-background px-3 py-2.5"
                  >
                    <div className="text-[13px] font-semibold leading-snug text-foreground">
                      {r.title}
                    </div>
                    {r.rationale && (
                      <div className="mt-1 text-[12px] leading-relaxed text-foreground/80">
                        {r.rationale}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          );
        })}
      </div>
    </div>
  );
}
