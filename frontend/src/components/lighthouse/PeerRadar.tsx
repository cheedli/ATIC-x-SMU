/**
 * Peer benchmarking — small-multiples bento, one chart type per metric.
 *
 * Each card picks a chart variant that fits the metric's shape:
 *   - portfolio_size       → vertical bar chart (counts)
 *   - deployed_mdt         → area/curve (cumulative-ish capital)
 *   - avg_distress         → horizontal stacked bar with marker (inverted score)
 *   - esg_composite        → semicircular gauge (0–1 score)
 *   - ctaf_sar_per_quarter → step line (per-quarter rate)
 *   - exits_per_year       → dot-plot lollipops (sparse counts)
 *   - fis_eligible_share   → donut (percentage share)
 *   - stress_companies_share → horizontal bar ladder (inverted percentage)
 *
 * Any other metric key falls back to the default vertical bar chart.
 *
 * All variants reuse the same data: the quartile anchors (P25/P50/P75/P90)
 * plus the fund's "your" value, displayed in native units.
 */
import { useEffect, useMemo, useState } from "react";
import { getPeerBench, type PeerEnvelope, type PeerMetric } from "@/lib/api";
import { useFund } from "@/contexts/FundContext";
import { cn } from "@/lib/utils";

function formatValue(metric: PeerMetric, v: number): string {
  if (metric.format === "mdt") return `${v.toFixed(0)} MDT`;
  if (metric.format === "pct") return `${(v * 100).toFixed(0)}%`;
  if (metric.format === "score") return v.toFixed(2);
  return v.toFixed(0);
}

function formatShort(metric: PeerMetric, v: number): string {
  if (metric.format === "pct") return `${(v * 100).toFixed(0)}%`;
  if (metric.format === "score") return v.toFixed(2);
  return v.toFixed(0);
}

function estimatePercentile(m: PeerMetric): number {
  const { your, p25, p50, p75, p90, higher_is_better } = m;
  const lower = p25 - Math.max(p25 - 0, p50 - p25);
  const upper = p90 + Math.max(p90 - p75, p75 - p50);
  const stops: [number, number][] = [
    [lower, 0],
    [p25, 25],
    [p50, 50],
    [p75, 75],
    [p90, 90],
    [upper, 100],
  ];
  let pct = 50;
  if (your <= stops[0][0]) pct = 0;
  else if (your >= stops[stops.length - 1][0]) pct = 100;
  else {
    for (let i = 0; i < stops.length - 1; i++) {
      const [v1, p1] = stops[i];
      const [v2, p2] = stops[i + 1];
      if (your >= v1 && your <= v2) {
        const span = v2 - v1;
        const t = span === 0 ? 0 : (your - v1) / span;
        pct = p1 + t * (p2 - p1);
        break;
      }
    }
  }
  return higher_is_better ? pct : 100 - pct;
}

function verdictFor(percentile: number): { label: string; tone: "above" | "near" | "below" } {
  if (percentile >= 70) return { label: "supérieur", tone: "above" };
  if (percentile >= 45) return { label: "dans la médiane", tone: "near" };
  return { label: "à rattraper", tone: "below" };
}

type Anchors = { p25: number; p50: number; p75: number; p90: number; your: number };
function anchorsOf(m: PeerMetric): Anchors {
  return { p25: m.p25, p50: m.p50, p75: m.p75, p90: m.p90, your: m.your };
}

/* ──────────────── chart variants ──────────────── */

// 1. Vertical bar chart (default for counts).
function BarChart({ metric }: { metric: PeerMetric }) {
  const a = anchorsOf(metric);
  const bars = [
    { key: "p25", v: a.p25, label: "P25", isYour: false },
    { key: "p50", v: a.p50, label: "P50", isYour: false },
    { key: "p75", v: a.p75, label: "P75", isYour: false },
    { key: "p90", v: a.p90, label: "P90", isYour: false },
    { key: "your", v: a.your, label: "vous", isYour: true },
  ];
  const max = Math.max(...bars.map((b) => b.v)) || 1;
  return (
    <div>
      <div className="flex h-20 items-end gap-2">
        {bars.map((b) => (
          <div key={b.key} className="flex flex-1 flex-col items-center justify-end gap-1">
            <span
              className={cn(
                "font-mono text-[9px] tabular-nums leading-none",
                b.isYour ? "font-bold text-foreground" : "text-foreground/50",
              )}
            >
              {formatShort(metric, b.v)}
            </span>
            <div
              className={cn(
                "w-full rounded-t-md border-2",
                b.isYour
                  ? "bg-accent border-foreground"
                  : "bg-foreground/15 border-foreground/30",
              )}
              style={{ height: `${Math.max((b.v / max) * 100, 4)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2">
        {bars.map((b) => (
          <div
            key={`l-${b.key}`}
            className={cn(
              "flex-1 text-center font-mono text-[9px] uppercase tracking-wider",
              b.isYour ? "font-bold text-foreground" : "text-foreground/50",
            )}
          >
            {b.label}
          </div>
        ))}
      </div>
    </div>
  );
}

// 2. Area curve (best for capital trajectory feel).
function AreaCurve({ metric }: { metric: PeerMetric }) {
  const a = anchorsOf(metric);
  const W = 240;
  const H = 80;
  const xs = ["P25", "P50", "P75", "P90", "vous"];
  const vs = [a.p25, a.p50, a.p75, a.p90, a.your];
  const max = Math.max(...vs) || 1;
  const step = W / (vs.length - 1);
  const pts = vs.map((v, i) => `${i * step},${H - (v / max) * (H - 12)}`).join(" ");
  const yourX = (vs.length - 1) * step;
  const yourY = H - (a.your / max) * (H - 12);

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H + 2}`} className="w-full h-auto">
        {/* baseline + gridlines */}
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1={0} x2={W} y1={H - g * (H - 12)} y2={H - g * (H - 12)} stroke="var(--color-foreground)" strokeOpacity="0.08" strokeDasharray="3 4" />
        ))}
        <polyline points={`0,${H} ${pts} ${W},${H}`} fill="rgba(185,255,102,0.35)" />
        <polyline points={pts} fill="none" stroke="var(--color-foreground)" strokeWidth={2} />
        {vs.slice(0, -1).map((v, i) => (
          <circle key={i} cx={i * step} cy={H - (v / max) * (H - 12)} r={3} fill="var(--color-card)" stroke="var(--color-foreground)" strokeWidth={1.5} />
        ))}
        <circle cx={yourX} cy={yourY} r={5} fill="var(--color-accent)" stroke="var(--color-foreground)" strokeWidth={2.5} />
      </svg>
      <div className="mt-1 flex gap-2 font-mono text-[9px] uppercase tracking-wider">
        {xs.map((l, i) => (
          <div key={l} className={cn("flex-1 text-center", i === xs.length - 1 ? "font-bold text-foreground" : "text-foreground/50")}>
            {l}
          </div>
        ))}
      </div>
    </div>
  );
}

// 3. Horizontal scale bar with marker (good for "inverted" 0-1 scores).
function ScaleMarker({ metric }: { metric: PeerMetric }) {
  const a = anchorsOf(metric);
  const lo = 0;
  const hi = Math.max(a.p90, a.your) * 1.15 || 1;
  const pos = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  return (
    <div>
      <div className="relative h-12">
        {/* gradient track */}
        <div className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-gradient-to-r from-accent/50 via-foreground/20 to-destructive/40" />
        {/* quartile ticks */}
        {[
          { v: a.p25, l: "P25" },
          { v: a.p50, l: "P50" },
          { v: a.p75, l: "P75" },
          { v: a.p90, l: "P90" },
        ].map((t) => (
          <div key={t.l} className="absolute top-1/2 -translate-y-1/2" style={{ left: pos(t.v) }}>
            <div className="h-4 w-px bg-foreground/40" />
          </div>
        ))}
        {/* your fund marker */}
        <div className="absolute top-1/2 -translate-y-1/2" style={{ left: pos(a.your) }}>
          <div className="-translate-x-1/2 -translate-y-2 flex h-5 w-5 items-center justify-center rounded-full border-2 border-foreground bg-accent shadow-[0_1px_0_0_var(--color-foreground)]">
            <span className="h-1.5 w-1.5 rounded-full bg-foreground" />
          </div>
        </div>
      </div>
      <div className="mt-1 grid grid-cols-4 gap-1 font-mono text-[9px] uppercase tracking-wider text-foreground/50">
        <span className="text-left">{formatShort(metric, a.p25)} <span className="ml-0.5 text-foreground/40">P25</span></span>
        <span className="text-center">{formatShort(metric, a.p50)} <span className="ml-0.5 text-foreground/40">P50</span></span>
        <span className="text-center">{formatShort(metric, a.p75)} <span className="ml-0.5 text-foreground/40">P75</span></span>
        <span className="text-right">{formatShort(metric, a.p90)} <span className="ml-0.5 text-foreground/40">P90</span></span>
      </div>
    </div>
  );
}

// 4. Semicircular gauge (great for 0-1 scores).
function Gauge({ metric }: { metric: PeerMetric }) {
  const a = anchorsOf(metric);
  // Treat values as in [0, 1] if format=="score", else normalise to P90*1.15.
  const max = metric.format === "score" ? 1 : Math.max(a.p90, a.your) * 1.15 || 1;
  const pct = (v: number) => Math.max(0, Math.min(v / max, 1));
  // Semicircle 180° from left to right.
  const W = 200;
  const H = 110;
  const cx = W / 2;
  const cy = H - 8;
  const r = 80;
  const arc = (start: number, end: number) => {
    const x1 = cx + r * Math.cos(Math.PI - start * Math.PI);
    const y1 = cy - r * Math.sin(Math.PI - start * Math.PI);
    const x2 = cx + r * Math.cos(Math.PI - end * Math.PI);
    const y2 = cy - r * Math.sin(Math.PI - end * Math.PI);
    return `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`;
  };
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        {/* full track */}
        <path d={arc(0, 1)} fill="none" stroke="var(--color-foreground)" strokeOpacity="0.12" strokeWidth={12} strokeLinecap="round" />
        {/* up to your */}
        <path d={arc(0, pct(a.your))} fill="none" stroke="var(--color-accent)" strokeWidth={12} strokeLinecap="round" />
        <path d={arc(0, pct(a.your))} fill="none" stroke="var(--color-foreground)" strokeWidth={2} strokeLinecap="round" />
        {/* quartile ticks on the arc */}
        {[a.p25, a.p50, a.p75, a.p90].map((v, i) => {
          const t = pct(v);
          const tx = cx + (r + 6) * Math.cos(Math.PI - t * Math.PI);
          const ty = cy - (r + 6) * Math.sin(Math.PI - t * Math.PI);
          const ix = cx + (r - 6) * Math.cos(Math.PI - t * Math.PI);
          const iy = cy - (r - 6) * Math.sin(Math.PI - t * Math.PI);
          return <line key={i} x1={ix} y1={iy} x2={tx} y2={ty} stroke="var(--color-foreground)" strokeOpacity="0.55" strokeWidth={1.5} />;
        })}
      </svg>
      <div className="-mt-1 flex justify-between font-mono text-[9px] uppercase tracking-wider text-foreground/50">
        <span>P25 {formatShort(metric, a.p25)}</span>
        <span className="font-bold text-foreground">P50 {formatShort(metric, a.p50)}</span>
        <span>P90 {formatShort(metric, a.p90)}</span>
      </div>
    </div>
  );
}

// 5. Step line (per-quarter rate feel).
function StepLine({ metric }: { metric: PeerMetric }) {
  const a = anchorsOf(metric);
  const W = 240;
  const H = 80;
  const vs = [a.p25, a.p50, a.p75, a.p90, a.your];
  const labels = ["P25", "P50", "P75", "P90", "vous"];
  const max = Math.max(...vs) || 1;
  const step = W / vs.length;
  const path = vs
    .map((v, i) => {
      const x1 = i * step;
      const x2 = (i + 1) * step;
      const y = H - (v / max) * (H - 12);
      return `M ${x1} ${y} L ${x2} ${y}`;
    })
    .join(" ");

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H + 2}`} className="w-full h-auto">
        <path d={path} fill="none" stroke="var(--color-foreground)" strokeOpacity="0.4" strokeWidth={2} strokeLinecap="round" />
        {vs.map((v, i) => {
          const y = H - (v / max) * (H - 12);
          const x = i * step + step / 2;
          const isYour = i === vs.length - 1;
          return (
            <g key={i}>
              <line x1={x} y1={y} x2={x} y2={H} stroke="var(--color-foreground)" strokeOpacity={isYour ? 0.8 : 0.15} strokeWidth={isYour ? 2 : 1} />
              <circle
                cx={x}
                cy={y}
                r={isYour ? 5 : 3}
                fill={isYour ? "var(--color-accent)" : "var(--color-card)"}
                stroke="var(--color-foreground)"
                strokeWidth={isYour ? 2.5 : 1.5}
              />
              <text x={x} y={y - 8} textAnchor="middle" style={{ fontSize: 9, fontFamily: "var(--font-mono)", fill: isYour ? "var(--color-foreground)" : "var(--color-muted-foreground)", fontWeight: isYour ? 700 : 400 }}>
                {formatShort(metric, v)}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex">
        {labels.map((l, i) => (
          <div key={l} className={cn("flex-1 text-center font-mono text-[9px] uppercase tracking-wider", i === labels.length - 1 ? "font-bold text-foreground" : "text-foreground/50")}>
            {l}
          </div>
        ))}
      </div>
    </div>
  );
}

// 6. Lollipop dot-plot (sparse counts like exits).
function Lollipop({ metric }: { metric: PeerMetric }) {
  const a = anchorsOf(metric);
  const W = 240;
  const H = 80;
  const items = [
    { v: a.p25, l: "P25", isYour: false },
    { v: a.p50, l: "P50", isYour: false },
    { v: a.p75, l: "P75", isYour: false },
    { v: a.p90, l: "P90", isYour: false },
    { v: a.your, l: "vous", isYour: true },
  ];
  const max = Math.max(...items.map((i) => i.v)) || 1;
  const step = W / items.length;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H + 2}`} className="w-full h-auto">
        <line x1={0} x2={W} y1={H} y2={H} stroke="var(--color-foreground)" strokeOpacity="0.3" />
        {items.map((b, i) => {
          const x = i * step + step / 2;
          const y = H - (b.v / max) * (H - 14);
          return (
            <g key={i}>
              <line x1={x} y1={H} x2={x} y2={y} stroke="var(--color-foreground)" strokeOpacity={b.isYour ? 0.8 : 0.25} strokeWidth={b.isYour ? 2.5 : 1.5} />
              <circle
                cx={x}
                cy={y}
                r={b.isYour ? 7 : 4}
                fill={b.isYour ? "var(--color-accent)" : "var(--color-foreground)"}
                fillOpacity={b.isYour ? 1 : 0.25}
                stroke="var(--color-foreground)"
                strokeWidth={b.isYour ? 2.5 : 1.5}
              />
              <text x={x} y={y - 9} textAnchor="middle" style={{ fontSize: 9, fontFamily: "var(--font-mono)", fontWeight: b.isYour ? 700 : 400, fill: b.isYour ? "var(--color-foreground)" : "var(--color-muted-foreground)" }}>
                {formatShort(metric, b.v)}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex">
        {items.map((b) => (
          <div key={b.l} className={cn("flex-1 text-center font-mono text-[9px] uppercase tracking-wider", b.isYour ? "font-bold text-foreground" : "text-foreground/50")}>
            {b.l}
          </div>
        ))}
      </div>
    </div>
  );
}

// 7. Donut (best for share-of-portfolio percentages).
function Donut({ metric }: { metric: PeerMetric }) {
  const a = anchorsOf(metric);
  const max = metric.format === "pct" ? 1 : Math.max(a.p90, a.your) * 1.15 || 1;
  const fraction = Math.max(0, Math.min(a.your / max, 1));
  const W = 100;
  const r = 42;
  const C = 2 * Math.PI * r;
  const yourArc = C * fraction;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox={`0 0 ${W} ${W}`} className="h-24 w-24 shrink-0">
        <circle cx={W / 2} cy={W / 2} r={r} fill="none" stroke="var(--color-foreground)" strokeOpacity="0.12" strokeWidth={10} />
        <circle
          cx={W / 2}
          cy={W / 2}
          r={r}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth={10}
          strokeDasharray={`${yourArc} ${C - yourArc}`}
          strokeDashoffset={C / 4}
          transform={`rotate(-90 ${W / 2} ${W / 2})`}
          strokeLinecap="butt"
        />
        <circle
          cx={W / 2}
          cy={W / 2}
          r={r}
          fill="none"
          stroke="var(--color-foreground)"
          strokeWidth={10}
          strokeOpacity={0}
        />
        <text x={W / 2} y={W / 2 + 4} textAnchor="middle" style={{ fontSize: 16, fontWeight: 700, fontFamily: "var(--font-mono)" }}>
          {formatShort(metric, a.your)}
        </text>
      </svg>
      <div className="grid flex-1 grid-cols-2 gap-x-3 gap-y-1 font-mono text-[10px]">
        {[
          { l: "P25", v: a.p25 },
          { l: "P50", v: a.p50 },
          { l: "P75", v: a.p75 },
          { l: "P90", v: a.p90 },
        ].map((t) => (
          <div key={t.l} className="flex items-center justify-between gap-2 text-foreground/60">
            <span className="font-bold uppercase tracking-wider">{t.l}</span>
            <span className="tabular-nums">{formatShort(metric, t.v)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// 8. Horizontal ladder (best for "lower-is-better" share, where the bar
// is anchored to the right and shrinks for good values).
function HorizontalLadder({ metric }: { metric: PeerMetric }) {
  const a = anchorsOf(metric);
  const rows = [
    { l: "P25", v: a.p25, isYour: false },
    { l: "P50", v: a.p50, isYour: false },
    { l: "P75", v: a.p75, isYour: false },
    { l: "P90", v: a.p90, isYour: false },
    { l: "vous", v: a.your, isYour: true },
  ];
  const max = Math.max(...rows.map((r) => r.v)) || 1;
  return (
    <div className="space-y-1.5">
      {rows.map((r) => (
        <div key={r.l} className="flex items-center gap-2">
          <span className={cn("w-10 font-mono text-[9px] uppercase tracking-wider", r.isYour ? "font-bold text-foreground" : "text-foreground/50")}>
            {r.l}
          </span>
          <div className="relative h-2 flex-1 rounded-full bg-foreground/10">
            <div
              className={cn(
                "absolute inset-y-0 left-0 rounded-full",
                r.isYour ? "bg-accent" : "bg-foreground/40",
              )}
              style={{ width: `${Math.max((r.v / max) * 100, 3)}%` }}
            />
          </div>
          <span className={cn("w-10 text-right font-mono text-[9px] tabular-nums", r.isYour ? "font-bold text-foreground" : "text-foreground/50")}>
            {formatShort(metric, r.v)}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ──────────────── card ──────────────── */

function chartFor(metric: PeerMetric) {
  switch (metric.key) {
    case "portfolio_size":
      return <BarChart metric={metric} />;
    case "deployed_mdt":
      return <AreaCurve metric={metric} />;
    case "avg_distress":
      return <ScaleMarker metric={metric} />;
    case "esg_composite":
      return <Gauge metric={metric} />;
    case "ctaf_sar_per_quarter":
      return <StepLine metric={metric} />;
    case "exits_per_year":
      return <Lollipop metric={metric} />;
    case "fis_eligible_share":
      return <Donut metric={metric} />;
    case "stress_companies_share":
      return <HorizontalLadder metric={metric} />;
    default:
      return <BarChart metric={metric} />;
  }
}

function MetricCard({ metric }: { metric: PeerMetric }) {
  const percentile = estimatePercentile(metric);
  const verdict = verdictFor(percentile);
  return (
    <div className="rounded-[1.5rem] border-2 border-foreground bg-card p-5 shadow-[0_4px_0_0_var(--color-foreground)] flex flex-col">
      <div className="flex items-start justify-between gap-2">
        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/60 leading-tight">
          {metric.label}
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full border-2 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider whitespace-nowrap",
            verdict.tone === "above"
              ? "border-accent bg-accent/30 text-foreground"
              : "border-foreground/30 bg-muted text-foreground/70",
          )}
        >
          {verdict.label}
        </span>
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <span className="font-display text-3xl font-semibold leading-none tabular-nums">
          {formatValue(metric, metric.your)}
        </span>
        <span className="font-mono text-[10px] text-foreground/60">
          {percentile.toFixed(0)}ᵉ percentile
        </span>
      </div>

      <div className="mt-5 flex-1">{chartFor(metric)}</div>
    </div>
  );
}

/* ──────────────── envelope ──────────────── */

export function PeerRadar() {
  const { fundId, fund } = useFund();
  const [data, setData] = useState<PeerEnvelope | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    setError(null);
    getPeerBench(fundId)
      .then((d) => {
        if (alive) setData(d);
      })
      .catch((e) => {
        if (alive) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      alive = false;
    };
  }, [fundId]);

  const summary = useMemo(() => {
    if (!data) return null;
    const ranked = data.metrics.map((m) => ({ m, pct: estimatePercentile(m) }));
    const above = ranked.filter((r) => r.pct >= 70).length;
    const below = ranked.filter((r) => r.pct < 45).length;
    return { above, below, total: ranked.length };
  }, [data]);

  if (error) {
    return (
      <div className="rounded-2xl border-2 border-destructive/40 bg-destructive/5 px-4 py-3 text-xs text-destructive">
        Benchmark indisponible : {error}
      </div>
    );
  }
  if (!data || !summary) {
    return (
      <div className="rounded-2xl border-2 border-foreground/15 bg-card px-4 py-3 font-mono text-xs text-muted-foreground">
        Chargement du benchmark…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-[1.75rem] border-2 border-foreground bg-card px-5 py-4 shadow-[0_6px_0_0_var(--color-foreground)]">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/60">
            Benchmark sectoriel · {data.peer_count} fonds
          </div>
          <div className="font-display text-lg font-semibold">
            Comment {fund.name} se compare
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-wider text-foreground/60">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm border-2 border-foreground bg-accent" />
            {fund.name}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm border-2 border-foreground/30 bg-foreground/15" />
            cohorte
          </span>
          <span className="flex items-center gap-2 rounded-full border-2 border-foreground/15 bg-muted px-3 py-1 normal-case tracking-normal">
            <span className="font-bold text-foreground">{summary.above}</span>
            <span className="text-foreground/60">supérieur</span>
            <span className="text-foreground/30">·</span>
            <span className="font-bold text-foreground">{summary.below}</span>
            <span className="text-foreground/60">à rattraper</span>
          </span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.metrics.map((m) => (
          <MetricCard key={m.key} metric={m} />
        ))}
      </div>

      <p className="px-1 font-mono text-[10px] leading-relaxed text-foreground/60">
        {data.disclosure}
      </p>
    </div>
  );
}
