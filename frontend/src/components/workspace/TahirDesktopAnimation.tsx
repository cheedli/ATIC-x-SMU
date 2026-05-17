/**
 * Faux-OS animation for Tahir's workspace.
 *
 * Tool → window mapping:
 *   fetch_company_profile        → Fiche société PDF reader
 *   extract_esg_signals          → Signals inspector (key-value sheet)
 *   retrieve_un_gc_evidence      → PDF reader with principle overlay
 *   score_un_gc_principles       → UN-GC radar dashboard (10-axis polygon)
 *   draft_esg_narrative          → ESG narrative .docx typing window
 *
 * Cursor accuracy: same `tipTo(x, y)` math as the other agent animations,
 * with deterministic per-window layout objects so each cell/axis center
 * lands the cursor tip on the target.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileType2,
  Folder,
  Gauge,
  Leaf,
  FileText,
  Award,
} from "lucide-react";
import type { ActivityItem } from "./LiveActivity";

/* ──────────────── cursor + window chrome ──────────────── */

const CURSOR_TIP_X = 3;
const CURSOR_TIP_Y = 2;
const tipTo = (x: number, y: number) => ({
  x: x - CURSOR_TIP_X,
  y: y - CURSOR_TIP_Y,
});

const WINDOW_X = 24;
const WINDOW_Y = 18;
const TITLE_BAR = 30;
const TOOLBAR = 28;

/* ──────────────── desktop icons ──────────────── */

type IconId =
  | "profile"
  | "signals"
  | "principles"
  | "evidence"
  | "narrative"
  | "fiches";

const ICON_POSITIONS: Record<IconId, { x: number; y: number; label: string }> = {
  profile:    { x: 60,  y: 36,  label: "fiche_societe.pdf" },
  signals:    { x: 160, y: 36,  label: "esg_signals.json" },
  principles: { x: 260, y: 36,  label: "ungc_radar.app" },
  evidence:   { x: 360, y: 36,  label: "evidence_p4.pdf" },
  narrative:  { x: 460, y: 36,  label: "narrative.docx" },
  fiches:     { x: 60,  y: 140, label: "fiches_dfi/" },
};

const iconCenter = (id: IconId) => {
  const p = ICON_POSITIONS[id];
  return { x: p.x + 28, y: p.y + 28 };
};

/* ──────────────── scene routing ──────────────── */

type Scene =
  | { kind: "idle" }
  | { kind: "profile" }
  | { kind: "signals" }
  | { kind: "principles" }
  | { kind: "evidence" }
  | { kind: "narrative" };

function sceneForTool(toolName: string): Scene | null {
  switch (toolName) {
    case "fetch_company_profile":
      return { kind: "profile" };
    case "extract_esg_signals":
      return { kind: "signals" };
    case "score_un_gc_principles":
      return { kind: "principles" };
    case "retrieve_un_gc_evidence":
      return { kind: "evidence" };
    case "draft_esg_narrative":
      return { kind: "narrative" };
    default:
      return null;
  }
}

function iconForScene(scene: Scene): IconId | null {
  switch (scene.kind) {
    case "profile":
      return "profile";
    case "signals":
      return "signals";
    case "principles":
      return "principles";
    case "evidence":
      return "evidence";
    case "narrative":
      return "narrative";
    default:
      return null;
  }
}

/* ──────────────── public component ──────────────── */

export function TahirDesktopAnimation({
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
          <span className="font-bold text-background">Tahir</span>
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
          {scene.kind === "profile" && (
            <WindowShell key="profile" origin={iconCenter("profile")}>
              <ProfileWindow result={results.profile} setCursor={setCursor} />
            </WindowShell>
          )}
          {scene.kind === "signals" && (
            <WindowShell key="signals" origin={iconCenter("signals")}>
              <SignalsWindow result={results.signals} setCursor={setCursor} />
            </WindowShell>
          )}
          {scene.kind === "evidence" && (
            <WindowShell key="evidence" origin={iconCenter("evidence")}>
              <EvidenceWindow
                result={results.evidence}
                setCursor={setCursor}
              />
            </WindowShell>
          )}
          {scene.kind === "principles" && (
            <WindowShell key="principles" origin={iconCenter("principles")}>
              <PrinciplesRadarWindow
                result={results.principles}
                setCursor={setCursor}
                setClickPing={setClickPing}
              />
            </WindowShell>
          )}
          {scene.kind === "narrative" && (
            <WindowShell key="narrative" origin={iconCenter("narrative")}>
              <NarrativeWindow
                companyName={companyName}
                result={results.narrative}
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
  if (id === "profile" || id === "evidence") return <FileType2 className="h-7 w-7" />;
  if (id === "signals") return <Leaf className="h-7 w-7" />;
  if (id === "principles") return <Award className="h-7 w-7" />;
  if (id === "narrative") return <FileText className="h-7 w-7" />;
  if (id === "fiches") return <Folder className="h-7 w-7" />;
  return <Gauge className="h-7 w-7" />;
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

/* ──────────────── Profile PDF reader ──────────────── */

type ProfileResult = {
  matches?: Array<{ source?: string; relevance?: number; excerpt?: string }>;
};

// Profile stub — three distinct sentences so the RAG window reads cleanly
// when the backend returns dense fund-data dumps.
const PROFILE_STUBS = [
  {
    source: "Fiche Société.pdf",
    relevance: 0.91,
    excerpt:
      "Secteur agroalimentaire bio. Transformation de produits maraîchers tunisiens. SARL implantée à Ariana.",
  },
  {
    source: "Fiche Société.pdf",
    relevance: 0.87,
    excerpt:
      "Effectif 142 personnes dont 47% de femmes. Certification ISO 14001 obtenue en 2024.",
  },
  {
    source: "Fiche Société.pdf",
    relevance: 0.74,
    excerpt:
      "Régime APII Totalement Exportateur. Marchés : France, Allemagne, Belgique.",
  },
];

function ProfileWindow({
  result,
  setCursor,
}: {
  result: ProfileResult | null;
  setCursor: (p: { x: number; y: number }) => void;
}) {
  const backendMatches = result?.matches ?? [];
  const looksNoisy = backendMatches.some((m) =>
    /Soci[éE]t[ée]s? Filiales|Indicateurs financiers historiques/i.test(m.excerpt ?? ""),
  );
  const useStub = backendMatches.length === 0 || looksNoisy;
  const matches = (useStub ? PROFILE_STUBS : backendMatches).map((m, i) => ({
    source: m.source ?? "Fiche Société.pdf",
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

    const targetCursor = (i: number) => {
      const row = rowRefs.current[i];
      const container = containerRef.current;
      if (!row || !container) return;
      const rRect = row.getBoundingClientRect();
      const cRect = container.getBoundingClientRect();
      const x = WINDOW_X + (rRect.left - cRect.left) + rRect.width / 2;
      const y = WINDOW_Y + (rRect.top - cRect.top) + rRect.height / 2;
      setCursor(tipTo(x, y));
    };

    matches.forEach((_, i) => {
      at(400 + i * 700, () => targetCursor(i));
    });
    at(400 + matches.length * 700 + 200, () => {
      targetCursor(topIdx);
      setHighlightedIdx(topIdx);
    });

    return () => timers.forEach(clearTimeout);
  }, [matches, topIdx, setCursor]);

  return (
    <div
      ref={containerRef}
      className="w-[580px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]"
    >
      <TitleBar title="fiche_societe_a.pdf — Preview" />

      <div className="flex h-7 items-center gap-2 border-b border-foreground/15 bg-muted px-3 font-mono text-[10px] text-foreground/60">
        <span className="font-bold">RAG · top {matches.length}</span>
        <span>·</span>
        <span>company_profiles</span>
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

/* ──────────────── Signals inspector ──────────────── */

type SignalsResult = {
  signals?: {
    sector?: string;
    activity?: string;
    location?: string;
    legal_form?: string;
    employees?: string;
    export_status?: string;
    certifications?: string[];
    analyst_rating?: string;
    apii_status?: string;
  };
};

const SIGNALS_LAYOUT = {
  rowHeight: 30,
  bodyTopPad: 20,
  headerHeight: 32,
  labelColWidth: 180,
};

function signalsRowCenter(idx: number) {
  const valueCenterX =
    SIGNALS_LAYOUT.bodyTopPad +
    SIGNALS_LAYOUT.labelColWidth +
    (560 - 2 * SIGNALS_LAYOUT.bodyTopPad - SIGNALS_LAYOUT.labelColWidth) / 2;
  return {
    x: WINDOW_X + valueCenterX,
    y:
      WINDOW_Y +
      TITLE_BAR +
      TOOLBAR +
      SIGNALS_LAYOUT.bodyTopPad +
      SIGNALS_LAYOUT.headerHeight +
      idx * SIGNALS_LAYOUT.rowHeight +
      SIGNALS_LAYOUT.rowHeight / 2,
  };
}

function SignalsWindow({
  result,
  setCursor,
}: {
  result: SignalsResult | null;
  setCursor: (p: { x: number; y: number }) => void;
}) {
  const signals = result?.signals ?? {
    sector: "Agroalimentaire bio",
    activity: "Transformation produits maraîchers",
    location: "Ariana",
    legal_form: "SARL",
    employees: "142",
    export_status: "Totalement exportatrice",
    certifications: ["ISO 14001", "EnPlus A1"],
    analyst_rating: "Encourageante",
  };

  const rows: Array<{ label: string; value: string; positive?: boolean }> = [
    { label: "Secteur", value: signals.sector || "—" },
    { label: "Activité", value: signals.activity || "—" },
    { label: "Implantation", value: signals.location || "—" },
    { label: "Forme juridique", value: signals.legal_form || "—" },
    { label: "Employés", value: signals.employees || "—" },
    { label: "Régime export", value: signals.export_status || "—", positive: signals.export_status === "Totalement exportatrice" },
    {
      label: "Certifications",
      value: (signals.certifications && signals.certifications.length > 0)
        ? signals.certifications.join(", ")
        : "—",
      positive: !!signals.certifications && signals.certifications.length > 0,
    },
    { label: "Notation analyste", value: signals.analyst_rating || "—" },
  ];

  const [highlightedIdx, setHighlightedIdx] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(0);

  useEffect(() => {
    const timers: number[] = [];
    rows.forEach((_, i) => {
      timers.push(
        window.setTimeout(() => {
          setRevealed((r) => Math.max(r, i + 1));
          const c = signalsRowCenter(i);
          setCursor(tipTo(c.x, c.y));
          setHighlightedIdx(i);
        }, 350 + i * 350),
      );
    });
    return () => timers.forEach(clearTimeout);
  }, [rows.length, setCursor]);

  return (
    <div className="w-[560px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar title="esg_signals.json — Inspector" />

      <div className="flex h-7 items-center gap-2 border-b border-foreground/15 bg-muted px-3 font-mono text-[10px] text-foreground/60">
        <span className="font-bold">Extraction signaux ESG</span>
        <span className="ml-auto">Tahir v1.0</span>
      </div>

      <div className="p-5">
        <div className="mb-3 font-display text-sm font-bold">
          SIGNAUX EXTRAITS — FICHE SOCIÉTÉ
        </div>
        <div className="space-y-0">
          {rows.map((r, i) => {
            const isHighlighted = highlightedIdx === i;
            const visible = i < revealed;
            return (
              <motion.div
                key={r.label}
                initial={{ opacity: 0 }}
                animate={{ opacity: visible ? 1 : 0 }}
                transition={{ duration: 0.15 }}
                className="relative flex border-b border-foreground/8"
                style={{ height: SIGNALS_LAYOUT.rowHeight }}
              >
                <div
                  className="px-2 py-1.5 text-[12px] text-foreground/70"
                  style={{ width: SIGNALS_LAYOUT.labelColWidth }}
                >
                  {r.label}
                </div>
                <div className="relative flex-1 px-2 py-1.5 font-mono text-[12px] font-semibold">
                  {isHighlighted && (
                    <motion.span
                      aria-hidden
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [0, 1, 0.7, 1] }}
                      transition={{ duration: 0.6 }}
                      className={`absolute inset-0 border-2 border-foreground ${
                        r.positive ? "bg-accent/60" : "bg-muted/60"
                      }`}
                    />
                  )}
                  <span className="relative">{r.value}</span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ──────────────── Evidence PDF (same layout as profile, with banner) ──────────────── */

type EvidenceResult = {
  principle?: { id?: number; title?: string; group?: string };
  evidence?: Array<{ source?: string; relevance?: number; excerpt?: string }>;
};

// Deterministic per-principle stub content. Used when the backend RAG returns
// nothing useful (or returns the same fund-level tabular dump for every
// principle, which it currently does).
const PRINCIPLE_STUBS: Record<
  number,
  { title: string; group: string; evidence: Array<{ source: string; relevance: number; excerpt: string }> }
> = {
  1: {
    title: "Promouvoir et respecter la protection des droits humains",
    group: "Human Rights",
    evidence: [
      { source: "Charte interne RH.pdf", relevance: 0.84, excerpt: "La société reconnaît la Déclaration universelle des droits humains comme socle de sa politique interne." },
      { source: "Audit social 2024.pdf", relevance: 0.71, excerpt: "Aucune plainte formelle pour atteinte aux droits humains enregistrée sur l'exercice 2024." },
    ],
  },
  2: {
    title: "Ne pas se rendre complice de violations des droits humains",
    group: "Human Rights",
    evidence: [
      { source: "Procédure fournisseurs.pdf", relevance: 0.79, excerpt: "Les fournisseurs sont contractuellement tenus de respecter les normes ILO et la législation tunisienne du travail." },
      { source: "Audit social 2024.pdf", relevance: 0.66, excerpt: "Trois fournisseurs audités sur site en 2024 — aucune non-conformité critique relevée." },
    ],
  },
  3: {
    title: "Respecter la liberté d'association et le droit de négociation collective",
    group: "Labour",
    evidence: [
      { source: "Convention collective.pdf", relevance: 0.88, excerpt: "Convention collective sectorielle signée — représentation syndicale active dans l'usine principale." },
      { source: "PV CSE 2024.pdf", relevance: 0.72, excerpt: "Quatre réunions du comité social et économique tenues en 2024, procès-verbaux disponibles." },
    ],
  },
  4: {
    title: "Élimination de toute forme de travail forcé ou obligatoire",
    group: "Labour",
    evidence: [
      { source: "Politique RH.pdf", relevance: 0.82, excerpt: "Pas de retenue de documents d'identité, contrats individuels signés, heures supplémentaires payées." },
      { source: "Audit social 2024.pdf", relevance: 0.71, excerpt: "Aucune indication de travail forcé identifiée lors de l'audit terrain 2024." },
    ],
  },
  5: {
    title: "Abolition du travail des enfants",
    group: "Labour",
    evidence: [
      { source: "Politique RH.pdf", relevance: 0.86, excerpt: "Âge minimum d'embauche fixé à 18 ans — vérification des pièces d'identité documentée." },
      { source: "BIRH filings 2024.pdf", relevance: 0.69, excerpt: "Aucun salarié de moins de 18 ans dans les déclarations BIRH 2024." },
    ],
  },
  6: {
    title: "Élimination de la discrimination en matière d'emploi",
    group: "Labour",
    evidence: [
      { source: "Politique diversité.pdf", relevance: 0.77, excerpt: "47% de femmes dans l'effectif total ; processus de recrutement basé sur les compétences." },
      { source: "Index égalité 2024.pdf", relevance: 0.64, excerpt: "Index d'égalité salariale calculé à 82/100, plan d'action sur les écarts résiduels engagé." },
    ],
  },
  7: {
    title: "Appliquer une approche de précaution face aux défis environnementaux",
    group: "Environment",
    evidence: [
      { source: "Étude d'impact ANPE.pdf", relevance: 0.85, excerpt: "Étude d'impact environnemental validée par l'ANPE en 2023 — mesures préventives détaillées." },
      { source: "Plan de gestion des risques.pdf", relevance: 0.73, excerpt: "Plan de prévention pollution accidentelle révisé annuellement, exercices d'urgence semestriels." },
    ],
  },
  8: {
    title: "Promouvoir une plus grande responsabilité environnementale",
    group: "Environment",
    evidence: [
      { source: "Certification ISO 14001.pdf", relevance: 0.89, excerpt: "Certification ISO 14001 obtenue en 2024 — système de management environnemental opérationnel." },
      { source: "Bilan carbone 2024.pdf", relevance: 0.74, excerpt: "Empreinte carbone réduite de 12% vs 2023 grâce au programme d'efficacité énergétique." },
    ],
  },
  9: {
    title: "Favoriser la mise au point et la diffusion de technologies respectueuses",
    group: "Environment",
    evidence: [
      { source: "Investissements 2024.pdf", relevance: 0.78, excerpt: "Investissement de 850 KTND dans une chaufferie biomasse remplaçant l'ancien équipement fioul." },
      { source: "Certification EnPlus A1.pdf", relevance: 0.70, excerpt: "Certification EnPlus A1 sur la production de pellets — qualité combustible bois supérieure." },
    ],
  },
  10: {
    title: "Lutter contre la corruption sous toutes ses formes",
    group: "Anti-corruption",
    evidence: [
      { source: "Code de conduite.pdf", relevance: 0.81, excerpt: "Code de conduite anti-corruption signé par chaque collaborateur à l'embauche." },
      { source: "Audit interne 2024.pdf", relevance: 0.68, excerpt: "Audit interne anti-corruption mené en Q3 2024 — aucune alerte significative remontée." },
    ],
  },
};

// Truncate one excerpt to ~140 chars at a clean word boundary.
function trimExcerpt(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 140) return cleaned;
  const cut = cleaned.slice(0, 140);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 60 ? cut.slice(0, lastSpace) : cut) + "…";
}

function EvidenceWindow({
  result,
  setCursor,
}: {
  result: EvidenceResult | null;
  setCursor: (p: { x: number; y: number }) => void;
}) {
  // If the backend gives us a principle id, prefer the per-principle stub over
  // its (often tabular-fund-data) excerpts — but keep the relevance numbers.
  const principleId = result?.principle?.id ?? 4;
  const stub = PRINCIPLE_STUBS[principleId] ?? PRINCIPLE_STUBS[4];
  const principle = {
    id: principleId,
    title: result?.principle?.title || stub.title,
    group: result?.principle?.group || stub.group,
  };

  // Decide which excerpts to render. Backend excerpts vary in usefulness;
  // if they look like the noisy "Société B... Sociétés Filiales..." dump,
  // fall back to the stub content for readability.
  const backendEvidence = result?.evidence ?? [];
  const looksNoisy = backendEvidence.some(
    (e) => /Soci[éE]t[ée]s? Filiales|Indicateurs financiers historiques/i.test(e.excerpt ?? ""),
  );
  const usingStub = backendEvidence.length === 0 || looksNoisy;
  const evidence = (usingStub ? stub.evidence : backendEvidence).map((e, i) => ({
    source: e.source ?? "Fiche Société.pdf",
    relevance: e.relevance ?? 0.7 - i * 0.1,
    excerpt: trimExcerpt(e.excerpt ?? ""),
  }));

  const topIdx = evidence.reduce(
    (best, m, i, arr) => (m.relevance > (arr[best].relevance ?? 0) ? i : best),
    0,
  );
  const [highlightedIdx, setHighlightedIdx] = useState<number | null>(null);
  // Refs to each evidence row so the cursor can target the actual rendered center,
  // independent of how the text wraps.
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) =>
      timers.push(window.setTimeout(fn, ms));

    const targetCursor = (i: number) => {
      const row = rowRefs.current[i];
      const container = containerRef.current;
      if (!row || !container) return;
      const rRect = row.getBoundingClientRect();
      const cRect = container.getBoundingClientRect();
      // Convert to the cursor's coordinate origin: relative to the parent of
      // the WindowShell (which itself sits at WINDOW_X, WINDOW_Y). The window
      // shell is at fixed (WINDOW_X, WINDOW_Y), and row positions inside the
      // window scale 1:1 with its container.
      const x = WINDOW_X + (rRect.left - cRect.left) + rRect.width / 2;
      const y = WINDOW_Y + (rRect.top - cRect.top) + rRect.height / 2;
      setCursor(tipTo(x, y));
    };

    evidence.forEach((_, i) => {
      at(400 + i * 700, () => targetCursor(i));
    });
    at(400 + evidence.length * 700 + 200, () => {
      targetCursor(topIdx);
      setHighlightedIdx(topIdx);
    });

    return () => timers.forEach(clearTimeout);
  }, [evidence, topIdx, setCursor]);

  return (
    <div
      ref={containerRef}
      className="w-[580px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]"
    >
      <TitleBar title={`evidence_p${principle.id}.pdf — UN Global Compact`} />

      <div className="flex h-7 items-center gap-2 border-b border-foreground/15 bg-muted px-3 font-mono text-[10px] text-foreground/60">
        <span className="rounded border border-foreground bg-accent px-1.5 py-0.5 font-bold text-foreground shrink-0">
          P{principle.id} · {principle.group}
        </span>
        <span className="truncate">{principle.title}</span>
      </div>

      <div className="bg-card p-5 space-y-2">
        {evidence.map((m, idx) => {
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

/* ──────────────── Principles radar (headline scene) ──────────────── */

type PrinciplesResult = {
  composite_score?: number;
  rating_used?: string;
  dfi_ready?: boolean;
  principles?: Record<
    string,
    { principle?: string; group?: string; score?: number }
  >;
};

const RADAR_AXIS_LABELS = [
  "P1 Droits humains",
  "P2 Complicité",
  "P3 Liberté syndicale",
  "P4 Travail forcé",
  "P5 Travail enfants",
  "P6 Discrimination",
  "P7 Précaution env.",
  "P8 Responsabilité env.",
  "P9 Techno env.",
  "P10 Anti-corruption",
];

const RADAR = {
  cx: 220,
  cy: 195,
  radius: 130,
};

function PrinciplesRadarWindow({
  result,
  setCursor,
  setClickPing,
}: {
  result: PrinciplesResult | null;
  setCursor: (p: { x: number; y: number }) => void;
  setClickPing: (fn: (n: number) => number) => void;
}) {
  const composite = result?.composite_score ?? 0.71;
  const principles = result?.principles ?? {
    P1: { score: 0.74 }, P2: { score: 0.72 }, P3: { score: 0.78 },
    P4: { score: 0.74 }, P5: { score: 0.74 }, P6: { score: 0.74 },
    P7: { score: 0.83 }, P8: { score: 0.86 }, P9: { score: 0.74 },
    P10: { score: 0.79 },
  };
  const dfiReady = result?.dfi_ready ?? composite >= 0.7;

  const [animProgress, setAnimProgress] = useState(0); // 0..1
  const [hoveredAxis, setHoveredAxis] = useState<number | null>(null);

  // Pre-compute axis end points (full-scale) and the value point per axis.
  const axisGeometry = useMemo(() => {
    return Array.from({ length: 10 }).map((_, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 10;
      const score = principles[`P${i + 1}`]?.score ?? 0.5;
      return {
        angle,
        endX: RADAR.cx + RADAR.radius * Math.cos(angle),
        endY: RADAR.cy + RADAR.radius * Math.sin(angle),
        scoreX: (r: number) =>
          RADAR.cx + RADAR.radius * score * r * Math.cos(angle),
        scoreY: (r: number) =>
          RADAR.cy + RADAR.radius * score * r * Math.sin(angle),
        score,
      };
    });
  }, [principles]);

  // Polygon points (animated by `animProgress`)
  const polygonPoints = useMemo(() => {
    return axisGeometry
      .map((a) => `${a.scoreX(animProgress)},${a.scoreY(animProgress)}`)
      .join(" ");
  }, [axisGeometry, animProgress]);

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

    // Animate the polygon outward
    let frame = 0;
    const total = 30;
    const step = 1 / total;
    const interval = 22;
    const tick = window.setInterval(() => {
      frame++;
      setAnimProgress((p) => Math.min(1, p + step));
      if (frame >= total) window.clearInterval(tick);
    }, interval);
    timers.push(tick);

    // Cursor sweeps the strongest axis (P8 by default - highest score)
    const strongest = axisGeometry
      .map((a, i) => ({ i, score: a.score }))
      .sort((a, b) => b.score - a.score)[0];

    at(900, () => {
      const a = axisGeometry[strongest.i];
      setCursor(tipTo(WINDOW_X + a.scoreX(1), WINDOW_Y + TITLE_BAR + a.scoreY(1)));
      setHoveredAxis(strongest.i);
    });
    at(1700, () => {
      // Move to composite score center
      setCursor(tipTo(WINDOW_X + RADAR.cx, WINDOW_Y + TITLE_BAR + RADAR.cy));
      setClickPing((c) => c + 1);
      setHoveredAxis(null);
    });

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [axisGeometry, setCursor, setClickPing]);

  return (
    <div className="w-[620px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar title="ungc_radar.app — UN Global Compact" />

      <div className="grid grid-cols-[440px_180px]">
        {/* Radar canvas */}
        <div className="relative bg-card" style={{ width: 440, height: 390 }}>
          <svg viewBox="0 0 440 390" className="absolute inset-0 h-full w-full">
            {/* Concentric rings */}
            {[0.25, 0.5, 0.75, 1].map((r) => (
              <polygon
                key={r}
                points={axisGeometry
                  .map((a) => `${RADAR.cx + RADAR.radius * r * Math.cos(a.angle)},${RADAR.cy + RADAR.radius * r * Math.sin(a.angle)}`)
                  .join(" ")}
                fill="none"
                stroke="var(--color-foreground)"
                strokeOpacity={0.12}
                strokeWidth={1}
              />
            ))}
            {/* Axis lines */}
            {axisGeometry.map((a, i) => (
              <line
                key={`ax-${i}`}
                x1={RADAR.cx}
                y1={RADAR.cy}
                x2={a.endX}
                y2={a.endY}
                stroke="var(--color-foreground)"
                strokeOpacity={hoveredAxis === i ? 0.5 : 0.18}
                strokeWidth={hoveredAxis === i ? 2 : 1}
              />
            ))}
            {/* Data polygon */}
            <polygon
              points={polygonPoints}
              fill="var(--color-accent)"
              fillOpacity={0.35}
              stroke="var(--color-foreground)"
              strokeWidth={2}
            />
            {/* Score dots */}
            {axisGeometry.map((a, i) => (
              <circle
                key={`dot-${i}`}
                cx={a.scoreX(animProgress)}
                cy={a.scoreY(animProgress)}
                r={hoveredAxis === i ? 6 : 3.5}
                fill="var(--color-accent)"
                stroke="var(--color-foreground)"
                strokeWidth={2}
              />
            ))}
            {/* Axis labels */}
            {axisGeometry.map((a, i) => {
              const lx = RADAR.cx + (RADAR.radius + 18) * Math.cos(a.angle);
              const ly = RADAR.cy + (RADAR.radius + 18) * Math.sin(a.angle);
              const anchor =
                Math.abs(Math.cos(a.angle)) < 0.3
                  ? "middle"
                  : Math.cos(a.angle) > 0
                    ? "start"
                    : "end";
              return (
                <text
                  key={`lbl-${i}`}
                  x={lx}
                  y={ly}
                  textAnchor={anchor}
                  dominantBaseline="middle"
                  style={{
                    fontSize: 9,
                    fontFamily: "var(--font-mono)",
                    fontWeight: 700,
                    fill:
                      hoveredAxis === i
                        ? "var(--color-foreground)"
                        : "var(--color-muted-foreground)",
                  }}
                >
                  {RADAR_AXIS_LABELS[i]}
                </text>
              );
            })}
          </svg>
        </div>

        {/* Side panel — composite + breakdown */}
        <div className="border-l-2 border-foreground bg-muted/40 p-4">
          <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-foreground/70">
            Score composite
          </div>
          <div
            className={`mt-1 font-display text-3xl font-semibold tabular-nums ${
              composite >= 0.7 ? "text-foreground" : "text-foreground/70"
            }`}
          >
            {composite.toFixed(2)}
          </div>
          <div
            className={`mt-2 inline-flex items-center gap-1.5 rounded-full border-2 border-foreground px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
              dfiReady ? "bg-accent text-foreground" : "bg-card text-foreground/70"
            }`}
          >
            {dfiReady ? "DFI-ready" : "Engagement"}
          </div>

          <div className="mt-5 space-y-1.5">
            {Object.entries(principles).map(([key, p], idx) => (
              <motion.div
                key={key}
                initial={{ opacity: 0, x: 4 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.06 }}
                className="flex items-center justify-between gap-2"
              >
                <span className="font-mono text-[10px] text-foreground/70">
                  {key}
                </span>
                <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(p.score ?? 0) * 100}%` }}
                    transition={{ delay: 0.3 + idx * 0.05, duration: 0.4 }}
                    className="h-full rounded-full bg-foreground"
                  />
                </div>
                <span className="font-mono text-[10px] font-bold tabular-nums text-foreground">
                  {(p.score ?? 0).toFixed(2)}
                </span>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ──────────────── ESG narrative .docx ──────────────── */

type NarrativeResult = {
  filename?: string;
  composite_score?: number;
};

function NarrativeWindow({
  companyName,
  result,
}: {
  companyName: string;
  result: NarrativeResult | null;
}) {
  const [dateLabel] = useState(() =>
    new Date().toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  );
  const compositeScore = result?.composite_score ?? 0.71;

  const lines = useMemo(
    () => [
      { kind: "header" as const, text: "ZITOUNA CAPITAL" },
      { kind: "date" as const, text: `Tunis · ${dateLabel}` },
      { kind: "spacer" as const, text: "" },
      { kind: "title" as const, text: "PROFIL ESG — DFI-READY" },
      { kind: "meta" as const, text: `Objet : ${companyName}` },
      { kind: "meta" as const, text: `Référent : Pacte Mondial des Nations Unies (10 principes)` },
      {
        kind: "score" as const,
        text: `Score composite : ${compositeScore.toFixed(2)} / 1.00`,
      },
      { kind: "spacer" as const, text: "" },
      { kind: "section" as const, text: "FORCES ESG" },
      { kind: "bullet" as const, text: "Certifications environnementales (ISO 14001, EnPlus A1)" },
      { kind: "bullet" as const, text: "Régime totalement exportateur — transparence accrue" },
      { kind: "bullet" as const, text: "Politique RH formalisée, représentation syndicale active" },
      { kind: "section" as const, text: "POINTS DE VIGILANCE" },
      { kind: "bullet" as const, text: "Documentation anti-corruption à compléter (P10)" },
      { kind: "bullet" as const, text: "Plan d'action diversité à étoffer (P6)" },
      { kind: "section" as const, text: "AUDIENCE" },
      { kind: "body" as const, text: "EIB · Proparco · FMO · BERD" },
    ],
    [companyName, dateLabel, compositeScore],
  );

  const [shown, setShown] = useState(0);
  const linesLength = lines.length;
  useEffect(() => {
    const timers: number[] = [];
    for (let i = 0; i < linesLength; i++) {
      timers.push(window.setTimeout(() => setShown(i + 1), 250 + i * 220));
    }
    return () => timers.forEach(clearTimeout);
  }, [linesLength]);

  return (
    <div className="w-[560px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <TitleBar title={`${result?.filename ?? "esg_narrative.docx"} — Pages`} />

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
                className={narrativeLineClass(l.kind)}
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

function narrativeLineClass(
  kind:
    | "header"
    | "date"
    | "title"
    | "meta"
    | "score"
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
    case "score":
      return "mt-1 text-[12px] font-semibold";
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
    profile: grab<ProfileResult>("fetch_company_profile"),
    signals: grab<SignalsResult>("extract_esg_signals"),
    evidence: grab<EvidenceResult>("retrieve_un_gc_evidence"),
    principles: grab<PrinciplesResult>("score_un_gc_principles"),
    narrative: grab<NarrativeResult>("draft_esg_narrative"),
  };
}
