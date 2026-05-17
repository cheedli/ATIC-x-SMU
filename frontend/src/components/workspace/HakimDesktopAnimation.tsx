/**
 * Faux-OS animation for Hakim's workspace.
 *
 * Tool → window mapping:
 *   build_ubo_graph              → UBO graph builder (node-link, with screening overlays)
 *   parse_apii_declaration       → APII PDF reader (highlights régime / taux PE / délais)
 *   extract_shareholders         → Cap-table sheet
 *   screen_name_against_lists    → Sanctions screening console (terminal feel)
 *   retrieve_cmf_clauses         → CMF circulaire PDF reader
 *   draft_ctaf_sar               → CTAF SAR Word doc (typed line-by-line)
 *
 * Cursor accuracy: the same "tipTo(x, y)" pattern as Rakib's animation,
 * with deterministic per-window layout objects so each cell/paragraph
 * lands the cursor tip on its centre, not its corner.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileType2,
  Folder,
  Network,
  ShieldCheck,
  Terminal,
  Users,
  FileText,
} from "lucide-react";
import type { ActivityItem } from "./LiveActivity";

/* ──────────────── cursor helpers ──────────────── */

const CURSOR_TIP_X = 3;
const CURSOR_TIP_Y = 2;
const tipTo = (x: number, y: number) => ({
  x: x - CURSOR_TIP_X,
  y: y - CURSOR_TIP_Y,
});

// Window chrome — same values used by every layout below.
// `WindowShell` animates the window into (24, 18). The TitleBar has
// `py-2 + border-b-2 + ~14px content = 30px`. Toolbar rows are `h-7 = 28px`.
const WINDOW_X = 24;
const WINDOW_Y = 18;
const TITLE_BAR = 30;
const TOOLBAR = 28;

/* ──────────────── desktop icon layout ──────────────── */

type IconId =
  | "ubo"
  | "apii"
  | "cmf"
  | "cap"
  | "screening"
  | "sar"
  | "kyc";

const ICON_POSITIONS: Record<IconId, { x: number; y: number; label: string }> = {
  ubo:       { x: 60,  y: 36,  label: "ubo_graph.app" },
  apii:      { x: 160, y: 36,  label: "DECLARATION_APII.pdf" },
  cmf:       { x: 260, y: 36,  label: "circulaire_CMF.pdf" },
  cap:       { x: 360, y: 36,  label: "registre_actions.xlsx" },
  screening: { x: 460, y: 36,  label: "screening.term" },
  kyc:       { x: 60,  y: 140, label: "kyc_cases/" },
  sar:       { x: 160, y: 140, label: "sar_template.docx" },
};

const iconCenter = (id: IconId) => {
  const p = ICON_POSITIONS[id];
  return { x: p.x + 28, y: p.y + 28 };
};

/* ──────────────── scene routing ──────────────── */

type Scene =
  | { kind: "idle" }
  | { kind: "ubo" }
  | { kind: "apii" }
  | { kind: "cap" }
  | { kind: "screening" }
  | { kind: "cmf" }
  | { kind: "sar" };

function sceneForTool(toolName: string): Scene | null {
  switch (toolName) {
    case "build_ubo_graph":
      return { kind: "ubo" };
    case "parse_apii_declaration":
      return { kind: "apii" };
    case "extract_shareholders":
      return { kind: "cap" };
    case "screen_name_against_lists":
      return { kind: "screening" };
    case "retrieve_cmf_clauses":
      return { kind: "cmf" };
    case "draft_ctaf_sar":
      return { kind: "sar" };
    default:
      return null;
  }
}

function iconForScene(scene: Scene): IconId | null {
  switch (scene.kind) {
    case "ubo":
      return "ubo";
    case "apii":
      return "apii";
    case "cap":
      return "cap";
    case "screening":
      return "screening";
    case "cmf":
      return "cmf";
    case "sar":
      return "sar";
    default:
      return null;
  }
}

/* ──────────────── public component ──────────────── */

export function HakimDesktopAnimation({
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
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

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
          <span className="font-bold text-background">Hakim</span>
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
          {scene.kind === "ubo" && (
            <WindowShell key="ubo" origin={iconCenter("ubo")}>
              <UBOGraphWindow
                companyName={companyName}
                result={results.ubo}
                setCursor={setCursor}
                setClickPing={setClickPing}
              />
            </WindowShell>
          )}
          {scene.kind === "apii" && (
            <WindowShell key="apii" origin={iconCenter("apii")}>
              <APIIWindow result={results.apii} setCursor={setCursor} />
            </WindowShell>
          )}
          {scene.kind === "cap" && (
            <WindowShell key="cap" origin={iconCenter("cap")}>
              <CapTableWindow
                result={results.shareholders}
                setCursor={setCursor}
              />
            </WindowShell>
          )}
          {scene.kind === "screening" && (
            <WindowShell key="screening" origin={iconCenter("screening")}>
              <ScreeningConsole
                result={results.screening}
                setCursor={setCursor}
              />
            </WindowShell>
          )}
          {scene.kind === "cmf" && (
            <WindowShell key="cmf" origin={iconCenter("cmf")}>
              <CMFWindow setCursor={setCursor} />
            </WindowShell>
          )}
          {scene.kind === "sar" && (
            <WindowShell key="sar" origin={iconCenter("sar")}>
              <SARLetterWindow
                companyName={companyName}
                result={results.sar}
              />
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
  if (id === "ubo") return <Network className="h-7 w-7" />;
  if (id === "screening") return <Terminal className="h-7 w-7" />;
  if (id === "apii" || id === "cmf") return <FileType2 className="h-7 w-7" />;
  if (id === "sar") return <FileText className="h-7 w-7" />;
  if (id === "cap") return <Users className="h-7 w-7" />;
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
      animate={{ opacity: 1, scale: 1, x: 24, y: 18 }}
      exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.18 } }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="absolute left-0 top-0 z-20"
    >
      {children}
    </motion.div>
  );
}

function TitleBar({ title, dark = false }: { title: string; dark?: boolean }) {
  return (
    <div
      className={`flex items-center gap-3 border-b-2 border-foreground px-3 py-2 ${
        dark ? "bg-foreground text-background" : "bg-muted"
      }`}
    >
      <div className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-full bg-destructive" />
        <span className="h-3 w-3 rounded-full bg-[#E2C275]" />
        <span className="h-3 w-3 rounded-full bg-accent" />
      </div>
      <div className="flex-1 text-center font-mono text-[11px] font-semibold">
        {title}
      </div>
      <div className="w-12" />
    </div>
  );
}

/* ──────────────── UBO graph builder ──────────────── */

type UBOResult = {
  company?: string;
  ubos?: Array<{
    name: string;
    type?: string;
    ownership_pct?: number;
    layer?: number;
    screening?: { hits?: Array<{ list?: string; matched_name?: string; reason?: string }> };
  }>;
  holdings_chain?: Array<{ name: string; parent?: string; jurisdiction?: string }>;
  composite_risk?: number;
};

// Graph nodes laid out manually — we fix positions so the cursor can land precisely.
type GraphNode = {
  id: string;
  label: string;
  sub: string;
  x: number;
  y: number;
  layer: 0 | 1 | 2;
  hit?: boolean;
  offshore?: boolean;
};

// UBO graph canvas: rendered at a fixed pixel size so viewBox units == pixels.
// Container is 460 × 360 with no inner padding; SVG fills it.
const UBO_LAYOUT = {
  canvasWidth: 460,
  canvasHeight: 360,
  innerTopPad: 0,
};

// Node positions in viewBox/pixel units (they're the same after this fix).
// Layer 1 columns fit inside 460px canvas with 75px node halfwidth (= rect 150).
// 4 nodes centred at 85 / 200 / 285 / 380 each leave at least 5px to neighbours.
const UBO_NODE_POSITIONS = {
  target: { x: 230, y: 50 },
  layer1Xs: [85, 200, 285, 380],
  layer1Y: 175,
  layer2Y: 290,
};

function UBOGraphWindow({
  companyName,
  result,
  setCursor,
  setClickPing,
}: {
  companyName: string;
  result: UBOResult | null;
  setCursor: (p: { x: number; y: number }) => void;
  setClickPing: (fn: (n: number) => number) => void;
}) {
  // Build a deterministic layout from the result (or stubs if not yet arrived)
  const nodes = useMemo<GraphNode[]>(() => {
    const ubos = result?.ubos ?? [
      { name: "Promoteur Principal", ownership_pct: 51, layer: 1 },
      { name: "Zitouna Capital (FCPR ALPHA)", ownership_pct: 27, layer: 1 },
      { name: "Co-investor Holding Lux SARL", ownership_pct: 15, layer: 1, type: "legal" },
      { name: "Founder Family Members", ownership_pct: 7, layer: 1 },
    ];
    const holdings = result?.holdings_chain ?? [
      { name: "Co-investor Holding Lux SARL", parent: "Atlas Investments Trust (CH)", jurisdiction: "Luxembourg" },
    ];

    const list: GraphNode[] = [];
    // Layer 0 — target
    list.push({
      id: "target",
      label: companyName,
      sub: "Cible",
      x: UBO_NODE_POSITIONS.target.x,
      y: UBO_NODE_POSITIONS.target.y,
      layer: 0,
    });
    // Layer 1 — direct shareholders, evenly spaced
    const layer1 = ubos.slice(0, 4);
    layer1.forEach((u, i) => {
      const hit = !!u.screening?.hits && u.screening.hits.length > 0;
      list.push({
        id: `s${i}`,
        label: u.name,
        sub: `${u.ownership_pct}%`,
        x: UBO_NODE_POSITIONS.layer1Xs[i] ?? 60 + i * 110,
        y: UBO_NODE_POSITIONS.layer1Y,
        layer: 1,
        hit,
        offshore: /Lux|Trust|Cayman|BVI|Suisse|CH/.test(u.name),
      });
    });
    // Layer 2 — parent of holdings
    holdings.forEach((h, i) => {
      if (!h.parent) return;
      // find the layer-1 node that matches by name
      const parentNode = list.find((n) => n.label === h.name);
      if (!parentNode) return;
      list.push({
        id: `h${i}`,
        label: h.parent,
        sub: h.jurisdiction || "",
        x: parentNode.x,
        y: UBO_NODE_POSITIONS.layer2Y,
        layer: 2,
        offshore: true,
      });
    });
    return list;
  }, [result, companyName]);

  // Reveal layer by layer
  const [revealed, setRevealed] = useState(0); // 0=none, 1=target, 2=layer1, 3=layer2
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [screeningLogShown, setScreeningLogShown] = useState(0);

  // Pick a "risky" node to land the cursor on — first node with hit, else first offshore
  const riskyNode =
    nodes.find((n) => n.hit) ||
    nodes.find((n) => n.offshore && n.layer >= 1);

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

    at(300, () => setRevealed(1)); // target appears
    at(900, () => setRevealed(2)); // layer 1 lines + nodes
    at(1700, () => setRevealed(3)); // layer 2

    // Cursor sweeps through layer-1 nodes. Coordinate system: WindowShell
    // animates content to (WINDOW_X, WINDOW_Y); add TITLE_BAR for the title row;
    // node x/y are already in pixel units thanks to the 1:1 viewBox.
    const nodeAbs = (n: GraphNode) => ({
      x: WINDOW_X + n.x,
      y: WINDOW_Y + TITLE_BAR + n.y,
    });

    nodes
      .filter((n) => n.layer === 1)
      .forEach((n, i) => {
        at(2200 + i * 350, () => {
          const a = nodeAbs(n);
          setCursor(tipTo(a.x, a.y));
          setHighlightId(n.id);
          setScreeningLogShown((c) => c + 1);
        });
      });

    // Land on risky node
    if (riskyNode) {
      at(2200 + nodes.filter((n) => n.layer === 1).length * 350 + 300, () => {
        const a = nodeAbs(riskyNode);
        setCursor(tipTo(a.x, a.y));
        setClickPing((c) => c + 1);
        setHighlightId(riskyNode.id);
      });
    }

    return () => timers.forEach(clearTimeout);
  }, [nodes, riskyNode, setCursor, setClickPing]);

  const compositeRisk = result?.composite_risk ?? 0.6;

  return (
    <div className="w-[640px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar title="ubo_graph.app — Hakim" />

      <div className="grid grid-cols-[460px_180px]">
        {/* Graph canvas — width matches viewBox so cursor math is 1:1 */}
        <div className="relative bg-card" style={{ height: UBO_LAYOUT.canvasHeight, width: UBO_LAYOUT.canvasWidth }}>
          <svg viewBox={`0 0 ${UBO_LAYOUT.canvasWidth} ${UBO_LAYOUT.canvasHeight}`} className="absolute inset-0 w-full h-full">
            {/* edges */}
            {nodes
              .filter((n) => n.layer >= 1)
              .map((n) => {
                const parent =
                  n.layer === 1
                    ? nodes.find((x) => x.id === "target")
                    : nodes.find(
                        (x) =>
                          x.layer === 1 &&
                          // parent of layer-2 is layer-1 with same x by construction
                          Math.abs(x.x - n.x) < 1,
                      );
                if (!parent) return null;
                const visible =
                  (n.layer === 1 && revealed >= 2) ||
                  (n.layer === 2 && revealed >= 3);
                return (
                  <motion.line
                    key={`e-${n.id}`}
                    x1={parent.x}
                    y1={parent.y + 14}
                    x2={n.x}
                    y2={n.y - 14}
                    stroke="var(--color-foreground)"
                    strokeWidth={1.5}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: visible ? 0.5 : 0 }}
                    transition={{ duration: 0.4 }}
                  />
                );
              })}
            {/* nodes */}
            {nodes.map((n) => {
              const visible =
                (n.layer === 0 && revealed >= 1) ||
                (n.layer === 1 && revealed >= 2) ||
                (n.layer === 2 && revealed >= 3);
              const isHighlighted = highlightId === n.id;
              const stroke = n.hit
                ? "var(--color-destructive)"
                : n.layer === 0
                  ? "var(--color-foreground)"
                  : "var(--color-foreground)";
              const fill = n.hit
                ? "var(--color-destructive)"
                : n.layer === 0
                  ? "var(--color-accent)"
                  : "var(--color-background)";
              const textColor = n.hit
                ? "var(--color-destructive-foreground)"
                : "var(--color-foreground)";
              return (
                <motion.g
                  key={n.id}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{
                    opacity: visible ? 1 : 0,
                    scale: visible ? (isHighlighted ? 1.05 : 1) : 0.7,
                  }}
                  transition={{ duration: 0.35 }}
                >
                  <rect
                    x={n.x - 75}
                    y={n.y - 18}
                    width={150}
                    height={36}
                    rx={14}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isHighlighted ? 3 : 2}
                  />
                  <text
                    x={n.x}
                    y={n.y - 2}
                    textAnchor="middle"
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      fill: textColor,
                    }}
                  >
                    {n.label.length > 22 ? n.label.slice(0, 21) + "…" : n.label}
                  </text>
                  <text
                    x={n.x}
                    y={n.y + 11}
                    textAnchor="middle"
                    style={{
                      fontSize: 9,
                      fill: textColor,
                      opacity: 0.75,
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    {n.sub}
                    {n.offshore ? " · offshore" : ""}
                    {n.hit ? " · HIT" : ""}
                  </text>
                </motion.g>
              );
            })}
          </svg>
        </div>

        {/* Side panel — screening log */}
        <div className="border-l-2 border-foreground bg-muted/40 p-3">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-foreground/70">
            <ShieldCheck className="h-3 w-3" /> Screening live
          </div>
          <ul className="mt-3 space-y-1.5 font-mono text-[10px]">
            {nodes
              .filter((n) => n.layer === 1)
              .slice(0, screeningLogShown)
              .map((n, i) => (
                <motion.li
                  key={i}
                  initial={{ opacity: 0, x: 4 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={`flex items-start gap-1.5 rounded px-1.5 py-1 ${
                    n.hit ? "bg-destructive/15 text-destructive" : ""
                  }`}
                >
                  <span className="opacity-60">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{n.label}</div>
                    <div className="opacity-70">
                      {n.hit ? "✗ PEP hit" : "✓ OFAC · UN · EU · PEP"}
                    </div>
                  </div>
                </motion.li>
              ))}
          </ul>
          {/* Composite risk readout */}
          {revealed >= 3 && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 rounded-xl border-2 border-foreground bg-card px-3 py-2"
            >
              <div className="text-[9px] font-bold uppercase tracking-wider text-foreground/60">
                Risque composite
              </div>
              <div
                className={`mt-0.5 font-display text-lg font-semibold tabular-nums ${
                  compositeRisk >= 0.6 ? "text-destructive" : ""
                }`}
              >
                {compositeRisk.toFixed(2)}
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ──────────────── APII PDF reader ──────────────── */

type APIIResult = {
  source?: string;
  fields?: Record<string, string>;
  flags?: string[];
};

// APII layout: rows live inside `p-5` (20px) below a heading row of ~32px
// (font-display text-sm font-bold + mb-3). Row height matches `style.height`.
const APII_LAYOUT = {
  rowHeight: 28,
  p5: 20,
  headingHeight: 32, // includes the 12px bottom margin
  labelColWidth: 176, // matches w-44
};

function apiiRowCenter(idx: number) {
  // Value cell horizontal center: outer p5 + label column + half of value column.
  // Window is 580px wide, with 2*p5 = 40px padding, so value width = 580 - 40 - 176 = 364.
  const valueCenterX =
    APII_LAYOUT.p5 + APII_LAYOUT.labelColWidth + (580 - 2 * APII_LAYOUT.p5 - APII_LAYOUT.labelColWidth) / 2;
  return {
    x: WINDOW_X + valueCenterX,
    y:
      WINDOW_Y +
      TITLE_BAR +
      TOOLBAR +
      APII_LAYOUT.p5 +
      APII_LAYOUT.headingHeight +
      idx * APII_LAYOUT.rowHeight +
      APII_LAYOUT.rowHeight / 2,
  };
}

function APIIWindow({
  result,
  setCursor,
}: {
  result: APIIResult | null;
  setCursor: (p: { x: number; y: number }) => void;
}) {
  const fields = result?.fields ?? {
    date_projet: "12/03/2024",
    regime: "Totalement Exportateur",
    secteur: "Industrie pharmaceutique",
    forme_juridique: "SARL",
    delegation: "Ariana",
    gouvernorat: "Ariana",
    emplois_prevus: "47",
    investissement_total_dt: "12450000",
    taux_non_resident_pct: "62",
    nationalite_non_resident: "France",
  };

  const rows: Array<{ key: string; label: string; flag?: boolean }> = [
    { key: "date_projet",       label: "Date du projet" },
    { key: "regime",            label: "Régime" },
    { key: "secteur",           label: "Secteur" },
    { key: "forme_juridique",   label: "Forme juridique" },
    { key: "gouvernorat",       label: "Gouvernorat" },
    { key: "emplois_prevus",    label: "Emplois prévus" },
    { key: "investissement_total_dt", label: "Investissement total" },
    { key: "taux_non_resident_pct", label: "Taux non-résident", flag: true },
    { key: "nationalite_non_resident", label: "Nationalité étrangère" },
  ];

  const [highlightedIdx, setHighlightedIdx] = useState<number | null>(null);

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

    // Scan top to bottom, then settle on régime, then taux non-résident
    [1, 4, 7].forEach((idx, i) => {
      at(500 + i * 900, () => {
        const c = apiiRowCenter(idx);
        setCursor(tipTo(c.x, c.y));
        setHighlightedIdx(idx);
      });
    });

    return () => timers.forEach(clearTimeout);
  }, [setCursor]);

  return (
    <div className="w-[580px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar title="DECLARATION_APII_APEX_anonymise.pdf" />

      {/* Toolbar */}
      <div className="flex h-7 items-center gap-2 border-b border-foreground/15 bg-muted px-3 font-mono text-[10px] text-foreground/60">
        <span className="font-bold">Page 1 / 3</span>
        <span>·</span>
        <span>APII · République Tunisienne</span>
        <span className="ml-auto">Zoom 100%</span>
      </div>

      <div className="p-5">
        <div className="mb-3 font-display text-sm font-bold">
          DÉCLARATION D'INVESTISSEMENT (FORMULAIRE APII-FI-01)
        </div>
        <div className="space-y-0">
          {rows.map((r, i) => {
            const isHighlighted = highlightedIdx === i;
            const value = fields[r.key] || "—";
            return (
              <div
                key={r.key}
                className={`relative flex border-b border-foreground/8 transition-colors`}
                style={{ height: APII_LAYOUT.rowHeight }}
              >
                <div className="w-44 px-2 py-1 text-[12px] text-foreground/70">
                  {r.label}
                </div>
                <div
                  className={`relative flex-1 px-2 py-1 font-mono text-[12px] font-semibold ${
                    r.flag && isHighlighted ? "text-destructive" : ""
                  }`}
                >
                  {isHighlighted && (
                    <motion.span
                      aria-hidden
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [0, 1, 0.7, 1] }}
                      transition={{ duration: 0.6 }}
                      className={`absolute inset-0 border-2 border-foreground ${
                        r.flag ? "bg-destructive/30" : "bg-accent/60"
                      }`}
                    />
                  )}
                  <span className="relative">{value}{r.key === "taux_non_resident_pct" ? " %" : ""}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Flag readout */}
        {(result?.flags?.length ?? 0) > 0 && highlightedIdx === 7 && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 rounded-xl border-2 border-destructive bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            <span className="font-bold">Flag · </span>
            {result?.flags?.[0] ??
              "Majority foreign ownership (62%) — enhanced due diligence required (CMF §12.3)"}
          </motion.div>
        )}
      </div>
    </div>
  );
}

/* ──────────────── Cap table ──────────────── */

type ShareholdersResult = {
  ubos?: Array<{ name: string; ownership_pct?: number; type?: string }>;
};

// Cap-table layout: title bar (30) + toolbar (28) + column header row (24).
const CAP_LAYOUT = {
  headerOffset: TITLE_BAR + TOOLBAR + 24,
  rowHeight: 30,
  colLeft: [0, 240, 360],
  colWidth: [240, 120, 120],
};

function CapTableWindow({
  result,
  setCursor,
}: {
  result: ShareholdersResult | null;
  setCursor: (p: { x: number; y: number }) => void;
}) {
  const rows = result?.ubos ?? [
    { name: "Promoteur Principal", ownership_pct: 51, type: "natural" },
    { name: "Zitouna Capital (FCPR ALPHA)", ownership_pct: 27, type: "fund" },
    { name: "Co-investor Holding Lux SARL", ownership_pct: 15, type: "legal" },
    { name: "Founder Family Members", ownership_pct: 7, type: "natural" },
  ];

  const [highlightedIdx, setHighlightedIdx] = useState<number | null>(null);

  useEffect(() => {
    const timers: number[] = [];
    rows.forEach((_, i) => {
      timers.push(
        window.setTimeout(() => {
          setCursor(
            tipTo(
              WINDOW_X +
                CAP_LAYOUT.colLeft[1] +
                CAP_LAYOUT.colWidth[1] / 2,
              WINDOW_Y +
                CAP_LAYOUT.headerOffset +
                i * CAP_LAYOUT.rowHeight +
                CAP_LAYOUT.rowHeight / 2,
            ),
          );
          setHighlightedIdx(i);
        }, 400 + i * 500),
      );
    });
    return () => timers.forEach(clearTimeout);
  }, [rows, setCursor]);

  return (
    <div className="w-[520px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar title="registre_actions.xlsx — Numbers" />

      <div className="flex h-7 items-center gap-2 border-b border-foreground/15 bg-card px-3 font-mono text-[10px] text-foreground/60">
        <span className="font-bold">fx</span>
        <span className="opacity-60">·</span>
        <span>Feuille 1 / 1</span>
      </div>

      {/* Headers */}
      <div className="flex h-6 items-center border-b-2 border-foreground bg-muted/60 font-mono text-[11px] font-bold text-foreground/70">
        <div className="px-2 leading-6" style={{ width: CAP_LAYOUT.colWidth[0] }}>A · Actionnaire</div>
        <div className="border-l border-foreground/15 px-2 leading-6" style={{ width: CAP_LAYOUT.colWidth[1] }}>B · % détention</div>
        <div className="border-l border-foreground/15 px-2 leading-6" style={{ width: CAP_LAYOUT.colWidth[2] }}>C · Type</div>
      </div>

      <div>
        {rows.map((r, i) => {
          const sel = highlightedIdx === i;
          return (
            <div
              key={i}
              className={`flex items-center border-b border-foreground/8 transition-colors ${
                sel ? "bg-accent/25" : ""
              }`}
              style={{ height: CAP_LAYOUT.rowHeight }}
            >
              <div className="px-2 font-mono text-[12px] font-semibold" style={{ width: CAP_LAYOUT.colWidth[0] }}>
                {r.name}
              </div>
              <div className="border-l border-foreground/10 px-2 text-right font-mono text-[12px] tabular-nums font-bold" style={{ width: CAP_LAYOUT.colWidth[1] }}>
                {r.ownership_pct}%
              </div>
              <div className="border-l border-foreground/10 px-2 font-mono text-[11px] opacity-70" style={{ width: CAP_LAYOUT.colWidth[2] }}>
                {r.type}
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t-2 border-foreground bg-muted/40 px-3 py-2 font-mono text-[10px] text-foreground/60">
        Total : 100 % · 4 actionnaires
      </div>
    </div>
  );
}

/* ──────────────── Screening console (terminal) ──────────────── */

type ScreeningResult = {
  query?: { name?: string; dob?: string | null };
  hits?: Array<{ list?: string; matched_name?: string; reason?: string; match_score?: number }>;
};

function ScreeningConsole({
  result,
  setCursor,
}: {
  result: ScreeningResult | null;
  setCursor: (p: { x: number; y: number }) => void;
}) {
  const queryName = result?.query?.name ?? "Mehdi Ben Salah";
  const hits = result?.hits ?? [
    {
      list: "PEP-TN",
      matched_name: "Mehdi Ben Salah",
      reason: "Former Minister of Industry 2014-2018",
      match_score: 1.0,
    },
  ];

  type LineKind = "prompt" | "ok" | "hit" | "info";
  const lines: Array<{ text: string; kind: LineKind }> =
    useMemo(() => {
      const lst: Array<{ text: string; kind: LineKind }> = [
        { kind: "prompt", text: `$ hakim screen --name "${queryName}"` },
        { kind: "info", text: "[i] Loading OFAC SDN, UN 1267, EU Sanctions, PEP-TN, Adverse Media…" },
        { kind: "info", text: "[i] 18,432 entries indexed — fuzzy matcher v2.1" },
        { kind: "ok", text: "  OFAC SDN          ─ no match" },
        { kind: "ok", text: "  UN 1267           ─ no match" },
        { kind: "ok", text: "  EU Sanctions      ─ no match" },
      ];
      const hit = hits[0];
      if (hit) {
        lst.push({
          kind: "hit",
          text: `  PEP-TN            ─ HIT · ${hit.matched_name} (score ${hit.match_score?.toFixed(2) ?? "1.00"})`,
        });
        lst.push({
          kind: "hit",
          text: `                       ↳ ${hit.reason}`,
        });
      } else {
        lst.push({ kind: "ok", text: "  PEP-TN            ─ no match" });
      }
      lst.push({ kind: "ok", text: "  Adverse Media     ─ no match" });
      lst.push({ kind: "info", text: `[done] ${hits.length} hit(s) · enhanced DD required` });
      return lst;
    }, [queryName, hits]);

  const [shown, setShown] = useState(0);

  useEffect(() => {
    const timers: number[] = [];
    lines.forEach((_, i) => {
      timers.push(window.setTimeout(() => setShown(i + 1), 300 + i * 250));
    });

    // Cursor moves to the HIT line when it appears
    const hitIdx = lines.findIndex((l) => l.kind === "hit");
    if (hitIdx >= 0) {
      timers.push(
        window.setTimeout(() => {
          // Terminal body: TITLE_BAR + py-4 (16px) above. Lines are leading-[22px].
          // Cursor centred vertically on the hit line, horizontally near the "HIT" word.
          const y = WINDOW_Y + TITLE_BAR + 16 + hitIdx * 22 + 11;
          // px-5 left pad (20) + ~200px into the line where "HIT" appears.
          const x = WINDOW_X + 20 + 220;
          setCursor(tipTo(x, y));
        }, 300 + hitIdx * 250 + 200),
      );
    }

    return () => timers.forEach(clearTimeout);
  }, [lines, setCursor]);

  return (
    <div className="w-[600px] overflow-hidden rounded-2xl border-2 border-foreground bg-foreground shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar title="screening.term — Hakim" dark />

      <div className="bg-foreground px-5 py-4 font-mono text-[12px] leading-[22px] text-background min-h-[320px]">
        {lines.slice(0, shown).map((line, i) => {
          const color =
            line.kind === "hit"
              ? "text-destructive"
              : line.kind === "ok"
                ? "text-accent"
                : line.kind === "prompt"
                  ? "text-background"
                  : "text-background/60";
          const isLast = i === shown - 1;
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.12 }}
              className={color}
            >
              {line.text}
              {isLast && <span className="ml-0.5 inline-block h-3 w-2 align-middle bg-accent animate-pulse" />}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

/* ──────────────── CMF circulaire PDF reader ──────────────── */

// CMF reader: page body has `p-5` (20px). Lines are 36px tall with `space-y-1`
// (4px) between them. So each subsequent line center is 40px below the previous.
const CMF_LAYOUT = {
  paragraphHeight: 36,
  paragraphGap: 4,
  bodyTopPad: 20,
  centerX: 300,
};

const CMF_SECTIONS = [
  "Article 8 — Identification du client",
  "8.1 L'institution financière doit vérifier l'identité du bénéficiaire effectif avant toute relation d'affaires.",
  "Article 12 — Personnes politiquement exposées (PPE)",
  "12.3 Toute entrée en relation avec une PPE ou un proche de PPE déclenche obligatoirement une procédure de diligence renforcée et la validation du Compliance Officer.",
  "12.7 La participation indirecte via structure offshore (Luxembourg, Suisse, BVI, Cayman) est traitée comme un facteur de risque additionnel.",
  "Article 16 — Déclaration de soupçon",
  "16.1 Toute opération suspecte fait l'objet d'une déclaration auprès de la CTAF dans un délai de 48 heures.",
];

const CMF_HIGHLIGHT_INDEX = 3; // §12.3 — main rule that triggers CTAF SAR

function cmfParaCenter(idx: number) {
  const step = CMF_LAYOUT.paragraphHeight + CMF_LAYOUT.paragraphGap;
  return {
    x: WINDOW_X + CMF_LAYOUT.centerX,
    y:
      WINDOW_Y +
      TITLE_BAR +
      TOOLBAR +
      CMF_LAYOUT.bodyTopPad +
      idx * step +
      CMF_LAYOUT.paragraphHeight / 2,
  };
}

function CMFWindow({
  setCursor,
}: {
  setCursor: (p: { x: number; y: number }) => void;
}) {
  const [highlightedPara, setHighlightedPara] = useState<number | null>(null);

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

    CMF_SECTIONS.forEach((_, idx) => {
      at(400 + idx * 250, () => {
        const c = cmfParaCenter(idx);
        setCursor(tipTo(c.x, c.y));
      });
    });
    at(400 + CMF_SECTIONS.length * 250 + 200, () => {
      const c = cmfParaCenter(CMF_HIGHLIGHT_INDEX);
      setCursor(tipTo(c.x, c.y));
      setHighlightedPara(CMF_HIGHLIGHT_INDEX);
    });

    return () => timers.forEach(clearTimeout);
  }, [setCursor]);

  return (
    <div className="w-[580px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar title="circulaire_CMF_2026-01.pdf — Preview" />

      <div className="flex h-7 items-center gap-2 border-b border-foreground/15 bg-muted px-3 font-mono text-[10px] text-foreground/60">
        <span className="font-bold">Page 4 / 18</span>
        <span>·</span>
        <span>CMF · circulaire 2026-01</span>
        <span className="ml-auto rounded border border-foreground/20 bg-card px-2 py-0.5">
          Rechercher…
        </span>
      </div>

      <div className="bg-card p-5">
        <div className="space-y-1">
          {CMF_SECTIONS.map((line, idx) => {
            const isSection = line.startsWith("Article");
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
                style={{ height: CMF_LAYOUT.paragraphHeight }}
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

/* ──────────────── CTAF SAR letter ──────────────── */

type SARResult = {
  filename?: string;
  case_id?: string;
  suspicion_motive?: string;
};

const SAR_MOTIVE_DEFAULT =
  "Dirigeant PEP Tunisie identifié dans la chaîne UBO + structure offshore Luxembourg (>15%) sans justification économique apparente.";

function SARLetterWindow({
  companyName,
  result,
}: {
  companyName: string;
  result: SARResult | null;
}) {
  // Lazy initial state — runs ONCE per mount, never on re-render.
  // Prevents Math.random() from triggering a re-render loop.
  const [caseId] = useState(
    () =>
      result?.case_id ??
      `HK-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 900 + 100))}`,
  );
  const [dateLabel] = useState(() =>
    new Date().toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  );
  const motive = result?.suspicion_motive ?? SAR_MOTIVE_DEFAULT;

  const lines = useMemo(
    () => [
      { kind: "header" as const, text: "RÉPUBLIQUE TUNISIENNE" },
      { kind: "subheader" as const, text: "Commission Tunisienne des Analyses Financières" },
      { kind: "spacer" as const, text: "" },
      { kind: "title" as const, text: "DÉCLARATION DE SOUPÇON" },
      { kind: "meta" as const, text: `Déclarant : Zitouna Capital — FCPR ALPHA` },
      { kind: "meta" as const, text: `Date : ${dateLabel}` },
      { kind: "meta" as const, text: `Référence du cas : ${caseId}` },
      { kind: "meta" as const, text: `Régulation : CMF circulaire 2026-01 art. 12 et 16` },
      { kind: "spacer" as const, text: "" },
      { kind: "section" as const, text: "CONTREPARTIE" },
      { kind: "body" as const, text: `${companyName} — bénéficiaires effectifs identifiés via build_ubo_graph().` },
      { kind: "section" as const, text: "MOTIF DU SOUPÇON" },
      { kind: "body" as const, text: motive },
      { kind: "section" as const, text: "PIÈCES JOINTES" },
      { kind: "bullet" as const, text: "Graphe des bénéficiaires effectifs" },
      { kind: "bullet" as const, text: "Résultats de screening OFAC / UN / EU / PEP-TN" },
      { kind: "bullet" as const, text: "Extrait APII (taux non-résident, régime)" },
      { kind: "bullet" as const, text: "Cite CMF circulaire 2026-01 §12.3" },
    ],
    [companyName, caseId, dateLabel, motive],
  );

  const [shown, setShown] = useState(0);
  const linesLength = lines.length;
  // Schedule on mount only — does NOT depend on `lines` identity.
  // This is the critical fix: previously the effect re-ran whenever
  // `lines` changed identity, wiping `shown` back to 0 and looping.
  useEffect(() => {
    const timers: number[] = [];
    for (let i = 0; i < linesLength; i++) {
      timers.push(window.setTimeout(() => setShown(i + 1), 250 + i * 220));
    }
    return () => timers.forEach(clearTimeout);
  }, [linesLength]);

  return (
    <div className="w-[560px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar
        title={`${result?.filename ?? "ctaf_sar.docx"} — Pages`}
      />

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
                className={sarLineClass(l.kind)}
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

function sarLineClass(
  kind:
    | "header"
    | "subheader"
    | "title"
    | "meta"
    | "section"
    | "bullet"
    | "body"
    | "spacer",
) {
  switch (kind) {
    case "header":
      return "text-center font-display text-sm font-bold";
    case "subheader":
      return "text-center font-mono text-[10px] uppercase tracking-wider text-foreground/70";
    case "title":
      return "mt-3 text-center font-display text-base font-bold tracking-wider";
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
    ubo: grab<UBOResult>("build_ubo_graph"),
    apii: grab<APIIResult>("parse_apii_declaration"),
    shareholders: grab<ShareholdersResult>("extract_shareholders"),
    screening: grab<ScreeningResult>("screen_name_against_lists"),
    sar: grab<SARResult>("draft_ctaf_sar"),
  };
}
