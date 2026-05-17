/**
 * Visual result dashboard for Khariq runs.
 *
 * Sections (top to bottom):
 *   1. Headline strip + context chips
 *   2. Exit-readiness gauge + verdict + holding-period summary
 *   3. Readiness components (horizontal bars)
 *   4. Waterfall chart + MOIC / IRR tiles
 *   5. Acquirer shortlist (cards)
 *   6. Findings (severity-ranked) + Recommendations (urgency-grouped)
 *
 * No emoji. SVG only.
 */
import { motion } from "framer-motion";
import { DoorOpen, Users, TrendingUp, Clock, CircleDot } from "lucide-react";
import { cn } from "@/lib/utils";
import type { KhariqDashboard as KhariqDashboardData } from "@/lib/api";
import { FindingsPanel, RecommendationsPanel } from "./DashboardShared";

const VERDICT_TONE: Record<string, string> = {
  "EXIT-READY": "bg-success text-foreground",
  "PREPARE-FOR-EXIT": "bg-accent text-foreground",
  HOLD: "bg-muted text-foreground",
  "NOT-READY": "bg-destructive text-destructive-foreground",
};

const TONE_BG: Record<string, string> = {
  muted: "bg-foreground/30",
  foreground: "bg-foreground",
  warning: "bg-[#E2C275]",
  accent: "bg-accent",
};

export function KhariqDashboard({ data }: { data: KhariqDashboardData }) {
  return (
    <div className="space-y-6 px-7 py-6">
      <HeadlineStrip data={data} />

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <GaugePanel data={data} />
        <ComponentBars data={data} />
      </div>

      <WaterfallPanel data={data} />

      <AcquirersPanel data={data} />

      <div className="grid gap-6 lg:grid-cols-2">
        <FindingsPanel findings={data.findings ?? []} />
        <RecommendationsPanel recommendations={data.recommendations ?? []} />
      </div>
    </div>
  );
}

/* ──────────────── 1 · Headline strip ──────────────── */

function HeadlineStrip({ data }: { data: KhariqDashboardData }) {
  const ctx = data.context || {};
  const chips: Array<{ label: string; value: string }> = [];
  if (ctx.promoter) chips.push({ label: "Promoteur", value: String(ctx.promoter) });
  if (ctx.fund) chips.push({ label: "Fonds", value: String(ctx.fund) });
  if (ctx.cadre) chips.push({ label: "Cadre", value: String(ctx.cadre) });
  if (ctx.duree_investissement)
    chips.push({ label: "Détention", value: String(ctx.duree_investissement) });
  if (ctx.date_mep) chips.push({ label: "Date MEP", value: String(ctx.date_mep) });
  chips.push({
    label: "Cadre",
    value: "FCPR ALPHA · Politique de valorisation · IFRS 13",
  });

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-4">
      <div className="flex items-start gap-3">
        <CircleDot className="mt-1 h-5 w-5 shrink-0 text-accent" />
        <div className="flex-1">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/60">
            Synthèse Khariq · Sortie
          </div>
          <p className="mt-1 font-display text-lg font-semibold leading-snug">
            {data.headline || "Analyse de sortie terminée."}
          </p>
        </div>
      </div>
      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((c) => (
            <span
              key={`${c.label}-${c.value}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-background px-2.5 py-0.5 font-mono text-[10px]"
            >
              <span className="font-bold uppercase tracking-wider text-foreground/55">
                {c.label}
              </span>
              <span className="text-foreground">{c.value}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ──────────────── 2 · Readiness gauge + verdict ──────────────── */

function GaugePanel({ data }: { data: KhariqDashboardData }) {
  const score = Math.max(0, Math.min(1, data.readiness_score ?? 0));
  const tone = VERDICT_TONE[data.verdict] ?? "bg-muted text-foreground";

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-4 py-5">
      <div className="flex items-center gap-2">
        <DoorOpen className="h-4 w-4 text-accent" />
        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground">
          Maturité de sortie
        </div>
      </div>
      <div className="mt-2 flex justify-center">
        <Gauge180 score={score} />
      </div>
      <div className="-mt-2 text-center font-display text-3xl font-bold tabular-nums">
        {score.toFixed(2)}
      </div>
      <div className="mt-1 text-center font-mono text-[10px] text-foreground/55">
        sur 1.00 · 0 pas prêt, 1 mûr
      </div>
      <div
        className={cn(
          "mt-3 rounded-full border-2 border-foreground px-3 py-1.5 text-center font-display text-sm font-bold",
          tone,
        )}
      >
        {data.verdict}
      </div>

      <div className="mt-3 rounded-xl border-2 border-foreground/25 bg-background px-3 py-2">
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 text-foreground/65" />
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground/65">
            Horizon
          </div>
        </div>
        <div className="mt-1 grid grid-cols-2 gap-2 text-[11px]">
          <div>
            <div className="font-mono text-[10px] text-foreground/55">Détenu</div>
            <div className="font-display text-sm font-semibold tabular-nums">
              {data.years_held != null ? `${data.years_held.toFixed(1)} ans` : "—"}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] text-foreground/55">Participation</div>
            <div className="font-display text-sm font-semibold tabular-nums">
              {data.fund_stake_pct != null
                ? `${(data.fund_stake_pct * 100).toFixed(0)}%`
                : "—"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Gauge180({ score }: { score: number }) {
  const R = 64;
  const C = Math.PI * R;
  const offset = C * (1 - score);
  return (
    <svg viewBox="0 0 170 96" className="w-[170px] h-[96px]">
      <path
        d={`M 20 84 A ${R} ${R} 0 0 1 150 84`}
        fill="none"
        stroke="var(--color-foreground)"
        strokeOpacity={0.12}
        strokeWidth={12}
        strokeLinecap="round"
      />
      <motion.path
        d={`M 20 84 A ${R} ${R} 0 0 1 150 84`}
        fill="none"
        stroke={
          score >= 0.75
            ? "var(--color-success)"
            : score >= 0.55
              ? "var(--color-accent)"
              : "var(--color-destructive)"
        }
        strokeWidth={12}
        strokeLinecap="round"
        style={{ strokeDasharray: C, strokeDashoffset: offset }}
        initial={{ strokeDashoffset: C }}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 1.0, ease: [0.16, 1, 0.3, 1] }}
      />
    </svg>
  );
}

/* ──────────────── 3 · Readiness components ──────────────── */

function ComponentBars({ data }: { data: KhariqDashboardData }) {
  const items = (data.components ?? [])
    .slice()
    .sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0));
  const maxW = Math.max(0.001, ...items.map((i) => i.weight ?? 0));

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
        Composantes de maturité
      </div>
      <div className="mt-3 space-y-2">
        {items.length === 0 && (
          <div className="rounded-lg border border-dashed border-foreground/20 px-3 py-2 font-mono text-[11px] text-muted-foreground">
            Aucune composante.
          </div>
        )}
        {items.map((it) => {
          const pct = (it.weight ?? 0) / maxW;
          const detail =
            it.value_pct != null
              ? `${it.value_pct > 0 ? "+" : ""}${it.value_pct.toFixed(1)}%`
              : it.value != null
                ? String(it.value)
                : "—";
          return (
            <div
              key={it.key}
              className="grid grid-cols-[140px_1fr_140px] items-center gap-2"
            >
              <div className="truncate text-[12px] font-semibold text-foreground">
                {it.label}
              </div>
              <div className="h-4 rounded-full border border-foreground/20 bg-background overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(2, pct * 100)}%` }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full bg-foreground/80"
                />
              </div>
              <div className="text-right font-mono text-[11px] tabular-nums text-foreground/85">
                {detail}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ──────────────── 4 · Waterfall + MOIC / IRR ──────────────── */

function WaterfallPanel({ data }: { data: KhariqDashboardData }) {
  const bars = data.waterfall ?? [];
  const maxValue = Math.max(1, ...bars.map((b) => Math.abs(b.value_meur ?? 0)));
  const assumptions = data.assumptions || {};

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="flex items-center gap-2">
        <TrendingUp className="h-4 w-4 text-accent" />
        <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
          Cascade européenne · indicative
        </div>
        <div className="ml-auto font-mono text-[10px] text-foreground/55">
          Prix de cession EUR {data.target_price_meur.toFixed(1)}M
        </div>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Bars */}
        <div className="space-y-2.5">
          {bars.map((b) => {
            const pct = Math.abs(b.value_meur) / maxValue;
            const toneClass = TONE_BG[b.tone] ?? "bg-foreground";
            return (
              <div
                key={b.key}
                className="grid grid-cols-[150px_1fr_90px] items-center gap-3"
              >
                <div className="text-[12px] font-semibold text-foreground">
                  {b.label}
                </div>
                <div className="h-5 rounded-full border-2 border-foreground bg-background overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pct * 100}%` }}
                    transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                    className={cn("h-full", toneClass)}
                  />
                </div>
                <div className="text-right font-mono text-[11px] font-bold tabular-nums text-foreground">
                  EUR {b.value_meur.toFixed(2)}M
                </div>
              </div>
            );
          })}

          {/* Totals row */}
          <div className="mt-3 grid grid-cols-2 gap-3">
            <TotalChip
              label="Total LP"
              value={`EUR ${data.waterfall_totals.lp_total.toFixed(2)}M`}
            />
            <TotalChip
              label="Total GP"
              value={`EUR ${data.waterfall_totals.gp_total.toFixed(2)}M`}
            />
          </div>
        </div>

        {/* Headline metrics */}
        <div className="space-y-3">
          <BigTile
            label="MOIC"
            value={data.moic != null ? `${data.moic.toFixed(2)}x` : "—"}
            tone="accent"
          />
          <BigTile
            label="TRI approximatif"
            value={
              data.irr_approx_pct != null
                ? `${data.irr_approx_pct.toFixed(1)}%`
                : "—"
            }
          />
          <div className="rounded-xl border-2 border-foreground/20 bg-background px-3 py-2.5">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground/65">
              Hypothèses
            </div>
            <div className="mt-1 space-y-1 text-[11px] text-foreground/85">
              {assumptions.preferred_return_pct != null && (
                <div>
                  Préférence ·{" "}
                  <span className="font-semibold">
                    {(assumptions.preferred_return_pct * 100).toFixed(0)}%
                  </span>
                </div>
              )}
              {assumptions.carry_pct != null && (
                <div>
                  Carry ·{" "}
                  <span className="font-semibold">
                    {(assumptions.carry_pct * 100).toFixed(0)}% GP
                  </span>
                </div>
              )}
              <div>
                Capital investi ·{" "}
                <span className="font-semibold">
                  EUR {(data.invested_meur ?? 0).toFixed(2)}M
                </span>
              </div>
              <div>
                Produit fonds ·{" "}
                <span className="font-semibold">
                  EUR {(data.proceeds_to_fund_meur ?? 0).toFixed(2)}M
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TotalChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border-2 border-foreground/25 bg-background px-3 py-2">
      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground/65">
        {label}
      </div>
      <div className="mt-0.5 font-display text-base font-semibold tabular-nums">
        {value}
      </div>
    </div>
  );
}

function BigTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "accent";
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border-2 border-foreground px-4 py-3 text-center",
        tone === "accent" ? "bg-accent" : "bg-card",
      )}
    >
      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground/65">
        {label}
      </div>
      <div className="mt-0.5 font-display text-2xl font-bold tabular-nums">
        {value}
      </div>
    </div>
  );
}

/* ──────────────── 5 · Acquirer shortlist ──────────────── */

function AcquirersPanel({ data }: { data: KhariqDashboardData }) {
  const acquirers = data.acquirers ?? [];

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="flex items-center gap-2">
        <Users className="h-4 w-4 text-accent" />
        <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
          Shortlist acquéreurs · {acquirers.length}{" "}
          {acquirers.length > 1 ? "candidats" : "candidat"}
        </div>
      </div>

      {acquirers.length === 0 ? (
        <div className="mt-3 rounded-lg border border-dashed border-foreground/20 px-3 py-3 font-mono text-[11px] text-muted-foreground">
          Aucun acquéreur identifié pour ce profil.
        </div>
      ) : (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {acquirers.map((a, i) => {
            const ticket =
              a.ticket_range_meur && a.ticket_range_meur.length === 2
                ? `EUR ${a.ticket_range_meur[0]}–${a.ticket_range_meur[1]}M`
                : "ticket n/a";
            return (
              <motion.div
                key={a.id ?? i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: i * 0.05 }}
                className="rounded-xl border-2 border-foreground/20 bg-background px-3 py-2.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="font-mono text-[10px] text-foreground/55">
                    {a.id ?? "—"}
                  </div>
                  <div className="font-mono text-[11px] font-bold tabular-nums text-foreground">
                    {ticket}
                  </div>
                </div>
                <div className="mt-0.5 text-[13px] font-semibold leading-tight text-foreground">
                  {a.name ?? "Acquéreur"}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-foreground/70">
                  {a.type} {a.geography ? `· ${a.geography}` : ""}
                </div>
                {a.rationale && (
                  <p className="mt-1.5 text-[12px] leading-relaxed text-foreground/85">
                    {a.rationale}
                  </p>
                )}
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
