/**
 * Compare 2–3 companies side-by-side. Reads each company's persisted
 * Decision Score envelope from `/api/funds/{fund}/decision/{company}`
 * and lays them out in columns with delta arrows on every metric.
 *
 * URL: `/app/compare?cos=Société A,Société B,Société C`
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUp, ArrowLeft, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { useFund } from "@/contexts/FundContext";
import { getDecision } from "@/lib/api";
import {
  type DecisionEnvelope,
  type SubScoreKey,
  SUB_LABELS_FR,
  bandFor,
  recommendationClasses,
  subScoreClass,
} from "@/lib/decision";
import { VerdictPill } from "@/components/decision/VerdictPill";
import { cn } from "@/lib/utils";

const SUB_ORDER: SubScoreKey[] = [
  "sub_financial",
  "sub_compliance",
  "sub_esg",
  "sub_strategic",
];

export function ComparePage() {
  const [params] = useSearchParams();
  const { fundId } = useFund();
  const companies = useMemo(() => {
    const raw = params.get("cos") || "";
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);
  }, [params]);

  const [data, setData] = useState<Record<string, DecisionEnvelope>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all(
      companies.map(async (c) => {
        try {
          const env = await getDecision(fundId, c);
          return [c, env, null] as const;
        } catch (e) {
          return [c, null, e instanceof Error ? e.message : String(e)] as const;
        }
      }),
    ).then((results) => {
      if (!alive) return;
      const next: Record<string, DecisionEnvelope> = {};
      const errs: Record<string, string> = {};
      for (const [name, env, err] of results) {
        if (env) next[name] = env;
        if (err) errs[name] = err;
      }
      setData(next);
      setErrors(errs);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [companies, fundId]);

  if (companies.length < 2) {
    return (
      <>
        <PageHeader
          eyebrow="Comparaison"
          title="Pas assez de sociétés"
          subtitle="Sélectionnez au moins deux sociétés depuis le portefeuille pour les comparer."
        />
        <div className="mx-auto max-w-3xl px-6 py-12">
          <Link
            to="/app"
            className="inline-flex items-center gap-1.5 font-mono text-xs text-foreground/70 hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Retour au portefeuille
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Comparaison · Decision Score"
        title={`Confrontation · ${companies.length} sociétés`}
        subtitle="Trois agents convergent sur un seul nombre. Le delta entre colonnes montre laquelle tire le portefeuille."
      />

      <div className="mx-auto max-w-7xl px-6 py-8">
        <Link
          to="/app"
          className="mb-4 inline-flex items-center gap-1.5 font-mono text-xs text-foreground/70 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Retour au portefeuille
        </Link>

        {loading ? (
          <div className="rounded-[1.75rem] border-2 border-foreground bg-card p-10 text-center font-mono text-xs text-muted-foreground shadow-[0_6px_0_0_var(--color-foreground)]">
            Chargement…
          </div>
        ) : (
          <div className="grid gap-5" style={{
            gridTemplateColumns: `repeat(${companies.length}, minmax(0, 1fr))`,
          }}>
            {companies.map((name, idx) => {
              const env = data[name];
              const composite = env?.composite ?? null;
              const compositeValue = composite?.composite ?? null;
              const rec = composite?.recommendation ?? bandFor(compositeValue);
              const prev = idx > 0 ? data[companies[idx - 1]]?.composite : null;
              return (
                <div
                  key={name}
                  className={cn(
                    "rounded-[1.75rem] border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)] overflow-hidden",
                  )}
                >
                  <div
                    className={cn(
                      "border-b-2 border-foreground px-5 py-5",
                      recommendationClasses(rec).bg,
                    )}
                  >
                    <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
                      Société {idx + 1}
                    </div>
                    <div className="mt-1 font-display text-lg font-semibold leading-tight">
                      {name}
                    </div>
                    <div className="mt-3 flex items-baseline gap-3">
                      <span className="font-display text-4xl font-semibold leading-none tabular-nums">
                        {compositeValue != null ? compositeValue.toFixed(0) : "—"}
                      </span>
                      <span className="font-mono text-[11px] text-foreground/60">
                        / 100
                      </span>
                      {prev && compositeValue != null && prev.composite != null && (
                        <DeltaArrow
                          delta={compositeValue - prev.composite}
                          className="ml-2"
                        />
                      )}
                    </div>
                    <div className="mt-3">
                      <VerdictPill recommendation={rec} size="md" />
                    </div>
                  </div>

                  <div className="space-y-3 px-5 py-5">
                    {SUB_ORDER.map((key) => {
                      const value = composite?.[key] as number | null | undefined;
                      const prevValue =
                        prev && key in prev
                          ? ((prev as Record<string, unknown>)[key] as number | null)
                          : null;
                      const delta =
                        value != null && prevValue != null ? value - prevValue : null;
                      return (
                        <div key={key} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-foreground/70">
                              {SUB_LABELS_FR[key]}
                            </span>
                            <span className="flex items-center gap-2 font-display text-sm font-semibold tabular-nums">
                              {value != null ? value.toFixed(0) : "—"}
                              {delta != null && (
                                <DeltaArrow delta={delta} size="sm" />
                              )}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn(
                                "h-full rounded-full",
                                subScoreClass(value ?? null),
                              )}
                              style={{ width: `${value ?? 0}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="border-t-2 border-foreground/10 px-5 py-3 text-[10px] font-mono text-foreground/60">
                    {composite?.computed_at
                      ? new Date(composite.computed_at + "Z").toLocaleString("fr-FR")
                      : "Pas encore calculé"}
                  </div>

                  {errors[name] && (
                    <div className="border-t-2 border-destructive/30 bg-destructive/5 px-5 py-3 text-[11px] text-destructive">
                      {errors[name]}
                    </div>
                  )}

                  <div className="px-5 pb-5">
                    <Link
                      to={`/app/company/${encodeURIComponent(name)}`}
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] text-foreground/70 hover:text-foreground"
                    >
                      <Sparkles className="h-3 w-3" /> Ouvrir le workspace
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

function DeltaArrow({
  delta,
  size = "md",
  className,
}: {
  delta: number;
  size?: "sm" | "md";
  className?: string;
}) {
  const sizeClass = size === "sm" ? "h-3 w-3" : "h-4 w-4";
  if (Math.abs(delta) < 0.5) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-foreground/30 bg-card px-1.5 py-0.5 font-mono text-[9px] text-foreground/60",
          className,
        )}
      >
        <ArrowRight className={sizeClass} /> stable
      </span>
    );
  }
  const up = delta > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border-2 px-1.5 py-0.5 font-mono text-[9px] font-bold",
        up
          ? "border-accent bg-accent/30 text-foreground"
          : "border-destructive bg-destructive/15 text-destructive",
        className,
      )}
    >
      {up ? (
        <ArrowUp className={sizeClass} />
      ) : (
        <ArrowDown className={sizeClass} />
      )}
      {up ? "+" : ""}
      {delta.toFixed(0)}
    </span>
  );
}
