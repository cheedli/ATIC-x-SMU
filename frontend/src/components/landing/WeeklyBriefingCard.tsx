/**
 * Reminders feed — mounted at the top of /app.
 *
 * One scannable column of "do this now" cards: companies needing attention,
 * APII deadlines coming up, fresh agent runs to review, etc. Each item has
 * an icon, a one-line action, a context line, a due-by hint, and a link to
 * the relevant workspace. The previous heavy digest layout is gone — this
 * reads like an inbox.
 *
 * Sources:
 *   - `listDecisions(fund)` → low-score companies, missing scores.
 *   - `getWeeklyBriefing(fund)` → alerts/wins from the last 7 days.
 *   - `getRecentActivity(fund)` → newly finished runs to acknowledge.
 *
 * Items are de-duplicated by company+kind and sorted by urgency.
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Bell,
  AlertTriangle,
  Clock,
  FileSignature,
  TrendingDown,
  Sparkles,
  CheckCircle2,
  ArrowUpRight,
  Landmark,
} from "lucide-react";
import { useFund } from "@/contexts/FundContext";
import {
  getWeeklyBriefing,
  listDecisions,
  getRecentActivity,
  getPortfolio,
  type WeeklyBriefing,
  type ActivityItemEntry,
  type PortfolioCompany,
} from "@/lib/api";
import {
  bandFor,
  type DecisionComposite,
} from "@/lib/decision";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type ReminderKind = "alert" | "deadline" | "review" | "decline" | "win" | "missing";

type Reminder = {
  id: string;
  kind: ReminderKind;
  title: string;
  detail: string;
  due?: string;
  to: string;
  urgency: number; // higher = more urgent, used for sort
};

function relativeFrench(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const diff = Date.now() - t;
  const minutes = Math.round(diff / 60_000);
  const hours = Math.round(diff / 3_600_000);
  const days = Math.round(diff / 86_400_000);
  if (minutes < 5) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  if (hours < 24) return `il y a ${hours} h`;
  if (days === 1) return "hier";
  if (days < 7) return `il y a ${days} j`;
  return `il y a ${Math.round(days / 7)} sem`;
}

function parseFrDate(text: string): Date | null {
  const m = text.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (!m) return null;
  const [, d, mo, y] = m;
  const dt = new Date(Number(y), Number(mo) - 1, Number(d));
  return Number.isFinite(dt.getTime()) ? dt : null;
}

function daysUntil(date: Date): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((date.getTime() - today.getTime()) / 86_400_000);
}

function dueLabel(days: number): string {
  if (days < 0) return `en retard de ${Math.abs(days)} j`;
  if (days === 0) return "aujourd'hui";
  if (days === 1) return "demain";
  if (days <= 14) return `dans ${days} j`;
  if (days <= 60) return `dans ${days} j`;
  return `dans ${Math.round(days / 30)} mois`;
}

const KIND_META: Record<
  ReminderKind,
  { Icon: typeof Bell; tone: "danger" | "warn" | "info" | "ok"; label: string }
> = {
  alert: { Icon: AlertTriangle, tone: "danger", label: "Alerte" },
  deadline: { Icon: Clock, tone: "warn", label: "Échéance" },
  review: { Icon: FileSignature, tone: "info", label: "À valider" },
  decline: { Icon: TrendingDown, tone: "warn", label: "Score en baisse" },
  win: { Icon: CheckCircle2, tone: "ok", label: "Progrès" },
  missing: { Icon: Sparkles, tone: "info", label: "À lancer" },
};

const TONE_CLASSES: Record<
  "danger" | "warn" | "info" | "ok",
  { row: string; iconBox: string; badge: string }
> = {
  danger: {
    row: "border-destructive/40 bg-destructive/5 hover:border-destructive",
    iconBox: "bg-destructive text-destructive-foreground border-destructive",
    badge: "bg-destructive/15 text-destructive border-destructive/40",
  },
  warn: {
    row: "border-foreground/15 hover:border-foreground",
    iconBox: "bg-accent border-foreground",
    badge: "bg-accent/30 text-foreground border-foreground/30",
  },
  info: {
    row: "border-foreground/15 hover:border-foreground",
    iconBox: "bg-foreground text-background border-foreground",
    badge: "bg-foreground/10 text-foreground border-foreground/30",
  },
  ok: {
    row: "border-foreground/15 hover:border-foreground",
    iconBox: "bg-background border-foreground",
    badge: "bg-muted text-foreground/70 border-foreground/30",
  },
};

export function WeeklyBriefingCard() {
  const { fundId, fund } = useFund();
  const t = useT();
  const [briefing, setBriefing] = useState<WeeklyBriefing | null>(null);
  const [decisions, setDecisions] = useState<DecisionComposite[]>([]);
  const [activity, setActivity] = useState<ActivityItemEntry[]>([]);
  const [companies, setCompanies] = useState<PortfolioCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.allSettled([
      getWeeklyBriefing(fundId),
      listDecisions(fundId),
      getRecentActivity(fundId, 10),
      getPortfolio(undefined, fundId),
    ]).then(([b, d, a, c]) => {
      if (!alive) return;
      if (b.status === "fulfilled") setBriefing(b.value);
      if (d.status === "fulfilled") setDecisions(d.value.items);
      if (a.status === "fulfilled") setActivity(a.value.items);
      if (c.status === "fulfilled") setCompanies(c.value);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [fundId]);

  const reminders = useMemo<Reminder[]>(() => {
    const out: Reminder[] = [];
    const seen = new Set<string>();

    // 1. Alerts (low scores from the weekly briefing).
    (briefing?.alerts || []).forEach((a) => {
      const reco = (a.recommendation || bandFor(a.composite)) as string;
      const key = `alert-${a.company}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({
        id: key,
        kind: "alert",
        title: `${a.company} a besoin d'attention`,
        detail:
          a.composite != null
            ? `Score décision ${a.composite.toFixed(0)} · ${reco}`
            : `Verdict ${reco}`,
        to: `/app/company/${encodeURIComponent(a.company)}`,
        urgency: 100 - (a.composite ?? 0),
      });
    });

    // 2. APII deadlines parsed from each company's apii_status.
    companies.forEach((c) => {
      const apii = parseFrDate(c.apii_status || "");
      if (!apii) return;
      const days = daysUntil(apii);
      if (days < -30 || days > 60) return; // only flag near horizons
      const key = `apii-${c.name}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({
        id: key,
        kind: "deadline",
        title: `Validité APII · ${c.name}`,
        detail: c.apii_status || "Échéance réglementaire",
        due: dueLabel(days),
        to: `/app/company/${encodeURIComponent(c.name)}`,
        urgency: days < 0 ? 200 : 90 - days,
      });
    });

    // 3. Companies with no decision yet (worth launching an agent on).
    const scoredCompanies = new Set(decisions.map((d) => d.company));
    companies
      .filter((c) => !scoredCompanies.has(c.name))
      .slice(0, 3)
      .forEach((c) => {
        const key = `missing-${c.name}`;
        if (seen.has(key)) return;
        seen.add(key);
        out.push({
          id: key,
          kind: "missing",
          title: `Lancer une analyse · ${c.name}`,
          detail: "Aucun score décision calculé",
          to: `/app/company/${encodeURIComponent(c.name)}`,
          urgency: 40,
        });
      });

    // 4. Recent agent runs to acknowledge / review.
    activity.slice(0, 4).forEach((a) => {
      const key = `review-${a.id}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({
        id: key,
        kind: "review",
        title: `${a.label}`,
        detail: `${a.agent} · ${a.detail || "résultat persistant"}`,
        due: relativeFrench(a.ts),
        to: "/app/audit",
        urgency: 30,
      });
    });

    // 5. Wins — friendly affirmations at the bottom.
    (briefing?.wins || []).slice(0, 2).forEach((w) => {
      const key = `win-${w.company}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({
        id: key,
        kind: "win",
        title: `${w.company} en progrès`,
        detail:
          w.composite != null
            ? `Score ${w.composite.toFixed(0)} · ${w.recommendation}`
            : w.recommendation,
        to: `/app/company/${encodeURIComponent(w.company)}`,
        urgency: 10,
      });
    });

    out.sort((a, b) => b.urgency - a.urgency);
    return out;
  }, [briefing, decisions, activity, companies]);

  if (loading) {
    return (
      <div className="rounded-[1.75rem] border-2 border-foreground bg-card px-6 py-5 shadow-[0_6px_0_0_var(--color-foreground)]">
        <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
          {t("briefing.title")}
        </div>
        <div className="mt-1 font-mono text-xs text-muted-foreground">
          {t("common.loading")}
        </div>
      </div>
    );
  }

  const urgentCount = reminders.filter((r) => r.kind === "alert" || (r.kind === "deadline" && r.due?.includes("retard"))).length;
  const visible = showAll ? reminders : reminders.slice(0, 5);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-[1.75rem] border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)] overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-foreground bg-accent/30 px-6 py-3">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em]">
            Rappels · {fund.name}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[10px] text-foreground/70">
          {urgentCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-destructive bg-destructive/10 px-2 py-0.5 text-destructive">
              <span className="h-1.5 w-1.5 rounded-full bg-destructive animate-pulse" />
              {urgentCount} urgent{urgentCount > 1 ? "s" : ""}
            </span>
          )}
          <span className="rounded-full border-2 border-foreground/15 bg-background px-2 py-0.5">
            {reminders.length} au total
          </span>
        </div>
      </div>

      {reminders.length === 0 ? (
        <div className="px-6 py-8 text-center">
          <Landmark className="mx-auto h-6 w-6 text-foreground/30" />
          <p className="mt-2 font-mono text-[11px] text-foreground/60">
            Rien d'urgent. Le portefeuille tourne.
          </p>
        </div>
      ) : (
        <ul className="divide-y-2 divide-foreground/10">
          {visible.map((r) => {
            const meta = KIND_META[r.kind];
            const tone = TONE_CLASSES[meta.tone];
            const Icon = meta.Icon;
            return (
              <li key={r.id}>
                <Link
                  to={r.to}
                  className={cn(
                    "group flex items-start gap-3 border-l-4 border-transparent px-6 py-3 transition-colors hover:bg-muted/40",
                    meta.tone === "danger" && "border-l-destructive hover:bg-destructive/5",
                    meta.tone === "warn" && "border-l-accent",
                  )}
                >
                  <div
                    className={cn(
                      "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2",
                      tone.iconBox,
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-sm font-semibold leading-tight">{r.title}</span>
                      <span
                        className={cn(
                          "rounded-full border-2 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider",
                          tone.badge,
                        )}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[11px] text-foreground/60">
                      {r.detail}
                    </div>
                  </div>
                  {r.due && (
                    <div className="shrink-0 text-right">
                      <div
                        className={cn(
                          "font-mono text-[10px] font-bold uppercase tracking-wider",
                          meta.tone === "danger" ? "text-destructive" : "text-foreground/70",
                        )}
                      >
                        {r.due}
                      </div>
                    </div>
                  )}
                  <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0 text-foreground/40 group-hover:text-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {reminders.length > 5 && (
        <button
          onClick={() => setShowAll((s) => !s)}
          className="flex w-full items-center justify-center gap-1.5 border-t-2 border-foreground/10 px-6 py-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/60 hover:bg-muted/40 hover:text-foreground"
        >
          {showAll ? "Réduire" : `Voir tous les rappels (${reminders.length - 5} de plus)`}
        </button>
      )}
    </motion.div>
  );
}
