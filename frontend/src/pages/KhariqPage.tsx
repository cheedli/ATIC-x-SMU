import { useState } from "react";
import {
  DoorOpen,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  XCircle,
  FileText,
  Search,
  Clock,
} from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";

type Candidate = {
  id: string;
  company: string;
  sector: string;
  years_held: number;
  revenue_meur: number;
  verdict: "EXIT-READY" | "PREPARE-FOR-EXIT" | "HOLD" | "NOT-READY";
  readiness: number;
  rationale: string;
  fund_stake_pct: number;
  invested_meur: number;
  target_price_meur: number;
};

const CANDIDATES: Candidate[] = [
  {
    id: "KHQ-2026-001",
    company: "Société A",
    sector: "Agro-industriel",
    years_held: 6.2,
    revenue_meur: 12.4,
    verdict: "EXIT-READY",
    readiness: 0.86,
    rationale:
      "EBITDA en croissance de 27% sur 2 ans, durée de détention au-delà du seuil de 5 ans, profitabilité confirmée.",
    fund_stake_pct: 0.40,
    invested_meur: 3.2,
    target_price_meur: 14.5,
  },
  {
    id: "KHQ-2026-002",
    company: "Société C",
    sector: "Santé",
    years_held: 5.4,
    revenue_meur: 8.7,
    verdict: "EXIT-READY",
    readiness: 0.79,
    rationale:
      "Marges stables, croissance régulière du chiffre d'affaires, deux acquéreurs stratégiques identifiés.",
    fund_stake_pct: 0.33,
    invested_meur: 2.4,
    target_price_meur: 9.8,
  },
  {
    id: "KHQ-2026-003",
    company: "Société E",
    sector: "Services",
    years_held: 4.1,
    revenue_meur: 6.1,
    verdict: "PREPARE-FOR-EXIT",
    readiness: 0.64,
    rationale:
      "Trajectoire profitable mais durée de détention proche du seuil minimal. Préparer la documentation.",
    fund_stake_pct: 0.27,
    invested_meur: 1.8,
    target_price_meur: 6.4,
  },
  {
    id: "KHQ-2026-004",
    company: "Société G",
    sector: "Industriel",
    years_held: 3.2,
    revenue_meur: 18.9,
    verdict: "HOLD",
    readiness: 0.42,
    rationale:
      "Échelle attractive mais EBITDA récent en repli. Conserver et améliorer avant cession.",
    fund_stake_pct: 0.45,
    invested_meur: 5.6,
    target_price_meur: 11.2,
  },
  {
    id: "KHQ-2026-005",
    company: "Société I",
    sector: "Industriel",
    years_held: 2.4,
    revenue_meur: 4.3,
    verdict: "NOT-READY",
    readiness: 0.22,
    rationale:
      "Durée de détention courte, résultat net négatif. Stratégie de redressement à privilégier.",
    fund_stake_pct: 0.30,
    invested_meur: 1.5,
    target_price_meur: 0,
  },
];

const SUGGESTIONS = [
  "sociétés détenues depuis plus de 5 ans, EBITDA positif",
  "cibles EXIT-READY du secteur agro-industriel",
  "candidats à la cession à un acquéreur stratégique nord-africain",
  "positions à céder à un FCPR secondaire domestique",
];

type Acquirer = {
  id: string;
  name: string;
  type: string;
  geography: string;
  ticket: string;
  rationale: string;
};

const ACQUIRERS: Acquirer[] = [
  {
    id: "ACQ-001",
    name: "Maghreb Industrial Holding",
    type: "Stratégique",
    geography: "Tunisie / Algérie",
    ticket: "EUR 5–25 M",
    rationale:
      "Consolidateur actif sur le mid-market industriel nord-africain, deux add-ons clos en 2025.",
  },
  {
    id: "ACQ-002",
    name: "AfricInvest Growth Fund IV",
    type: "Financier — PE régional",
    geography: "Pan-africain",
    ticket: "EUR 3–15 M",
    rationale:
      "Acheteur secondaire récurrent d'actifs tunisiens de croissance, relation LP avec les FCPR ATIC.",
  },
  {
    id: "ACQ-003",
    name: "Mediterranean Strategic Partners",
    type: "Stratégique",
    geography: "France / Italie / Tunisie",
    ticket: "EUR 4–20 M",
    rationale:
      "Acheteur euro-méditerranéen avec mandat de relocalisation européenne d'actifs tunisiens.",
  },
  {
    id: "ACQ-004",
    name: "STB Manager — FCPR Secondaire",
    type: "Financier — FCPR secondaire",
    geography: "Tunisie",
    ticket: "EUR 1–8 M",
    rationale:
      "Acheteur domestique sur positions fin-de-fonds, actif sur les opérations de liquidité.",
  },
];

export function KhariqPage() {
  const [query, setQuery] = useState(SUGGESTIONS[0]);
  const [selected, setSelected] = useState(CANDIDATES[0]);

  return (
    <>
      <PageHeader
        eyebrow="Khariq — Sortie"
        title="Identifier les cessions, scorer la maturité, pré-rédiger le teaser."
        subtitle="Score de maturité de sortie sur chaque société du portefeuille. Acquéreurs potentiels matchés. Cascade indicative et note de sortie prêtes pour le CI."
        actions={
          <>
            <Button variant="outline">
              <Clock className="h-4 w-4" /> Horizon de détention
            </Button>
            <Button>
              <Sparkles className="h-4 w-4" /> Rafraîchir le scoring
            </Button>
          </>
        }
      />

      <div className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        <NLQueryBar query={query} setQuery={setQuery} />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Tile label="Sociétés EXIT-READY" value="2" sub="sur 12 du portefeuille" tone="good" />
          <Tile label="PREPARE-FOR-EXIT" value="3" sub="à documenter ce trimestre" tone="info" />
          <Tile label="Teasers rédigés" value="4" sub="ce trimestre" tone="good" />
          <Tile label="Cessions clôturées" value="1" sub="depuis Q4 2025" />
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-2 rounded-xl border border-border bg-card">
            <div className="border-b border-border px-5 py-4">
              <h3 className="font-display text-lg font-semibold">Candidats classés</h3>
              <p className="mono-caption">scorés sur maturité · profitabilité · échelle</p>
            </div>
            <ul className="divide-y divide-border">
              {CANDIDATES.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => setSelected(c)}
                    className={cn(
                      "flex w-full items-start gap-3 px-5 py-3 text-left hover:bg-muted/30 transition-colors",
                      selected.id === c.id && "bg-foreground/5",
                    )}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium truncate">{c.company}</span>
                        <VerdictBadge value={c.verdict} />
                      </div>
                      <div className="mono-caption text-[10px]">
                        {c.sector} · détention {c.years_held.toFixed(1)} ans · CA EUR {c.revenue_meur.toFixed(1)}M
                      </div>
                    </div>
                    <span className="font-mono text-[11px] tabular-nums">{c.readiness.toFixed(2)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-6">
            <CandidateDetail candidate={selected} />
            <ExitTeaser candidate={selected} />
          </div>
        </div>
      </div>
    </>
  );
}

function NLQueryBar({ query, setQuery }: { query: string; setQuery: (q: string) => void }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 label-eyebrow mb-3">
        <Sparkles className="h-3 w-3 text-accent" /> Interroger Khariq en langage naturel
      </div>
      <div className="flex items-center gap-3 rounded-lg border border-border bg-background p-2">
        <Search className="h-4 w-4 text-muted-foreground ml-2" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ex. sociétés détenues depuis plus de 5 ans, EBITDA positif"
          className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        <Button size="sm">
          Lancer <ArrowRight className="h-3 w-3" />
        </Button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => setQuery(s)}
            className="rounded-full border border-border bg-background px-3 py-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}

function Tile({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "good" | "info";
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="label-eyebrow">{label}</div>
      <div className="mt-2 font-display text-2xl font-semibold">{value}</div>
      <div
        className={cn(
          "mt-1 text-xs font-mono",
          tone === "good" && "text-success",
          tone === "info" && "text-sky",
          !tone && "text-muted-foreground",
        )}
      >
        {sub}
      </div>
    </div>
  );
}

function VerdictBadge({ value }: { value: Candidate["verdict"] }) {
  if (value === "EXIT-READY")
    return (
      <Badge variant="success">
        <CheckCircle2 className="h-3 w-3" /> Exit-ready
      </Badge>
    );
  if (value === "PREPARE-FOR-EXIT") return <Badge variant="warning">À préparer</Badge>;
  if (value === "HOLD")
    return (
      <Badge variant="outline" className="text-muted-foreground">
        Conserver
      </Badge>
    );
  return (
    <Badge variant="outline" className="text-muted-foreground">
      <XCircle className="h-3 w-3" /> Pas prêt
    </Badge>
  );
}

function CandidateDetail({ candidate }: { candidate: Candidate }) {
  const proceeds = candidate.target_price_meur * candidate.fund_stake_pct;
  const moic = candidate.invested_meur > 0 ? proceeds / candidate.invested_meur : 0;
  const irr =
    candidate.invested_meur > 0 && candidate.years_held > 0
      ? Math.pow(proceeds / candidate.invested_meur, 1 / candidate.years_held) - 1
      : 0;

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="border-b border-border px-5 py-4 flex items-start justify-between">
        <div>
          <div className="mono-caption">{candidate.id}</div>
          <div className="flex items-center gap-3">
            <DoorOpen className="h-6 w-6 text-accent" />
            <h3 className="font-display text-2xl font-semibold">{candidate.company}</h3>
          </div>
          <div className="mt-1 text-sm text-muted-foreground">
            {candidate.sector} · détention {candidate.years_held.toFixed(1)} ans · CA EUR{" "}
            {candidate.revenue_meur.toFixed(1)}M · participation{" "}
            {(candidate.fund_stake_pct * 100).toFixed(0)}%
          </div>
        </div>
        <VerdictBadge value={candidate.verdict} />
      </div>

      <div className="px-5 py-5">
        <div className="grid grid-cols-3 gap-3">
          <Mini label="Score de maturité" value={candidate.readiness.toFixed(2)} />
          <Mini
            label="MOIC indicatif"
            value={candidate.target_price_meur > 0 ? `${moic.toFixed(2)}x` : "n/a"}
          />
          <Mini
            label="TRI approx."
            value={
              candidate.target_price_meur > 0 ? `${(irr * 100).toFixed(1)}%` : "n/a"
            }
          />
        </div>

        <div className="mt-5">
          <div className="label-eyebrow mb-2">Décomposition de la maturité</div>
          <ul className="space-y-2">
            <Row label="Horizon de détention atteint" ok={candidate.years_held >= 5} />
            <Row label="Rentabilité confirmée" ok={candidate.readiness >= 0.55} />
            <Row label="Échelle de revenu suffisante" ok={candidate.revenue_meur >= 5} />
            <Row label="Acquéreurs stratégiques identifiés" ok={candidate.verdict !== "NOT-READY"} />
            <Row label="Politique de valorisation respectée" ok />
          </ul>
        </div>

        <div className="mt-5">
          <div className="label-eyebrow mb-2">Acquéreurs potentiels</div>
          <ul className="space-y-2 text-xs">
            {ACQUIRERS.slice(0, 3).map((a) => (
              <li
                key={a.id}
                className="rounded-md border border-border bg-background p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{a.name}</span>
                  <span className="mono-caption">{a.ticket}</span>
                </div>
                <div className="mono-caption text-[10px]">
                  {a.type} · {a.geography}
                </div>
                <div className="mt-1 text-foreground/90">{a.rationale}</div>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-5">
          <div className="label-eyebrow mb-2">Lecture analyste</div>
          <p className="text-sm text-foreground/90">{candidate.rationale}</p>
        </div>
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-background p-3">
      <div className="label-eyebrow">{label}</div>
      <div className="mt-1 font-display text-xl font-semibold">{value}</div>
    </div>
  );
}

function Row({ label, ok }: { label: string; ok: boolean }) {
  return (
    <li className="flex items-center gap-2 text-sm">
      {ok ? (
        <CheckCircle2 className="h-4 w-4 text-success" />
      ) : (
        <XCircle className="h-4 w-4 text-destructive" />
      )}
      <span className={cn(!ok && "text-muted-foreground")}>{label}</span>
    </li>
  );
}

function ExitTeaser({ candidate }: { candidate: Candidate }) {
  const ready = candidate.target_price_meur > 0;
  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="border-b border-border px-5 py-4 flex items-center justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold">Note de sortie · pré-rédigée</h3>
          <p className="mono-caption">comité d'investissement · template v2.0</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <FileText className="h-3 w-3" /> .docx
          </Button>
          <Button size="sm" disabled={!ready}>
            Soumettre au CI <ArrowRight className="h-3 w-3" />
          </Button>
        </div>
      </div>
      <div className="px-5 py-5">
        <div className="rounded-md border border-border bg-background p-5 text-xs leading-relaxed">
          <div className="font-display text-sm font-semibold">
            Note de sortie — {candidate.company}
          </div>
          <div className="mt-1 text-[10px] uppercase tracking-wider text-accent">
            FCPR ALPHA · Politique de valorisation · IFRS 13
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 text-[11px]">
            <div>
              <span className="text-muted-foreground">Société :</span> {candidate.company}
            </div>
            <div>
              <span className="text-muted-foreground">Secteur :</span> {candidate.sector}
            </div>
            <div>
              <span className="text-muted-foreground">Détention :</span>{" "}
              {candidate.years_held.toFixed(1)} ans
            </div>
            <div>
              <span className="text-muted-foreground">Participation :</span>{" "}
              {(candidate.fund_stake_pct * 100).toFixed(0)}%
            </div>
            <div>
              <span className="text-muted-foreground">Capital investi :</span> EUR{" "}
              {candidate.invested_meur.toFixed(1)}M
            </div>
            <div>
              <span className="text-muted-foreground">Prix de cession cible :</span>{" "}
              {ready ? `EUR ${candidate.target_price_meur.toFixed(1)}M` : "à définir"}
            </div>
          </div>

          <div className="mt-4 text-[11px]">
            <div className="text-muted-foreground">Rationale de sortie :</div>
            <div className="mt-1 text-foreground/90">{candidate.rationale}</div>
          </div>

          <div className="mt-3 text-[11px]">
            <div className="text-muted-foreground">Acquéreurs ciblés :</div>
            <div className="mt-1 text-foreground/90">
              {ACQUIRERS.slice(0, 3)
                .map((a) => a.name)
                .join(" · ")}
            </div>
          </div>

          <div className="mt-3 text-[11px]">
            <div className="text-muted-foreground">Prochaines étapes :</div>
            <div className="mt-1 text-foreground/90">
              Mandat de cession · NDA aux acquéreurs ciblés · data-room v1 · convocation
              CI {candidate.readiness >= 0.80 ? "prioritaire" : "standard"}.
            </div>
          </div>

          <div className="mt-4 text-[10px] font-mono text-accent">
            ↳ Politique de valorisation FCPR ALPHA §4.1 (méthodes)
            <br />↳ IFRS 13 — Juste valeur
            <br />↳ Rapport d'activité — horizon de détention cible
            <br />↳ Pacte d'actionnaires — clauses de sortie
          </div>
        </div>
      </div>
    </div>
  );
}
