import { useState } from "react";
import { Link } from "react-router-dom";
import { Radar, Download, Eye } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";
import { PeerRadar } from "@/components/lighthouse/PeerRadar";
import { generateAticReport } from "@/lib/api";

type Tone = "default" | "accent" | "dark";

export function LighthousePage() {
  const [downloading, setDownloading] = useState(false);

  async function downloadAtic() {
    setDownloading(true);
    try {
      const r = await generateAticReport();
      if (r.ok && r.url) {
        // Trigger browser download.
        const a = document.createElement("a");
        a.href = r.url;
        a.download = r.filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error("ATIC report failed", e);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="The Lighthouse · sector observatory"
        title="Tunisia PE, live, all 46 funds."
        subtitle="The statistics ATIC has been producing manually since 2004 — generated as a side effect of the agents doing their daily work. No surveys."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/app/trust">
                <Eye className="h-4 w-4" /> Privacy & opt-in
              </Link>
            </Button>
            <Button variant="accent" onClick={downloadAtic} disabled={downloading}>
              <Download className="h-4 w-4" />
              {downloading ? "Génération…" : "Export ATIC report"}
            </Button>
          </>
        }
      />

      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="grid grid-cols-12 gap-5">
          {/* KPI row */}
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3" tone="dark">
            <Hero label="Total deployed" value="724 MDT" sub="+8.2% YoY" accent />
          </BentoTile>
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3">
            <Hero label="Active companies" value="312" sub="across 46 funds" />
          </BentoTile>
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3">
            <Hero label="Avg ticket" value="2.3 MDT" sub="median 1.4" />
          </BentoTile>
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3">
            <Hero label="Sector distress" value="0.21" sub="low · stable" />
          </BentoTile>

          {/* Peer benchmarking — small-multiples bento */}
          <div className="col-span-12">
            <PeerRadar />
          </div>

          {/* ATIC report CTA — lime tile */}
          <BentoTile className="col-span-12" tone="accent">
            <div className="flex flex-wrap items-start gap-5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-foreground bg-background">
                <Radar className="h-6 w-6" />
              </div>
              <div className="flex-1 min-w-[260px]">
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-70">
                  Auto-generated
                </div>
                <h3 className="mt-1 font-display text-2xl font-semibold leading-tight">
                  ATIC sector report · Q1 2026
                </h3>
                <p className="mt-2 max-w-2xl text-sm leading-snug opacity-80">
                  The full quarterly observatory PDF — sector tables, ESG aggregates,
                  regulatory exposure, exit cadence, AVCA-comparable metrics — generated
                  from anonymised opt-in feeds. No surveys, no spreadsheet roulette.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Badge variant="dark">Q1 2026 · ready</Badge>
                  <Badge variant="outline">46 funds · 312 companies</Badge>
                  <Button variant="primary" size="sm">
                    <Download className="h-3.5 w-3.5" /> Download report
                  </Button>
                </div>
              </div>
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

function Hero({
  label,
  value,
  sub,
  accent = false,
}: {
  label: string;
  value: string;
  sub: string;
  accent?: boolean;
}) {
  return (
    <div className="flex h-full flex-col justify-between gap-4">
      <div className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-70">{label}</div>
      <div>
        <div className="font-display text-4xl font-semibold leading-none tracking-tight">{value}</div>
        <div className="mt-3 flex items-center gap-2">
          {accent && <span className="h-1 w-6 rounded-full bg-accent" />}
          <span className="text-[11px] font-mono opacity-70">{sub}</span>
        </div>
      </div>
    </div>
  );
}

