/**
 * Action queue per agent for a portfolio company.
 *
 * Polls `getAgentResult(agent, company)` for each of the four agents to
 * discover the last persisted run timestamp. A simple cadence policy maps
 * each agent to a "fresh enough" window — outside that window the row is
 * tinted as "à lancer". The "Lancer maintenant" button calls back into
 * the parent page so it can switch to the correct agent tab.
 *
 * Cadence policy (in days):
 *   - rakib   →  30  (monthly KPI/distress)
 *   - hakim   →  90  (quarterly conformity)
 *   - tahir   → 180  (semi-annual ESG)
 *   - khariq  → 365  (annual exit-readiness)
 */
import { useEffect, useState } from "react";
import {
  Activity,
  ShieldCheck,
  Leaf,
  DoorOpen,
  Play,
  Clock,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { getAgentResult, type AgentResult } from "@/lib/api";
import { cn } from "@/lib/utils";

type AgentKey = "rakib" | "hakim" | "tahir" | "khariq";

type AgentSpec = {
  key: AgentKey;
  label: string;
  domain: string;
  Icon: LucideIcon;
  cadenceDays: number;
  tabKey: "monitoring" | "compliance" | "esg" | "exit";
};

const AGENTS: AgentSpec[] = [
  { key: "rakib", label: "Rakib", domain: "Suivi financier", Icon: Activity, cadenceDays: 30, tabKey: "monitoring" },
  { key: "hakim", label: "Hakim", domain: "Conformité & UBO", Icon: ShieldCheck, cadenceDays: 90, tabKey: "compliance" },
  { key: "tahir", label: "Tahir", domain: "ESG & impact", Icon: Leaf, cadenceDays: 180, tabKey: "esg" },
  { key: "khariq", label: "Khariq", domain: "Sortie & teaser", Icon: DoorOpen, cadenceDays: 365, tabKey: "exit" },
];

function daysSince(iso: string | undefined): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  return Math.floor((Date.now() - t) / 86_400_000);
}

function relativeFrench(days: number | null): string {
  if (days == null) return "jamais lancé";
  if (days === 0) return "aujourd'hui";
  if (days === 1) return "hier";
  if (days < 7) return `il y a ${days} j`;
  if (days < 30) return `il y a ${Math.round(days / 7)} sem`;
  if (days < 365) return `il y a ${Math.round(days / 30)} mois`;
  return `il y a ${Math.round(days / 365)} an${days >= 730 ? "s" : ""}`;
}

function nextDueLabel(days: number | null, cadence: number): { label: string; tone: "ok" | "soon" | "due" | "never" } {
  if (days == null) return { label: "à lancer · jamais exécuté", tone: "never" };
  const remaining = cadence - days;
  if (remaining < 0) return { label: `en retard de ${Math.abs(remaining)} j`, tone: "due" };
  if (remaining <= 14) return { label: `prochain dans ${remaining} j`, tone: "soon" };
  return { label: `prochain dans ${remaining} j`, tone: "ok" };
}

export function AgentQueue({
  companyName,
  onJumpToAgent,
}: {
  companyName: string;
  onJumpToAgent: (tabKey: "monitoring" | "compliance" | "esg" | "exit") => void;
}) {
  const [results, setResults] = useState<Record<AgentKey, AgentResult | null>>({
    rakib: null,
    hakim: null,
    tahir: null,
    khariq: null,
  });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoaded(false);
    Promise.allSettled(AGENTS.map((a) => getAgentResult(a.key, companyName))).then(
      (settled) => {
        if (!alive) return;
        const next: Record<AgentKey, AgentResult | null> = {
          rakib: null,
          hakim: null,
          tahir: null,
          khariq: null,
        };
        AGENTS.forEach((a, i) => {
          const s = settled[i];
          if (s.status === "fulfilled") next[a.key] = s.value;
        });
        setResults(next);
        setLoaded(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [companyName]);

  return (
    <section className="flex flex-col rounded-[1.75rem] border-2 border-foreground bg-card shadow-[0_4px_0_0_var(--color-foreground)] overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b-2 border-foreground bg-muted px-4 py-3">
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5" />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em]">
            File des agents
          </span>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-2 grid-rows-2 gap-px bg-foreground/10">
        {AGENTS.map((a) => {
          const r = results[a.key];
          const days = daysSince(r?.created_at);
          const next = nextDueLabel(days, a.cadenceDays);
          const Icon = a.Icon;
          return (
            <button
              key={a.key}
              onClick={() => onJumpToAgent(a.tabKey)}
              className={cn(
                "group flex flex-col items-start justify-between gap-2 bg-card p-3 text-left transition-colors hover:bg-muted/40",
                next.tone === "due" && "bg-destructive/5 hover:bg-destructive/10",
                next.tone === "never" && "bg-accent/10 hover:bg-accent/20",
              )}
              title={loaded ? `Dernier ${relativeFrench(days)} · cadence ${a.cadenceDays} j` : "Chargement…"}
            >
              <div className="flex items-center gap-2">
                <div
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-foreground",
                    next.tone === "due"
                      ? "bg-destructive text-destructive-foreground border-destructive"
                      : next.tone === "never"
                        ? "bg-accent"
                        : next.tone === "soon"
                          ? "bg-accent/60"
                          : "bg-background",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <span className="text-sm font-semibold leading-none">{a.label}</span>
              </div>

              <div className="min-w-0 self-stretch">
                <div
                  className={cn(
                    "truncate font-mono text-[9px] font-bold uppercase tracking-wider leading-tight",
                    next.tone === "due" && "text-destructive",
                    next.tone === "soon" && "text-foreground",
                    next.tone === "ok" && "text-foreground/60",
                    next.tone === "never" && "text-foreground",
                  )}
                >
                  {loaded ? (next.tone === "never" ? "Jamais lancé" : next.label) : "…"}
                </div>
                <div className="mt-0.5 truncate font-mono text-[9px] text-foreground/50">
                  {loaded ? relativeFrench(days) : ""}
                </div>
              </div>

              <span className="inline-flex items-center gap-1 self-end font-mono text-[9px] font-bold uppercase tracking-wider text-foreground/60 group-hover:text-foreground">
                <Play className="h-2.5 w-2.5 fill-current" /> Lancer
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
