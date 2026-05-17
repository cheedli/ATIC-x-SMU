/**
 * Visual result dashboard for Hakim runs.
 *
 * Sections (top to bottom):
 *   1. Headline strip + verdict
 *   2. Composite risk gauge + risk drivers
 *   3. UBO tree (the signature compliance visual)
 *   4. Screening hits table + APII chips
 *   5. Findings (severity-ranked) + Recommendations (urgency-grouped)
 *
 * No emoji. SVG only. No external chart lib.
 */
import { motion } from "framer-motion";
import { ShieldCheck, ShieldAlert, FileBadge, MapPin, CircleDot } from "lucide-react";
import { cn } from "@/lib/utils";
import type { HakimDashboard as HakimDashboardData, UBONode } from "@/lib/api";
import { FindingsPanel, RecommendationsPanel } from "./DashboardShared";

const VERDICT_TONE: Record<string, string> = {
  CLAIR: "bg-success text-foreground",
  VIGILANCE: "bg-accent text-foreground",
  ÉLEVÉE: "bg-[#E2C275] text-foreground",
  CRITIQUE: "bg-destructive text-destructive-foreground",
};

const APII_FIELD_LABEL: Record<string, string> = {
  date_projet: "Date du projet",
  regime: "Régime",
  secteur: "Secteur",
  forme_juridique: "Forme juridique",
  delegation: "Délégation",
  gouvernorat: "Gouvernorat",
  emplois_prevus: "Emplois prévus",
  investissement_total_dt: "Investissement total (DT)",
  taux_non_resident_pct: "Détention non-résidente",
  nationalite_non_resident: "Nationalité non-résident",
};

export function HakimDashboard({ data }: { data: HakimDashboardData }) {
  return (
    <div className="space-y-6 px-7 py-6">
      <HeadlineStrip data={data} />

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <GaugePanel data={data} />
        <RiskDriverBars data={data} />
      </div>

      <UBOTreePanel data={data} />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <ScreeningHitsPanel data={data} />
        <APIIChipsPanel data={data} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <FindingsPanel findings={data.findings ?? []} />
        <RecommendationsPanel recommendations={data.recommendations ?? []} />
      </div>
    </div>
  );
}

/* ──────────────── 1 · Headline ──────────────── */

function HeadlineStrip({ data }: { data: HakimDashboardData }) {
  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-4">
      <div className="flex items-start gap-3">
        <CircleDot className="mt-1 h-5 w-5 shrink-0 text-accent" />
        <div className="flex-1">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/60">
            Synthèse Hakim · conformité
          </div>
          <p className="mt-1 font-display text-lg font-semibold leading-snug">
            {data.headline || "Analyse de conformité terminée."}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Chip
          label="UBOs analysés"
          value={String(data.ubo_count ?? 0)}
        />
        <Chip
          label="Hits"
          value={data.screening?.clear ? "aucun" : String(
            (data.screening?.rows || []).filter((r) => r.status === "hit").length,
          )}
        />
        <Chip
          label="Listes"
          value={String((data.screening?.lists_checked || []).length)}
        />
        <Chip label="Cadre" value="CMF Jan. 2026 · AML/CTF/CFP" />
      </div>
    </div>
  );
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-background px-2.5 py-0.5 font-mono text-[10px]">
      <span className="font-bold uppercase tracking-wider text-foreground/55">{label}</span>
      <span className="text-foreground">{value}</span>
    </span>
  );
}

/* ──────────────── 2 · Composite risk gauge ──────────────── */

function GaugePanel({ data }: { data: HakimDashboardData }) {
  const score = Math.max(0, Math.min(1, data.composite_risk ?? 0));
  const tone = VERDICT_TONE[data.verdict] ?? "bg-muted text-foreground";
  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-4 py-5">
      <div className="flex items-center gap-2">
        {score >= 0.4 ? (
          <ShieldAlert className="h-4 w-4 text-destructive" />
        ) : (
          <ShieldCheck className="h-4 w-4 text-accent" />
        )}
        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground">
          Risque composite
        </div>
      </div>
      <div className="mt-2 flex justify-center">
        <Gauge180 score={score} />
      </div>
      <div className="-mt-2 text-center font-display text-3xl font-bold tabular-nums">
        {score.toFixed(2)}
      </div>
      <div className="mt-1 text-center font-mono text-[10px] text-foreground/55">
        sur 1.00 · 0 propre, 1 critique
      </div>
      <div
        className={cn(
          "mt-3 rounded-full border-2 border-foreground px-3 py-1.5 text-center font-display text-sm font-bold",
          tone,
        )}
      >
        {data.verdict}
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
        stroke={score >= 0.5 ? "var(--color-destructive)" : "var(--color-accent)"}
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

function RiskDriverBars({ data }: { data: HakimDashboardData }) {
  const items = (data.risk_drivers ?? [])
    .slice()
    .sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0));
  const maxW = Math.max(0.001, ...items.map((i) => i.weight ?? 0));

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
        Facteurs de risque
      </div>
      <div className="mt-3 space-y-2">
        {items.length === 0 && (
          <div className="rounded-lg border border-dashed border-foreground/20 px-3 py-2 font-mono text-[11px] text-muted-foreground">
            Aucun facteur enregistré.
          </div>
        )}
        {items.map((it) => {
          const pct = (it.weight ?? 0) / maxW;
          const detail =
            it.value_pct != null
              ? `${it.value_pct.toFixed(0)}%`
              : it.value != null
                ? String(it.value)
                : "—";
          const empty = (it.value ?? 0) === 0 && (it.value_pct ?? 0) === 0;
          return (
            <div
              key={it.key}
              className="grid grid-cols-[1fr_220px_60px] items-center gap-3"
            >
              <div className="truncate text-[12px] font-semibold text-foreground">
                {it.label}
              </div>
              <div className="h-4 rounded-full border border-foreground/20 bg-background overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(empty ? 0 : 2, pct * 100)}%` }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  className={cn(
                    "h-full",
                    empty ? "bg-foreground/15" : "bg-foreground/80",
                  )}
                />
              </div>
              <div className="text-right font-mono text-[11px] font-bold tabular-nums text-foreground">
                {empty ? "—" : detail}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ──────────────── 3 · UBO tree ──────────────── */

type LayerKind = "target" | "shareholders" | "offshore";

type LayerEntry = {
  layer: LayerKind;
  label: string;
  description: string;
  nodes: UBONode[];
};

/** Flatten the recursive UBO tree into three explicit depth bands. */
function flattenLayers(root: UBONode): LayerEntry[] {
  // L0 — target company
  const target: UBONode[] = [];
  // L1 — direct shareholders (and any non-holding children of root)
  const shareholders: UBONode[] = [];
  // L2 — offshore holdings (children of shareholders + holding-kind children of root)
  const offshore: UBONode[] = [];

  // Push the root itself onto L0; the children of the root are L1 (shareholders)
  // and the children of those L1 nodes are L2 (offshore chain entries).
  const rootCopy: UBONode = { ...root, children: undefined };
  target.push(rootCopy);

  for (const child of root.children ?? []) {
    if (child.kind === "holding" || child.status === "offshore") {
      // Holdings attached directly to root are still depth-2 conceptually.
      offshore.push({ ...child, children: undefined });
      continue;
    }
    shareholders.push({ ...child, children: undefined });
    for (const grand of child.children ?? []) {
      offshore.push({ ...grand, children: undefined });
    }
  }

  const layers: LayerEntry[] = [
    {
      layer: "target",
      label: "L0 · Société cible",
      description: "L'actif faisant l'objet de l'analyse KYC.",
      nodes: target,
    },
    {
      layer: "shareholders",
      label: "L1 · Détenteurs directs",
      description: "Personnes physiques, morales et fonds inscrits au registre.",
      nodes: shareholders,
    },
  ];
  // Only show the offshore band when there is something to show — otherwise we
  // render an explicit "clear" badge so the absence is auditable.
  layers.push({
    layer: "offshore",
    label: "L2 · Chaîne indirecte",
    description: "Holdings, trusts et juridictions offshore en amont.",
    nodes: offshore,
  });
  return layers;
}

function UBOTreePanel({ data }: { data: HakimDashboardData }) {
  const root = data.ubo_tree;
  if (!root) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-foreground/25 bg-card/40 px-5 py-10 text-center text-sm text-muted-foreground">
        Pas de graphe UBO disponible.
      </div>
    );
  }
  const layers = flattenLayers(root);

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="flex items-center gap-2">
        <FileBadge className="h-4 w-4 text-accent" />
        <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
          Chaîne de détention · bénéficiaires effectifs
        </div>
        <div className="ml-auto flex items-center gap-3 font-mono text-[10px]">
          <LegendDot tone="clear" label="Propre" />
          <LegendDot tone="hit" label="Hit" />
          <LegendDot tone="offshore" label="Offshore" />
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {layers.map((layer, idx) => (
          <LayerBand
            key={layer.layer}
            layer={layer}
            connectsUp={idx > 0}
            connectsDown={idx < layers.length - 1}
            delay={idx * 0.08}
          />
        ))}
      </div>
    </div>
  );
}

function LegendDot({ tone, label }: { tone: string; label: string }) {
  const dot =
    tone === "hit"
      ? "bg-destructive"
      : tone === "offshore"
        ? "bg-[#E2C275]"
        : "bg-foreground/55";
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("h-2 w-2 rounded-full", dot)} />
      <span className="text-foreground/65">{label}</span>
    </span>
  );
}

/** A single horizontal band representing one depth layer. */
function LayerBand({
  layer,
  connectsUp,
  connectsDown,
  delay,
}: {
  layer: LayerEntry;
  connectsUp: boolean;
  connectsDown: boolean;
  delay: number;
}) {
  const layerTone =
    layer.layer === "target"
      ? "border-foreground bg-accent/10"
      : layer.layer === "offshore"
        ? "border-[#E2C275]/70 bg-[#E2C275]/5"
        : "border-foreground/40 bg-background";

  const labelTone =
    layer.layer === "target"
      ? "bg-foreground text-background"
      : layer.layer === "offshore"
        ? "bg-[#E2C275] text-foreground"
        : "bg-foreground/85 text-background";

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        "relative rounded-2xl border-2 px-4 pt-9 pb-4",
        layerTone,
      )}
    >
      {/* Layer label tab */}
      <div
        className={cn(
          "absolute -top-3 left-4 inline-flex items-center gap-2 rounded-full border-2 border-foreground px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em]",
          labelTone,
        )}
      >
        {layer.label}
      </div>
      {/* Layer description */}
      <div className="absolute -top-2.5 right-4 hidden font-mono text-[10px] text-foreground/55 md:block">
        {layer.description}
      </div>

      {/* Connectors */}
      {connectsUp && (
        <span
          aria-hidden
          className="pointer-events-none absolute -top-3 left-1/2 h-3 w-px -translate-x-1/2 bg-foreground/30"
        />
      )}
      {connectsDown && (
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-3 left-1/2 h-3 w-px -translate-x-1/2 bg-foreground/30"
        />
      )}

      {/* Nodes laid out as a responsive grid inside the band */}
      {layer.nodes.length === 0 ? (
        <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-foreground/20 bg-card/50 px-3 py-2 font-mono text-[11px] text-foreground/60">
          <span className="h-2 w-2 rounded-full bg-success" />
          <span>
            {layer.layer === "offshore"
              ? "Aucune structure indirecte détectée · chaîne directe"
              : "Aucun détenteur identifié à ce niveau"}
          </span>
        </div>
      ) : (
        <div
          className={cn(
            "grid gap-2",
            layer.layer === "target"
              ? "grid-cols-1"
              : layer.nodes.length === 1
                ? "grid-cols-1"
                : layer.nodes.length === 2
                  ? "grid-cols-1 md:grid-cols-2"
                  : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
          )}
        >
          {layer.nodes.map((node) => (
            <UBOCard key={node.id} node={node} isTarget={layer.layer === "target"} />
          ))}
        </div>
      )}
    </motion.div>
  );
}

function UBOCard({ node, isTarget }: { node: UBONode; isTarget: boolean }) {
  const tone =
    node.status === "hit"
      ? "border-destructive bg-destructive/5"
      : node.status === "offshore"
        ? "border-[#E2C275] bg-[#E2C275]/10"
        : node.status === "company"
          ? "border-foreground bg-accent/30"
          : "border-foreground/30 bg-background";

  const dot =
    node.status === "hit"
      ? "bg-destructive"
      : node.status === "offshore"
        ? "bg-[#E2C275]"
        : node.status === "company"
          ? "bg-foreground"
          : "bg-foreground/40";

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl border-2 px-3 py-2",
        tone,
      )}
    >
      <span className={cn("h-2 w-2 shrink-0 rounded-full", dot)} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <div
            className={cn(
              "truncate font-semibold leading-tight text-foreground",
              isTarget ? "font-display text-[15px]" : "text-[13px]",
            )}
          >
            {node.name}
          </div>
          {node.ownership_pct != null && (
            <span className="shrink-0 rounded-full border border-foreground/25 bg-background px-1.5 py-0 font-mono text-[10px] font-bold tabular-nums">
              {Number(node.ownership_pct).toFixed(0)}%
            </span>
          )}
        </div>
        <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-foreground/70">
          <span className="uppercase tracking-wider">{labelForKind(node.kind)}</span>
          {node.jurisdiction && (
            <>
              <span className="text-foreground/30">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {node.jurisdiction}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function labelForKind(kind: string): string {
  switch (kind) {
    case "company":
      return "Société cible";
    case "natural":
      return "Personne physique";
    case "legal":
      return "Personne morale";
    case "fund":
      return "Fonds";
    case "holding":
      return "Holding";
    default:
      return kind;
  }
}

/* ──────────────── 4 · Screening hits + APII ──────────────── */

function ScreeningHitsPanel({ data }: { data: HakimDashboardData }) {
  const rows = data.screening?.rows ?? [];
  const lists = data.screening?.lists_checked ?? [];

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 text-foreground" />
        <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
          Criblage des bénéficiaires
        </div>
        <div className="ml-auto font-mono text-[10px] font-semibold text-foreground/70">
          {rows.length} {rows.length > 1 ? "lignes" : "ligne"}
        </div>
      </div>

      {lists.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {lists.map((l) => (
            <span
              key={l}
              className="rounded-full border border-foreground/20 bg-background px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground/80"
            >
              {l}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 overflow-hidden rounded-xl border-2 border-foreground/20">
        <table className="w-full text-left">
          <thead className="bg-muted/60">
            <tr className="font-mono text-[10px] uppercase tracking-wider text-foreground/70">
              <th className="px-3 py-2 font-bold">Nom</th>
              <th className="px-3 py-2 font-bold">%</th>
              <th className="px-3 py-2 font-bold">Liste</th>
              <th className="px-3 py-2 font-bold">Score</th>
              <th className="px-3 py-2 font-bold">Motif</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-4 text-center font-mono text-[11px] text-muted-foreground">
                  Aucun bénéficiaire identifié.
                </td>
              </tr>
            )}
            {rows.map((r, i) => (
              <tr
                key={`${r.name}-${i}`}
                className={cn(
                  "border-t border-foreground/10 text-[12px]",
                  r.status === "hit" && "bg-destructive/5",
                )}
              >
                <td className="px-3 py-2 align-top">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        r.status === "hit" ? "bg-destructive" : "bg-foreground/40",
                      )}
                    />
                    <span className="font-semibold text-foreground">{r.name}</span>
                  </div>
                </td>
                <td className="px-3 py-2 align-top font-mono text-[11px] tabular-nums text-foreground/80">
                  {r.ownership_pct != null ? `${Number(r.ownership_pct).toFixed(0)}%` : "—"}
                </td>
                <td className="px-3 py-2 align-top font-mono text-[11px] font-semibold text-foreground">
                  {r.list ?? "—"}
                </td>
                <td className="px-3 py-2 align-top font-mono text-[11px] tabular-nums text-foreground/80">
                  {r.match_score != null ? r.match_score.toFixed(2) : "—"}
                </td>
                <td className="px-3 py-2 align-top text-[12px] text-foreground/85">
                  {r.reason ?? (r.status === "clear" ? "Aucun match" : "—")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function APIIChipsPanel({ data }: { data: HakimDashboardData }) {
  const fields = data.apii?.fields ?? {};
  const flags = data.apii?.flags ?? [];
  const source = data.apii?.source;

  const entries = Object.entries(fields).filter(([, v]) => v != null && String(v).trim() !== "");

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card px-5 py-5">
      <div className="flex items-center gap-2">
        <FileBadge className="h-4 w-4 text-foreground" />
        <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
          Déclaration APII
        </div>
      </div>
      {source && (
        <div className="mt-1 font-mono text-[10px] text-foreground/55">
          source · {source}
        </div>
      )}

      {entries.length === 0 ? (
        <div className="mt-3 rounded-lg border border-dashed border-foreground/20 px-3 py-3 font-mono text-[11px] text-muted-foreground">
          Aucun champ APII extrait.
        </div>
      ) : (
        <dl className="mt-3 space-y-1.5">
          {entries.map(([k, v]) => (
            <div
              key={k}
              className="grid grid-cols-[140px_1fr] items-baseline gap-2 rounded-md border border-foreground/15 bg-background px-2.5 py-1.5"
            >
              <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground/65">
                {APII_FIELD_LABEL[k] ?? k}
              </dt>
              <dd className="text-[12px] font-semibold text-foreground">{String(v)}</dd>
            </div>
          ))}
        </dl>
      )}

      {flags.length > 0 && (
        <div className="mt-3 space-y-1.5">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-destructive">
            Drapeaux levés
          </div>
          {flags.map((f, i) => (
            <div
              key={i}
              className="rounded-lg border-2 border-destructive bg-destructive/5 px-3 py-2 text-[12px] font-semibold leading-snug text-foreground"
            >
              {f}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
