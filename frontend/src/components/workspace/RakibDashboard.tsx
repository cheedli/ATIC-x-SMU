/**
 * Visual result dashboard for Rakib runs.
 *
 * Renders the structured payload emitted by `emit_dashboard` (the final tool
 * the agent calls). Replaces the long markdown synthesis that used to land
 * in the result card.
 *
 * Layout, top to bottom:
 *   1. Headline strip (one sentence from the agent + context chips)
 *   2. Gauge + verdict
 *   3. Multi-year trend chart (revenue / EBITDA / net income)
 *   4. Component bars + growth-rate diffs (side by side)
 *   5. Findings (severity-ranked) + Recommendations (urgency-grouped)
 *
 * No emoji. SVG only. No external chart lib.
 */
import { motion } from "framer-motion";
import { Activity, CircleDot } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RakibDashboard as RakibDashboardData } from "@/lib/api";
import { FindingsPanel, RecommendationsPanel } from "./DashboardShared";

const VERDICT_TONE: Record<string, string> = {
  SAINE: "bg-success text-foreground",
  VIGILANCE: "bg-accent text-foreground",
  ÉLEVÉE: "bg-[#E2C275] text-foreground",
  ALARMANTE: "bg-destructive text-destructive-foreground",
};

export function RakibDashboard({ data }: { data: RakibDashboardData }) {
  return (
    <div className="space-y-6 px-7 py-6">
      <HeadlineStrip data={data} />

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <GaugePanel data={data} />
        <TrendChart data={data} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ComponentBars data={data} />
        <GrowthBars data={data} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <FindingsPanel findings={data.findings ?? []} />
        <RecommendationsPanel recommendations={data.recommendations ?? []} />
      </div>
    </div>
  );
}

/* ──────────────── 1 · Headline strip ──────────────── */

function HeadlineStrip({ data }: { data: RakibDashboardData }) {
  const ctx = data.context || {};
  const chips: Array<{ label: string; value: string }> = [];
  if (ctx.promoter) chips.push({ label: "Promoteur", value: String(ctx.promoter) });
  if (ctx.fund) chips.push({ label: "Fonds", value: String(ctx.fund) });
  if (ctx.cadre) chips.push({ label: "Cadre", value: String(ctx.cadre) });
  if (ctx.duree_investissement) chips.push({ label: "Détention", value: String(ctx.duree_investissement) });
  if (ctx.apii_status) chips.push({ label: "APII", value: String(ctx.apii_status) });

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-4">
      <div className="flex items-start gap-3">
        <CircleDot className="mt-1 h-5 w-5 shrink-0 text-accent" />
        <div className="flex-1">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/60">
            Synthèse Rakib
          </div>
          <p className="mt-1 font-display text-lg font-semibold leading-snug">
            {data.headline || "Analyse terminée."}
          </p>
        </div>
      </div>
      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((c) => (
            <span
              key={c.label}
              className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-background px-2.5 py-0.5 font-mono text-[10px]"
            >
              <span className="font-bold uppercase tracking-wider text-foreground/55">{c.label}</span>
              <span className="text-foreground">{c.value}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ──────────────── 2 · Distress gauge ──────────────── */

function GaugePanel({ data }: { data: RakibDashboardData }) {
  const score = Math.max(0, Math.min(1, data.distress_score ?? 0));
  const tone = VERDICT_TONE[data.verdict] ?? "bg-muted text-foreground";
  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-4 py-5">
      <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/60">
        Score de détresse
      </div>
      <div className="mt-2 flex justify-center">
        <Gauge180 score={score} />
      </div>
      <div className="-mt-2 text-center font-display text-3xl font-bold tabular-nums">
        {score.toFixed(2)}
      </div>
      <div className="mt-1 text-center font-mono text-[10px] text-foreground/50">
        sur 1.00 · 0 sain, 1 critique
      </div>
      <div className={cn("mt-3 rounded-full border-2 border-foreground px-3 py-1.5 text-center font-display text-sm font-bold", tone)}>
        {data.verdict}
      </div>
      {data.interpretation && (
        <p className="mt-3 text-center text-[11px] leading-snug text-foreground/70">
          {data.interpretation}
        </p>
      )}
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
        stroke="var(--color-accent)"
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

/* ──────────────── 3 · Multi-year trend ──────────────── */

function TrendChart({ data }: { data: RakibDashboardData }) {
  const revenue = data.trend?.revenue ?? [];
  const ebitda = data.trend?.ebitda ?? [];
  const netInc = data.trend?.net_income ?? [];
  const tags = data.metric_tags ?? {};
  const unit = data.trend?.unit || "KTND";

  const years = Array.from(
    new Set(
      [...revenue, ...ebitda, ...netInc]
        .map((p) => p.year)
        .filter((y): y is number => typeof y === "number"),
    ),
  ).sort((a, b) => a - b);

  const allValues = [
    ...revenue.map((p) => p.value),
    ...ebitda.map((p) => p.value),
    ...netInc.map((p) => p.value),
  ].filter((v): v is number => typeof v === "number");

  if (years.length === 0 || allValues.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-foreground/25 bg-card/40 px-5 py-10 text-center text-sm text-muted-foreground">
        Pas de données financières disponibles.
      </div>
    );
  }

  const maxV = Math.max(...allValues);
  const minV = Math.min(...allValues, 0);
  const span = Math.max(1, maxV - minV);

  // Chart layout in SVG units (responsive via viewBox).
  const W = 560;
  const H = 220;
  const PAD_L = 50;
  const PAD_R = 16;
  const PAD_T = 16;
  const PAD_B = 28;
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;

  const colWidth = innerW / years.length;
  const barWidth = Math.min(34, colWidth * 0.35);

  function yFor(v: number) {
    return PAD_T + innerH * (1 - (v - minV) / span);
  }
  const zeroY = yFor(0);

  function pointAt(series: Array<{ year: number; value: number | null }>, year: number) {
    const point = series.find((p) => p.year === year);
    return point && point.value != null ? point.value : null;
  }

  function lineD(series: Array<{ year: number; value: number | null }>) {
    const pts: string[] = [];
    years.forEach((y, i) => {
      const v = pointAt(series, y);
      if (v == null) return;
      const x = PAD_L + colWidth * (i + 0.5);
      const yPos = yFor(v);
      pts.push(`${pts.length === 0 ? "M" : "L"} ${x.toFixed(1)} ${yPos.toFixed(1)}`);
    });
    return pts.join(" ");
  }

  // 4 horizontal gridlines
  const gridSteps = 4;
  const gridLines = Array.from({ length: gridSteps + 1 }, (_, i) => minV + (span * i) / gridSteps);

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/60">
            Trajectoire financière
          </div>
          <div className="mt-0.5 font-display text-base font-semibold">
            Revenu, EBITDA, Résultat net
          </div>
        </div>
        <div className="font-mono text-[10px] text-foreground/60">{unit}</div>
      </div>

      <div className="mt-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[220px]">
          {/* gridlines */}
          {gridLines.map((g, i) => (
            <g key={i}>
              <line
                x1={PAD_L}
                x2={W - PAD_R}
                y1={yFor(g)}
                y2={yFor(g)}
                stroke="var(--color-foreground)"
                strokeOpacity={Math.abs(g) < 0.5 ? 0.35 : 0.08}
                strokeDasharray={Math.abs(g) < 0.5 ? "0" : "2 3"}
              />
              <text
                x={PAD_L - 6}
                y={yFor(g) + 3}
                textAnchor="end"
                style={{
                  fontSize: 9,
                  fontFamily: "var(--font-mono)",
                  fill: "var(--color-foreground)",
                  opacity: 0.55,
                }}
              >
                {fmtCompact(g)}
              </text>
            </g>
          ))}

          {/* revenue bars */}
          {years.map((y, i) => {
            const v = pointAt(revenue, y);
            if (v == null) return null;
            const x = PAD_L + colWidth * (i + 0.5) - barWidth / 2;
            const yPos = yFor(Math.max(v, 0));
            const h = Math.abs(yFor(v) - zeroY);
            return (
              <motion.rect
                key={`rev-${y}`}
                x={x}
                width={barWidth}
                y={yPos}
                initial={{ height: 0 }}
                animate={{ height: h }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: i * 0.05 }}
                fill="var(--color-foreground)"
                fillOpacity={0.85}
                rx={2}
              />
            );
          })}

          {/* EBITDA line */}
          <motion.path
            d={lineD(ebitda)}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
          />
          {/* EBITDA dots */}
          {years.map((y, i) => {
            const v = pointAt(ebitda, y);
            if (v == null) return null;
            return (
              <circle
                key={`eb-${y}`}
                cx={PAD_L + colWidth * (i + 0.5)}
                cy={yFor(v)}
                r={3.5}
                fill="var(--color-accent)"
                stroke="var(--color-foreground)"
                strokeWidth={1.5}
              />
            );
          })}

          {/* Net income line (dashed) */}
          <motion.path
            d={lineD(netInc)}
            fill="none"
            stroke="var(--color-destructive)"
            strokeWidth={2}
            strokeDasharray="5 4"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
          />
          {/* Net income dots */}
          {years.map((y, i) => {
            const v = pointAt(netInc, y);
            if (v == null) return null;
            return (
              <circle
                key={`ni-${y}`}
                cx={PAD_L + colWidth * (i + 0.5)}
                cy={yFor(v)}
                r={3.5}
                fill={v < 0 ? "var(--color-destructive)" : "var(--color-foreground)"}
                stroke="var(--color-foreground)"
                strokeWidth={1.5}
              />
            );
          })}

          {/* year labels */}
          {years.map((y, i) => (
            <text
              key={`x-${y}`}
              x={PAD_L + colWidth * (i + 0.5)}
              y={H - 10}
              textAnchor="middle"
              style={{
                fontSize: 10,
                fontFamily: "var(--font-mono)",
                fontWeight: 700,
                fill: "var(--color-foreground)",
              }}
            >
              {y}
            </text>
          ))}
        </svg>
      </div>

      {/* Legend + qualitative tags */}
      <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
        <LegendChip
          color="var(--color-foreground)"
          shape="bar"
          label="Revenu"
          tag={tags.revenue}
        />
        <LegendChip
          color="var(--color-accent)"
          shape="line"
          label="EBITDA"
          tag={tags.ebitda}
        />
        <LegendChip
          color="var(--color-destructive)"
          shape="dash"
          label="Résultat net"
          tag={tags.net_income}
        />
      </div>
    </div>
  );
}

function LegendChip({
  color,
  shape,
  label,
  tag,
}: {
  color: string;
  shape: "bar" | "line" | "dash";
  label: string;
  tag?: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-foreground/15 bg-background px-2 py-1.5">
      <span aria-hidden className="inline-flex h-3 w-4 items-center">
        {shape === "bar" && <span className="h-3 w-3 rounded" style={{ background: color }} />}
        {shape === "line" && <span className="h-[3px] w-4 rounded-full" style={{ background: color }} />}
        {shape === "dash" && (
          <span
            className="h-[3px] w-4 rounded-full"
            style={{ background: `repeating-linear-gradient(90deg, ${color} 0 4px, transparent 4px 7px)` }}
          />
        )}
      </span>
      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground/65">
        {label}
      </span>
      {tag && (
        <span className="ml-auto truncate font-mono text-[10px] text-foreground/85">
          {tag}
        </span>
      )}
    </div>
  );
}

function fmtCompact(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1000) return `${(v / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  return `${v.toFixed(0)}`;
}

/* ──────────────── 4 · Component bars + Growth bars ──────────────── */

function ComponentBars({ data }: { data: RakibDashboardData }) {
  const items = (data.components ?? []).slice().sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0));
  const maxW = Math.max(0.001, ...items.map((i) => i.weight ?? 0));
  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="flex items-center gap-2">
        <Activity className="h-4 w-4 text-accent" />
        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/60">
          Composantes du score
        </div>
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
                ? fmtCompact(it.value)
                : "—";
          return (
            <div
              key={it.key}
              className="grid grid-cols-[120px_1fr_60px] items-center gap-2"
            >
              <div className="truncate text-[11px] font-semibold">{it.label}</div>
              <div className="h-4 rounded-full border border-foreground/20 bg-background overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(2, pct * 100)}%` }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full bg-foreground/80"
                />
              </div>
              <div className="text-right font-mono text-[10px] tabular-nums text-foreground/80">
                {detail}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function GrowthBars({ data }: { data: RakibDashboardData }) {
  const items = data.growth_rates ?? [];
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-foreground/25 bg-card/40 px-5 py-10 text-center text-sm text-muted-foreground">
        Pas de taux de croissance.
      </div>
    );
  }
  const maxAbs = Math.max(1, ...items.map((i) => Math.abs(i.value_pct)));

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/60">
        Croissance vs période précédente
      </div>
      <div className="mt-3 space-y-1.5">
        {items.map((it) => {
          const pct = it.value_pct;
          const widthPct = Math.min(100, (Math.abs(pct) / maxAbs) * 50);
          const positive = pct >= 0;
          return (
            <div key={it.label} className="grid grid-cols-[1fr_auto] items-center gap-3">
              <div className="min-w-0">
                <div className="truncate text-[11px] font-semibold">{shortenGrowthLabel(it.label)}</div>
                <div className="relative mt-1 h-3 rounded-full border border-foreground/15 bg-background">
                  <div className="absolute inset-y-0 left-1/2 w-px bg-foreground/30" />
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${widthPct}%` }}
                    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                    className={cn(
                      "absolute top-0 bottom-0 rounded-full",
                      positive ? "left-1/2 bg-accent" : "right-1/2 bg-destructive/80",
                    )}
                  />
                </div>
              </div>
              <div
                className={cn(
                  "font-mono text-[11px] font-bold tabular-nums",
                  positive ? "text-foreground" : "text-destructive",
                )}
              >
                {positive ? "+" : ""}{pct.toFixed(1)}%
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function shortenGrowthLabel(label: string): string {
  return label
    .replace(/Taux de croissance/i, "")
    .replace(/Taux de Croissance/i, "")
    .replace(/^\s+|\s+$/g, "");
}

