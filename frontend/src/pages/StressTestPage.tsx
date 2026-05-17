import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Gauge, RotateCcw, AlertTriangle } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";
import { useFund } from "@/contexts/FundContext";
import { getPortfolio, type PortfolioCompany } from "@/lib/api";

type Tone = "default" | "accent" | "dark";

type Company = {
  id: string;
  name: string;
  sector: string;
  base: number;
  fx: number;
  rate: number;
  energy: number;
  sector_shock: number;
  cluster?: string;
};

const COMPANIES: Company[] = [
  { id: "AVT-014", name: "Anava SARL", sector: "Agritech", base: 0.31, fx: 0.4, rate: 0.6, energy: 0.7, sector_shock: 0.5, cluster: "Anava-group" },
  { id: "AVT-031", name: "Olea Méditerranée", sector: "Agritech", base: 0.19, fx: 0.3, rate: 0.3, energy: 0.6, sector_shock: 0.5, cluster: "Olive-promoter" },
  { id: "AVT-021", name: "Médi-Tex Industries", sector: "Health", base: 0.34, fx: 0.5, rate: 0.5, energy: 0.4, sector_shock: 0.3, cluster: "Anava-group" },
  { id: "AVT-009", name: "Carthago Logistics", sector: "Services", base: 0.22, fx: 0.4, rate: 0.4, energy: 0.8, sector_shock: 0.3 },
  { id: "AVT-027", name: "Bizerta Marine", sector: "Manufacturing", base: 0.45, fx: 0.6, rate: 0.5, energy: 0.7, sector_shock: 0.4 },
  { id: "AVT-018", name: "Sahel Software", sector: "ICT", base: 0.18, fx: 0.2, rate: 0.4, energy: 0.2, sector_shock: 0.6 },
  { id: "AVT-024", name: "GrouPro Holding", sector: "Services", base: 0.34, fx: 0.5, rate: 0.5, energy: 0.4, sector_shock: 0.3 },
  { id: "AVT-007", name: "Tunisia Cleantech", sector: "Cleantech", base: 0.26, fx: 0.4, rate: 0.4, energy: 0.5, sector_shock: 0.5 },
  { id: "AVT-040", name: "Med Tannerie", sector: "Manufacturing", base: 0.38, fx: 0.6, rate: 0.4, energy: 0.6, sector_shock: 0.5 },
  { id: "AVT-052", name: "AgriFruit", sector: "Agritech", base: 0.25, fx: 0.4, rate: 0.3, energy: 0.5, sector_shock: 0.5, cluster: "Olive-promoter" },
  { id: "AVT-061", name: "Tunis Diagnostic", sector: "Health", base: 0.20, fx: 0.4, rate: 0.4, energy: 0.3, sector_shock: 0.3 },
  { id: "AVT-072", name: "AlphaCode", sector: "ICT", base: 0.16, fx: 0.3, rate: 0.4, energy: 0.2, sector_shock: 0.6 },
];

// Deterministic per-row sensitivities — same id always yields the same
// shocks across renders so the portfolio map stays stable.
function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function sensitivityFor(c: PortfolioCompany): Company {
  const seed = hashStr(c.id + "|" + c.name);
  const r = (n: number) => ((seed * (n + 1)) % 1000) / 1000; // 0..1 deterministic
  const sector = c.sector || "—";
  const base =
    c.status === "stress" ? 0.55 + r(0) * 0.2 :
    c.status === "watch" ? 0.30 + r(1) * 0.2 :
    0.15 + r(2) * 0.15;
  // Sector-driven sensitivities (manufacturing energy-heavy, agritech sector-sensitive, etc.)
  const fxBase = sector.toLowerCase().includes("manufacturing") ? 0.6 : 0.4;
  const energyBase = sector.toLowerCase().includes("manufacturing") || sector.toLowerCase().includes("cleantech") ? 0.7 : 0.3;
  const sectorBase = sector.toLowerCase().includes("agritech") ? 0.6 : 0.4;
  return {
    id: c.id,
    name: c.name,
    sector,
    base: Math.min(0.95, base),
    fx: Math.min(0.95, fxBase + r(3) * 0.3),
    rate: 0.3 + r(4) * 0.4,
    energy: Math.min(0.95, energyBase + r(5) * 0.25),
    sector_shock: Math.min(0.95, sectorBase + r(6) * 0.3),
  };
}

export function StressTestPage() {
  const [fx, setFx] = useState(0);
  const [rate, setRate] = useState(0);
  const [energy, setEnergy] = useState(0);
  const [sectorShock, setSectorShock] = useState(0);
  // CMF foreign-ownership threshold (default 50%). Lowering it triggers
  // additional SARs for companies whose non-resident share is above the
  // new threshold but below the previous 50%.
  const [cmfThreshold, setCmfThreshold] = useState(50);

  // Active fund + live portfolio. Falls back to the hardcoded COMPANIES
  // when the API is empty (e.g. backend not running).
  const { fundId } = useFund();
  const [portfolio, setPortfolio] = useState<Company[]>(COMPANIES);

  useEffect(() => {
    let alive = true;
    getPortfolio(undefined, fundId)
      .then((rows) => {
        if (!alive) return;
        const mapped = rows.map(sensitivityFor);
        // Cap at 16 rows so the portfolio map stays readable.
        setPortfolio(mapped.slice(0, 16));
      })
      .catch(() => {
        if (alive) setPortfolio(COMPANIES);
      });
    return () => {
      alive = false;
    };
  }, [fundId]);

  const shocked = useMemo(() =>
    portfolio.map((c) => {
      const shock = (c.fx * fx + c.rate * rate + c.energy * energy + c.sector_shock * sectorShock) / 100;
      const newScore = Math.min(c.base + shock, 1);
      return { ...c, newScore, delta: newScore - c.base };
    }),
  [portfolio, fx, rate, energy, sectorShock]);

  const flipped = shocked.filter((c) => c.base < 0.6 && c.newScore >= 0.6);
  const navHit = shocked.reduce((a, c) => a + c.delta, 0) / shocked.length;
  // Regulatory shock: SARs that would need to be refiled at the new
  // threshold. Synthetic distribution — assume each company has a
  // pseudo-random foreign-ownership share derived from its id hash.
  const sarsToRefile = useMemo(() => {
    let count = 0;
    for (const c of shocked) {
      const seed =
        Array.from(c.id).reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 100;
      const foreignShare = (seed + 17) % 100; // 0-99
      if (foreignShare >= cmfThreshold && foreignShare < 50) count++;
    }
    return count;
  }, [shocked, cmfThreshold]);
  const sectorImpact = useMemo(() => {
    const bySector: Record<string, { count: number; sum: number }> = {};
    shocked.forEach((c) => {
      bySector[c.sector] ??= { count: 0, sum: 0 };
      bySector[c.sector].count++;
      bySector[c.sector].sum += c.delta;
    });
    return Object.entries(bySector).map(([sector, v]) => ({ sector, avg: v.sum / v.count }));
  }, [shocked]);

  return (
    <>
      <PageHeader
        eyebrow="Stress Test · macro simulator"
        title="What breaks first."
        subtitle="Drag the sliders. Every distress score and every NAV recomputes live. Companies in the same cluster light up together."
        actions={
          <Button
            variant="outline"
            onClick={() => {
              setFx(0);
              setRate(0);
              setEnergy(0);
              setSectorShock(0);
              setCmfThreshold(50);
            }}
          >
            <RotateCcw className="h-4 w-4" /> Reset
          </Button>
        }
      />

      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="grid grid-cols-12 gap-5">
          {/* Macro shocks panel */}
          <BentoTile className="col-span-12 lg:col-span-4" tone="dark">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-background/30 bg-background/10">
                <Gauge className="h-4 w-4 text-accent" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-background/60">
                  Macro shocks
                </div>
                <h3 className="font-display text-lg font-semibold leading-tight">Drag to stress</h3>
              </div>
            </div>

            <div className="mt-6 space-y-5">
              <Slider
                label="FX devaluation (TND vs EUR)"
                value={fx}
                setValue={setFx}
                unit="%"
                max={40}
              />
              <Slider
                label="Interest-rate spike"
                value={rate}
                setValue={setRate}
                unit="bps"
                max={500}
              />
              <Slider
                label="Energy-price shock"
                value={energy}
                setValue={setEnergy}
                unit="%"
                max={80}
              />
              <Slider
                label="Sector growth collapse"
                value={sectorShock}
                setValue={setSectorShock}
                unit="%"
                max={50}
              />
              <Slider
                label="CMF threshold seuil PE"
                value={cmfThreshold}
                setValue={setCmfThreshold}
                unit="%"
                max={50}
              />
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3 border-t-2 border-background/15 pt-5">
              <Mini label="Distress Δ" value={`+${navHit.toFixed(2)}`} tone={navHit > 0.15 ? "bad" : "ok"} />
              <Mini label="Passées au rouge" value={String(flipped.length)} tone={flipped.length > 0 ? "bad" : "ok"} />
              <Mini label="SARs à redéposer" value={String(sarsToRefile)} tone={sarsToRefile > 0 ? "bad" : "ok"} />
            </div>
          </BentoTile>

          {/* Portfolio map */}
          <BentoTile className="col-span-12 lg:col-span-8" padding="none">
            <div className="border-b-2 border-foreground px-6 py-5">
              <SectionTitle
                eyebrow="Each square = one company · colour = new distress score"
                title="Portfolio map · post-shock"
                trailing={
                  flipped.length > 0 ? (
                    <Badge variant="destructive">
                      <AlertTriangle className="h-3 w-3" /> {flipped.length} flipped
                    </Badge>
                  ) : (
                    <Badge variant="outline">stable</Badge>
                  )
                }
              />
            </div>
            <div className="p-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {shocked.map((c) => {
                  const tone = c.newScore >= 0.6 ? "destructive" : c.newScore >= 0.4 ? "warning" : "ok";
                  const flippedNow = c.base < 0.6 && c.newScore >= 0.6;
                  return (
                    <motion.div
                      key={c.id}
                      layout
                      animate={{ scale: flippedNow ? 1.04 : 1 }}
                      className={cn(
                        "relative aspect-square rounded-2xl border p-3 text-left transition-colors",
                        tone === "destructive" && "border-destructive bg-destructive text-destructive-foreground",
                        tone === "warning" && "border-foreground/20 bg-muted",
                        tone === "ok" && "border-foreground/15 bg-card",
                      )}
                    >
                      {flippedNow && (
                        <span className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-foreground bg-destructive text-destructive-foreground">
                          <AlertTriangle className="h-3 w-3" />
                        </span>
                      )}
                      <div className="font-mono text-[10px] opacity-60">{c.id}</div>
                      <div className="mt-0.5 text-xs font-semibold leading-tight">{c.name}</div>
                      <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
                        <span className="font-mono text-[10px] opacity-60">{c.sector}</span>
                        <span className="font-display text-lg font-semibold tabular-nums">
                          {c.newScore.toFixed(2)}
                        </span>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </BentoTile>

          {/* Sector impact + Contagion clusters */}
          <BentoTile className="col-span-12 lg:col-span-6">
            <SectionTitle eyebrow="Avg distress Δ per sector" title="Sector impact" />
            <div className="mt-5 space-y-3">
              {sectorImpact.map((s) => (
                <div key={s.sector} className="flex items-center gap-3">
                  <span className="w-32 text-xs font-medium">{s.sector}</span>
                  <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <motion.div
                      animate={{ width: `${Math.min(s.avg * 400, 100)}%` }}
                      transition={{ duration: 0.3 }}
                      className={cn(
                        "h-full rounded-full",
                        s.avg > 0.15
                          ? "bg-destructive"
                          : "bg-foreground/80",
                      )}
                    />
                  </div>
                  <span className="w-14 text-right font-mono text-[11px] tabular-nums">
                    +{s.avg.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </BentoTile>

          <BentoTile className="col-span-12 lg:col-span-6">
            <SectionTitle
              eyebrow="Shared promoter · sector · supplier · input"
              title="Contagion clusters"
            />
            <div className="mt-5 space-y-3">
              <ContagionRow
                label="Anava-group (shared promoter)"
                members={["AVT-014", "AVT-021"]}
                shocked={shocked}
              />
              <ContagionRow
                label="Olive-promoter (sector + input)"
                members={["AVT-031", "AVT-052"]}
                shocked={shocked}
              />
              <ContagionRow
                label="Manufacturing · energy-heavy"
                members={["AVT-027", "AVT-040"]}
                shocked={shocked}
              />
            </div>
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
  trailing,
}: {
  eyebrow: string;
  title: string;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
          {eyebrow}
        </div>
        <h3 className="mt-1 font-display text-lg font-semibold leading-tight">{title}</h3>
      </div>
      {trailing}
    </div>
  );
}

function Slider({
  label,
  value,
  setValue,
  unit,
  max,
}: {
  label: string;
  value: number;
  setValue: (n: number) => void;
  unit: string;
  max: number;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium opacity-90">{label}</span>
        <span className="rounded-full border border-accent/60 bg-accent/15 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-accent">
          +{value}{unit}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={max}
        value={value}
        onChange={(e) => setValue(parseInt(e.target.value))}
        className="stress-slider mt-2 w-full"
      />
    </div>
  );
}

function Mini({ label, value, tone }: { label: string; value: string; tone: "ok" | "bad" }) {
  return (
    <div
      className={cn(
        "rounded-2xl border-2 p-3",
        tone === "bad"
          ? "border-destructive bg-destructive text-destructive-foreground"
          : "border-background/30 bg-background/5",
      )}
    >
      <div className="text-[10px] font-bold uppercase tracking-[0.12em] opacity-80">{label}</div>
      <div className="mt-1 font-display text-2xl font-semibold leading-none tabular-nums">
        {value}
      </div>
    </div>
  );
}

function ContagionRow({
  label,
  members,
  shocked,
}: {
  label: string;
  members: string[];
  shocked: Array<Company & { newScore: number; delta: number }>;
}) {
  const m = shocked.filter((c) => members.includes(c.id));
  const avg = m.reduce((a, c) => a + c.newScore, 0) / m.length;
  return (
    <div className="rounded-2xl border-2 border-foreground bg-background p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">{label}</span>
        <Badge variant={avg > 0.6 ? "destructive" : avg > 0.4 ? "warning" : "success"}>
          avg {avg.toFixed(2)}
        </Badge>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {m.map((c) => (
          <span
            key={c.id}
            className={cn(
              "rounded-full border px-2.5 py-0.5 text-[10px] font-mono font-semibold tabular-nums",
              c.newScore >= 0.6 && "border-destructive bg-destructive text-destructive-foreground",
              c.newScore < 0.6 && c.newScore >= 0.4 && "border-foreground/30 bg-muted text-foreground",
              c.newScore < 0.4 && "border-foreground/20 bg-card text-foreground",
            )}
          >
            {c.name} · {c.newScore.toFixed(2)}
          </span>
        ))}
      </div>
    </div>
  );
}
