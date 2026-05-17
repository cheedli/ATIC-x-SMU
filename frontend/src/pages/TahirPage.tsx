import { useState } from "react";
import { motion } from "framer-motion";
import { Leaf, TrendingDown, TrendingUp, FileText, ArrowRight, AlertCircle, Download } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";

const PRINCIPLES = [
  { id: 1, group: "Human Rights", title: "Support and respect human rights" },
  { id: 2, group: "Human Rights", title: "Avoid complicity in abuses" },
  { id: 3, group: "Labour", title: "Freedom of association" },
  { id: 4, group: "Labour", title: "Elimination of forced labour" },
  { id: 5, group: "Labour", title: "Abolition of child labour" },
  { id: 6, group: "Labour", title: "Elimination of discrimination" },
  { id: 7, group: "Environment", title: "Precautionary approach" },
  { id: 8, group: "Environment", title: "Promote environmental responsibility" },
  { id: 9, group: "Environment", title: "Diffuse environmental tech" },
  { id: 10, group: "Anti-corruption", title: "Work against corruption" },
];

const COMPANIES = [
  { id: "AVT-021", name: "Médi-Tex Industries", sector: "Health", score: 0.62, drift: -0.18, trend: "down" as const, hot: 4 },
  { id: "AVT-031", name: "Olea Méditerranée", sector: "Agritech", score: 0.84, drift: 0.04, trend: "up" as const, hot: null },
  { id: "AVT-007", name: "Tunisia Cleantech", sector: "Cleantech", score: 0.91, drift: 0.02, trend: "up" as const, hot: null },
  { id: "AVT-014", name: "Anava SARL", sector: "Agritech", score: 0.71, drift: -0.03, trend: "flat" as const, hot: null },
  { id: "AVT-018", name: "Sahel Software", sector: "ICT", score: 0.78, drift: 0.05, trend: "up" as const, hot: null },
  { id: "AVT-027", name: "Bizerta Marine", sector: "Manufacturing", score: 0.48, drift: -0.09, trend: "down" as const, hot: 8 },
];

const SCORES_BY_PRINCIPLE = [0.72, 0.81, 0.68, 0.42, 0.95, 0.66, 0.61, 0.74, 0.52, 0.83];

export function TahirPage() {
  const [selected, setSelected] = useState(COMPANIES[0]);

  return (
    <>
      <PageHeader
        eyebrow="Tahir — ESG & Impact"
        title="UN Global Compact, ten principles, live."
        subtitle="Every portfolio company scored across the ten principles. Drift alerts. DFI-ready reporting auto-generated."
        actions={
          <>
            <Button variant="outline">
              <Download className="h-4 w-4" /> Export LP pack
            </Button>
            <Button>
              <Leaf className="h-4 w-4" /> Refresh scoring
            </Button>
          </>
        }
      />

      <div className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Tile label="Avg ESG score" value="0.72" sub="+0.04 QoQ" tone="good" />
          <Tile label="Drift alerts" value="2" sub="active" tone="bad" />
          <Tile label="UN GC compliance" value="93%" sub="across portfolio" />
          <Tile label="DFI sections ready" value="8" sub="for fundraising pack" tone="info" />
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-2 rounded-xl border border-border bg-card">
            <div className="border-b border-border px-5 py-4">
              <h3 className="font-display text-lg font-semibold">Portfolio ESG ranking</h3>
              <p className="mono-caption">composite across 10 principles</p>
            </div>
            <ul className="divide-y divide-border">
              {[...COMPANIES].sort((a, b) => b.score - a.score).map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => setSelected(c)}
                    className={cn(
                      "flex w-full items-center gap-3 px-5 py-3 hover:bg-muted/30 text-left transition-colors",
                      selected.id === c.id && "bg-foreground/5",
                    )}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{c.name}</div>
                      <div className="mono-caption text-[10px]">{c.sector}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <ScoreBar value={c.score} />
                      <span
                        className={cn(
                          "text-[10px] font-mono w-12 text-right",
                          c.trend === "up" && "text-success",
                          c.trend === "down" && "text-destructive",
                          c.trend === "flat" && "text-muted-foreground",
                        )}
                      >
                        {c.drift > 0 ? "+" : ""}{c.drift.toFixed(2)}
                      </span>
                      {c.hot && <Badge variant="warning">P{c.hot}</Badge>}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-6">
            <CompanyESG company={selected} />
            <ImpactNarrative company={selected} />
          </div>
        </div>
      </div>
    </>
  );
}

function Tile({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: "good" | "bad" | "info" }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="label-eyebrow">{label}</div>
      <div className="mt-2 font-display text-2xl font-semibold">{value}</div>
      <div
        className={cn(
          "mt-1 text-xs font-mono",
          tone === "good" && "text-success",
          tone === "bad" && "text-destructive",
          tone === "info" && "text-sky",
          !tone && "text-muted-foreground",
        )}
      >
        {sub}
      </div>
    </div>
  );
}

function ScoreBar({ value }: { value: number }) {
  const tone = value > 0.75 ? "success" : value > 0.55 ? "warning" : "destructive";
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full",
            tone === "success" && "bg-success",
            tone === "warning" && "bg-warning",
            tone === "destructive" && "bg-destructive",
          )}
          style={{ width: `${value * 100}%` }}
        />
      </div>
      <span className="font-mono text-[11px] tabular-nums">{value.toFixed(2)}</span>
    </div>
  );
}

function CompanyESG({ company }: { company: (typeof COMPANIES)[number] }) {
  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="border-b border-border px-5 py-4 flex items-center justify-between">
        <div>
          <div className="mono-caption">{company.id} · {company.sector}</div>
          <h3 className="font-display text-2xl font-semibold">{company.name}</h3>
        </div>
        <div className="text-right">
          <div className="label-eyebrow">Composite</div>
          <div className="mt-0.5 font-display text-3xl font-semibold">
            {company.score.toFixed(2)}
          </div>
          <div
            className={cn(
              "flex items-center justify-end gap-1 text-[11px] font-mono",
              company.trend === "down" ? "text-destructive" : "text-success",
            )}
          >
            {company.trend === "down" ? (
              <TrendingDown className="h-3 w-3" />
            ) : (
              <TrendingUp className="h-3 w-3" />
            )}
            {company.drift > 0 ? "+" : ""}{company.drift.toFixed(2)} QoQ
          </div>
        </div>
      </div>

      {company.hot && (
        <div className="border-b border-warning/30 bg-warning/5 px-5 py-3 flex items-center gap-3">
          <AlertCircle className="h-4 w-4 text-warning" />
          <div className="flex-1 text-sm">
            <strong>Drift alert</strong> · Principle {company.hot} (
            {PRINCIPLES[company.hot - 1].title.toLowerCase()}) dropped {Math.abs(company.drift)} after
            April incident filing. Source: company self-report + news monitoring.
          </div>
          <Button variant="outline" size="sm">
            Investigate
          </Button>
        </div>
      )}

      <div className="px-5 py-5">
        <div className="label-eyebrow mb-3">UN Global Compact · 10 principles</div>
        <div className="space-y-2">
          {PRINCIPLES.map((p) => {
            const v = SCORES_BY_PRINCIPLE[p.id - 1];
            const tone = v > 0.7 ? "success" : v > 0.5 ? "warning" : "destructive";
            return (
              <div key={p.id} className="flex items-center gap-3 rounded-md border border-border bg-background p-2.5">
                <span className="font-mono text-[11px] w-8 text-muted-foreground">P{p.id}</span>
                <span className="text-xs text-muted-foreground w-24 shrink-0">{p.group}</span>
                <span className="flex-1 text-sm truncate">{p.title}</span>
                <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full",
                      tone === "success" && "bg-success",
                      tone === "warning" && "bg-warning",
                      tone === "destructive" && "bg-destructive",
                    )}
                    style={{ width: `${v * 100}%` }}
                  />
                </div>
                <span className="font-mono text-[11px] tabular-nums w-10 text-right">{v.toFixed(2)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ImpactNarrative({ company }: { company: (typeof COMPANIES)[number] }) {
  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="border-b border-border px-5 py-4 flex items-center justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold">Impact narrative · DFI-ready</h3>
          <p className="mono-caption">auto-generated · pre-formatted for EIB / Proparco</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <FileText className="h-3 w-3" /> .docx
          </Button>
          <Button size="sm">
            Add to LP pack <ArrowRight className="h-3 w-3" />
          </Button>
        </div>
      </div>
      <div className="px-5 py-5">
        <div className="rounded-md border border-border bg-background p-5 text-xs leading-relaxed text-foreground/90">
          <div className="font-display text-sm font-semibold">
            ESG profile — {company.name}
          </div>
          <div className="mt-1 text-[10px] uppercase tracking-wider text-accent">
            UN Global Compact assessment · Q1 2026
          </div>

          <p className="mt-4">
            {company.name} maintains a composite ESG score of{" "}
            <strong>{company.score.toFixed(2)}</strong> across the ten UN Global
            Compact principles. The company operates in the{" "}
            {company.sector.toLowerCase()} sector with measurable contributions to
            SDG 8 (decent work) and SDG 12 (responsible production).
          </p>

          <p className="mt-3">
            Strongest performance is recorded on principles P5 (abolition of child labour,
            0.95) and P10 (anti-corruption, 0.83). Areas of attention include P4 and P9
            where signals from operational metrics indicate room for improvement.
          </p>

          <p className="mt-3">
            Year-on-year drift: <strong>{company.drift > 0 ? "+" : ""}{company.drift.toFixed(2)}</strong>.
            The fund's engagement programme has prioritised quarterly ESG dialogue with
            the company's COO since 2025-09.
          </p>

          <div className="mt-4 text-[10px] font-mono text-accent">
            ↳ Self-reported sustainability questionnaire 2026-Q1
            <br />↳ Public filings (BIRH 2025 + 2026-Q1)
            <br />↳ Adverse media monitoring (mediatracker.tn · since 2024-01)
            <br />↳ UN Global Compact principles (UN.org/globalcompact)
          </div>
        </div>
      </div>
    </div>
  );
}
