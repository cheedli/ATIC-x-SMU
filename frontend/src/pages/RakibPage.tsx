import { useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  FileText,
  ArrowRight,
  Filter,
  Download,
} from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { cn, formatTND } from "@/lib/utils";

type Company = {
  id: string;
  name: string;
  sector: string;
  ticket: number;
  distress: number;
  margin: number;
  marginDelta: number;
  cashRunway: number;
  status: "healthy" | "watch" | "stress";
};

const COMPANIES: Company[] = [
  { id: "AVT-014", name: "Anava SARL", sector: "Agritech", ticket: 3_400_000, distress: 0.71, margin: 0.08, marginDelta: -0.05, cashRunway: 4, status: "stress" },
  { id: "AVT-021", name: "Médi-Tex Industries", sector: "Health", ticket: 5_200_000, distress: 0.34, margin: 0.14, marginDelta: 0.01, cashRunway: 11, status: "watch" },
  { id: "AVT-009", name: "Carthago Logistics", sector: "Services", ticket: 2_800_000, distress: 0.22, margin: 0.18, marginDelta: 0.02, cashRunway: 18, status: "healthy" },
  { id: "AVT-031", name: "Olea Méditerranée", sector: "Agritech", ticket: 1_900_000, distress: 0.19, margin: 0.22, marginDelta: 0.04, cashRunway: 22, status: "healthy" },
  { id: "AVT-027", name: "Bizerta Marine", sector: "Manufacturing", ticket: 4_100_000, distress: 0.58, margin: 0.06, marginDelta: -0.03, cashRunway: 7, status: "watch" },
  { id: "AVT-018", name: "Sahel Software", sector: "ICT", ticket: 2_200_000, distress: 0.28, margin: 0.31, marginDelta: 0.06, cashRunway: 16, status: "healthy" },
  { id: "AVT-024", name: "GrouPro Holding", sector: "Services", ticket: 6_800_000, distress: 0.44, margin: 0.11, marginDelta: -0.02, cashRunway: 9, status: "watch" },
  { id: "AVT-007", name: "Tunisia Cleantech", sector: "Cleantech", ticket: 3_900_000, distress: 0.36, margin: 0.16, marginDelta: 0.03, cashRunway: 13, status: "watch" },
];

export function RakibPage() {
  const [filter, setFilter] = useState<"all" | "stress" | "watch" | "healthy">("all");
  const [selected, setSelected] = useState<Company>(COMPANIES[0]);

  const filtered = filter === "all" ? COMPANIES : COMPANIES.filter((c) => c.status === filter);
  const totalDeployed = COMPANIES.reduce((a, c) => a + c.ticket, 0);
  const avgDistress = COMPANIES.reduce((a, c) => a + c.distress, 0) / COMPANIES.length;
  const stressed = COMPANIES.filter((c) => c.status === "stress").length;

  return (
    <>
      <PageHeader
        eyebrow="Rakib — Monitoring"
        title="Live portfolio health, all 47 files."
        subtitle="KPIs pulled from FEC + trial balance. Distress scores recomputed nightly. Advisory letters drafted before you ask."
        actions={
          <>
            <Button variant="outline">
              <Download className="h-4 w-4" /> Export Q1 factsheets
            </Button>
            <Button>
              <Activity className="h-4 w-4" /> Refresh now
            </Button>
          </>
        }
      />

      <div className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Tile label="Capital deployed" value={formatTND(totalDeployed)} sub="across 47 files" />
          <Tile label="Distress avg" value={avgDistress.toFixed(2)} sub="−0.04 vs Q4" tone="good" />
          <Tile label="Companies in stress" value={String(stressed)} sub="immediate attention" tone="bad" />
          <Tile label="Avg cash runway" value="13 mo" sub="median 12" />
        </div>

        <div className="rounded-xl border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <h3 className="font-display text-lg font-semibold">Portfolio companies</h3>
              <p className="mono-caption">refreshed 02:14 · FEC export 30-04-2026</p>
            </div>
            <div className="flex items-center gap-2">
              <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
                All · {COMPANIES.length}
              </FilterChip>
              <FilterChip active={filter === "healthy"} onClick={() => setFilter("healthy")}>
                <span className="h-1.5 w-1.5 rounded-full bg-success" /> Healthy
              </FilterChip>
              <FilterChip active={filter === "watch"} onClick={() => setFilter("watch")}>
                <span className="h-1.5 w-1.5 rounded-full bg-warning" /> Watch
              </FilterChip>
              <FilterChip active={filter === "stress"} onClick={() => setFilter("stress")}>
                <span className="h-1.5 w-1.5 rounded-full bg-destructive" /> Stress
              </FilterChip>
              <div className="ml-2 relative">
                <Input className="h-8 w-44 text-xs" placeholder="Filter…" />
                <Filter className="absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-5 py-2.5">Company</th>
                  <th className="px-3 py-2.5">Sector</th>
                  <th className="px-3 py-2.5">Ticket</th>
                  <th className="px-3 py-2.5">Distress</th>
                  <th className="px-3 py-2.5">Margin</th>
                  <th className="px-3 py-2.5">Runway</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => setSelected(c)}
                    className={cn(
                      "cursor-pointer border-t border-border hover:bg-muted/30 transition-colors",
                      selected.id === c.id && "bg-foreground/5",
                    )}
                  >
                    <td className="px-5 py-3">
                      <div className="font-medium">{c.name}</div>
                      <div className="mono-caption text-[10px]">{c.id}</div>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{c.sector}</td>
                    <td className="px-3 py-3 font-mono text-xs">{formatTND(c.ticket)}</td>
                    <td className="px-3 py-3">
                      <DistressBar value={c.distress} />
                    </td>
                    <td className="px-3 py-3">
                      <span className="font-mono text-xs">{(c.margin * 100).toFixed(1)}%</span>
                      <span
                        className={cn(
                          "ml-1 inline-flex items-center text-[10px] font-mono",
                          c.marginDelta >= 0 ? "text-success" : "text-destructive",
                        )}
                      >
                        {c.marginDelta >= 0 ? (
                          <TrendingUp className="h-2.5 w-2.5" />
                        ) : (
                          <TrendingDown className="h-2.5 w-2.5" />
                        )}
                        {Math.abs(c.marginDelta * 100).toFixed(1)}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs">{c.cashRunway} mo</td>
                    <td className="px-3 py-3">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-3 py-3 text-right">
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground inline" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <CompanyCard company={selected} />
          <AdvisoryDraft company={selected} />
        </div>
      </div>
    </>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Tile({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="label-eyebrow">{label}</div>
      <div className="mt-2 font-display text-2xl font-semibold">{value}</div>
      <div
        className={cn(
          "mt-1 text-xs font-mono",
          tone === "good" && "text-success",
          tone === "bad" && "text-destructive",
          !tone && "text-muted-foreground",
        )}
      >
        {sub}
      </div>
    </div>
  );
}

function DistressBar({ value }: { value: number }) {
  const tone = value > 0.6 ? "destructive" : value > 0.4 ? "warning" : "success";
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full rounded-full",
            tone === "destructive" && "bg-destructive",
            tone === "warning" && "bg-warning",
            tone === "success" && "bg-success",
          )}
          style={{ width: `${value * 100}%` }}
        />
      </div>
      <span className="font-mono text-[11px] tabular-nums">{value.toFixed(2)}</span>
    </div>
  );
}

function StatusBadge({ status }: { status: "healthy" | "watch" | "stress" }) {
  if (status === "stress")
    return (
      <Badge variant="destructive">
        <AlertTriangle className="h-3 w-3" /> stress
      </Badge>
    );
  if (status === "watch") return <Badge variant="warning">watch</Badge>;
  return <Badge variant="success">healthy</Badge>;
}

function CompanyCard({ company }: { company: Company }) {
  const series = [40, 38, 42, 45, 41, 38, 32, 28, 25, 22, 20, 18];
  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="border-b border-border px-5 py-4">
        <div className="mono-caption">{company.id} · {company.sector}</div>
        <h3 className="font-display text-2xl font-semibold">{company.name}</h3>
      </div>
      <div className="px-5 py-5">
        <div className="grid grid-cols-3 gap-3">
          <KPI label="Distress" value={company.distress.toFixed(2)} tone={company.distress > 0.6 ? "bad" : "warn"} />
          <KPI label="Margin" value={`${(company.margin * 100).toFixed(1)}%`} />
          <KPI label="Cash runway" value={`${company.cashRunway} mo`} />
        </div>

        <div className="mt-5">
          <div className="label-eyebrow mb-2">Working capital · 12 mo</div>
          <Sparkline data={series} />
        </div>

        <div className="mt-5">
          <div className="label-eyebrow mb-2">Composite signals</div>
          <ul className="space-y-2 text-sm">
            <Signal label="Cash trajectory" value={-0.42} />
            <Signal label="Working capital" value={-0.31} />
            <Signal label="Margin compression" value={-0.18} />
            <Signal label="Deadline risk (covenants)" value={-0.12} />
            <Signal label="Sector peer drift" value={+0.05} />
          </ul>
        </div>
      </div>
    </div>
  );
}

function KPI({ label, value, tone }: { label: string; value: string; tone?: "bad" | "warn" }) {
  return (
    <div className="rounded-md border border-border bg-background p-3">
      <div className="label-eyebrow">{label}</div>
      <div
        className={cn(
          "mt-1 font-display text-xl font-semibold",
          tone === "bad" && "text-destructive",
          tone === "warn" && "text-warning",
        )}
      >
        {value}
      </div>
    </div>
  );
}

function Sparkline({ data }: { data: number[] }) {
  const w = 320;
  const h = 60;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - ((v - min) / (max - min)) * h;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-12">
      <polyline points={pts} fill="none" stroke="var(--color-destructive)" strokeWidth={1.5} />
      <polyline
        points={`0,${h} ${pts} ${w},${h}`}
        fill="var(--color-destructive)"
        opacity={0.08}
      />
    </svg>
  );
}

function Signal({ label, value }: { label: string; value: number }) {
  const pct = Math.min(Math.abs(value) * 100, 100);
  const negative = value < 0;
  return (
    <li className="flex items-center gap-3">
      <span className="w-44 text-xs text-muted-foreground">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
        <div
          className={cn("h-full", negative ? "bg-destructive" : "bg-success")}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={cn("w-12 text-right font-mono text-xs", negative ? "text-destructive" : "text-success")}>
        {value > 0 ? "+" : ""}{value.toFixed(2)}
      </span>
    </li>
  );
}

function AdvisoryDraft({ company }: { company: Company }) {
  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="border-b border-border px-5 py-4 flex items-center justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold">Advisory letter · pre-drafted</h3>
          <p className="mono-caption">template v2.4 · pending your sign-off</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <FileText className="h-3 w-3" /> .docx
          </Button>
          <Button size="sm">
            Sign <ArrowRight className="h-3 w-3" />
          </Button>
        </div>
      </div>
      <div className="px-5 py-5">
        <div className="rounded-md border border-border bg-background p-5 text-xs leading-relaxed">
          <div className="font-display text-sm font-semibold">
            Lettre d'avis · {company.name}
          </div>
          <div className="mt-1 text-[10px] uppercase tracking-wider text-accent">
            Conseil d'investissement · AfricInvest Tunisia · 2026-05-16
          </div>
          <div className="mt-4 text-foreground/90">
            Cher Conseil d'Administration,
          </div>
          <p className="mt-3 text-foreground/90">
            Suite à l'analyse trimestrielle automatisée des données comptables (FEC export
            30-04-2026), nous constatons une dégradation du fonds de roulement et une
            compression des marges sur les deux derniers trimestres.
          </p>
          <p className="mt-3 text-foreground/90">
            Le score composite de détresse de {company.name} s'établit à{" "}
            <strong>{company.distress.toFixed(2)}</strong>, dépassant le seuil de
            vigilance fixé à 0.60. La trésorerie disponible couvre approximativement{" "}
            <strong>{company.cashRunway} mois</strong> d'exploitation au rythme actuel.
          </p>
          <p className="mt-3 text-foreground/90">
            Nous recommandons : (i) un plan de redressement à 90 jours, (ii) un comité de
            suivi mensuel, (iii) l'activation de la clause de protection §11.4 de la
            convention OCA.
          </p>
          <div className="mt-4 text-[10px] font-mono text-accent">
            ↳ FEC export 30-04-2026 (norm. plan comptable tunisien)
            <br />
            ↳ Business plan v2.1 du 12-01-2026 (table de cash)
            <br />
            ↳ Convention OCA §11.4 (protection investisseur)
            <br />
            ↳ Politique de valorisation interne v1.7
          </div>
        </div>
      </div>
    </div>
  );
}
