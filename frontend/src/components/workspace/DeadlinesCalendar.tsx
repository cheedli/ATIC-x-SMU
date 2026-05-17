/**
 * Upcoming deadlines for a portfolio company.
 *
 * Mix of:
 *   - Real APII expiry parsed from `detail.apii_status` (which often reads
 *     "Validité prorogée au 24/04/2026" or similar).
 *   - Deterministic synthetic deadlines (board meeting, audit, FEC export,
 *     OCA covenant test) seeded by company name so the data is stable
 *     across renders and demo-friendly.
 *
 * Each row: relative time + absolute date + type icon + kind label +
 * source ("APII", "OCA art. 14.1", "Plan comptable tunisien"). Rows are
 * sorted by date; past deadlines are dimmed.
 */
import { useMemo } from "react";
import {
  AlertTriangle,
  CalendarClock,
  FileSignature,
  Landmark,
  Users,
  Receipt,
} from "lucide-react";
import { cn } from "@/lib/utils";

type DeadlineKind = "apii" | "board" | "audit" | "fec" | "oca";

type Deadline = {
  date: Date;
  kind: DeadlineKind;
  title: string;
  source: string;
};

const KIND_META: Record<
  DeadlineKind,
  { icon: typeof CalendarClock; label: string }
> = {
  apii: { icon: Landmark, label: "APII" },
  board: { icon: Users, label: "Conseil" },
  audit: { icon: FileSignature, label: "Audit" },
  fec: { icon: Receipt, label: "FEC" },
  oca: { icon: AlertTriangle, label: "OCA" },
};

// Parse "24/04/2026" or "le 24-04-2026" or "le 03/10/2027" from a string.
function parseFrDate(text: string): Date | null {
  const m = text.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (!m) return null;
  const [, d, mo, y] = m;
  const dt = new Date(Number(y), Number(mo) - 1, Number(d));
  return Number.isFinite(dt.getTime()) ? dt : null;
}

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function daysFromNow(n: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
}

function relativeFrench(date: Date): { label: string; tone: "past" | "urgent" | "soon" | "later" } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((date.getTime() - today.getTime()) / 86_400_000);
  if (diff < 0) return { label: `il y a ${Math.abs(diff)} j`, tone: "past" };
  if (diff === 0) return { label: "aujourd'hui", tone: "urgent" };
  if (diff === 1) return { label: "demain", tone: "urgent" };
  if (diff <= 14) return { label: `dans ${diff} j`, tone: "urgent" };
  if (diff <= 60) return { label: `dans ${diff} j`, tone: "soon" };
  if (diff <= 180) return { label: `dans ${Math.round(diff / 30)} mois`, tone: "later" };
  return { label: `dans ${Math.round(diff / 30)} mois`, tone: "later" };
}

function buildDeadlines(
  companyName: string,
  apiiStatus: string,
): Deadline[] {
  const out: Deadline[] = [];

  // 1. Real APII expiry if we can parse it from the status string.
  const apii = parseFrDate(apiiStatus);
  if (apii) {
    out.push({
      date: apii,
      kind: "apii",
      title: "Validité APII",
      source: apiiStatus,
    });
  }

  // 2. Deterministic synthetic deadlines seeded by company name.
  const seed = hashStr(companyName);
  const rng = (n: number) => ((seed * (n + 11)) % 1000) / 1000;

  // Next board meeting (every quarter; pick the next 15-90 days)
  out.push({
    date: daysFromNow(20 + Math.floor(rng(1) * 70)),
    kind: "board",
    title: "Conseil d'administration trimestriel",
    source: "Pacte d'actionnaires §6.2",
  });

  // Audit due (annual; pick somewhere 30-150 days out)
  out.push({
    date: daysFromNow(35 + Math.floor(rng(2) * 110)),
    kind: "audit",
    title: "Clôture comptes annuels · audit",
    source: "PCT 2014 · CAC obligatoire",
  });

  // FEC export quarterly (next quarter)
  out.push({
    date: daysFromNow(7 + Math.floor(rng(3) * 30)),
    kind: "fec",
    title: "Export FEC trimestriel",
    source: "Plan comptable tunisien",
  });

  // OCA covenant test (semi-annual)
  out.push({
    date: daysFromNow(60 + Math.floor(rng(4) * 90)),
    kind: "oca",
    title: "Test des covenants OCA",
    source: "OCA art. 14.1 · dette/EBITDA",
  });

  out.sort((a, b) => a.date.getTime() - b.date.getTime());
  return out;
}

export function DeadlinesCalendar({
  companyName,
  apiiStatus,
}: {
  companyName: string;
  apiiStatus: string;
}) {
  const deadlines = useMemo(
    () => buildDeadlines(companyName, apiiStatus),
    [companyName, apiiStatus],
  );

  return (
    <section>
      <div className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
        <CalendarClock className="h-3.5 w-3.5" /> Échéances à venir
      </div>
      <ul className="divide-y-2 divide-foreground/10 rounded-2xl border-2 border-foreground bg-card overflow-hidden">
        {deadlines.map((d, i) => {
          const Icon = KIND_META[d.kind].icon;
          const rel = relativeFrench(d.date);
          return (
            <li
              key={i}
              className={cn(
                "flex items-center gap-3 px-4 py-3 transition-colors",
                rel.tone === "past" && "opacity-40",
              )}
            >
              <div
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-foreground",
                  rel.tone === "urgent"
                    ? "bg-destructive text-destructive-foreground border-destructive"
                    : rel.tone === "soon"
                      ? "bg-accent"
                      : "bg-background",
                )}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold leading-tight">
                  {d.title}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-foreground/60">
                  {KIND_META[d.kind].label} · {d.source}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div
                  className={cn(
                    "font-mono text-[11px] font-bold uppercase tracking-wider",
                    rel.tone === "urgent" && "text-destructive",
                    rel.tone === "soon" && "text-foreground",
                    rel.tone === "later" && "text-foreground/60",
                    rel.tone === "past" && "text-foreground/40",
                  )}
                >
                  {rel.label}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-foreground/60 tabular-nums">
                  {d.date.toLocaleDateString("fr-FR", {
                    day: "2-digit",
                    month: "short",
                    year: "2-digit",
                  })}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
