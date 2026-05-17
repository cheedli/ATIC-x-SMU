import { useEffect, useState } from "react";
import { FileText, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getInbox,
  type CompanyDetail,
  type Deliverable,
} from "@/lib/api";
import { DocumentPreview } from "./DocumentPreview";
import { SinceLastVisitBanner } from "./SinceLastVisitBanner";
import { DeadlinesCalendar } from "./DeadlinesCalendar";
import { ContactsPanel } from "./ContactsPanel";
import { CapTablePanel } from "./CapTablePanel";

export function OverviewTab({
  companyName,
  detail,
  uploadKey = 0,
}: {
  companyName: string;
  detail: CompanyDetail | null;
  uploadKey?: number;
}) {
  const [documents, setDocuments] = useState<Deliverable[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const [docsLoading, setDocsLoading] = useState(true);

  async function refreshDocuments() {
    setDocsLoading(true);
    try {
      const all = await getInbox();
      // Match by company name appearing in filename (slugified)
      const slug = companyName.toLowerCase().replace(/\s+/g, "_");
      setDocuments(all.filter((d) => d.filename.toLowerCase().includes(slug)));
    } catch (_) {
      setDocuments([]);
    } finally {
      setDocsLoading(false);
    }
  }

  useEffect(() => {
    refreshDocuments();
  }, [companyName, uploadKey]);

  return (
    <div className="space-y-6">
      <DocumentPreview filename={preview} onClose={() => setPreview(null)} />

      <SinceLastVisitBanner companyName={companyName} />

      {detail && (
        <section>
          <div className="label-eyebrow mb-3">Indicateurs financiers</div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Tile label="Chiffre d'affaires" series={detail.metrics.revenue} unit="KTND" />
            <Tile label="EBITDA" series={detail.metrics.ebitda} unit="KTND" />
            <Tile label="Résultat net" series={detail.metrics.net_income} unit="KTND" />
          </div>
        </section>
      )}

      {/* Deadlines (left) + Contacts clés (right) */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]">
        <DeadlinesCalendar
          companyName={companyName}
          apiiStatus={detail?.apii_status || ""}
        />
        <ContactsPanel companyName={companyName} detail={detail} />
      </div>

      {/* Cap table — full width */}
      <CapTablePanel companyName={companyName} detail={detail} />

      {/* Section: documents */}
      <section>
        <div className="label-eyebrow mb-3">
          Documents générés {documents.length > 0 && `(${documents.length})`}
        </div>
        {docsLoading && (
          <div className="rounded-md border border-border bg-card px-5 py-6 text-center text-sm text-muted-foreground">
            Chargement…
          </div>
        )}
        {!docsLoading && documents.length === 0 && (
          <div className="rounded-md border border-dashed border-border bg-card/40 px-5 py-6 text-center text-sm text-muted-foreground">
            Aucun document généré pour cette société.
          </div>
        )}
        {!docsLoading && documents.length > 0 && (
          <ul className="divide-y divide-border rounded-md border border-border bg-card">
            {documents.map((d) => (
              <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                <FileText className="h-4 w-4 text-accent shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="font-mono text-xs truncate">{d.filename}</div>
                  <div className="mono-caption text-[10px]">
                    {d.agent} · {(d.size_bytes / 1024).toFixed(1)} KB · {new Date(d.created_at).toLocaleString("fr-FR")}
                  </div>
                </div>
                <button
                  onClick={() => setPreview(d.filename)}
                  className="inline-flex items-center gap-1 text-xs text-accent hover:text-foreground"
                >
                  Aperçu <ArrowUpRight className="h-3 w-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

    </div>
  );
}

function Tile({
  label,
  series,
  unit,
}: {
  label: string;
  series: Record<string, number>;
  unit: string;
}) {
  const years = Object.keys(series).sort();
  const last = years.at(-1);
  const prev = years.at(-2);
  const lastVal = last ? series[last] : null;
  const delta = last && prev ? ((series[last] - series[prev]) / Math.abs(series[prev])) * 100 : null;
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="label-eyebrow">{label}</div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="font-display text-2xl font-semibold">
          {lastVal != null ? lastVal.toLocaleString("fr-FR") : "—"}
        </span>
        <span className="text-[10px] font-mono text-muted-foreground">{unit}</span>
        {delta != null && (
          <span
            className={cn(
              "text-[11px] font-mono",
              delta < 0 ? "text-destructive" : "text-success",
            )}
          >
            {delta > 0 ? "+" : ""}
            {delta.toFixed(1)}%
          </span>
        )}
      </div>
      <div className="mono-caption mt-1 text-[10px]">
        {years.join(" · ")}
      </div>
    </div>
  );
}
