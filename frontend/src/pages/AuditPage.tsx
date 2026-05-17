import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ScrollText,
  ChevronRight,
  Search,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Filter,
  Loader2,
} from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import { getAuditRuns, type AuditRun } from "@/lib/api";

type Step = {
  tool: string;
  input: string;
  result: string;
  status: "ok" | "warn" | "fail";
  durationMs: number;
  cite: string;
  cite_url?: string;
};

type Run = {
  id: string;
  ts: string;
  agent: string;
  case: string;
  trigger: string;
  steps: Step[];
  output?: string;
};

function adaptRun(r: AuditRun): Run {
  const agent = (r.agent ?? "agent").replace(/^\w/, (c) => c.toUpperCase());
  const company = r.company ?? "—";
  return {
    id: r.id,
    ts: (r.finished_at ?? r.started_at).replace("T", " "),
    agent,
    case: company,
    trigger: r.trigger ?? "manual",
    output: r.deliverable?.filename,
    steps: r.steps.map((s) => ({
      tool: s.tool,
      input: stringifyInput(s.input),
      result: s.result ?? "",
      status: s.ok ? "ok" : "fail",
      durationMs: s.ms ?? 0,
      cite: `${agent.toLowerCase()} · ${s.ts.replace("T", " ")}`,
    })),
  };
}

function stringifyInput(input: unknown): string {
  if (input == null) return "";
  if (typeof input === "string") return input;
  try {
    return JSON.stringify(input);
  } catch {
    return String(input);
  }
}

const MOCK_RUNS: Run[] = [
  {
    id: "R-9203",
    ts: "2026-05-16 14:08:32",
    agent: "Rakib",
    case: "AVT-014 · Anava SARL",
    trigger: "FEC export 30-04-2026 uploaded",
    output: "advisory_AVT-014.docx",
    steps: [
      { tool: "read_fec(company_id='AVT-014')", input: "fec_2026_04.csv", result: "1024 entries parsed · plan comptable tunisien", status: "ok", durationMs: 412, cite: "FEC export 30-04-2026" },
      { tool: "normalise_to_plan_pcg()", input: "trial_balance", result: "normalised · 100% reconciliation", status: "ok", durationMs: 87, cite: "Plan comptable tunisien (PCT 2014)" },
      { tool: "compute_distress_signals()", input: "AVT-014", result: "{cash: -0.42, wc: -0.31, margin: -0.18, deadline: -0.12}", status: "warn", durationMs: 156, cite: "Internal distress model v2.4" },
      { tool: "compare_business_plan()", input: "BP v2.1", result: "deviation: -34% on Q1 revenue", status: "warn", durationMs: 92, cite: "Business plan v2.1 (12-01-2026)" },
      { tool: "extract_clauses_from_oca()", input: "oca_anava.pdf", result: "12 clauses · 3 covenant triggers identified", status: "ok", durationMs: 1240, cite: "OCA Anava §8.2, §11.4, §14.1" },
      { tool: "draft_advisory_letter()", input: "AVT-014", result: "letter generated · template v2.4", status: "ok", durationMs: 2891, cite: "Template v2.4 · fund signature line" },
    ],
  },
  {
    id: "R-9202",
    ts: "2026-05-16 13:51:17",
    agent: "Hakim",
    case: "HK-2026-045 · GrouPro Holding",
    trigger: "New counterparty onboarding",
    output: "ctaf_HK-2026-045.pdf",
    steps: [
      { tool: "parse_registration_cert()", input: "groupro_extrait_rne.pdf", result: "12 directors · 3 holding layers identified", status: "ok", durationMs: 1450, cite: "RNE extrait 2024-03-12" },
      { tool: "build_ubo_graph()", input: "GrouPro Holding", result: "7 UBOs identified · 100% ownership traced", status: "ok", durationMs: 320, cite: "Acte constitutif art. 4" },
      { tool: "screen_pep(name='M. Ben Salah', dob='1962-08-04')", input: "PEP query", result: "HIT · former Minister of Industry 2014–2018", status: "warn", durationMs: 230, cite: "PEP Tunisia list · 2026-05" },
      { tool: "screen_sanctions_lists()", input: "all 12 individuals", result: "OFAC clear · UN clear · EU clear", status: "ok", durationMs: 870, cite: "OFAC SDN 2026-05-15" },
      { tool: "score_risk()", input: "case context", result: "composite 0.78 · alert threshold", status: "fail", durationMs: 65, cite: "CMF circulaire 2026-01 §12.3" },
      { tool: "draft_ctaf_sar()", input: "HK-2026-045", result: "SAR template populated · awaiting CO review", status: "ok", durationMs: 1840, cite: "Template SAR-CTAF v3.1" },
    ],
  },
  {
    id: "R-9201",
    ts: "2026-05-16 11:22:08",
    agent: "Tahir",
    case: "AVT-021 · Médi-Tex",
    trigger: "Adverse media event detected",
    output: "esg_q1_meditex.docx",
    steps: [
      { tool: "monitor_adverse_media()", input: "Médi-Tex", result: "1 article flagged · La Presse 2026-04-22", status: "warn", durationMs: 540, cite: "mediatracker.tn · 2026-04-22" },
      { tool: "fetch_principle_evidence(p=4)", input: "labour records", result: "5 documents pulled · BIRH filing 2026-Q1", status: "ok", durationMs: 380, cite: "BIRH labour filings 2026-Q1" },
      { tool: "rescore_principles()", input: "AVT-021", result: "P4 dropped 0.61 → 0.43", status: "warn", durationMs: 124, cite: "UN Global Compact principles" },
      { tool: "draft_esg_section()", input: "AVT-021 Q1", result: "narrative + drift alert generated", status: "ok", durationMs: 2210, cite: "Template ESG-DFI v1.2" },
    ],
  },
];

const AGENTS = ["all", "Hakim", "Rakib", "Tahir", "Khariq"] as const;

export function AuditPage() {
  const [filter, setFilter] = useState<(typeof AGENTS)[number]>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [isMock, setIsMock] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    getAuditRuns()
      .then((data) => {
        if (cancelled) return;
        if (data.length === 0) {
          setRuns(MOCK_RUNS);
          setIsMock(true);
        } else {
          setRuns(data.map(adaptRun));
          setIsMock(false);
        }
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message);
        setRuns(MOCK_RUNS);
        setIsMock(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const allRuns = runs ?? [];
  useEffect(() => {
    if (open === null && allRuns.length > 0) setOpen(allRuns[0].id);
  }, [allRuns, open]);

  const visible = useMemo(() => {
    let v = filter === "all" ? allRuns : allRuns.filter((r) => r.agent === filter);
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      v = v.filter(
        (r) =>
          r.id.toLowerCase().includes(q) ||
          r.case.toLowerCase().includes(q) ||
          r.trigger.toLowerCase().includes(q) ||
          r.steps.some((s) => s.tool.toLowerCase().includes(q)),
      );
    }
    return v;
  }, [allRuns, filter, query]);

  const cleanCount = allRuns.filter((r) => !r.steps.some((s) => s.status !== "ok")).length;
  const warnCount = allRuns.filter(
    (r) => r.steps.some((s) => s.status === "warn") && !r.steps.some((s) => s.status === "fail"),
  ).length;
  const failCount = allRuns.filter((r) => r.steps.some((s) => s.status === "fail")).length;

  return (
    <>
      <PageHeader
        eyebrow="Audit Trail"
        title="Every decision, every citation, every paragraph."
        subtitle="Nothing is a black box. A regulator, a CAC, or your compliance officer can audit any Wakil output and trace it back to source."
      />

      <div className="mx-auto max-w-7xl px-6 py-8">
        {(isMock || error) && (
          <div className="mb-5 flex items-center gap-3 rounded-2xl border-2 border-foreground bg-card px-4 py-3 text-xs">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              {error
                ? `Showing demo data — failed to load audit log: ${error}`
                : "No agent runs recorded yet — showing demo data. Trigger an agent from the Inbox to populate the audit log."}
            </span>
          </div>
        )}
        {runs === null && (
          <div className="mb-5 flex items-center gap-3 rounded-2xl border-2 border-foreground bg-card px-4 py-3 text-xs">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            <span>Loading audit trail…</span>
          </div>
        )}
        <div className="grid grid-cols-12 gap-5">
          {/* KPI row */}
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3" tone="dark">
            <KpiBlock label="Total runs" value={String(allRuns.length)} sub="last 24h" accent />
          </BentoTile>
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3">
            <KpiBlock label="Clean" value={String(cleanCount)} sub="all green" />
          </BentoTile>
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3">
            <KpiBlock label="Warnings" value={String(warnCount)} sub="review" />
          </BentoTile>
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3">
            <KpiBlock
              label="Alerts"
              value={String(failCount)}
              sub="manual sign-off"
              destructive
            />
          </BentoTile>

          {/* Filter bar */}
          <BentoTile className="col-span-12" padding="sm">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-foreground bg-accent">
                <ScrollText className="h-4 w-4" />
              </div>
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
                Filter by agent
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {AGENTS.map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={cn(
                      "rounded-full border-2 border-foreground px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em] transition-colors",
                      filter === f
                        ? "bg-foreground text-background"
                        : "bg-background hover:bg-muted",
                    )}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <div className="ml-auto flex items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="h-10 w-56 pl-9 text-xs"
                    placeholder="Search runs…"
                  />
                </div>
                <button className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-foreground bg-background hover:bg-muted">
                  <Filter className="h-4 w-4" />
                </button>
              </div>
            </div>
          </BentoTile>

          {/* Run cards */}
          {visible.length === 0 && runs !== null && (
            <div className="col-span-12">
              <BentoTile padding="md">
                <div className="text-center text-sm text-muted-foreground">
                  No runs match the current filter.
                </div>
              </BentoTile>
            </div>
          )}
          {visible.map((run) => (
            <div key={run.id} className="col-span-12">
              <RunCard
                run={run}
                isOpen={open === run.id}
                toggle={() => setOpen(open === run.id ? null : run.id)}
              />
            </div>
          ))}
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
  tone?: "default" | "accent" | "dark";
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

function KpiBlock({
  label,
  value,
  sub,
  accent = false,
  destructive = false,
}: {
  label: string;
  value: string;
  sub: string;
  accent?: boolean;
  destructive?: boolean;
}) {
  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-70">{label}</div>
      <div>
        <div
          className={cn(
            "font-display text-4xl font-semibold leading-none tracking-tight tabular-nums",
            destructive && "text-destructive",
          )}
        >
          {value}
        </div>
        <div className="mt-3 flex items-center gap-2">
          {accent && <span className="h-1 w-6 rounded-full bg-accent" />}
          <span className="text-[11px] font-mono opacity-70">{sub}</span>
        </div>
      </div>
    </div>
  );
}

function RunCard({
  run,
  isOpen,
  toggle,
}: {
  run: Run;
  isOpen: boolean;
  toggle: () => void;
}) {
  const totalMs = run.steps.reduce((a, s) => a + s.durationMs, 0);
  const hasFail = run.steps.some((s) => s.status === "fail");
  const hasWarn = run.steps.some((s) => s.status === "warn");
  return (
    <div className="overflow-hidden rounded-[1.75rem] border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <button
        onClick={toggle}
        className="flex w-full items-center gap-4 px-6 py-5 text-left transition-colors hover:bg-muted/50"
      >
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-foreground transition-transform",
            isOpen ? "bg-accent rotate-90" : "bg-background",
          )}
        >
          <ChevronRight className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-muted-foreground">{run.id}</span>
            <Badge variant="outline">{run.agent}</Badge>
            <span className="font-semibold">{run.case}</span>
            {hasFail && <Badge variant="destructive">alert</Badge>}
            {!hasFail && hasWarn && <Badge variant="warning">warning</Badge>}
            {!hasFail && !hasWarn && <Badge variant="accent">clean</Badge>}
          </div>
          <div className="mt-1 font-mono text-[11px] text-muted-foreground">
            trigger: {run.trigger} · {run.steps.length} steps · {totalMs}ms · {run.ts}
          </div>
        </div>
        {run.output && (
          <div className="hidden items-center gap-1.5 rounded-full border-2 border-foreground bg-background px-3 py-1.5 font-mono text-[11px] font-semibold md:flex">
            <span className="max-w-xs truncate">→ {run.output}</span>
            <ExternalLink className="h-3 w-3" />
          </div>
        )}
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t-2 border-foreground"
          >
            <ol className="divide-y-2 divide-foreground/10 bg-muted/40">
              {run.steps.map((s, i) => (
                <li key={i} className="px-6 py-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-foreground bg-background font-mono text-[10px] font-bold">
                      {String(i + 1).padStart(2, "0")}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <StatusIcon status={s.status} />
                        <code className="font-mono text-xs font-semibold">{s.tool}</code>
                        <span className="ml-auto font-mono text-[10px] text-muted-foreground tabular-nums">
                          {s.durationMs}ms
                        </span>
                      </div>
                      <div className="mt-2 grid gap-1.5 text-xs sm:grid-cols-2">
                        <div className="rounded-xl border-2 border-foreground/15 bg-background px-3 py-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            input
                          </span>
                          <div className="font-mono text-[11px]">{s.input}</div>
                        </div>
                        <div className="rounded-xl border-2 border-foreground/15 bg-background px-3 py-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            result
                          </span>
                          <div className="font-mono text-[11px]">{s.result}</div>
                        </div>
                      </div>
                      <div className="mt-2 inline-flex items-center gap-2 rounded-full border-2 border-foreground bg-accent px-3 py-1 font-mono text-[10px] font-semibold text-accent-foreground">
                        <span>↳</span>
                        <span>{s.cite}</span>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            {run.output && (
              <div className="flex items-center gap-3 border-t-2 border-foreground bg-foreground px-6 py-4 text-background">
                <CheckCircle2 className="h-4 w-4 text-accent" />
                <span className="text-sm">
                  Produced{" "}
                  <code className="font-mono font-semibold text-accent">{run.output}</code> —
                  citations preserved on every section.
                </span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatusIcon({ status }: { status: Step["status"] }) {
  if (status === "ok") return <CheckCircle2 className="h-4 w-4 text-accent-foreground bg-accent rounded-full p-0.5" />;
  if (status === "warn")
    return <AlertCircle className="h-4 w-4 text-foreground" />;
  return <AlertCircle className="h-4 w-4 text-destructive" />;
}
