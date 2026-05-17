/**
 * Decision Score card — the headline business-value output.
 *
 * Reads the latest composite from `/api/funds/{fund}/decision/{company}`
 * and renders:
 *   - the 0-100 composite as a large number
 *   - the recommendation pill (INVEST / MONITOR / ENGAGE / EXIT)
 *   - four sub-bars (financial, compliance, ESG, strategic) each with a
 *     `WhyThisScore` tooltip sourced from the persisted rationale
 *   - a `Recalculer` button that hits the recompute endpoint
 *
 * The card refreshes automatically when `refreshKey` changes (parent passes
 * a counter that increments after each agent run finishes).
 */
import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { RotateCcw, Sparkles } from "lucide-react";
import { useFund } from "@/contexts/FundContext";
import {
  type DecisionComposite,
  type SubScoreKey,
  SUB_LABELS_FR,
  bandFor,
  recommendationClasses,
  subScoreClass,
} from "@/lib/decision";
import { getDecision, recomputeDecision } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Confetti } from "@/components/ui/Confetti";
import { cn } from "@/lib/utils";
import { VerdictPill } from "./VerdictPill";
import { WhyThisScore } from "./WhyThisScore";
import { useT } from "@/lib/i18n";

const SUB_ORDER: SubScoreKey[] = [
  "sub_financial",
  "sub_compliance",
  "sub_esg",
  "sub_strategic",
];

export function DecisionScoreCard({
  companyName,
  refreshKey,
}: {
  companyName: string;
  /** Bump to refetch (e.g. after an agent run completes). */
  refreshKey?: number;
}) {
  const { fundId } = useFund();
  const t = useT();
  const [composite, setComposite] = useState<DecisionComposite | null>(null);
  const [loading, setLoading] = useState(true);
  const [recomputing, setRecomputing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confettiTrigger, setConfettiTrigger] = useState(0);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const env = await getDecision(fundId, companyName);
      setComposite(env.composite);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [fundId, companyName]);

  useEffect(() => {
    fetchData();
  }, [fetchData, refreshKey]);

  // Fire confetti when composite first crosses 80 for this company.
  useEffect(() => {
    if (!composite || composite.composite == null) return;
    if (composite.composite < 80) return;
    const key = `wakil.celebrated.${fundId}.${companyName}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      /* ignore */
    }
    setConfettiTrigger((t) => t + 1);
  }, [composite, fundId, companyName]);

  async function onRecompute() {
    setRecomputing(true);
    try {
      const res = await recomputeDecision(fundId, companyName);
      setComposite(res.composite);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRecomputing(false);
    }
  }

  if (loading && !composite) {
    return (
      <div className="rounded-[1.75rem] border-2 border-foreground bg-card p-6 shadow-[0_6px_0_0_var(--color-foreground)]">
        <div className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
          {t("decision.title")}
        </div>
        <div className="font-mono text-xs text-muted-foreground">
          {t("common.loading")}
        </div>
      </div>
    );
  }

  if (error && !composite) {
    return (
      <div className="rounded-[1.75rem] border-2 border-foreground bg-card p-6 shadow-[0_6px_0_0_var(--color-foreground)]">
        <div className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-destructive">
          {t("decision.title")} · {t("common.error")}
        </div>
        <div className="font-mono text-xs text-destructive">{error}</div>
      </div>
    );
  }

  // No composite yet — soft empty state. Recompute button still works.
  if (!composite) {
    return (
      <EmptyDecisionCard
        companyName={companyName}
        onRecompute={onRecompute}
        recomputing={recomputing}
      />
    );
  }

  const rec = composite.recommendation || bandFor(composite.composite);
  const compositeVal = composite.composite;
  const classes = recommendationClasses(rec);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cn(
        "rounded-[1.75rem] border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]",
      )}
    >
      <Confetti trigger={confettiTrigger} />
      <div
        className={cn(
          "flex flex-wrap items-start justify-between gap-4 border-b-2 border-foreground px-6 py-5",
          classes.bg,
        )}
      >
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/70">
            {t("decision.title")} · {companyName}
          </div>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="font-display text-5xl font-semibold leading-none tabular-nums">
              {compositeVal != null ? compositeVal.toFixed(0) : "—"}
            </span>
            <span className="font-mono text-[12px] text-foreground/60">/ 100</span>
          </div>
          {composite.partial && (
            <div className="mt-2 font-mono text-[10px] uppercase tracking-wider text-foreground/60">
              {t("decision.partial")}
            </div>
          )}
        </div>
        <div className="flex flex-col items-end gap-2">
          <VerdictPill recommendation={rec} size="lg" />
          <Button
            variant="outline"
            size="sm"
            onClick={onRecompute}
            disabled={recomputing}
          >
            <RotateCcw className={cn("h-3.5 w-3.5", recomputing && "animate-spin")} />
            {recomputing ? t("decision.recomputing") : t("decision.recompute")}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
        {SUB_ORDER.map((key) => {
          const value = composite[key] as number | null;
          return (
            <div key={key} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-foreground/70">
                    {t(`decision.sub.${key.replace("sub_", "")}`)}
                  </span>
                  <WhyThisScore rationale={composite.rationale} subKey={key} />
                </div>
                <span
                  className={cn(
                    "font-display text-base font-semibold tabular-nums",
                    value == null && "text-foreground/40",
                  )}
                >
                  {value != null ? value.toFixed(0) : "—"}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${value ?? 0}%` }}
                  transition={{ duration: 0.5 }}
                  className={cn("h-full rounded-full", subScoreClass(value))}
                />
              </div>
            </div>
          );
        })}
      </div>

      {compositeVal != null && (
        <div className="border-t-2 border-foreground/10 px-6 py-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-foreground/60">
            Calculé le{" "}
            {new Date(composite.computed_at + "Z").toLocaleString("fr-FR")}
          </div>
        </div>
      )}
    </motion.div>
  );
}

function EmptyDecisionCard({
  companyName,
  onRecompute,
  recomputing,
}: {
  companyName: string;
  onRecompute: () => void;
  recomputing: boolean;
}) {
  return (
    <div className="rounded-[1.75rem] border-2 border-dashed border-foreground/25 bg-card/40 p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-foreground bg-card">
          <Sparkles className="h-5 w-5 text-foreground/60" />
        </div>
        <div className="flex-1">
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
            Score de décision · en attente
          </div>
          <div className="mt-1 font-display text-lg font-semibold">
            Aucune analyse disponible pour {companyName}
          </div>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Lancez Rakib, Hakim ou Tahir pour que Wakil calcule le score
            composite. Vous pouvez aussi déclencher un recalcul stratégique sans
            relancer un agent.
          </p>
          <div className="mt-3">
            <Button
              variant="accent"
              size="sm"
              onClick={onRecompute}
              disabled={recomputing}
            >
              <RotateCcw className={cn("h-3.5 w-3.5", recomputing && "animate-spin")} />
              {recomputing ? "Calcul…" : "Calculer maintenant"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
