import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Download,
  ArrowRight,
  Search,
  Inbox as InboxIcon,
  Pencil,
} from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import {
  getInbox,
  signInboxItem,
  downloadUrl,
  buildLpPack,
  type Deliverable,
} from "@/lib/api";
import { DocumentPreview } from "@/components/workspace/DocumentPreview";
import { SignGesture } from "@/components/inbox/SignGesture";

type Tone = "default" | "accent" | "dark";

type DocType = "advisory" | "ctaf" | "esg" | "exit-teaser" | "factsheet" | "valuation";
type DocStatus = "draft" | "ready" | "signed";
type DocFmt = "docx" | "pdf" | "xlsx";

type Doc = {
  id: string;
  name: string;
  type: DocType;
  agent: "Hakim" | "Rakib" | "Tahir" | "Khariq";
  company: string;
  status: DocStatus;
  ts: string;
  pages: number;
  fmt: DocFmt;
};

const MOCK_DOCS: Doc[] = [
  { id: "D-1042", name: "advisory_AVT-014.docx", type: "advisory", agent: "Rakib", company: "Anava SARL", status: "ready", ts: "12 min ago", pages: 3, fmt: "docx" },
  { id: "D-1041", name: "ctaf_HK-2026-045.pdf", type: "ctaf", agent: "Hakim", company: "GrouPro Holding", status: "ready", ts: "1 h ago", pages: 5, fmt: "pdf" },
  { id: "D-1040", name: "esg_q1_meditex.docx", type: "esg", agent: "Tahir", company: "Médi-Tex Industries", status: "draft", ts: "3 h ago", pages: 7, fmt: "docx" },
  { id: "D-1039", name: "exit_teaser_societe_a.docx", type: "exit-teaser", agent: "Khariq", company: "Société A", status: "ready", ts: "6 h ago", pages: 9, fmt: "docx" },
  { id: "D-1038", name: "factsheet_q1_2026.xlsx", type: "factsheet", agent: "Rakib", company: "All portfolio", status: "ready", ts: "1d ago", pages: 12, fmt: "xlsx" },
  { id: "D-1037", name: "valuation_AVT-021.docx", type: "valuation", agent: "Rakib", company: "Médi-Tex Industries", status: "signed", ts: "2d ago", pages: 4, fmt: "docx" },
  { id: "D-1036", name: "ctaf_HK-2026-044.pdf", type: "ctaf", agent: "Hakim", company: "Carthago Logistics", status: "signed", ts: "2d ago", pages: 3, fmt: "pdf" },
  { id: "D-1035", name: "esg_lp_pack_q1.docx", type: "esg", agent: "Tahir", company: "LP pack", status: "draft", ts: "3d ago", pages: 18, fmt: "docx" },
];

const AGENT_LABEL: Record<string, Doc["agent"]> = {
  hakim: "Hakim",
  rakib: "Rakib",
  tahir: "Tahir",
  khariq: "Khariq",
};

const TYPE_BY_PREFIX: Array<{ prefix: string; type: DocType }> = [
  { prefix: "advisory", type: "advisory" },
  { prefix: "ctaf", type: "ctaf" },
  { prefix: "esg", type: "esg" },
  { prefix: "exit_teaser", type: "exit-teaser" },
  { prefix: "factsheet", type: "factsheet" },
  { prefix: "valuation", type: "valuation" },
];

function relativeTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "—";
  const diff = (Date.now() - t) / 1000;
  if (diff < 60) return `${Math.round(diff)}s ago`;
  if (diff < 3600) return `${Math.round(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)} h ago`;
  return `${Math.round(diff / 86400)}d ago`;
}

/** Convert a backend Deliverable into the page's local Doc shape. */
function adaptDeliverable(d: Deliverable): Doc {
  const lc = d.filename.toLowerCase();
  const typeMatch = TYPE_BY_PREFIX.find((t) => lc.startsWith(t.prefix));
  const type: DocType = typeMatch?.type ?? "advisory";
  // Approximate page count from file size (we don't store real page count).
  // 18 KB ≈ 1 page is a reasonable default for the .docx outputs we generate.
  const pages = Math.max(1, Math.round(d.size_bytes / 18_000));
  // Best-effort company extraction from filename: prefix_<safe_name>_<stamp>.<ext>
  const stem = d.filename.replace(/\.[^.]+$/, "");
  const middle = stem.split("_").slice(1, -1).join(" ").replace(/_/g, " ");
  const company = middle || "—";
  return {
    id: d.id,
    name: d.filename,
    type,
    agent: AGENT_LABEL[d.agent] ?? "Rakib",
    company,
    status: (["draft", "ready", "signed"].includes(d.status) ? d.status : "ready") as DocStatus,
    ts: relativeTime(d.created_at),
    pages,
    fmt: (["docx", "pdf", "xlsx"].includes(d.fmt) ? d.fmt : "docx") as DocFmt,
  };
}

export function InboxPage() {
  const [filter, setFilter] = useState<"all" | "ready" | "draft" | "signed">("all");
  const [docs, setDocs] = useState<Doc[]>(MOCK_DOCS);
  const [isMock, setIsMock] = useState(true);
  const [selectedId, setSelectedId] = useState<string>(MOCK_DOCS[0].id);
  const [previewOpen, setPreviewOpen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [signingId, setSigningId] = useState<string | null>(null);

  async function refresh() {
    try {
      const items = await getInbox();
      if (items.length === 0) {
        setDocs(MOCK_DOCS);
        setIsMock(true);
        return;
      }
      const adapted = items.map(adaptDeliverable);
      setDocs(adapted);
      setIsMock(false);
      // Keep selection if still present, otherwise jump to the first item.
      setSelectedId((prev) =>
        adapted.some((d) => d.id === prev) ? prev : adapted[0].id,
      );
    } catch (_) {
      setDocs(MOCK_DOCS);
      setIsMock(true);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const selected = useMemo(
    () => docs.find((d) => d.id === selectedId) ?? docs[0],
    [docs, selectedId],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let v = filter === "all" ? docs : docs.filter((d) => d.status === filter);
    if (q) {
      v = v.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.company.toLowerCase().includes(q) ||
          d.agent.toLowerCase().includes(q),
      );
    }
    return v;
  }, [docs, filter, query]);

  async function handleSign(name: string) {
    if (isMock) {
      // Mock mode — no backend to talk to; flip the row locally.
      setDocs((prev) =>
        prev.map((d) => (d.name === name ? { ...d, status: "signed" } : d)),
      );
      return;
    }
    setSigningId(name);
    try {
      await signInboxItem(name);
      await refresh();
    } catch (_) {
      // Optional: surface a toast later. For now, fall back to local flip.
      setDocs((prev) =>
        prev.map((d) => (d.name === name ? { ...d, status: "signed" } : d)),
      );
    } finally {
      setSigningId(null);
    }
  }

  function handleEdit(name: string) {
    setPreviewOpen(name);
  }

  function handleDownload(name: string) {
    // Force a download by navigating an anchor with `download` attribute.
    const a = document.createElement("a");
    a.href = downloadUrl(name);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function handleDownloadAllReady() {
    const ready = docs.filter((d) => d.status === "ready");
    if (ready.length === 0) return;
    // Trigger downloads in sequence (browsers throttle parallel downloads).
    ready.forEach((d, i) => {
      window.setTimeout(() => handleDownload(d.name), i * 250);
    });
  }

  async function handleBuildLpPack() {
    // Pick all signed PDFs (real LP packs typically only include signed docs).
    const candidates = docs.filter(
      (d) => d.fmt === "pdf" && d.status === "signed",
    );
    if (candidates.length === 0) {
      // eslint-disable-next-line no-alert
      alert("Aucun PDF signé à inclure dans le LP pack.");
      return;
    }
    const r = await buildLpPack(candidates.map((d) => d.name));
    if (r.ok && r.url) {
      const a = document.createElement("a");
      a.href = r.url;
      a.download = r.filename || "lp_pack.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } else if (r.error) {
      // eslint-disable-next-line no-alert
      alert(r.error);
    }
  }

  return (
    <>
      <DocumentPreview
        filename={previewOpen}
        onClose={() => setPreviewOpen(null)}
      />
      <PageHeader
        eyebrow={`Inbox · Deliverable Factory${isMock ? " · démo" : ""}`}
        title="Sign the letter. Wakil already wrote it."
        subtitle="Every output lands as a finished .docx / .pdf / .xlsx in your fund's templates. Review, edit if needed, sign."
        actions={
          <>
            <Button
              variant="outline"
              onClick={handleBuildLpPack}
              disabled={
                docs.filter((d) => d.fmt === "pdf" && d.status === "signed").length === 0
              }
            >
              <Download className="h-4 w-4" /> LP pack
            </Button>
            <Button
              variant="accent"
              onClick={handleDownloadAllReady}
              disabled={docs.filter((d) => d.status === "ready").length === 0}
            >
              <Download className="h-4 w-4" /> Download all ready
            </Button>
          </>
        }
      />

      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="grid grid-cols-12 gap-5">
          {/* KPI row */}
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3" tone="dark">
            <KpiBlock label="Total drafts" value={String(docs.length)} sub="across all agents" accent />
          </BentoTile>
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3">
            <KpiBlock
              label="Ready to sign"
              value={String(docs.filter((d) => d.status === "ready").length)}
              sub="ready"
            />
          </BentoTile>
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3">
            <KpiBlock
              label="Awaiting edits"
              value={String(docs.filter((d) => d.status === "draft").length)}
              sub="needs you"
            />
          </BentoTile>
          <BentoTile className="col-span-12 sm:col-span-6 lg:col-span-3">
            <KpiBlock
              label="Signed"
              value={String(docs.filter((d) => d.status === "signed").length)}
              sub="this week"
            />
          </BentoTile>

          {/* Drafts list */}
          <BentoTile
            className="col-span-12 lg:col-span-5 lg:max-h-[calc(100vh-220px)] lg:flex lg:flex-col"
            padding="none"
          >
            <div className="flex items-center justify-between gap-3 border-b-2 border-foreground px-6 py-4 shrink-0">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-foreground bg-accent">
                  <InboxIcon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
                    Drafts
                  </div>
                  <h3 className="font-display text-base font-semibold leading-tight">
                    {visible.length} of {docs.length}
                  </h3>
                </div>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="h-10 w-44 pl-9 text-xs"
                  placeholder="Search…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b-2 border-foreground/10 px-6 py-3 shrink-0">
              {(["all", "ready", "draft", "signed"] as const).map((f) => (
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

            <ul className="divide-y-2 divide-foreground/10 lg:overflow-y-auto lg:flex-1">
              {visible.map((d) => {
                const isSelected = selected.id === d.id;
                return (
                  <li key={d.id}>
                    <button
                      onClick={() => setSelectedId(d.id)}
                      className={cn(
                        "relative flex w-full items-start gap-3 px-6 py-3.5 text-left transition-colors",
                        isSelected ? "bg-muted" : "hover:bg-muted/60",
                      )}
                    >
                      {isSelected && (
                        <span
                          aria-hidden
                          className="absolute left-0 top-2 bottom-2 w-1.5 rounded-r-full bg-accent"
                        />
                      )}
                      <FileTypeIcon fmt={d.fmt} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-mono text-xs font-semibold">{d.name}</div>
                        <div className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
                          {d.agent} · {d.company} · {d.pages} pages · {d.ts}
                        </div>
                      </div>
                      <StatusPill status={d.status} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </BentoTile>

          {/* Doc preview */}
          <div className="col-span-12 lg:col-span-7 lg:sticky lg:top-6 lg:self-start">
            <DocPreview
              doc={selected}
              onEdit={() => handleEdit(selected.name)}
              onDownload={() => handleDownload(selected.name)}
              onSign={() => handleSign(selected.name)}
              signing={signingId === selected.name}
            />
          </div>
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

function KpiBlock({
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
    <div className="flex h-full flex-col justify-between gap-3">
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

function FileTypeIcon({ fmt }: { fmt: Doc["fmt"] }) {
  const bg: Record<Doc["fmt"], string> = {
    docx: "bg-background",
    pdf: "bg-destructive text-destructive-foreground",
    xlsx: "bg-accent text-accent-foreground",
  };
  return (
    <div
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-foreground font-mono text-[10px] font-bold",
        bg[fmt],
      )}
    >
      {fmt.toUpperCase()}
    </div>
  );
}

function StatusPill({ status }: { status: Doc["status"] }) {
  if (status === "signed")
    return (
      <Badge variant="accent">
        <CheckCircle2 className="h-3 w-3" /> signed
      </Badge>
    );
  if (status === "ready") return <Badge variant="dark">ready</Badge>;
  return <Badge variant="warning">draft</Badge>;
}

function DocPreview({
  doc,
  onEdit,
  onDownload,
  onSign,
  signing,
}: {
  doc: Doc;
  onEdit: () => void;
  onDownload: () => void;
  onSign: () => void;
  signing: boolean;
}) {
  const alreadySigned = doc.status === "signed";
  return (
    <div className="overflow-hidden rounded-[1.75rem] border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-foreground px-6 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <FileTypeIcon fmt={doc.fmt} />
          <div className="min-w-0">
            <div className="truncate font-mono text-sm font-semibold">{doc.name}</div>
            <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
              {doc.agent} · {doc.company} · {doc.pages} pages · template v3
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onEdit}>
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Button>
          <Button variant="outline" size="sm" onClick={onDownload}>
            <Download className="h-3.5 w-3.5" /> Download
          </Button>
          <SignGesture
            alreadySigned={alreadySigned}
            signing={signing}
            onSign={onSign}
            size="sm"
          />
        </div>
      </div>

      <div className="bg-muted p-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          key={doc.id}
          className="mx-auto aspect-[1/1.414] max-w-[640px] rounded-2xl border-2 border-foreground bg-background p-10 text-xs leading-relaxed text-foreground/90 shadow-[0_8px_0_0_var(--color-foreground)]"
        >
          <div className="flex items-start justify-between border-b border-foreground/15 pb-4">
            <div>
              <div className="font-display text-base font-semibold">AfricInvest Tunisia</div>
              <div className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                SICAR — Tunis · matricule fiscal 1234567/A
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                Référence
              </div>
              <div className="font-mono text-[11px] font-semibold">{doc.id}</div>
              <div className="mt-1 font-mono text-[9px] text-muted-foreground">2026-05-16</div>
            </div>
          </div>

          <div className="mt-6">
            <div className="font-display text-lg font-semibold leading-tight">
              {previewTitle(doc)}
            </div>
            <div className="mt-1 font-mono text-[11px] uppercase tracking-wider text-foreground/70">
              {doc.company}
            </div>
          </div>

          <div className="mt-5 space-y-2 text-foreground/80">
            <p>{previewBody(doc)}</p>
          </div>

          <div className="mt-4 space-y-1.5">
            <div className="h-1.5 w-full rounded bg-muted" />
            <div className="h-1.5 w-11/12 rounded bg-muted" />
            <div className="h-1.5 w-10/12 rounded bg-muted" />
            <div className="h-1.5 w-9/12 rounded bg-muted" />
            <div className="h-1.5 w-11/12 rounded bg-muted" />
            <div className="h-1.5 w-7/12 rounded bg-muted" />
          </div>

          <div className="mt-6 rounded-2xl border-2 border-foreground bg-accent/20 p-3">
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-foreground/70">
              Citations · audit trail
            </div>
            <ul className="mt-1.5 space-y-0.5 font-mono text-[10px] text-foreground/85">
              {previewCites(doc).map((c) => (
                <li key={c}>↳ {c}</li>
              ))}
            </ul>
          </div>

          <div className="mt-8 flex items-end justify-between">
            <div>
              <div className="h-px w-44 bg-foreground/60" />
              <div className="mt-1 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                Investment Manager
              </div>
            </div>
            <div>
              <div className="h-px w-44 bg-foreground/60" />
              <div className="mt-1 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                Compliance Officer
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function previewTitle(d: Doc) {
  switch (d.type) {
    case "advisory":
      return "Lettre d'avis — Détérioration du fonds de roulement";
    case "ctaf":
      return "Déclaration de soupçon — CTAF";
    case "esg":
      return "Profil ESG — rapport trimestriel";
    case "exit-teaser":
      return "Note de sortie — comité d'investissement";
    case "factsheet":
      return "Fiches portefeuille — Q1 2026";
    case "valuation":
      return "Mémo de valorisation";
  }
}

function previewBody(d: Doc) {
  switch (d.type) {
    case "advisory":
      return "Suite à l'analyse trimestrielle automatisée des données comptables, nous constatons une dégradation du fonds de roulement et une compression des marges sur les deux derniers trimestres.";
    case "ctaf":
      return "Conformément à la réglementation CMF 2026-01 et aux articles 12 et 16 de la loi de lutte contre le blanchiment d'argent, nous transmettons par la présente une déclaration de soupçon concernant la contrepartie référencée ci-dessus.";
    case "esg":
      return "L'entreprise maintient un score ESG composite satisfaisant à travers les dix principes du Pacte Mondial des Nations Unies, avec des marges de progression identifiées sur les axes Labour et Environment.";
    case "exit-teaser":
      return "La présente note formalise la proposition de cession de la participation détenue par FCPR ALPHA. Maturité de sortie confirmée, acquéreurs ciblés identifiés, cascade indicative établie.";
    case "factsheet":
      return "Synthèse trimestrielle des 47 sociétés en portefeuille — KPIs, scores de détresse, mouvements de trésorerie, alertes ESG, échéances contractuelles.";
    case "valuation":
      return "Mise à jour de la juste valeur des titres détenus, conformément à la politique de valorisation interne v1.7 et aux normes IFRS 9 et IFRS 13.";
  }
}

function previewCites(d: Doc) {
  switch (d.type) {
    case "advisory":
      return ["FEC export 30-04-2026", "Business plan v2.1 du 12-01-2026", "Convention OCA §11.4", "Politique de valorisation v1.7"];
    case "ctaf":
      return ["CMF circulaire 2026-01 §12.3", "CMF circulaire 2026-01 §8.7", "Acte constitutif (12-03-2024) art. 4", "Loi 2003-75 art. 75"];
    case "esg":
      return ["UN Global Compact (UN.org)", "Sustainability questionnaire 2026-Q1", "Public filings BIRH 2025", "Adverse media · mediatracker.tn"];
    case "exit-teaser":
      return ["Politique de valorisation FCPR ALPHA §4.1", "IFRS 13 — Juste valeur", "Rapport d'activité 2024 · horizon de détention", "Pacte d'actionnaires · clauses de sortie"];
    case "factsheet":
      return ["Trial balance Q1-2026", "FEC norm. plan comptable tunisien", "Tableau de cash trimestriel"];
    case "valuation":
      return ["IFRS 9 §5.4", "IFRS 13 §82", "Politique de valorisation interne v1.7", "Comparables sectoriels Q1-2026"];
  }
}
