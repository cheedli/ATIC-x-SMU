import { useState } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Search,
  FileText,
  Download,
  ArrowRight,
} from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";

const CASES = [
  { id: "HK-2026-047", name: "Anava SARL", risk: 0.32, status: "in-review", hits: 0, owners: 7 },
  { id: "HK-2026-046", name: "Médi-Tex Industries", risk: 0.18, status: "clear", hits: 0, owners: 4 },
  { id: "HK-2026-045", name: "GrouPro Holding", risk: 0.78, status: "alert", hits: 2, owners: 12 },
  { id: "HK-2026-044", name: "Carthago Logistics", risk: 0.41, status: "in-review", hits: 0, owners: 3 },
  { id: "HK-2026-043", name: "Olea Méditerranée", risk: 0.22, status: "clear", hits: 0, owners: 5 },
  { id: "HK-2026-042", name: "Bizerta Marine", risk: 0.55, status: "in-review", hits: 1, owners: 8 },
];

type Tone = "default" | "accent" | "dark";

export function HakimPage() {
  const [selected, setSelected] = useState(CASES[2]);

  return (
    <>
      <PageHeader
        eyebrow="Hakim — Compliance"
        title="KYC, beneficial owners, CTAF declarations."
        subtitle="Operationalising the January 2026 CMF regulation. Every counterparty screened. Every SAR pre-drafted."
        actions={
          <>
            <Button variant="outline">
              <Download className="h-4 w-4" /> CMF circular
            </Button>
            <Button variant="accent">
              <ShieldCheck className="h-4 w-4" /> New KYC case
            </Button>
          </>
        }
      />

      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="grid grid-cols-12 gap-5">
          {/* Row 1 — KPI bento tiles (one dark statement tile, three neutral) */}
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3" tone="dark">
            <KpiBlock label="Active cases" value="47" sub="this quarter" accent />
          </BentoTile>
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3" tone="default">
            <KpiBlock
              label="Sanctions hits"
              value="3"
              sub="awaiting CTAF"
              icon={<AlertTriangle className="h-4 w-4 text-destructive" />}
            />
          </BentoTile>
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3" tone="default">
            <KpiBlock label="PEP matches" value="2" sub="manual review" />
          </BentoTile>
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3" tone="default">
            <KpiBlock label="CTAF drafts" value="5" sub="ready to file" />
          </BentoTile>

          {/* Row 2 — Case detail (left, wide) + Case list (right) */}
          <BentoTile className="col-span-12 lg:col-span-7" tone="default">
            <CaseHeader kase={selected} />
          </BentoTile>
          <BentoTile
            className="col-span-12 lg:col-span-5 lg:row-span-2"
            tone="default"
            padding="none"
          >
            <CaseList cases={CASES} selected={selected} onSelect={setSelected} />
          </BentoTile>

          {/* Row 3 — UBO graph (left, wide, dark) */}
          <BentoTile className="col-span-12 lg:col-span-7" tone="dark">
            <SectionTitle tone="dark" eyebrow="Ownership" title="Beneficial ownership graph" />
            <UBOGraph />
          </BentoTile>

          {/* Row 4 — Screening + CTAF SAR, each half width */}
          <BentoTile className="col-span-12 lg:col-span-6" tone="default">
            <SectionTitle eyebrow="Screening" title="Sanctions & PEP" />
            <div className="mt-5 space-y-2.5">
              <ScreenRow source="OFAC SDN" result="No match" status="ok" />
              <ScreenRow source="UN Consolidated" result="No match" status="ok" />
              <ScreenRow source="EU Sanctions" result="No match" status="ok" />
              <ScreenRow source="CTAF black list" result="No match" status="ok" />
              <ScreenRow
                source="PEP — Tunisia"
                result="Match · M. Ben Salah (Director) — former Minister of Industry 2014–2018"
                status="hit"
              />
              <ScreenRow
                source="Adverse media"
                result="2 articles (Le Maghreb 2019, Realités 2021) — tax dispute, resolved"
                status="warn"
              />
            </div>
          </BentoTile>

          <BentoTile className="col-span-12 lg:col-span-6" tone="default">
            <CTAFDraft kase={selected} />
          </BentoTile>
        </div>
      </div>
    </>
  );
}

/* ──────────────── primitives ──────────────── */

function BentoTile({
  className,
  tone = "default",
  padding = "md",
  children,
}: {
  className?: string;
  tone?: Tone;
  padding?: "none" | "sm" | "md";
  children: React.ReactNode;
}) {
  const toneClass =
    tone === "accent"
      ? "bg-accent text-accent-foreground"
      : tone === "dark"
      ? "bg-foreground text-background"
      : "bg-card text-card-foreground";
  const padClass = padding === "none" ? "p-0" : padding === "sm" ? "p-5" : "p-6";
  return (
    <div
      className={cn(
        "rounded-[1.75rem] border-2 border-foreground shadow-[0_6px_0_0_var(--color-foreground)] overflow-hidden",
        toneClass,
        padClass,
        className,
      )}
    >
      {children}
    </div>
  );
}

function SectionTitle({
  eyebrow,
  title,
  tone = "default",
}: {
  eyebrow: string;
  title: string;
  tone?: Tone;
}) {
  return (
    <div className="mb-1">
      <div
        className={cn(
          "text-[11px] font-bold uppercase tracking-[0.14em]",
          tone === "dark" ? "text-background/60" : "text-foreground/60",
        )}
      >
        {eyebrow}
      </div>
      <h3 className="mt-1 font-display text-lg font-semibold leading-tight">{title}</h3>
    </div>
  );
}

function KpiBlock({
  label,
  value,
  sub,
  icon,
  accent = false,
}: {
  label: string;
  value: string;
  sub: string;
  icon?: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-80">{label}</div>
        {icon}
      </div>
      <div>
        <div className="font-display text-5xl font-semibold leading-none tracking-tight">{value}</div>
        <div className="mt-2 flex items-center gap-2">
          {accent && <span className="h-1 w-6 rounded-full bg-accent" />}
          <span className="text-xs font-mono opacity-70">{sub}</span>
        </div>
      </div>
    </div>
  );
}

/* ──────────────── case list ──────────────── */

function CaseList({
  cases,
  selected,
  onSelect,
}: {
  cases: typeof CASES;
  selected: (typeof CASES)[number];
  onSelect: (c: (typeof CASES)[number]) => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b-2 border-foreground px-5 py-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
            Cases
          </div>
          <div className="font-display text-lg font-semibold">Active queue · {cases.length}</div>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input className="h-10 w-44 pl-9 text-xs" placeholder="Search…" />
        </div>
      </div>
      <ul className="flex-1 divide-y-2 divide-foreground/10 overflow-y-auto">
        {cases.map((c) => {
          const isSelected = selected.id === c.id;
          return (
            <li key={c.id}>
              <button
                onClick={() => onSelect(c)}
                className={cn(
                  "relative flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors",
                  isSelected ? "bg-muted" : "hover:bg-muted/60",
                )}
              >
                {isSelected && (
                  <span
                    aria-hidden
                    className="absolute left-0 top-2 bottom-2 w-1.5 rounded-r-full bg-accent"
                  />
                )}
                <div
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl border-2 border-foreground text-xs font-bold",
                    isSelected ? "bg-foreground text-background" : "bg-background",
                  )}
                >
                  {c.name
                    .split(" ")
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join("")}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{c.name}</div>
                  <div className="truncate font-mono text-[10px] text-muted-foreground">
                    {c.id} · {c.owners} UBOs
                  </div>
                </div>
                <StatusPill status={c.status} hits={c.hits} risk={c.risk} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ──────────────── case detail blocks ──────────────── */

function CaseHeader({ kase }: { kase: (typeof CASES)[number] }) {
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            {kase.id}
          </div>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">{kase.name}</h2>
        </div>
        <StatusPill status={kase.status} hits={kase.hits} risk={kase.risk} />
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Stat label="Risk score" value={kase.risk.toFixed(2)} />
        <Stat label="UBOs identified" value={String(kase.owners)} />
        <Stat label="Holding depth" value="3 layers" />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border-2 border-foreground bg-background p-4">
      <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
        {label}
      </div>
      <div className="mt-1.5 font-display text-2xl font-semibold leading-none">{value}</div>
    </div>
  );
}

/* ──────────────── UBO graph (now on dark surface) ──────────────── */

function UBOGraph() {
  return (
    <div className="mt-4 rounded-2xl border-2 border-background/20 bg-background/5 p-4">
      <svg viewBox="0 0 600 220" className="w-full h-auto">
        <text x="10" y="20" style={{ fontSize: 9, fontFamily: "var(--font-mono)", fill: "rgba(243,243,243,0.55)" }}>
          L0 · target
        </text>
        <text x="10" y="100" style={{ fontSize: 9, fontFamily: "var(--font-mono)", fill: "rgba(243,243,243,0.55)" }}>
          L1 · holdings
        </text>
        <text x="10" y="180" style={{ fontSize: 9, fontFamily: "var(--font-mono)", fill: "rgba(243,243,243,0.55)" }}>
          L2 · UBOs
        </text>

        <Node x={290} y={30} label="GrouPro Holding" sub="100%" tone="accent" />
        <Node x={140} y={110} label="GrouPro SPV A (LU)" sub="55%" />
        <Node x={300} y={110} label="GrouPro Tunisie SARL" sub="30%" />
        <Node x={460} y={110} label="Atlas Investments" sub="15%" />

        <Node x={70} y={190} label="J. Belkhodja" sub="42%" />
        <Node x={210} y={190} label="M. Ben Salah" sub="13%" tone="warn" />
        <Node x={350} y={190} label="K. Trabelsi" sub="30%" />
        <Node x={490} y={190} label="Atlas Trust (CH)" sub="15%" tone="warn" />

        <Edge x1={310} y1={45} x2={170} y2={97} />
        <Edge x1={320} y1={45} x2={325} y2={97} />
        <Edge x1={330} y1={45} x2={485} y2={97} />
        <Edge x1={155} y1={125} x2={95} y2={177} />
        <Edge x1={165} y1={125} x2={230} y2={177} />
        <Edge x1={325} y1={125} x2={370} y2={177} />
        <Edge x1={485} y1={125} x2={510} y2={177} />
      </svg>
    </div>
  );
}

function Node({
  x,
  y,
  label,
  sub,
  tone = "default",
}: {
  x: number;
  y: number;
  label: string;
  sub: string;
  tone?: "accent" | "warn" | "default";
}) {
  const fill =
    tone === "accent" ? "var(--color-accent)" : tone === "warn" ? "#E94F4F" : "rgba(243,243,243,0.95)";
  const stroke = "rgba(243,243,243,0.85)";
  const text = tone === "warn" ? "#FFFFFF" : "var(--color-foreground)";
  return (
    <g>
      <rect
        x={x - 60}
        y={y - 14}
        width={120}
        height={28}
        rx={10}
        fill={fill}
        stroke={stroke}
        strokeWidth={1.5}
      />
      <text x={x} y={y - 1} textAnchor="middle" style={{ fontSize: 9, fontWeight: 700, fill: text }}>
        {label}
      </text>
      <text
        x={x}
        y={y + 10}
        textAnchor="middle"
        style={{ fontSize: 8, fill: text, opacity: 0.75, fontFamily: "var(--font-mono)" }}
      >
        {sub}
      </text>
    </g>
  );
}

function Edge({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(243,243,243,0.4)" strokeWidth={1.3} />;
}

/* ──────────────── screening row + status pill ──────────────── */

function ScreenRow({
  source,
  result,
  status,
}: {
  source: string;
  result: string;
  status: "ok" | "warn" | "hit";
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border-2 border-foreground bg-background p-3">
      <span
        className={cn(
          "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border-2 border-foreground",
          status === "ok" && "bg-accent",
          status === "warn" && "bg-background",
          status === "hit" && "bg-destructive",
        )}
      />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">{source}</div>
        <div className="text-xs text-muted-foreground leading-snug">{result}</div>
      </div>
      {status === "hit" && <Badge variant="destructive">Hit</Badge>}
      {status === "warn" && <Badge variant="warning">Review</Badge>}
      {status === "ok" && <Badge variant="success">Clear</Badge>}
    </div>
  );
}

function StatusPill({ status, hits, risk }: { status: string; hits: number; risk: number }) {
  if (status === "alert")
    return (
      <Badge variant="destructive">
        <AlertTriangle className="h-3 w-3" />
        {hits} hit{hits > 1 ? "s" : ""}
      </Badge>
    );
  if (status === "in-review")
    return (
      <Badge variant={risk > 0.5 ? "warning" : "info"}>risk {risk.toFixed(2)}</Badge>
    );
  return (
    <Badge variant="success">
      <CheckCircle2 className="h-3 w-3" />
      clear
    </Badge>
  );
}

/* ──────────────── CTAF SAR tile (lime) ──────────────── */

function CTAFDraft({ kase }: { kase: (typeof CASES)[number] }) {
  return (
    <div className="flex h-full flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <SectionTitle eyebrow="CTAF" title="Pre-drafted SAR" />
          <p className="mt-1 font-mono text-[11px] text-foreground/60">
            v3.1 · {kase.id} · awaiting compliance officer
          </p>
        </div>
        <Badge variant="accent">ready</Badge>
      </div>

      <div className="rounded-2xl border-2 border-foreground bg-background p-5 font-mono text-[11px] leading-relaxed text-foreground">
        <div className="font-display text-sm font-semibold">DÉCLARATION DE SOUPÇON</div>
        <div className="mt-0.5 text-[10px] uppercase tracking-wider text-foreground/60">
          Commission Tunisienne des Analyses Financières
        </div>
        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2">
          <Row k="Déclarant" v="AfricInvest Tunisia" />
          <Row k="Date" v="2026-05-16" />
          <Row k="Réf" v={kase.id} />
          <Row k="Régulation" v="CMF 2026-01 art. 12" />
        </div>
        <div className="mt-4">
          <div className="text-foreground/60">Contrepartie :</div>
          <div className="mt-0.5">{kase.name} · 12 UBOs · 3 niveaux</div>
        </div>
        <div className="mt-3">
          <div className="text-foreground/60">Motif :</div>
          <div className="mt-0.5">
            Dirigeant PEP Tunisie (M. Ben Salah). Structure offshore via SPV Luxembourg
            (55%) et Atlas Trust Suisse (15%) sans justification économique apparente.
          </div>
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm">
          <FileText className="h-3.5 w-3.5" /> .docx
        </Button>
        <Button variant="primary" size="sm">
          Sign & file <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="w-16 shrink-0 text-foreground/60">{k}</span>
      <span className="truncate">{v}</span>
    </div>
  );
}
