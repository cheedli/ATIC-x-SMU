/**
 * Visual result dashboard for Tahir runs.
 *
 * Sections (top to bottom):
 *   1. Headline strip + signal chips
 *   2. Composite gauge + DFI-ready badge
 *   3. UN Global Compact 10-principle radar (the signature ESG visual)
 *   4. Four-pillar aggregates + certifications + ESG signals
 *   5. Findings (severity-ranked) + Recommendations (urgency-grouped)
 *
 * No emoji. SVG only.
 */
import { motion } from "framer-motion";
import { Leaf, Award, Globe2, CircleDot, BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TahirDashboard as TahirDashboardData, TahirRadarPoint } from "@/lib/api";
import { FindingsPanel, RecommendationsPanel } from "./DashboardShared";

const VERDICT_TONE: Record<string, string> = {
  "DFI-READY": "bg-success text-foreground",
  ENGAGE: "bg-accent text-foreground",
  "SOUS SURVEILLANCE": "bg-[#E2C275] text-foreground",
  EXCLUSION: "bg-destructive text-destructive-foreground",
};

const PILLAR_LABEL: Record<string, string> = {
  "Human Rights": "Droits humains",
  Labour: "Travail",
  Environment: "Environnement",
  "Anti-corruption": "Anti-corruption",
};

const SIGNAL_LABEL: Record<string, string> = {
  sector: "Secteur (proxy)",
  cadre: "Cadre",
  promoter: "Promoteur",
  employees: "Effectif",
  export_status: "Statut export",
  analyst_rating: "Notation analyste",
  apii_status: "Statut APII",
  duree_investissement: "Durée investissement",
};

export function TahirDashboard({ data }: { data: TahirDashboardData }) {
  return (
    <div className="space-y-6 px-7 py-6">
      <HeadlineStrip data={data} />

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <GaugePanel data={data} />
        <RadarPanel data={data} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <PillarPanel data={data} />
        <SignalsPanel data={data} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <FindingsPanel
          findings={data.findings ?? []}
          emptyLabel="Aucune constatation ESG enregistrée."
        />
        <RecommendationsPanel recommendations={data.recommendations ?? []} />
      </div>
    </div>
  );
}

/* ──────────────── 1 · Headline ──────────────── */

function HeadlineStrip({ data }: { data: TahirDashboardData }) {
  const s = data.signals || {};
  const chips: Array<{ label: string; value: string }> = [];
  if (s.sector) chips.push({ label: "Secteur", value: s.sector });
  if (s.cadre && s.cadre !== s.sector) chips.push({ label: "Cadre", value: s.cadre });
  if (s.employees) chips.push({ label: "Effectif", value: String(s.employees) });
  if (s.export_status && s.export_status !== "Non renseigné")
    chips.push({ label: "Export", value: s.export_status });
  if (data.rating_used) chips.push({ label: "Notation", value: data.rating_used });
  if (s.duree_investissement)
    chips.push({ label: "Détention", value: String(s.duree_investissement) });
  chips.push({ label: "Référentiel", value: "UN Global Compact · 10 principes" });

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-4">
      <div className="flex items-start gap-3">
        <CircleDot className="mt-1 h-5 w-5 shrink-0 text-accent" />
        <div className="flex-1">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/60">
            Synthèse Tahir · ESG &amp; Impact
          </div>
          <p className="mt-1 font-display text-lg font-semibold leading-snug">
            {data.headline || "Profil ESG terminé."}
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

/* ──────────────── 2 · Composite gauge + DFI badge ──────────────── */

function GaugePanel({ data }: { data: TahirDashboardData }) {
  const score = Math.max(0, Math.min(1, data.composite_score ?? 0));
  const tone = VERDICT_TONE[data.verdict] ?? "bg-muted text-foreground";

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-4 py-5">
      <div className="flex items-center gap-2">
        <Leaf className="h-4 w-4 text-accent" />
        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground">
          Score composite ESG
        </div>
      </div>
      <div className="mt-2 flex justify-center">
        <Gauge180 score={score} />
      </div>
      <div className="-mt-2 text-center font-display text-3xl font-bold tabular-nums">
        {score.toFixed(2)}
      </div>
      <div className="mt-1 text-center font-mono text-[10px] text-foreground/55">
        sur 1.00 · moy. des 10 principes
      </div>
      <div
        className={cn(
          "mt-3 rounded-full border-2 border-foreground px-3 py-1.5 text-center font-display text-sm font-bold",
          tone,
        )}
      >
        {data.verdict}
      </div>

      <div
        className={cn(
          "mt-3 flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-2",
          data.dfi_ready
            ? "border-success bg-success/10 text-foreground"
            : "border-foreground/25 bg-background text-foreground/70",
        )}
      >
        <BadgeCheck
          className={cn(
            "h-4 w-4",
            data.dfi_ready ? "text-success" : "text-foreground/40",
          )}
        />
        <div className="leading-tight">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider">
            Éligibilité DFI
          </div>
          <div className="font-display text-[13px] font-semibold">
            {data.dfi_ready
              ? "OUI · EIB / Proparco / FMO"
              : "PARTIELLE · plan d'engagement"}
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
        stroke={score >= 0.7 ? "var(--color-success)" : score >= 0.5 ? "var(--color-accent)" : "var(--color-destructive)"}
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

/* ──────────────── 3 · UN GC 10-principle radar ──────────────── */

const GROUP_COLOR: Record<string, string> = {
  "Human Rights": "#5C8AE6",
  Labour: "#B8893B",
  Environment: "#6FAE56",
  "Anti-corruption": "#B3261E",
};

function RadarPanel({ data }: { data: TahirDashboardData }) {
  const points = data.radar ?? [];
  if (points.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-foreground/25 bg-card/40 px-5 py-10 text-center text-sm text-muted-foreground">
        Pas de scores par principe disponibles.
      </div>
    );
  }
  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="flex items-center gap-2">
        <Globe2 className="h-4 w-4 text-accent" />
        <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
          UN Global Compact · 10 principes
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3 font-mono text-[10px]">
          {Object.entries(GROUP_COLOR).map(([g, c]) => (
            <span key={g} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: c }} />
              <span className="text-foreground/70">{PILLAR_LABEL[g] ?? g}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-6 md:grid-cols-[1fr_1.2fr] md:items-center">
        <RadarChart points={points} />
        <PrinciplesList points={points} />
      </div>
    </div>
  );
}

function RadarChart({ points }: { points: TahirRadarPoint[] }) {
  // Square viewBox; chart is centered at (200, 200) with radius 150.
  const CX = 200;
  const CY = 200;
  const R = 150;
  const n = points.length;

  // Angle for the i-th principle (north up, clockwise).
  function angleFor(i: number) {
    return (Math.PI * 2 * i) / n - Math.PI / 2;
  }

  function polar(i: number, value: number) {
    const a = angleFor(i);
    const r = R * Math.max(0, Math.min(1, value));
    return [CX + Math.cos(a) * r, CY + Math.sin(a) * r] as const;
  }

  // Gridlines: concentric polygons at 20 / 40 / 60 / 80 / 100%.
  const gridLevels = [0.2, 0.4, 0.6, 0.8, 1.0];

  function polygonD(level: number) {
    return points
      .map((_, i) => {
        const a = angleFor(i);
        const x = CX + Math.cos(a) * R * level;
        const y = CY + Math.sin(a) * R * level;
        return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ") + " Z";
  }

  const filledD =
    points
      .map((p, i) => {
        const [x, y] = polar(i, p.score);
        return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ") + " Z";

  return (
    <div className="flex justify-center">
      <svg viewBox="0 0 400 400" className="w-full max-w-[360px] h-auto">
        {/* concentric gridlines */}
        {gridLevels.map((lvl) => (
          <path
            key={lvl}
            d={polygonD(lvl)}
            fill="none"
            stroke="var(--color-foreground)"
            strokeOpacity={lvl === 1 ? 0.35 : 0.08}
            strokeWidth={lvl === 1 ? 1.5 : 1}
          />
        ))}

        {/* radial spokes */}
        {points.map((_, i) => {
          const a = angleFor(i);
          return (
            <line
              key={`spoke-${i}`}
              x1={CX}
              y1={CY}
              x2={CX + Math.cos(a) * R}
              y2={CY + Math.sin(a) * R}
              stroke="var(--color-foreground)"
              strokeOpacity={0.08}
            />
          );
        })}

        {/* axis labels at 25%, 50%, 75%, 100% on the top spoke */}
        {[0.25, 0.5, 0.75, 1.0].map((lvl) => (
          <text
            key={`lab-${lvl}`}
            x={CX + 4}
            y={CY - R * lvl + 3}
            style={{
              fontSize: 9,
              fontFamily: "var(--font-mono)",
              fill: "var(--color-foreground)",
              opacity: 0.45,
            }}
          >
            {(lvl * 100).toFixed(0)}
          </text>
        ))}

        {/* filled polygon */}
        <motion.path
          d={filledD}
          fill="var(--color-accent)"
          fillOpacity={0.25}
          stroke="var(--color-accent)"
          strokeWidth={2}
          strokeLinejoin="round"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          style={{ transformOrigin: `${CX}px ${CY}px` }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />

        {/* per-principle dots and outer labels */}
        {points.map((p, i) => {
          const [x, y] = polar(i, p.score);
          const a = angleFor(i);
          const lx = CX + Math.cos(a) * (R + 22);
          const ly = CY + Math.sin(a) * (R + 22);
          const color = GROUP_COLOR[p.group] ?? "var(--color-foreground)";
          // Anchor text based on horizontal position so labels don't overlap the chart.
          const anchor =
            Math.abs(Math.cos(a)) < 0.2 ? "middle" : Math.cos(a) > 0 ? "start" : "end";
          return (
            <g key={p.key}>
              <motion.circle
                cx={x}
                cy={y}
                r={5}
                fill={color}
                stroke="var(--color-foreground)"
                strokeWidth={1.5}
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, delay: 0.4 + i * 0.04 }}
              />
              <text
                x={lx}
                y={ly}
                textAnchor={anchor}
                dominantBaseline="middle"
                style={{
                  fontSize: 11,
                  fontFamily: "var(--font-mono)",
                  fontWeight: 700,
                  fill: "var(--color-foreground)",
                }}
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function PrinciplesList({ points }: { points: TahirRadarPoint[] }) {
  return (
    <div className="space-y-1.5">
      {points.map((p) => {
        const color = GROUP_COLOR[p.group] ?? "var(--color-foreground)";
        const pct = Math.max(0, Math.min(1, p.score));
        return (
          <div
            key={p.key}
            className="grid grid-cols-[44px_1fr_64px] items-center gap-3 rounded-md border border-foreground/15 bg-background px-2 py-1.5"
          >
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground/70">
                {p.label}
              </span>
            </div>
            <div className="min-w-0">
              <div className="truncate text-[12px] font-semibold leading-tight text-foreground">
                {p.title}
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-foreground/10 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct * 100}%` }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full"
                  style={{ background: color }}
                />
              </div>
            </div>
            <div className="text-right font-mono text-[11px] font-bold tabular-nums text-foreground">
              {pct.toFixed(2)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ──────────────── 4 · Pillar bars + Signals/Certs ──────────────── */

function PillarPanel({ data }: { data: TahirDashboardData }) {
  const pillars = data.pillars ?? [];
  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
        Agrégats par pilier
      </div>
      <div className="mt-3 space-y-2.5">
        {pillars.length === 0 && (
          <div className="rounded-lg border border-dashed border-foreground/20 px-3 py-2 font-mono text-[11px] text-muted-foreground">
            Aucun pilier disponible.
          </div>
        )}
        {pillars.map((p) => {
          const color = GROUP_COLOR[p.group] ?? "var(--color-foreground)";
          const pct = Math.max(0, Math.min(1, p.score));
          return (
            <div
              key={p.group}
              className="grid grid-cols-[140px_1fr_60px] items-center gap-3"
            >
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
                <span className="text-[12px] font-semibold text-foreground">
                  {PILLAR_LABEL[p.group] ?? p.group}
                </span>
              </div>
              <div className="h-4 rounded-full border border-foreground/20 bg-background overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct * 100}%` }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full"
                  style={{ background: color }}
                />
              </div>
              <div className="text-right font-mono text-[11px] font-bold tabular-nums text-foreground">
                {pct.toFixed(2)}
              </div>
            </div>
          );
        })}
      </div>
      {pillars.some((p) => p.weakest_key) && (
        <div className="mt-3 rounded-lg border border-foreground/15 bg-muted/40 px-3 py-2 text-[11px] leading-relaxed text-foreground/80">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground/55">
            Principe le plus faible par pilier ·{" "}
          </span>
          {pillars
            .filter((p) => p.weakest_key)
            .map((p) => `${PILLAR_LABEL[p.group] ?? p.group} → ${p.weakest_key}`)
            .join(" · ")}
        </div>
      )}
    </div>
  );
}

function SignalsPanel({ data }: { data: TahirDashboardData }) {
  const s = data.signals || {};
  const entries = Object.entries(s).filter(([, v]) => v != null && String(v).trim() !== "");
  const certs = data.certifications ?? [];

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="flex items-center gap-2">
        <Award className="h-4 w-4 text-foreground" />
        <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
          Signaux ESG &amp; certifications
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="mt-3 rounded-lg border border-dashed border-foreground/20 px-3 py-3 font-mono text-[11px] text-muted-foreground">
          Aucun signal ESG extrait.
        </div>
      ) : (
        <dl className="mt-3 space-y-1.5">
          {entries.map(([k, v]) => (
            <div
              key={k}
              className="grid grid-cols-[120px_1fr] items-baseline gap-2 rounded-md border border-foreground/15 bg-background px-2.5 py-1.5"
            >
              <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground/65">
                {SIGNAL_LABEL[k] ?? k}
              </dt>
              <dd className="text-[12px] font-semibold text-foreground">{String(v)}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-3">
        <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground/65">
          Certifications
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {certs.length === 0 ? (
            <span className="rounded-full border border-dashed border-foreground/25 bg-background px-2.5 py-0.5 font-mono text-[10px] text-foreground/55">
              Aucune certification identifiée
            </span>
          ) : (
            certs.map((c) => (
              <span
                key={c}
                className="inline-flex items-center gap-1.5 rounded-full border-2 border-foreground bg-accent/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-foreground"
              >
                <BadgeCheck className="h-3 w-3" />
                {c}
              </span>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
