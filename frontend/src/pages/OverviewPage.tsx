import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  TrendingUp,
  AlertTriangle,
  FileCheck2,
  Sparkles,
  ChevronRight,
  Clock,
} from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";

type Tone = "default" | "accent" | "dark";

export function OverviewPage() {
  return (
    <>
      <PageHeader
        eyebrow="Workspace · AfricInvest Tunisia"
        title="Good evening, Mehdi."
        subtitle="3 alerts since this morning. 12 deliverables drafted overnight. Pick one up."
        actions={
          <>
            <Button variant="outline">
              <Sparkles className="h-4 w-4" /> Ask Wakil
            </Button>
            <Button variant="accent">
              <FileCheck2 className="h-4 w-4" /> Open inbox (12)
            </Button>
          </>
        }
      />

      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="grid grid-cols-12 gap-5">
          <KPIRow />

          {/* Agent activity (wide) + alerts/drafts sidebar */}
          <BentoTile
            className="col-span-12 lg:col-span-8 lg:row-span-2"
            tone="default"
            padding="none"
          >
            <AgentActivity />
          </BentoTile>

          <BentoTile className="col-span-12 lg:col-span-4" tone="dark">
            <PriorityAlerts />
          </BentoTile>

          <BentoTile
            className="col-span-12 lg:col-span-4"
            tone="default"
            padding="none"
          >
            <RecentDeliverables />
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
  trailing,
}: {
  eyebrow: string;
  title: string;
  tone?: Tone;
  trailing?: React.ReactNode;
}) {
  const eyebrowColor = tone === "dark" ? "text-background/60" : "text-foreground/60";
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <div
          className={cn(
            "text-[11px] font-bold uppercase tracking-[0.14em]",
            eyebrowColor,
          )}
        >
          {eyebrow}
        </div>
        <h3 className="mt-1 font-display text-lg font-semibold leading-tight">{title}</h3>
      </div>
      {trailing}
    </div>
  );
}

/* ──────────────── KPI row ──────────────── */

function KPIRow() {
  const stats = [
    {
      label: "Portfolio companies",
      value: "47",
      sub: "across 4 vintages",
      trend: "+2 YTD",
      tone: "neutral" as const,
      icon: TrendingUp,
    },
    {
      label: "Distress score (avg)",
      value: "0.31",
      sub: "low · stable",
      trend: "−0.04 vs Q4",
      tone: "good" as const,
      icon: TrendingUp,
    },
    {
      label: "Open compliance cases",
      value: "12",
      sub: "3 awaiting CTAF",
      trend: "+3 this week",
      tone: "warn" as const,
      icon: AlertTriangle,
    },
    {
      label: "Drafts ready to sign",
      value: "12",
      sub: "in your inbox",
      trend: "+5 today",
      tone: "good" as const,
      icon: FileCheck2,
    },
  ];
  return (
    <>
      {stats.map((s, i) => {
        const isDark = i === 3;
        return (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={cn(
              "col-span-12 sm:col-span-6 lg:col-span-3",
              "rounded-[1.75rem] border-2 border-foreground shadow-[0_6px_0_0_var(--color-foreground)] p-6",
              isDark ? "bg-foreground text-background" : "bg-card text-card-foreground",
            )}
          >
            <div className="flex items-start justify-between">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-70">
                {s.label}
              </div>
              <s.icon
                className={cn(
                  "h-4 w-4",
                  isDark
                    ? "text-accent"
                    : s.tone === "good"
                    ? "text-foreground"
                    : s.tone === "warn"
                    ? "text-destructive"
                    : "text-foreground/60",
                )}
              />
            </div>
            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-display text-5xl font-semibold leading-none tracking-tight">
                {s.value}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              {isDark && <span className="h-1 w-6 rounded-full bg-accent" />}
              <span className="text-[11px] font-mono opacity-70">{s.trend}</span>
              <span className="text-[11px] opacity-50">·</span>
              <span className="text-[11px] opacity-70">{s.sub}</span>
            </div>
          </motion.div>
        );
      })}
    </>
  );
}

/* ──────────────── Agent activity feed ──────────────── */

function AgentActivity() {
  const events = [
    {
      agent: "Hakim",
      tone: "info" as const,
      title: "Beneficial owner chain refreshed · Anava SARL",
      detail: "Layered through 3 holdings · 7 ultimate beneficiaries identified · 0 sanctions match",
      time: "2 min ago",
    },
    {
      agent: "Rakib",
      tone: "warning" as const,
      title: "Distress score crossed 0.70 · AVT-014",
      detail: "Working capital trajectory negative since Feb · advisory letter pre-drafted",
      time: "18 min ago",
    },
    {
      agent: "Tahir",
      tone: "info" as const,
      title: "ESG drift alert · Medi-Tex",
      detail: "Principle 4 (labour) → score dropped 0.18 after April incident filing",
      time: "1 h ago",
    },
    {
      agent: "Khariq",
      tone: "gold" as const,
      title: "2 portfolio companies cross the exit-readiness threshold",
      detail: "Société A · Société C · holding period > 5y · acquirer shortlist drafted",
      time: "3 h ago",
    },
    {
      agent: "Hakim",
      tone: "destructive" as const,
      title: "PEP match · pending review",
      detail: "Counterparty director matches Tunisian PEP list (former minister, 2018)",
      time: "5 h ago",
    },
    {
      agent: "Rakib",
      tone: "info" as const,
      title: "Q1 factsheet generated · 6 companies",
      detail: "Auto-refreshed from FEC export 30-04 · awaiting your sign-off",
      time: "8 h ago",
    },
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b-2 border-foreground px-6 py-5">
        <SectionTitle eyebrow="Live · last 24h" title="Agent activity" />
        <Link
          to="/app/audit"
          className="inline-flex items-center gap-1 rounded-full border-2 border-foreground bg-background px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] hover:bg-muted"
        >
          Audit trail <ChevronRight className="h-3 w-3" />
        </Link>
      </div>
      <ul className="flex-1 divide-y-2 divide-foreground/10">
        {events.map((e, i) => (
          <motion.li
            key={i}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.05 }}
            className="flex items-start gap-4 p-5 hover:bg-muted/40 transition-colors"
          >
            <span
              className={cn(
                "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border-2 border-foreground",
                e.tone === "info" && "bg-background",
                e.tone === "warning" && "bg-background",
                e.tone === "destructive" && "bg-destructive",
                e.tone === "gold" && "bg-accent",
              )}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{e.agent}</Badge>
                <span className="text-sm font-semibold">{e.title}</span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground leading-snug">{e.detail}</p>
            </div>
            <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] text-muted-foreground">
              <Clock className="h-3 w-3" />
              {e.time}
            </span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

/* ──────────────── Priority alerts (dark tile) ──────────────── */

function PriorityAlerts() {
  const alerts = [
    { title: "PEP match · awaiting review", agent: "Hakim", severity: "high" as const },
    { title: "Distress 0.71 · AVT-014", agent: "Rakib", severity: "high" as const },
    { title: "ESG drift · Medi-Tex labour", agent: "Tahir", severity: "med" as const },
  ];
  return (
    <div className="flex h-full flex-col">
      <SectionTitle
        tone="dark"
        eyebrow="3 priority items"
        title="Needs you today"
      />
      <ul className="mt-5 flex-1 space-y-3">
        {alerts.map((a) => (
          <li
            key={a.title}
            className="flex items-center gap-3 rounded-2xl border-2 border-background/15 bg-background/5 px-4 py-3"
          >
            <span
              className={cn(
                "h-2.5 w-2.5 shrink-0 rounded-full border-2 border-background",
                a.severity === "high" ? "bg-destructive" : "bg-accent",
              )}
            />
            <span className="flex-1 text-sm font-medium leading-tight">{a.title}</span>
            <span className="rounded-full border border-background/25 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-background/75">
              {a.agent}
            </span>
          </li>
        ))}
      </ul>
      <Button variant="accent" size="sm" className="mt-5 w-full">
        View all <ArrowRight className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

/* ──────────────── Recent deliverables ──────────────── */

function RecentDeliverables() {
  const docs = [
    { name: "advisory_AVT-014.docx", agent: "Rakib", time: "12 min" },
    { name: "ctaf_draft_2026-05-15.pdf", agent: "Hakim", time: "1 h" },
    { name: "esg_q1_meditex.docx", agent: "Tahir", time: "3 h" },
    { name: "exit_teaser_societe_a.docx", agent: "Khariq", time: "6 h" },
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="border-b-2 border-foreground px-6 py-5">
        <SectionTitle eyebrow="Drafts awaiting sign-off" title="Fresh from the factory" />
      </div>
      <ul className="flex-1 divide-y-2 divide-foreground/10">
        {docs.map((d) => (
          <li
            key={d.name}
            className="group flex items-center gap-3 px-6 py-3.5 hover:bg-muted/50 transition-colors cursor-pointer"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-foreground bg-background">
              <FileCheck2 className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-mono text-xs">{d.name}</div>
              <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                {d.agent} · {d.time}
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 text-foreground/40 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </li>
        ))}
      </ul>
    </div>
  );
}

