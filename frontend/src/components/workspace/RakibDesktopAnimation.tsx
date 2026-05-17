/**
 * Faux-OS animation for Rakib's workspace.
 *
 * Watches the live activity stream and switches scenes based on which tool is
 * running. Each tool gets its own window with a scripted cursor path that
 * lands on the exact target cell / paragraph / button.
 *
 * Tool → window mapping:
 *   read_fec_export              → Excel grid (fec_societe_a.csv)
 *   compute_distress_score       → Distress dashboard (dial + components)
 *   compute_distress_from_fec    → Distress dashboard (dial + components)
 *   compare_to_business_plan     → Business plan xlsx (BP vs actuals)
 *   retrieve_oca_clauses         → PDF reader (pacte_oca.pdf)
 *   get_valuation_policy         → PDF reader (politique_valorisation.pdf)
 *   draft_advisory_letter        → Word doc (typing animation)
 *
 * Coordinate system: all positions are in pixels relative to the desktop area
 * (the container with the dotted grid). Cursor `(x, y)` is the *tip* of the
 * arrow, which is at the top-left of the cursor SVG; offsets are added to
 * land the tip on a cell's center, not its top-left corner.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileSpreadsheet,
  FileText,
  Folder,
  FileType2,
  Gauge,
} from "lucide-react";
import type { ActivityItem } from "./LiveActivity";

/* ──────────────── coordinate system ────────────────
 *
 * Cursor tip lives at (cursor.x, cursor.y) — pixels from the top-left of the
 * desktop area. Cursor SVG tip is at (3, 2), so we always set cursor to
 * (targetX - 3, targetY - 2) when we want the *tip* on (targetX, targetY).
 *
 * Helpers below convert "I want the cursor on cell E7" → exact pixel coords.
 */
const CURSOR_TIP_X = 3;
const CURSOR_TIP_Y = 2;
const tipTo = (x: number, y: number) => ({
  x: x - CURSOR_TIP_X,
  y: y - CURSOR_TIP_Y,
});

// Desktop icon centers. icon is 56px, plus 6px gap to label, label centered.
// We place icons in a grid: 5 across the top row, 5 in second row.
type IconId =
  | "fec"
  | "bp"
  | "oca"
  | "valuation"
  | "docs"
  | "notes"
  | "dashboard"
  | "outbox";

const ICON_POSITIONS: Record<IconId, { x: number; y: number; label: string }> = {
  fec: { x: 60, y: 36, label: "fec_societe_a.csv" },
  bp: { x: 160, y: 36, label: "business_plan.xlsx" },
  oca: { x: 260, y: 36, label: "pacte_oca.pdf" },
  valuation: { x: 360, y: 36, label: "politique_valorisation.pdf" },
  docs: { x: 460, y: 36, label: "Documents/" },
  notes: { x: 60, y: 140, label: "notes_q1.txt" },
  dashboard: { x: 160, y: 140, label: "Tableau_distress" },
  outbox: { x: 260, y: 140, label: "Outbox/" },
};

// icon hit-center (the place the cursor needs to land for a double-click)
const iconCenter = (id: IconId) => {
  const p = ICON_POSITIONS[id];
  // icon is rendered as a 56px square at (p.x, p.y); centre is +28 / +28
  return { x: p.x + 28, y: p.y + 28 };
};

/* ──────────────── scene state machine ──────────────── */

type Scene =
  | { kind: "idle" }
  | { kind: "fec" }
  | { kind: "distress" }
  | { kind: "bp" }
  | { kind: "pdf"; doc: "oca" | "valuation" }
  | { kind: "letter" };

function sceneForTool(toolName: string): Scene | null {
  switch (toolName) {
    case "read_fec_export":
      return { kind: "fec" };
    case "compute_distress_score":
    case "compute_distress_from_fec":
      return { kind: "distress" };
    case "compare_to_business_plan":
      return { kind: "bp" };
    case "retrieve_oca_clauses":
      return { kind: "pdf", doc: "oca" };
    case "get_valuation_policy":
      return { kind: "pdf", doc: "valuation" };
    case "draft_advisory_letter":
      return { kind: "letter" };
    default:
      return null;
  }
}

function iconForScene(scene: Scene): IconId | null {
  switch (scene.kind) {
    case "fec":
      return "fec";
    case "distress":
      return "dashboard";
    case "bp":
      return "bp";
    case "pdf":
      return scene.doc === "oca" ? "oca" : "valuation";
    case "letter":
      return "outbox";
    default:
      return null;
  }
}

/* ──────────────── public API ──────────────── */

export function RakibDesktopAnimation({
  items,
  companyName,
}: {
  items: ActivityItem[];
  companyName: string;
}) {
  // Track the *current* tool being shown. When a new tool fires, we
  // re-arm the cursor sequence.
  const [scene, setScene] = useState<Scene>({ kind: "idle" });
  const [cursor, setCursor] = useState({ x: 240, y: 220 });
  const [clickPing, setClickPing] = useState(0);
  const [iconHighlight, setIconHighlight] = useState<IconId | null>(null);
  const lastToolHandled = useRef<string | null>(null);

  // Pick the *latest* tool that has a scene mapping
  const currentTool = useMemo(() => {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (it.kind === "tool" && sceneForTool(it.name)) return it;
    }
    return null;
  }, [items]);

  // When a new tool becomes current, run the open-window sequence
  useEffect(() => {
    if (!currentTool || currentTool.id === lastToolHandled.current) return;
    lastToolHandled.current = currentTool.id;
    const nextScene = sceneForTool(currentTool.name);
    if (!nextScene) return;
    const targetIcon = iconForScene(nextScene);
    if (!targetIcon) return;
    const target = iconCenter(targetIcon);

    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

    // Step 1: move cursor to icon
    at(0, () => setCursor(tipTo(target.x, target.y)));
    at(700, () => setIconHighlight(targetIcon));
    // Step 2: click ripple ×2 (double-click)
    at(900, () => setClickPing((c) => c + 1));
    at(1100, () => setClickPing((c) => c + 1));
    // Step 3: switch scene (the window animates in around the icon)
    at(1300, () => setScene(nextScene));
    at(1500, () => setIconHighlight(null));

    return () => timers.forEach(clearTimeout);
  }, [currentTool]);

  // Real result extraction for each tool, used by the windows for live numbers
  const results = useMemo(() => extractResults(items), [items]);

  return (
    <div className="relative h-[520px] w-full overflow-hidden rounded-[1.75rem] border-2 border-foreground bg-foreground shadow-[0_6px_0_0_var(--color-foreground)]">
      {/* Faux menu bar */}
      <div className="flex items-center justify-between border-b border-background/10 bg-background/5 px-4 py-1.5">
        <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-wider text-background/60">
          <span className="font-bold text-background">Rakib</span>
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

      {/* Desktop area */}
      <div className="relative h-[calc(100%-26px)] w-full">
        <DesktopGrid />

        {/* Desktop icons (always present, the window covers them) */}
        {Object.entries(ICON_POSITIONS).map(([id, pos]) => (
          <DesktopIcon
            key={id}
            position={pos}
            icon={iconGlyph(id as IconId)}
            highlighted={iconHighlight === id}
          />
        ))}

        {/* Windows */}
        <AnimatePresence mode="wait">
          {scene.kind === "fec" && (
            <WindowShell key="fec" origin={iconCenter("fec")}>
              <FECWindow result={results.fec} cursor={cursor} setCursor={setCursor} setClickPing={setClickPing} />
            </WindowShell>
          )}
          {scene.kind === "distress" && (
            <WindowShell key="distress" origin={iconCenter("dashboard")}>
              <DistressWindow
                result={results.distress}
                cursor={cursor}
                setCursor={setCursor}
              />
            </WindowShell>
          )}
          {scene.kind === "bp" && (
            <WindowShell key="bp" origin={iconCenter("bp")}>
              <BPWindow result={results.bp} cursor={cursor} setCursor={setCursor} />
            </WindowShell>
          )}
          {scene.kind === "pdf" && (
            <WindowShell key={`pdf-${scene.doc}`} origin={iconCenter(scene.doc)}>
              <PDFWindow
                doc={scene.doc}
                result={scene.doc === "oca" ? results.oca : results.valuation}
                cursor={cursor}
                setCursor={setCursor}
              />
            </WindowShell>
          )}
          {scene.kind === "letter" && (
            <WindowShell key="letter" origin={iconCenter("outbox")}>
              <LetterWindow companyName={companyName} result={results.letter} />
            </WindowShell>
          )}
        </AnimatePresence>

        {/* Cursor (always on top) */}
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

/* ──────────────── desktop pieces ──────────────── */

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
  if (id === "fec" || id === "bp") return <FileSpreadsheet className="h-7 w-7" />;
  if (id === "oca" || id === "valuation") return <FileType2 className="h-7 w-7" />;
  if (id === "docs" || id === "outbox") return <Folder className="h-7 w-7" />;
  if (id === "dashboard") return <Gauge className="h-7 w-7" />;
  return <FileText className="h-7 w-7" />;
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

/* ──────────────── window shell ──────────────── */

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
      animate={{ opacity: 1, scale: 1, x: 24, y: 18 }}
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

/* ──────────────── FEC window ──────────────── */
// Window origin (left=24, top=18 after animation settles). All cursor
// targets below are measured from that origin.

type FECResult = {
  rows_parsed?: number;
  revenue_by_quarter?: Record<string, number>;
  revenue_q4_vs_q1_pct?: number | null;
  totals_tnd?: { revenue?: number; ebitda_proxy?: number };
};

const FEC_ROWS = [
  { compte: "411000", date: "2026-01-15", lib: "Client X · facture 2026-001", debit: 12450, credit: 0 },
  { compte: "512000", date: "2026-01-18", lib: "Encaissement client X", debit: 0, credit: 12450 },
  { compte: "607000", date: "2026-01-22", lib: "Achat matières premières", debit: 4820, credit: 0 },
  { compte: "701000", date: "2026-02-04", lib: "Vente produits finis Q1", debit: 0, credit: 38900 },
  { compte: "701000", date: "2026-05-12", lib: "Vente produits finis Q2", debit: 0, credit: 34200 },
  { compte: "701000", date: "2026-08-08", lib: "Vente produits finis Q3", debit: 0, credit: 29100 },
  { compte: "701000", date: "2026-11-21", lib: "Vente produits finis Q4", debit: 0, credit: 25700 },
  { compte: "641000", date: "2026-12-30", lib: "Salaires décembre", debit: 8200, credit: 0 },
];

// Window pixel layout — used to compute cursor targets inside the window.
// All values are *within* the window frame; we add the frame's left/top
// (24, 18) when commanding the cursor.
const FEC_LAYOUT = {
  windowX: 24,
  windowY: 18,
  width: 600,
  // grid starts after: title-bar (32px) + formula-bar (28px) + col header (24px)
  headerOffset: 32 + 28 + 24,
  rowHeight: 22,
  // column left edges within the grid (after the # column = 32px wide)
  colLeft: [32, 32 + 92, 32 + 92 + 84, 32 + 92 + 84 + 184, 32 + 92 + 84 + 184 + 70],
  colWidth: [92, 84, 184, 70, 70],
};

function fecCellCenter(rowIdx: number, colIdx: number) {
  const x =
    FEC_LAYOUT.windowX +
    FEC_LAYOUT.colLeft[colIdx] +
    FEC_LAYOUT.colWidth[colIdx] / 2;
  const y =
    FEC_LAYOUT.windowY +
    FEC_LAYOUT.headerOffset +
    rowIdx * FEC_LAYOUT.rowHeight +
    FEC_LAYOUT.rowHeight / 2;
  return { x, y };
}

function FECWindow({
  result,
  setCursor,
  setClickPing,
}: {
  result: FECResult | null;
  cursor: { x: number; y: number };
  setCursor: (p: { x: number; y: number }) => void;
  setClickPing: (fn: (n: number) => number) => void;
}) {
  const [highlightRevenueRows, setHighlightRevenueRows] = useState(false);
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number } | null>(null);
  const [annotated, setAnnotated] = useState(false);

  // Q4 revenue row = row index 6 (0-based), credit column = 4
  const Q4_ROW = 6;
  const CRED_COL = 4;

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

    // After window opens, slide cursor down to row 4 (Q1 revenue row) to "scan"
    at(400, () => {
      const c = fecCellCenter(3, 2);
      setCursor(tipTo(c.x, c.y));
    });
    at(900, () => setHighlightRevenueRows(true));
    // Then cursor sweeps to Q4 cell E7 (row 7 = index 6)
    at(1700, () => {
      const c = fecCellCenter(Q4_ROW, CRED_COL);
      setCursor(tipTo(c.x, c.y));
    });
    at(2200, () => setClickPing((n) => n + 1));
    at(2350, () => setSelectedCell({ row: Q4_ROW, col: CRED_COL }));
    at(3100, () => setAnnotated(true));

    return () => timers.forEach(clearTimeout);
  }, [setCursor, setClickPing]);

  const rows = result?.rows_parsed ?? 1024;
  const q4Vs1 = result?.revenue_q4_vs_q1_pct ?? -34;
  const formulaValue =
    selectedCell?.row === Q4_ROW && selectedCell?.col === CRED_COL
      ? FEC_ROWS[Q4_ROW].credit.toLocaleString("fr-FR")
      : "";

  return (
    <div className="w-[600px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar title="fec_societe_a.csv — Numbers" />

      {/* Formula bar (28px tall) */}
      <div className="flex items-center gap-2 border-b border-foreground/15 bg-card px-3 h-7">
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground/60">
          fx
        </span>
        <div className="flex-1 rounded border border-foreground/20 bg-background px-2 py-0.5 font-mono text-[11px] h-5 flex items-center">
          {formulaValue}
        </div>
      </div>

      {/* Grid */}
      <div className="bg-card font-mono text-[11px]">
        {/* Column headers (24px tall) */}
        <div className="flex border-b-2 border-foreground bg-muted/60 text-foreground/70 h-6 items-center">
          <div className="w-8 shrink-0 border-r border-foreground/15 px-1.5 text-center font-bold leading-6">
            #
          </div>
          {(["CompteNum", "Date", "Libellé", "Débit", "Crédit"] as const).map((h, i) => (
            <div
              key={i}
              className="border-r border-foreground/15 px-2 font-bold last:border-r-0 leading-6 truncate"
              style={{ width: FEC_LAYOUT.colWidth[i] }}
            >
              {String.fromCharCode(65 + i)} · {h}
            </div>
          ))}
        </div>

        {/* Rows (each 22px) */}
        <div>
          {FEC_ROWS.map((r, idx) => {
            const isRevenueRow = r.compte.startsWith("70");
            const rowHighlighted = highlightRevenueRows && isRevenueRow;
            const sel = selectedCell?.row === idx;
            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06 }}
                className={`flex border-b border-foreground/8 h-[22px] items-center transition-colors ${
                  rowHighlighted ? "bg-accent/30" : ""
                }`}
              >
                <div className="w-8 shrink-0 border-r border-foreground/10 px-1.5 text-center text-foreground/50">
                  {idx + 1}
                </div>
                <FECCell value={r.compte} highlighted={!!sel && selectedCell?.col === 0} width={FEC_LAYOUT.colWidth[0]} />
                <FECCell value={r.date} highlighted={!!sel && selectedCell?.col === 1} width={FEC_LAYOUT.colWidth[1]} />
                <FECCell value={r.lib} highlighted={!!sel && selectedCell?.col === 2} width={FEC_LAYOUT.colWidth[2]} truncate />
                <FECCell
                  value={r.debit ? r.debit.toLocaleString("fr-FR") : "—"}
                  highlighted={!!sel && selectedCell?.col === 3}
                  width={FEC_LAYOUT.colWidth[3]}
                  align="right"
                />
                <FECCell
                  value={r.credit ? r.credit.toLocaleString("fr-FR") : "—"}
                  highlighted={!!sel && selectedCell?.col === 4}
                  width={FEC_LAYOUT.colWidth[4]}
                  align="right"
                  bold={!!sel && selectedCell?.col === 4}
                />
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-between border-t-2 border-foreground bg-muted/60 px-3 py-1 font-mono text-[10px] text-foreground/60">
        <span>{rows.toLocaleString("fr-FR")} lignes au total · 5 colonnes</span>
        <span>
          {selectedCell ? `${String.fromCharCode(65 + selectedCell.col)}${selectedCell.row + 1}` : "—"} ·
          TND
        </span>
      </div>

      {/* Annotation callout near Q4 cell */}
      <AnimatePresence>
        {annotated && (
          <motion.div
            initial={{ opacity: 0, x: 8, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute z-30"
            style={{
              left: FEC_LAYOUT.colLeft[CRED_COL] + FEC_LAYOUT.colWidth[CRED_COL] + 40,
              top: FEC_LAYOUT.headerOffset + Q4_ROW * FEC_LAYOUT.rowHeight - 14,
            }}
          >
            <div className="w-48 rounded-2xl border-2 border-foreground bg-accent px-3 py-2 text-foreground shadow-[0_4px_0_0_var(--color-foreground)]">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider">Détection</div>
              <div className="mt-0.5 text-xs font-semibold leading-tight">
                Effondrement Q4 vs Q1
              </div>
              <div className="mt-1 font-mono text-[11px] font-bold tabular-nums">{q4Vs1}%</div>
            </div>
            {/* Arrow back to the cell */}
            <svg
              className="absolute -left-10 top-3"
              width="44"
              height="20"
              viewBox="0 0 44 20"
            >
              <path
                d="M 42 2 Q 20 14 6 12"
                stroke="var(--color-foreground)"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
              />
              <path
                d="M 6 12 L 12 8 M 6 12 L 12 16"
                stroke="var(--color-foreground)"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
              />
            </svg>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function FECCell({
  value,
  highlighted,
  width,
  align = "left",
  bold,
  truncate,
}: {
  value: string;
  highlighted: boolean;
  width: number;
  align?: "left" | "right";
  bold?: boolean;
  truncate?: boolean;
}) {
  return (
    <div
      className={`relative shrink-0 border-r border-foreground/10 px-2 last:border-r-0 ${
        align === "right" ? "text-right tabular-nums" : ""
      } ${bold ? "font-bold" : ""} ${truncate ? "truncate" : ""}`}
      style={{ width }}
    >
      {highlighted && (
        <motion.span
          aria-hidden
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0.7, 1] }}
          transition={{ duration: 0.6, times: [0, 0.3, 0.6, 1] }}
          className="absolute inset-0 border-2 border-foreground bg-accent/70"
        />
      )}
      <span className="relative">{value}</span>
    </div>
  );
}

/* ──────────────── Distress dashboard window ──────────────── */

type DistressResult = {
  distress_score?: number;
  components?: {
    analyst_rating?: string;
    rating_weight?: number;
    revenue_delta_pct?: number | null;
    ebitda_delta_pct?: number | null;
    last_net_income?: number;
  };
  interpretation?: string;
};

function DistressWindow({
  result,
  setCursor,
}: {
  result: DistressResult | null;
  cursor: { x: number; y: number };
  setCursor: (p: { x: number; y: number }) => void;
}) {
  const [sweep, setSweep] = useState(0); // 0 → score over time
  const [shownComponents, setShownComponents] = useState(0);

  const finalScore = result?.distress_score ?? 0.68;
  const interpretation = result?.interpretation ?? "ÉLEVÉE — advisory letter recommended";
  const components = result?.components ?? {
    analyst_rating: "Préoccupante",
    rating_weight: 0.55,
    revenue_delta_pct: -18.4,
    ebitda_delta_pct: -22.1,
    last_net_income: -12400,
  };

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

    // Cursor moves to the dial center first
    at(300, () => setCursor(tipTo(24 + 180, 18 + 32 + 130))); // dial center
    // Then sweep
    at(700, () => setSweep(finalScore));
    // Reveal components left-to-right
    at(1500, () => setShownComponents(1));
    at(1900, () => setShownComponents(2));
    at(2300, () => setShownComponents(3));
    at(2700, () => setShownComponents(4));
    // Cursor moves to highlight the interpretation pill
    at(3300, () => setCursor(tipTo(24 + 360, 18 + 32 + 295)));

    return () => timers.forEach(clearTimeout);
  }, [setCursor, finalScore]);

  return (
    <div className="w-[640px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar title="Tableau de bord distress — Rakib" />

      <div className="px-6 py-5">
        <div className="grid grid-cols-[200px_1fr] gap-6">
          {/* Dial */}
          <DistressDial score={sweep} target={finalScore} />

          {/* Components */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
              Composantes du score
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <ComponentCell
                label="Notation analyste"
                value={components.analyst_rating || "—"}
                shown={shownComponents >= 1}
              />
              <ComponentCell
                label="Poids notation"
                value={
                  components.rating_weight != null
                    ? components.rating_weight.toFixed(2)
                    : "—"
                }
                shown={shownComponents >= 2}
              />
              <ComponentCell
                label="Δ revenu"
                value={
                  components.revenue_delta_pct != null
                    ? `${components.revenue_delta_pct}%`
                    : "—"
                }
                shown={shownComponents >= 3}
                negative={(components.revenue_delta_pct ?? 0) < 0}
              />
              <ComponentCell
                label="Δ EBITDA"
                value={
                  components.ebitda_delta_pct != null
                    ? `${components.ebitda_delta_pct}%`
                    : "—"
                }
                shown={shownComponents >= 4}
                negative={(components.ebitda_delta_pct ?? 0) < 0}
              />
            </div>
          </div>
        </div>

        {/* Interpretation pill */}
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: shownComponents >= 4 ? 1 : 0, y: shownComponents >= 4 ? 0 : 6 }}
          transition={{ duration: 0.3 }}
          className="mt-5 inline-flex items-center gap-2 rounded-full border-2 border-foreground bg-accent px-4 py-1.5 text-sm font-semibold text-foreground"
        >
          <Gauge className="h-4 w-4" /> {interpretation}
        </motion.div>
      </div>
    </div>
  );
}

function DistressDial({ score, target }: { score: number; target: number }) {
  // SVG arc from 0 (left) to 1 (right), -180° to 0°. Radius 80, centre (100, 100).
  const r = 75;
  const cx = 100;
  const cy = 110;
  const angle = -Math.PI + Math.PI * score;
  const targetAngle = -Math.PI + Math.PI * target;
  const pointerX = cx + r * 0.85 * Math.cos(angle);
  const pointerY = cy + r * 0.85 * Math.sin(angle);

  const arcEnd = {
    x: cx + r * Math.cos(targetAngle),
    y: cy + r * Math.sin(targetAngle),
  };
  const largeArc = target > 0.5 ? 1 : 0;

  const tone =
    target >= 0.7
      ? "var(--color-destructive)"
      : target >= 0.5
        ? "var(--color-foreground)"
        : "var(--color-accent)";

  return (
    <div className="relative flex flex-col items-center justify-center">
      <svg width="200" height="140" viewBox="0 0 200 140">
        {/* Track */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          stroke="var(--color-muted)"
          strokeWidth="14"
          fill="none"
          strokeLinecap="round"
        />
        {/* Filled */}
        <motion.path
          initial={{ pathLength: 0 }}
          animate={{ pathLength: score / target || 0 }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 ${largeArc} 1 ${arcEnd.x} ${arcEnd.y}`}
          stroke={tone}
          strokeWidth="14"
          fill="none"
          strokeLinecap="round"
        />
        {/* Centre cap */}
        <circle cx={cx} cy={cy} r="6" fill="var(--color-foreground)" />
        {/* Pointer */}
        <motion.line
          x1={cx}
          y1={cy}
          animate={{ x2: pointerX, y2: pointerY }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          stroke="var(--color-foreground)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <div className="-mt-3 text-center">
        <div className="font-display text-3xl font-semibold tabular-nums">
          {score.toFixed(2)}
        </div>
        <div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-foreground/60">
          score de détresse
        </div>
      </div>
    </div>
  );
}

function ComponentCell({
  label,
  value,
  shown,
  negative,
}: {
  label: string;
  value: string;
  shown: boolean;
  negative?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: shown ? 1 : 0, y: shown ? 0 : 6 }}
      transition={{ duration: 0.25 }}
      className="rounded-2xl border-2 border-foreground bg-background p-3"
    >
      <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-foreground/60">
        {label}
      </div>
      <div
        className={`mt-0.5 font-display text-base font-semibold tabular-nums ${
          negative ? "text-destructive" : ""
        }`}
      >
        {value}
      </div>
    </motion.div>
  );
}

/* ──────────────── Business plan window ──────────────── */

type BPResult = {
  growth_rates?: Record<string, number>;
  summary?: string;
};

const BP_ROWS = [
  { label: "Chiffre d'affaires", planned: 145000, actual: 127900, deltaPct: -11.8 },
  { label: "EBITDA", planned: 28000, actual: 18420, deltaPct: -34.2 },
  { label: "Résultat net", planned: 8500, actual: -12400, deltaPct: -245.9 },
  { label: "Marge EBITDA %", planned: 19.3, actual: 14.4, deltaPct: -25.4 },
];

const BP_LAYOUT = {
  windowX: 24,
  windowY: 18,
  headerOffset: 32 + 24, // title bar + col headers
  rowHeight: 30,
  // columns: KPI label / planifié / réel / écart
  colLeft: [0, 200, 320, 440],
  colWidth: [200, 120, 120, 120],
};

function bpCellCenter(rowIdx: number, colIdx: number) {
  return {
    x: BP_LAYOUT.windowX + BP_LAYOUT.colLeft[colIdx] + BP_LAYOUT.colWidth[colIdx] / 2,
    y: BP_LAYOUT.windowY + BP_LAYOUT.headerOffset + rowIdx * BP_LAYOUT.rowHeight + BP_LAYOUT.rowHeight / 2,
  };
}

function BPWindow({
  result,
  setCursor,
}: {
  result: BPResult | null;
  cursor: { x: number; y: number };
  setCursor: (p: { x: number; y: number }) => void;
}) {
  const [highlightRow, setHighlightRow] = useState<number | null>(null);

  // EBITDA gap is the most dramatic — point at row 1, col 3 (écart)
  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

    at(400, () => {
      const c = bpCellCenter(0, 2);
      setCursor(tipTo(c.x, c.y));
    });
    at(900, () => setHighlightRow(0));
    at(1700, () => {
      const c = bpCellCenter(1, 3);
      setCursor(tipTo(c.x, c.y));
    });
    at(2200, () => setHighlightRow(1));
    at(3000, () => {
      const c = bpCellCenter(2, 3);
      setCursor(tipTo(c.x, c.y));
    });
    at(3500, () => setHighlightRow(2));

    return () => timers.forEach(clearTimeout);
  }, [setCursor]);

  const summary = result?.summary ?? "Negative deviation vs business plan on revenue and EBITDA";

  return (
    <div className="w-[600px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar title="business_plan.xlsx — Numbers" />

      <div className="flex h-6 items-center border-b-2 border-foreground bg-muted/60 font-mono text-[11px] font-bold text-foreground/70">
        <div className="px-2 leading-6" style={{ width: BP_LAYOUT.colWidth[0] }}>
          A · KPI
        </div>
        <div className="border-l border-foreground/15 px-2 leading-6" style={{ width: BP_LAYOUT.colWidth[1] }}>
          B · Planifié
        </div>
        <div className="border-l border-foreground/15 px-2 leading-6" style={{ width: BP_LAYOUT.colWidth[2] }}>
          C · Réel 2026
        </div>
        <div className="border-l border-foreground/15 px-2 leading-6" style={{ width: BP_LAYOUT.colWidth[3] }}>
          D · Écart
        </div>
      </div>

      <div>
        {BP_ROWS.map((r, i) => {
          const sel = highlightRow === i;
          return (
            <div
              key={i}
              className={`flex h-[30px] items-center border-b border-foreground/8 font-mono text-[12px] transition-colors ${
                sel ? "bg-accent/25" : ""
              }`}
            >
              <div className="px-2 font-semibold" style={{ width: BP_LAYOUT.colWidth[0] }}>
                {r.label}
              </div>
              <div className="border-l border-foreground/10 px-2 text-right tabular-nums" style={{ width: BP_LAYOUT.colWidth[1] }}>
                {r.planned.toLocaleString("fr-FR")}
              </div>
              <div className="border-l border-foreground/10 px-2 text-right tabular-nums" style={{ width: BP_LAYOUT.colWidth[2] }}>
                {r.actual.toLocaleString("fr-FR")}
              </div>
              <div
                className={`border-l border-foreground/10 px-2 text-right tabular-nums font-semibold ${
                  r.deltaPct < 0 ? "text-destructive" : ""
                }`}
                style={{ width: BP_LAYOUT.colWidth[3] }}
              >
                {r.deltaPct}%
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t-2 border-foreground bg-muted/40 px-4 py-3">
        <div className="inline-flex items-center gap-2 rounded-full border-2 border-destructive bg-destructive px-3 py-1 text-[11px] font-bold text-destructive-foreground">
          Déviation négative
        </div>
        <p className="mt-2 text-xs text-foreground/80">{summary}</p>
      </div>
    </div>
  );
}

/* ──────────────── PDF reader window ──────────────── */

type PDFResult = {
  matches?: Array<{ source?: string; relevance?: number; excerpt?: string }>;
};

const PDF_CONTENT = {
  oca: {
    title: "pacte_oca.pdf",
    sections: [
      "Article 8 — Obligations d'information périodique",
      "8.1 La société s'engage à communiquer trimestriellement les états financiers et indicateurs de performance.",
      "8.2 En cas de dégradation de la situation financière, une réunion extraordinaire du conseil sera convoquée.",
      "Article 11 — Clauses de conversion et anti-dilution",
      "11.4 En cas de financement ultérieur à une valorisation inférieure à la dernière, le taux de conversion sera ajusté selon la formule full-ratchet décrite en annexe.",
      "Article 14 — Covenants financiers",
      "14.1 Le ratio dette nette / EBITDA ne pourra excéder 3,0x sur deux trimestres consécutifs.",
    ],
    highlightIndex: 4,
  },
  valuation: {
    title: "politique_valorisation.pdf",
    sections: [
      "Section 3 — Méthodologie de valorisation",
      "3.1 La juste valeur des participations est déterminée selon les normes IFRS 9 et IFRS 13.",
      "3.2 Pour les sociétés non cotées, la méthode des comparables sectoriels (multiples EV/EBITDA) est privilégiée.",
      "Section 5 — Politique de dépréciation",
      "5.4 Une dépréciation est constatée dès qu'un indicateur de perte de valeur est identifié : EBITDA négatif sur deux trimestres, perte de marchés majeurs, ou litige significatif.",
      "Section 7 — Fréquence de révision",
      "7.1 Les valorisations sont revues trimestriellement et formellement validées par le comité de valorisation.",
    ],
    highlightIndex: 4,
  },
};

const PDF_LAYOUT = {
  windowX: 24,
  windowY: 18,
  titleBar: 32,
  toolbar: 28,
  paragraphHeight: 36,
  paragraphTopPad: 14,
};

function pdfParaCenter(idx: number) {
  return {
    x: PDF_LAYOUT.windowX + 300,
    y:
      PDF_LAYOUT.windowY +
      PDF_LAYOUT.titleBar +
      PDF_LAYOUT.toolbar +
      PDF_LAYOUT.paragraphTopPad +
      idx * PDF_LAYOUT.paragraphHeight +
      PDF_LAYOUT.paragraphHeight / 2,
  };
}

function PDFWindow({
  doc,
  setCursor,
}: {
  doc: "oca" | "valuation";
  result: PDFResult | null;
  cursor: { x: number; y: number };
  setCursor: (p: { x: number; y: number }) => void;
}) {
  const content = PDF_CONTENT[doc];
  const [highlightedPara, setHighlightedPara] = useState<number | null>(null);

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

    // Cursor scrolls down progressively
    content.sections.forEach((_, idx) => {
      at(400 + idx * 250, () => {
        const c = pdfParaCenter(idx);
        setCursor(tipTo(c.x, c.y));
      });
    });
    // Then settle on the highlighted paragraph
    at(400 + content.sections.length * 250 + 200, () => {
      const c = pdfParaCenter(content.highlightIndex);
      setCursor(tipTo(c.x, c.y));
      setHighlightedPara(content.highlightIndex);
    });

    return () => timers.forEach(clearTimeout);
  }, [doc, setCursor, content.sections, content.highlightIndex]);

  return (
    <div className="w-[580px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar title={`${content.title} — Preview`} />

      {/* Toolbar */}
      <div className="flex h-7 items-center gap-2 border-b border-foreground/15 bg-muted px-3 font-mono text-[10px] text-foreground/60">
        <span className="font-bold">Page 4 / 12</span>
        <span>·</span>
        <span>Zoom 100%</span>
        <span className="ml-auto rounded border border-foreground/20 bg-card px-2 py-0.5">
          Rechercher…
        </span>
      </div>

      {/* Page */}
      <div className="bg-card p-5">
        <div className="space-y-1">
          {content.sections.map((line, idx) => {
            const isSection = line.startsWith("Article") || line.startsWith("Section");
            const highlighted = highlightedPara === idx;
            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06 }}
                className={`relative rounded px-2 py-2 ${
                  isSection ? "mt-2 font-display font-semibold text-foreground" : "text-foreground/80"
                }`}
                style={{ height: PDF_LAYOUT.paragraphHeight }}
              >
                {highlighted && (
                  <motion.span
                    aria-hidden
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="absolute inset-0 rounded-md border-2 border-foreground bg-accent/55"
                  />
                )}
                <span className="relative text-[12px] leading-snug">{line}</span>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ──────────────── Letter (Word doc) window ──────────────── */

type LetterResult = {
  filename?: string;
  distress_score?: number;
};

function LetterWindow({
  companyName,
  result,
}: {
  companyName: string;
  result: LetterResult | null;
}) {
  // Reveal the letter line by line
  const lines = useMemo(
    () => [
      { kind: "header" as const, text: "ZITOUNA CAPITAL" },
      { kind: "date" as const, text: `Tunis · ${new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}` },
      { kind: "title" as const, text: "LETTRE D'AVIS — ANALYSE DE PORTEFEUILLE" },
      { kind: "meta" as const, text: `Objet : Suivi trimestriel — ${companyName}` },
      {
        kind: "meta" as const,
        text: `Référence : WAKIL-RAKIB-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-RUN`,
      },
      {
        kind: "score" as const,
        text: `Score de détresse composite : ${(result?.distress_score ?? 0.68).toFixed(2)} / 1.00`,
      },
      { kind: "body" as const, text: "Chers membres du Conseil d'Administration," },
      {
        kind: "body" as const,
        text: `Suite à l'analyse trimestrielle automatisée des données du portefeuille pour ${companyName}, Rakib a identifié les éléments suivants nécessitant votre attention.`,
      },
      { kind: "section" as const, text: "CONSTATS" },
      { kind: "bullet" as const, text: "Effondrement du chiffre d'affaires Q4 vs Q1 (-34%)" },
      { kind: "bullet" as const, text: "Marge EBITDA en deçà du business plan (-25%)" },
      { kind: "bullet" as const, text: "Trésorerie en repli sur le dernier trimestre" },
      { kind: "section" as const, text: "RECOMMANDATIONS" },
      { kind: "numbered" as const, text: "Convoquer une réunion de suivi sous 15 jours (cf. OCA art. 8.2)" },
      { kind: "numbered" as const, text: "Demander un plan de redressement à 90 jours" },
    ],
    [companyName, result],
  );

  const [shown, setShown] = useState(0);
  useEffect(() => {
    const timers: number[] = [];
    lines.forEach((_, i) => {
      timers.push(window.setTimeout(() => setShown(i + 1), 250 + i * 220));
    });
    return () => timers.forEach(clearTimeout);
  }, [lines]);

  return (
    <div className="w-[560px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar
        title={`${result?.filename ?? "advisory_letter.docx"} — Pages`}
      />

      {/* Toolbar */}
      <div className="flex h-7 items-center gap-2 border-b border-foreground/15 bg-muted px-3 font-mono text-[10px] text-foreground/60">
        <span className="font-bold">Rédaction…</span>
        <span className="ml-auto">A4 · 100%</span>
      </div>

      {/* Page */}
      <div className="bg-card px-8 py-6 max-h-[400px] overflow-hidden">
        <div className="space-y-1.5">
          {lines.slice(0, shown).map((l, i) => {
            const isLast = i === shown - 1;
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15 }}
                className={lineClass(l.kind)}
              >
                {l.text}
                {isLast && <span className="ml-0.5 inline-block w-1 h-3 align-middle bg-foreground animate-pulse" />}
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function lineClass(kind: "header" | "date" | "title" | "meta" | "score" | "body" | "section" | "bullet" | "numbered") {
  switch (kind) {
    case "header":
      return "text-right font-display text-base font-bold";
    case "date":
      return "text-right font-mono text-[10px] text-foreground/60";
    case "title":
      return "mt-3 font-display text-sm font-bold";
    case "meta":
      return "font-mono text-[11px]";
    case "score":
      return "mt-1 text-[12px] font-semibold";
    case "section":
      return "mt-2 font-display text-[12px] font-bold tracking-wider";
    case "bullet":
      return "text-[11px] pl-4 before:content-['•'] before:mr-2 before:text-accent before:font-bold";
    case "numbered":
      return "text-[11px] pl-4 font-medium";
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
    fec: grab<FECResult>("read_fec_export"),
    distress:
      grab<DistressResult>("compute_distress_score") ??
      grab<DistressResult>("compute_distress_from_fec"),
    bp: grab<BPResult>("compare_to_business_plan"),
    oca: grab<PDFResult>("retrieve_oca_clauses"),
    valuation: grab<PDFResult>("get_valuation_policy"),
    letter: grab<LetterResult>("draft_advisory_letter"),
  };
}
