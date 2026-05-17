/**
 * Faux-OS animation for Khariq's workspace (Exit Agent).
 *
 * Tool → window mapping:
 *   score_exit_readiness         → Readiness gauge + breakdown
 *   search_potential_acquirers   → Acquirer-matching grid (cards by archetype)
 *   compute_exit_waterfall       → Waterfall bar chart (MOIC / IRR badge)
 *   retrieve_exit_policy         → Politique de valorisation PDF reader
 *   draft_exit_teaser            → Note de sortie .docx typing window
 *
 * Cursor accuracy: per-window layout objects compute pixel centres for
 * rows / bars / verdict targets. Long lists use element refs so the cursor
 * lands on the rendered centre regardless of content length.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  XCircle,
  FileType2,
  FileText,
  Folder,
  Gauge,
  Users,
  TrendingUp,
} from "lucide-react";
import type { ActivityItem } from "./LiveActivity";

/* ──────────────── cursor + chrome ──────────────── */

const CURSOR_TIP_X = 3;
const CURSOR_TIP_Y = 2;
const tipTo = (x: number, y: number) => ({
  x: x - CURSOR_TIP_X,
  y: y - CURSOR_TIP_Y,
});

const WINDOW_X = 24;
const WINDOW_Y = 18;

/* ──────────────── desktop icons ──────────────── */

type IconId =
  | "readiness"
  | "acquirers"
  | "waterfall"
  | "policy"
  | "teaser"
  | "pipeline";

const ICON_POSITIONS: Record<IconId, { x: number; y: number; label: string }> = {
  readiness: { x: 60,  y: 36,  label: "readiness.app" },
  acquirers: { x: 160, y: 36,  label: "acquirers.app" },
  waterfall: { x: 260, y: 36,  label: "waterfall.app" },
  policy:    { x: 360, y: 36,  label: "politique_valo.pdf" },
  teaser:    { x: 460, y: 36,  label: "note_sortie.docx" },
  pipeline:  { x: 60,  y: 140, label: "exits_2026/" },
};

const iconCenter = (id: IconId) => {
  const p = ICON_POSITIONS[id];
  return { x: p.x + 28, y: p.y + 28 };
};

/* ──────────────── scene routing ──────────────── */

type Scene =
  | { kind: "idle" }
  | { kind: "readiness" }
  | { kind: "acquirers" }
  | { kind: "waterfall" }
  | { kind: "policy" }
  | { kind: "teaser" };

function sceneForTool(toolName: string): Scene | null {
  switch (toolName) {
    case "score_exit_readiness":
      return { kind: "readiness" };
    case "search_potential_acquirers":
      return { kind: "acquirers" };
    case "compute_exit_waterfall":
      return { kind: "waterfall" };
    case "retrieve_exit_policy":
      return { kind: "policy" };
    case "draft_exit_teaser":
      return { kind: "teaser" };
    default:
      return null;
  }
}

function iconForScene(scene: Scene): IconId | null {
  switch (scene.kind) {
    case "readiness":
      return "readiness";
    case "acquirers":
      return "acquirers";
    case "waterfall":
      return "waterfall";
    case "policy":
      return "policy";
    case "teaser":
      return "teaser";
    default:
      return null;
  }
}

/* ──────────────── public component ──────────────── */

export function KhariqDesktopAnimation({
  items,
  companyName,
}: {
  items: ActivityItem[];
  companyName: string;
}) {
  const [scene, setScene] = useState<Scene>({ kind: "idle" });
  const [cursor, setCursor] = useState({ x: 240, y: 220 });
  const [clickPing, setClickPing] = useState(0);
  const [iconHighlight, setIconHighlight] = useState<IconId | null>(null);
  const lastToolHandled = useRef<string | null>(null);

  const currentTool = useMemo(() => {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (it.kind === "tool" && sceneForTool(it.name)) return it;
    }
    return null;
  }, [items]);

  useEffect(() => {
    if (!currentTool || currentTool.id === lastToolHandled.current) return;
    lastToolHandled.current = currentTool.id;
    const nextScene = sceneForTool(currentTool.name);
    if (!nextScene) return;
    const targetIcon = iconForScene(nextScene);
    if (!targetIcon) return;
    const target = iconCenter(targetIcon);

    const timers: number[] = [];
    const at = (ms: number, fn: () => void) =>
      timers.push(window.setTimeout(fn, ms));

    at(0, () => setCursor(tipTo(target.x, target.y)));
    at(700, () => setIconHighlight(targetIcon));
    at(900, () => setClickPing((c) => c + 1));
    at(1100, () => setClickPing((c) => c + 1));
    at(1300, () => setScene(nextScene));
    at(1500, () => setIconHighlight(null));

    return () => timers.forEach(clearTimeout);
  }, [currentTool]);

  const results = useMemo(() => extractResults(items), [items]);

  return (
    <div className="relative h-[520px] w-full overflow-hidden rounded-[1.75rem] border-2 border-foreground bg-foreground shadow-[0_6px_0_0_var(--color-foreground)]">
      {/* Menu bar */}
      <div className="flex items-center justify-between border-b border-background/10 bg-background/5 px-4 py-1.5">
        <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-wider text-background/60">
          <span className="font-bold text-background">Khariq</span>
          <span>Fichier</span>
          <span>Édition</span>
          <span>Affichage</span>
          <span>Fenêtre</span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[10px] text-background/60">
          <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
          <span>Bureau · {companyName}</span>
        </div>
      </div>

      <div className="relative h-[calc(100%-26px)] w-full">
        <DesktopGrid />

        {Object.entries(ICON_POSITIONS).map(([id, pos]) => (
          <DesktopIcon
            key={id}
            position={pos}
            icon={iconGlyph(id as IconId)}
            highlighted={iconHighlight === id}
          />
        ))}

        <AnimatePresence mode="wait">
          {scene.kind === "readiness" && (
            <WindowShell key="readiness" origin={iconCenter("readiness")}>
              <ReadinessWindow
                result={results.readiness}
                companyName={companyName}
                setCursor={setCursor}
                setClickPing={setClickPing}
              />
            </WindowShell>
          )}
          {scene.kind === "acquirers" && (
            <WindowShell key="acquirers" origin={iconCenter("acquirers")}>
              <AcquirersWindow result={results.acquirers} setCursor={setCursor} />
            </WindowShell>
          )}
          {scene.kind === "waterfall" && (
            <WindowShell key="waterfall" origin={iconCenter("waterfall")}>
              <WaterfallWindow
                result={results.waterfall}
                setCursor={setCursor}
                setClickPing={setClickPing}
              />
            </WindowShell>
          )}
          {scene.kind === "policy" && (
            <WindowShell key="policy" origin={iconCenter("policy")}>
              <PolicyPDFWindow result={results.policy} setCursor={setCursor} />
            </WindowShell>
          )}
          {scene.kind === "teaser" && (
            <WindowShell key="teaser" origin={iconCenter("teaser")}>
              <TeaserWindow result={results.teaser} companyName={companyName} />
            </WindowShell>
          )}
        </AnimatePresence>

        {/* Cursor */}
        <motion.div
          animate={{ x: cursor.x, y: cursor.y }}
          transition={{ duration: 0.55, ease: [0.4, 0, 0.2, 1] }}
          className="pointer-events-none absolute left-0 top-0 z-40"
        >
          <CursorArrow />
          <AnimatePresence>
            {clickPing > 0 && (
              <motion.span
                key={clickPing}
                initial={{ scale: 0, opacity: 0.7 }}
                animate={{ scale: 2.6, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="absolute left-[-4px] top-[-4px] h-6 w-6 rounded-full border-2 border-accent"
              />
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}

/* ──────────────── primitives ──────────────── */

function DesktopGrid() {
  return (
    <div
      className="absolute inset-0 opacity-[0.07]"
      style={{
        backgroundImage:
          "radial-gradient(circle at 1px 1px, var(--color-background) 1px, transparent 0)",
        backgroundSize: "20px 20px",
      }}
    />
  );
}

function iconGlyph(id: IconId) {
  if (id === "readiness") return <Gauge className="h-7 w-7" />;
  if (id === "acquirers") return <Users className="h-7 w-7" />;
  if (id === "waterfall") return <TrendingUp className="h-7 w-7" />;
  if (id === "policy") return <FileType2 className="h-7 w-7" />;
  if (id === "teaser") return <FileText className="h-7 w-7" />;
  return <Folder className="h-7 w-7" />;
}

function DesktopIcon({
  position,
  icon,
  highlighted,
}: {
  position: { x: number; y: number; label: string };
  icon: React.ReactNode;
  highlighted: boolean;
}) {
  return (
    <div
      className="absolute flex w-20 flex-col items-center gap-1.5"
      style={{ left: position.x - 12, top: position.y }}
    >
      <div
        className={`flex h-14 w-14 items-center justify-center rounded-2xl border-2 transition-all duration-150 ${
          highlighted
            ? "border-accent bg-accent/25 text-accent scale-110"
            : "border-background/20 bg-background/10 text-background/85"
        }`}
      >
        {icon}
      </div>
      <span
        className={`max-w-[88px] truncate rounded px-1 text-center font-mono text-[9px] ${
          highlighted ? "bg-accent text-foreground font-bold" : "text-background/75"
        }`}
      >
        {position.label}
      </span>
    </div>
  );
}

function CursorArrow() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 22 22"
      className="drop-shadow-[0_2px_2px_rgba(0,0,0,0.35)]"
    >
      <path
        d="M 3 2 L 3 16 L 7 12 L 10 18 L 12 17 L 9 11 L 14 11 Z"
        fill="white"
        stroke="black"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function WindowShell({
  origin,
  children,
}: {
  origin: { x: number; y: number };
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{
        opacity: 0,
        scale: 0.4,
        x: origin.x - 300,
        y: origin.y - 200,
      }}
      animate={{ opacity: 1, scale: 1, x: WINDOW_X, y: WINDOW_Y }}
      exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.18 } }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="absolute left-0 top-0 z-20"
    >
      {children}
    </motion.div>
  );
}

function TitleBar({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-3 border-b-2 border-foreground bg-muted px-3 py-2">
      <div className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-full bg-destructive" />
        <span className="h-3 w-3 rounded-full bg-[#E2C275]" />
        <span className="h-3 w-3 rounded-full bg-accent" />
      </div>
      <div className="flex-1 text-center font-mono text-[11px] font-semibold">{title}</div>
      <div className="w-12" />
    </div>
  );
}

/* ──────────────── 1 · Exit-readiness gauge ──────────────── */

type ReadinessComponents = {
  years_held?: number | null;
  holding_signal?: number;
  analyst_rating?: string;
  rating_signal?: number;
  ebitda_delta_pct?: number | null;
  ebitda_signal?: number;
  last_net_income?: number;
  profitability_signal?: number;
  last_revenue?: number;
  scale_signal?: number;
};

type ReadinessResult = {
  company?: string;
  exit_readiness?: number;
  verdict?: string;
  components?: ReadinessComponents;
};

const READINESS_STUB: ReadinessResult = {
  company: "Société A",
  exit_readiness: 0.42,
  verdict: "HOLD",
  components: {
    years_held: 3.4,
    holding_signal: 0.40,
    analyst_rating: "Préoccupante",
    rating_signal: 0.40,
    ebitda_delta_pct: -8.5,
    ebitda_signal: 0.42,
    last_net_income: 215,
    profitability_signal: 0.55,
    last_revenue: 12400,
    scale_signal: 0.45,
  },
};

function ReadinessWindow({
  result,
  companyName,
  setCursor,
  setClickPing,
}: {
  result: ReadinessResult | null;
  companyName: string;
  setCursor: (p: { x: number; y: number }) => void;
  setClickPing: (fn: (n: number) => number) => void;
}) {
  const data = result?.exit_readiness !== undefined ? result : READINESS_STUB;
  const score = data.exit_readiness ?? 0;
  const verdict = data.verdict ?? "HOLD";
  const c = data.components ?? {};

  const rows: Array<{ label: string; signal: number; value: string }> = [
    {
      label: "Durée de détention",
      signal: c.holding_signal ?? 0,
      value: c.years_held != null ? `${c.years_held.toFixed(1)} ans` : "n/a",
    },
    {
      label: "Trajectoire EBITDA",
      signal: c.ebitda_signal ?? 0,
      value: c.ebitda_delta_pct != null ? `${c.ebitda_delta_pct > 0 ? "+" : ""}${c.ebitda_delta_pct.toFixed(1)}%` : "n/a",
    },
    {
      label: "Profitabilité",
      signal: c.profitability_signal ?? 0,
      value:
        c.last_net_income != null
          ? c.last_net_income >= 0
            ? "positive"
            : "négative"
          : "n/a",
    },
    {
      label: "Notation analyste",
      signal: c.rating_signal ?? 0,
      value: c.analyst_rating ?? "n/a",
    },
    {
      label: "Échelle de revenu",
      signal: c.scale_signal ?? 0,
      value: c.last_revenue != null ? `${(c.last_revenue / 1000).toFixed(1)}K TND` : "n/a",
    },
  ];

  const [shownIdx, setShownIdx] = useState(0);
  const [gaugeRevealed, setGaugeRevealed] = useState(false);
  const [verdictShown, setVerdictShown] = useState(false);

  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const gaugeRef = useRef<HTMLDivElement | null>(null);
  const verdictRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) =>
      timers.push(window.setTimeout(fn, ms));

    const moveTo = (el: HTMLElement | null) => {
      const cc = containerRef.current;
      if (!el || !cc) return;
      const r = el.getBoundingClientRect();
      const cr = cc.getBoundingClientRect();
      setCursor(
        tipTo(
          WINDOW_X + (r.left - cr.left) + r.width / 2,
          WINDOW_Y + (r.top - cr.top) + r.height / 2,
        ),
      );
    };

    rows.forEach((_, i) => {
      at(350 + i * 380, () => {
        setShownIdx((s) => Math.max(s, i + 1));
        moveTo(rowRefs.current[i]);
      });
    });
    at(350 + rows.length * 380 + 100, () => {
      setGaugeRevealed(true);
      moveTo(gaugeRef.current);
    });
    at(350 + rows.length * 380 + 600, () => {
      setVerdictShown(true);
      moveTo(verdictRef.current);
      setClickPing((cc) => cc + 1);
    });

    return () => timers.forEach(clearTimeout);
  }, [rows.length, setCursor, setClickPing]);

  const verdictTone =
    verdict === "EXIT-READY"
      ? "bg-accent"
      : verdict === "PREPARE-FOR-EXIT"
        ? "bg-[#E2C275]"
        : verdict === "HOLD"
          ? "bg-muted"
          : "bg-destructive text-destructive-foreground";

  return (
    <div
      ref={containerRef}
      className="w-[600px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]"
    >
      <TitleBar title="readiness.app — Khariq" />

      <div className="flex h-7 items-center gap-2 border-b border-foreground/15 bg-muted px-3 font-mono text-[10px] text-foreground/60">
        <span className="rounded border border-foreground bg-accent px-1.5 py-0.5 font-bold text-foreground shrink-0">
          {data.company ?? companyName}
        </span>
        <span>Maturité de sortie</span>
      </div>

      <div className="grid grid-cols-[220px_1fr] bg-card">
        {/* Gauge */}
        <div ref={gaugeRef} className="flex flex-col items-center justify-center border-r-2 border-foreground p-5">
          <Gauge180 score={score} revealed={gaugeRevealed} />
          <div className="mt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-foreground/60">
            Score composite
          </div>
          <div className="font-display text-3xl font-bold tabular-nums">
            {gaugeRevealed ? score.toFixed(2) : "—"}
          </div>
        </div>

        {/* Components */}
        <div className="p-4">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-foreground/60">
            Composantes
          </div>
          <div className="space-y-1.5">
            {rows.map((r, i) => {
              const visible = i < shownIdx;
              return (
                <motion.div
                  key={r.label}
                  ref={(el) => {
                    rowRefs.current[i] = el;
                  }}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 4 }}
                  transition={{ duration: 0.25 }}
                  className="grid grid-cols-[1fr_60px_70px] items-center gap-2 rounded-lg border-2 border-foreground/20 bg-background px-3 py-1.5"
                >
                  <div className="text-[11px] font-semibold">{r.label}</div>
                  <div className="font-mono text-[10px] tabular-nums text-foreground/70">
                    {r.value}
                  </div>
                  <SignalBar value={r.signal} />
                </motion.div>
              );
            })}
          </div>

          <motion.div
            ref={verdictRef}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{
              opacity: verdictShown ? 1 : 0,
              scale: verdictShown ? 1 : 0.95,
            }}
            transition={{ duration: 0.3 }}
            className={`mt-3 flex items-center justify-between rounded-2xl border-2 border-foreground px-4 py-2.5 ${verdictTone}`}
          >
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-foreground" />
              <div>
                <div className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] opacity-70">
                  Verdict
                </div>
                <div className="font-display text-sm font-bold leading-tight">
                  {verdict}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

function Gauge180({ score, revealed }: { score: number; revealed: boolean }) {
  const clamped = Math.max(0, Math.min(1, score));
  const R = 60;
  const C = Math.PI * R;
  const offset = revealed ? C * (1 - clamped) : C;
  return (
    <svg viewBox="0 0 160 90" className="w-[160px] h-[90px]">
      <path
        d={`M 20 80 A ${R} ${R} 0 0 1 140 80`}
        fill="none"
        stroke="var(--color-foreground)"
        strokeOpacity={0.15}
        strokeWidth={10}
        strokeLinecap="round"
      />
      <motion.path
        d={`M 20 80 A ${R} ${R} 0 0 1 140 80`}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth={10}
        strokeLinecap="round"
        style={{ strokeDasharray: C, strokeDashoffset: offset }}
        initial={{ strokeDashoffset: C }}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      />
    </svg>
  );
}

function SignalBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <div className="h-1.5 w-full rounded-full bg-foreground/10 overflow-hidden">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${pct * 100}%` }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="h-full bg-foreground"
      />
    </div>
  );
}

/* ──────────────── 2 · Acquirer-matching grid ──────────────── */

type Acquirer = {
  id?: string;
  name?: string;
  type?: string;
  geography?: string;
  ticket_range_meur?: [number, number];
  rationale?: string;
};

type AcquirersResult = {
  matches?: Acquirer[];
  total?: number;
};

const ACQUIRER_STUBS: Acquirer[] = [
  {
    id: "ACQ-001",
    name: "Maghreb Industrial Holding",
    type: "Stratégique",
    geography: "Tunisie / Algérie",
    ticket_range_meur: [5, 25],
    rationale: "Consolidateur mid-market nord-africain",
  },
  {
    id: "ACQ-002",
    name: "AfricInvest Growth Fund IV",
    type: "Financier — PE régional",
    geography: "Pan-africain",
    ticket_range_meur: [3, 15],
    rationale: "Acheteur secondaire actif",
  },
  {
    id: "ACQ-003",
    name: "Mediterranean Strategic Partners",
    type: "Stratégique",
    geography: "France / Italie / Tunisie",
    ticket_range_meur: [4, 20],
    rationale: "Mandat de relocalisation EU",
  },
  {
    id: "ACQ-004",
    name: "STB Manager — FCPR Secondaire",
    type: "Financier — FCPR secondaire",
    geography: "Tunisie",
    ticket_range_meur: [1, 8],
    rationale: "Acheteur fin-de-fonds domestique",
  },
];

function AcquirersWindow({
  result,
  setCursor,
}: {
  result: AcquirersResult | null;
  setCursor: (p: { x: number; y: number }) => void;
}) {
  const matches = (result?.matches?.length ? result.matches : ACQUIRER_STUBS).slice(0, 4);

  const [shownIdx, setShownIdx] = useState(0);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) =>
      timers.push(window.setTimeout(fn, ms));

    matches.forEach((_, i) => {
      at(350 + i * 480, () => {
        setShownIdx((s) => Math.max(s, i + 1));
        setActiveIdx(i);
      });
    });

    at(350 + matches.length * 480 + 200, () => {
      const card = cardRefs.current[0];
      const c = containerRef.current;
      if (!card || !c) return;
      const r = card.getBoundingClientRect();
      const cr = c.getBoundingClientRect();
      setCursor(
        tipTo(
          WINDOW_X + (r.left - cr.left) + r.width / 2,
          WINDOW_Y + (r.top - cr.top) + r.height / 2,
        ),
      );
      setActiveIdx(0);
    });

    return () => timers.forEach(clearTimeout);
  }, [matches, setCursor]);

  return (
    <div
      ref={containerRef}
      className="w-[640px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]"
    >
      <TitleBar title="acquirers.app — Khariq" />

      <div className="flex h-7 items-center gap-2 border-b border-foreground/15 bg-muted px-3 font-mono text-[10px] text-foreground/60">
        <span className="font-bold">Acquéreurs potentiels</span>
        <span>·</span>
        <span>{matches.length} match{matches.length > 1 ? "s" : ""}</span>
        <span className="ml-auto rounded-full border-2 border-foreground bg-accent px-2 py-0.5 font-bold">
          shortlist
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 bg-card p-4">
        {matches.map((a, i) => {
          const visible = i < shownIdx;
          const isActive = activeIdx === i;
          const ticket = a.ticket_range_meur
            ? `EUR ${a.ticket_range_meur[0]}–${a.ticket_range_meur[1]}M`
            : "ticket n/a";
          return (
            <motion.div
              key={a.id ?? i}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              initial={{ opacity: 0, y: 8 }}
              animate={{
                opacity: visible ? 1 : 0,
                y: visible ? 0 : 8,
              }}
              transition={{ duration: 0.3 }}
              className={`relative rounded-xl border-2 px-3 py-2.5 ${
                isActive
                  ? "border-foreground bg-accent/55"
                  : "border-foreground/20 bg-background"
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <div className="font-mono text-[9px] text-foreground/60">{a.id ?? "—"}</div>
                <div className="font-mono text-[10px] font-bold tabular-nums">{ticket}</div>
              </div>
              <div className="mt-0.5 text-[12px] font-semibold leading-tight">{a.name}</div>
              <div className="mt-0.5 font-mono text-[10px] text-foreground/70">
                {a.type} · {a.geography}
              </div>
              {a.rationale && (
                <div className="mt-1.5 text-[11px] text-foreground/85 line-clamp-2">
                  {a.rationale}
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

/* ──────────────── 3 · Waterfall ──────────────── */

type WaterfallResult = {
  company?: string;
  exit_price_meur?: number;
  fund_stake_pct?: number;
  proceeds_to_fund_meur?: number;
  invested_meur?: number;
  years_held?: number;
  moic?: number;
  irr_approx_pct?: number;
  waterfall?: {
    return_of_capital?: number;
    preferred_return_paid?: number;
    gp_catch_up?: number;
    lp_carry?: number;
    lp_total?: number;
    gp_total?: number;
  };
};

const WATERFALL_STUB: WaterfallResult = {
  company: "Société A",
  exit_price_meur: 8.2,
  fund_stake_pct: 0.40,
  proceeds_to_fund_meur: 3.28,
  invested_meur: 3.20,
  years_held: 3.4,
  moic: 1.03,
  irr_approx_pct: 0.9,
  waterfall: {
    return_of_capital: 3.20,
    preferred_return_paid: 0.08,
    gp_catch_up: 0.00,
    lp_carry: 0.00,
    lp_total: 3.28,
    gp_total: 0.00,
  },
};

function WaterfallWindow({
  result,
  setCursor,
  setClickPing,
}: {
  result: WaterfallResult | null;
  setCursor: (p: { x: number; y: number }) => void;
  setClickPing: (fn: (n: number) => number) => void;
}) {
  const data = result?.waterfall ? result : WATERFALL_STUB;
  const w = data.waterfall!;

  const bars = [
    { label: "Capital restitué", value: w.return_of_capital ?? 0, tone: "muted" },
    { label: "Hurdle (préf. 8%)", value: w.preferred_return_paid ?? 0, tone: "foreground" },
    { label: "Catch-up GP", value: w.gp_catch_up ?? 0, tone: "warning" },
    { label: "Carry LP (80%)", value: w.lp_carry ?? 0, tone: "accent" },
  ];

  const maxValue = Math.max(...bars.map((b) => b.value), 1);

  const [shownIdx, setShownIdx] = useState(0);
  const [headlineShown, setHeadlineShown] = useState(false);

  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const headlineRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) =>
      timers.push(window.setTimeout(fn, ms));

    const moveTo = (el: HTMLElement | null) => {
      const cc = containerRef.current;
      if (!el || !cc) return;
      const r = el.getBoundingClientRect();
      const cr = cc.getBoundingClientRect();
      setCursor(
        tipTo(
          WINDOW_X + (r.left - cr.left) + r.width / 2,
          WINDOW_Y + (r.top - cr.top) + r.height / 2,
        ),
      );
    };

    bars.forEach((_, i) => {
      at(350 + i * 480, () => {
        setShownIdx((s) => Math.max(s, i + 1));
        moveTo(rowRefs.current[i]);
      });
    });
    at(350 + bars.length * 480 + 200, () => {
      setHeadlineShown(true);
      moveTo(headlineRef.current);
      setClickPing((c) => c + 1);
    });

    return () => timers.forEach(clearTimeout);
  }, [bars.length, setCursor, setClickPing]);

  return (
    <div
      ref={containerRef}
      className="w-[620px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]"
    >
      <TitleBar title="waterfall.app — Khariq" />

      <div className="flex h-7 items-center gap-2 border-b border-foreground/15 bg-muted px-3 font-mono text-[10px] text-foreground/60">
        <span className="font-bold">Cascade européenne</span>
        <span>·</span>
        <span>fonds-level</span>
        <span className="ml-auto">Prix de cession EUR {(data.exit_price_meur ?? 0).toFixed(1)}M</span>
      </div>

      <div className="grid grid-cols-[1fr_180px] bg-card">
        <div className="border-r-2 border-foreground p-5 space-y-2">
          {bars.map((b, i) => {
            const visible = i < shownIdx;
            const pct = b.value / maxValue;
            const tone =
              b.tone === "accent"
                ? "bg-accent"
                : b.tone === "warning"
                  ? "bg-[#E2C275]"
                  : b.tone === "muted"
                    ? "bg-foreground/30"
                    : "bg-foreground";
            return (
              <div
                key={b.label}
                ref={(el) => {
                  rowRefs.current[i] = el;
                }}
                className="grid grid-cols-[140px_1fr_70px] items-center gap-3"
              >
                <div className="text-[11px] font-semibold">{b.label}</div>
                <div className="h-5 rounded-full border-2 border-foreground bg-background overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: visible ? `${pct * 100}%` : 0 }}
                    transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                    className={`h-full ${tone}`}
                  />
                </div>
                <div className="font-mono text-[11px] font-bold tabular-nums text-right">
                  EUR {b.value.toFixed(2)}M
                </div>
              </div>
            );
          })}
        </div>

        {/* MOIC / IRR badge */}
        <motion.div
          ref={headlineRef}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: headlineShown ? 1 : 0, scale: headlineShown ? 1 : 0.95 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col items-center justify-center gap-3 p-5"
        >
          <div className="w-full rounded-2xl border-2 border-foreground bg-accent px-4 py-3 text-center">
            <div className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] opacity-70">
              MOIC
            </div>
            <div className="font-display text-2xl font-bold leading-tight">
              {(data.moic ?? 0).toFixed(2)}x
            </div>
          </div>
          <div className="w-full rounded-2xl border-2 border-foreground bg-card px-4 py-3 text-center">
            <div className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-foreground/60">
              TRI approx.
            </div>
            <div className="font-display text-2xl font-bold leading-tight">
              {(data.irr_approx_pct ?? 0).toFixed(1)}%
            </div>
          </div>
          <div className="font-mono text-[9px] text-foreground/60 text-center">
            Détention {(data.years_held ?? 0).toFixed(1)} ans
          </div>
        </motion.div>
      </div>
    </div>
  );
}

/* ──────────────── 4 · Politique de valorisation PDF reader ──────────────── */

type PolicyResult = {
  matches?: Array<{ source?: string; relevance?: number; excerpt?: string }>;
};

const POLICY_STUBS = [
  {
    source: "Politique de valorisation.pdf",
    relevance: 0.88,
    excerpt:
      "Toute cession d'une participation est précédée d'une évaluation à la juste valeur selon les méthodes IFRS 13 (multiples comparables, DCF, valeur d'apport).",
  },
  {
    source: "Politique de valorisation.pdf",
    relevance: 0.81,
    excerpt:
      "L'horizon de détention cible du FCPR ALPHA est compris entre 4 et 7 ans. Au-delà, une revue formelle de cession est obligatoire.",
  },
  {
    source: "Rapport d'activité 2024.pdf",
    relevance: 0.74,
    excerpt:
      "Les opérations de sortie sont soumises au Comité d'Investissement et notifiées à l'Assemblée des Porteurs de Parts.",
  },
];

function trimExcerpt(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 160) return cleaned;
  const cut = cleaned.slice(0, 160);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 60 ? cut.slice(0, lastSpace) : cut) + "…";
}

function PolicyPDFWindow({
  result,
  setCursor,
}: {
  result: PolicyResult | null;
  setCursor: (p: { x: number; y: number }) => void;
}) {
  const backendMatches = result?.matches ?? [];
  const looksNoisy = backendMatches.some((m) =>
    /Soci[éE]t[ée]s? Filiales|Indicateurs financiers historiques/i.test(m.excerpt ?? ""),
  );
  const useStub = backendMatches.length === 0 || looksNoisy;
  const matches = (useStub ? POLICY_STUBS : backendMatches).map((m, i) => ({
    source: m.source ?? "Politique de valorisation.pdf",
    relevance: m.relevance ?? 0.85 - i * 0.08,
    excerpt: trimExcerpt(m.excerpt ?? ""),
  }));

  const topIdx = matches.reduce(
    (best, m, i, arr) => (m.relevance > (arr[best].relevance ?? 0) ? i : best),
    0,
  );
  const [highlightedIdx, setHighlightedIdx] = useState<number | null>(null);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) =>
      timers.push(window.setTimeout(fn, ms));

    const moveTo = (i: number) => {
      const row = rowRefs.current[i];
      const c = containerRef.current;
      if (!row || !c) return;
      const r = row.getBoundingClientRect();
      const cr = c.getBoundingClientRect();
      setCursor(
        tipTo(
          WINDOW_X + (r.left - cr.left) + r.width / 2,
          WINDOW_Y + (r.top - cr.top) + r.height / 2,
        ),
      );
    };

    matches.forEach((_, i) => {
      at(400 + i * 700, () => moveTo(i));
    });
    at(400 + matches.length * 700 + 200, () => {
      moveTo(topIdx);
      setHighlightedIdx(topIdx);
    });

    return () => timers.forEach(clearTimeout);
  }, [matches, topIdx, setCursor]);

  return (
    <div
      ref={containerRef}
      className="w-[580px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]"
    >
      <TitleBar title="politique_valo.pdf — Preview" />

      <div className="flex h-7 items-center gap-2 border-b border-foreground/15 bg-muted px-3 font-mono text-[10px] text-foreground/60">
        <span className="font-bold">RAG · fund_reports</span>
        <span>·</span>
        <span>Politique de sortie</span>
        <span className="ml-auto">Pertinence</span>
      </div>

      <div className="bg-card p-5 space-y-2">
        {matches.map((m, idx) => {
          const highlighted = highlightedIdx === idx;
          return (
            <motion.div
              key={idx}
              ref={(el) => {
                rowRefs.current[idx] = el;
              }}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.08 }}
              className="relative rounded-md px-3 py-2 text-foreground/85"
            >
              {highlighted && (
                <motion.span
                  aria-hidden
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="absolute inset-0 rounded-md border-2 border-foreground bg-accent/55"
                />
              )}
              <div className="relative flex items-start gap-3">
                <span className="shrink-0 rounded border border-foreground/20 bg-card px-1.5 py-0.5 font-mono text-[9px] font-bold text-foreground/70">
                  {((m.relevance ?? 0) * 100).toFixed(0)}%
                </span>
                <p className="flex-1 text-[11px] leading-snug">{m.excerpt}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

/* ──────────────── 5 · Exit teaser (Word doc typing) ──────────────── */

type TeaserResult = {
  filename?: string;
  company?: string;
  target_price_meur?: number;
};

function TeaserWindow({
  result,
  companyName,
}: {
  result: TeaserResult | null;
  companyName: string;
}) {
  const [dateLabel] = useState(() =>
    new Date().toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  );
  const company = result?.company ?? companyName;
  const targetPrice = result?.target_price_meur ?? 8.2;

  const lines = useMemo(
    () => [
      { kind: "header" as const, text: "ZITOUNA CAPITAL" },
      { kind: "date" as const, text: `Tunis · ${dateLabel}` },
      { kind: "spacer" as const, text: "" },
      { kind: "title" as const, text: "NOTE DE POSITION — COMITÉ D'INVESTISSEMENT" },
      { kind: "meta" as const, text: `Société : ${company}` },
      { kind: "meta" as const, text: `Cadre : FCPR ALPHA · Politique de valorisation` },
      { kind: "meta" as const, text: `Verdict : HOLD — cession non recommandée à court terme` },
      { kind: "meta" as const, text: `Valorisation indicative : EUR ${targetPrice.toFixed(1)}M`},
      { kind: "spacer" as const, text: "" },
      { kind: "section" as const, text: "POSITION ACTUELLE" },
      { kind: "body" as const, text: "Participation détenue depuis 3,4 ans. Trajectoire EBITDA en léger repli, profitabilité ténue, échelle insuffisante pour cession dans des conditions optimales." },
      { kind: "section" as const, text: "RATIONALE DE CONSERVATION" },
      { kind: "bullet" as const, text: "Horizon de détention sous le seuil cible (3,4 ans vs 5+ ans)" },
      { kind: "bullet" as const, text: "MOIC indicatif 1,03x — création de valeur insuffisante" },
      { kind: "bullet" as const, text: "Profil de marché à renforcer avant approche acquéreurs" },
      { kind: "section" as const, text: "PLAN DE CRÉATION DE VALEUR" },
      { kind: "bullet" as const, text: "Redresser la trajectoire EBITDA · objectif +15% sur 18 mois" },
      { kind: "bullet" as const, text: "Activer les Décisions Réservées du Pacte sur le BP révisé" },
      { kind: "bullet" as const, text: "Reporter l'évaluation de cession au CI T4 2026" },
      { kind: "section" as const, text: "PROCHAINES ÉTAPES" },
      { kind: "bullet" as const, text: "Suivi mensuel renforcé · KPIs trimestriels au CA" },
      { kind: "bullet" as const, text: "Revue de valorisation semestrielle" },
      { kind: "bullet" as const, text: "Réévaluation Khariq · T4 2026" },
    ],
    [dateLabel, company, targetPrice],
  );

  const [shown, setShown] = useState(0);
  const linesLength = lines.length;
  useEffect(() => {
    const timers: number[] = [];
    for (let i = 0; i < linesLength; i++) {
      timers.push(window.setTimeout(() => setShown(i + 1), 250 + i * 200));
    }
    return () => timers.forEach(clearTimeout);
  }, [linesLength]);

  return (
    <div className="w-[560px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar title={`${result?.filename ?? "note_sortie.docx"} — Pages`} />

      <div className="flex h-7 items-center gap-2 border-b border-foreground/15 bg-muted px-3 font-mono text-[10px] text-foreground/60">
        <span className="font-bold">Rédaction…</span>
        <span className="ml-auto">A4 · 100%</span>
      </div>

      <div className="bg-card px-8 py-6 max-h-[420px] overflow-hidden">
        <div className="space-y-1.5">
          {lines.slice(0, shown).map((l, i) => {
            const isLast = i === shown - 1;
            if (l.kind === "spacer") return <div key={i} className="h-2" />;
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15 }}
                className={memoLineClass(l.kind)}
              >
                {l.text}
                {isLast && (
                  <span className="ml-0.5 inline-block w-1 h-3 align-middle bg-foreground animate-pulse" />
                )}
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function memoLineClass(
  kind:
    | "header"
    | "date"
    | "title"
    | "meta"
    | "section"
    | "bullet"
    | "body"
    | "spacer",
) {
  switch (kind) {
    case "header":
      return "text-right font-display text-base font-bold";
    case "date":
      return "text-right font-mono text-[10px] text-foreground/60";
    case "title":
      return "mt-3 font-display text-sm font-bold";
    case "meta":
      return "font-mono text-[11px]";
    case "section":
      return "mt-2 font-display text-[12px] font-bold tracking-wider";
    case "bullet":
      return "text-[11px] pl-4 before:content-['•'] before:mr-2 before:text-accent before:font-bold";
    case "spacer":
      return "h-2";
    case "body":
    default:
      return "text-[11px] text-foreground/85";
  }
}

/* ──────────────── results extraction ──────────────── */

function extractResults(items: ActivityItem[]) {
  const grab = <T,>(toolName: string): T | null => {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (it.kind === "tool" && it.name === toolName && it.rawResult) {
        return it.rawResult as T;
      }
    }
    return null;
  };
  return {
    readiness: grab<ReadinessResult>("score_exit_readiness"),
    acquirers: grab<AcquirersResult>("search_potential_acquirers"),
    waterfall: grab<WaterfallResult>("compute_exit_waterfall"),
    policy: grab<PolicyResult>("retrieve_exit_policy"),
    teaser: grab<TeaserResult>("draft_exit_teaser"),
  };
}

/* Unused but kept to preserve interface shape — silences TS noUnusedLocals */
export type { ReadinessResult, AcquirersResult, WaterfallResult, PolicyResult, TeaserResult };
