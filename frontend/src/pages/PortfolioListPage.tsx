import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, ArrowUpRight, AlertTriangle, GitCompare, Plus, Sparkles } from "lucide-react";
import { AddCompanyModal } from "@/components/onboarding/AddCompanyModal";
import { PageHeader } from "@/components/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import {
  getPortfolio,
  listDecisions,
  type PortfolioCompany,
  type CompanyStatus,
} from "@/lib/api";
import { useFund } from "@/contexts/FundContext";
import {
  bandFor,
  recommendationClasses,
  recommendationLabel,
  type Recommendation,
} from "@/lib/decision";
import { WeeklyBriefingCard } from "@/components/landing/WeeklyBriefingCard";
import { CmfCirculaireCard } from "@/components/landing/CmfCirculaireCard";

type Filter = "all" | CompanyStatus | "attention";

const STATUS_LABEL: Record<CompanyStatus, string> = {
  healthy: "Healthy",
  watch: "Watch",
  stress: "Stress",
};

export function PortfolioListPage() {
  const [data, setData] = useState<PortfolioCompany[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [decisions, setDecisions] = useState<
    Record<string, { composite: number | null; recommendation: Recommendation }>
  >({});
  const [selected, setSelected] = useState<string[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [refreshCounter, setRefreshCounter] = useState(0);
  const [justOnboarded, setJustOnboarded] = useState<string | null>(null);
  const { fundId } = useFund();
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    setData(null);
    setError(null);
    getPortfolio(undefined, fundId)
      .then((d) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(String(e)); });
    return () => { alive = false; };
  }, [fundId, refreshCounter]);

  // Load every persisted Decision Score for the active fund; project them
  // by company name so the table can show verdict pills without N+1 fetches.
  useEffect(() => {
    let alive = true;
    listDecisions(fundId)
      .then((res) => {
        if (!alive) return;
        const map: Record<
          string,
          { composite: number | null; recommendation: Recommendation }
        > = {};
        for (const item of res.items) {
          map[item.company] = {
            composite: item.composite,
            recommendation:
              (item.recommendation as Recommendation) ||
              bandFor(item.composite ?? null),
          };
        }
        setDecisions(map);
      })
      .catch(() => {
        if (alive) setDecisions({});
      });
    return () => {
      alive = false;
    };
  }, [fundId]);

  function toggleSelected(name: string) {
    setSelected((prev) =>
      prev.includes(name)
        ? prev.filter((n) => n !== name)
        : prev.length >= 3
        ? prev
        : [...prev, name],
    );
  }

  const filtered = useMemo(() => {
    if (!data) return [];
    let rows = data;
    if (filter !== "all") {
      if (filter === "attention") {
        rows = rows.filter((c) => c.status !== "healthy");
      } else {
        rows = rows.filter((c) => c.status === filter);
      }
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.promoter.toLowerCase().includes(q) ||
          c.fonds.toLowerCase().includes(q),
      );
    }
    return rows;
  }, [data, filter, search]);

  const counts = useMemo(() => {
    if (!data) return { all: 0, healthy: 0, watch: 0, stress: 0, attention: 0 };
    const c = { all: data.length, healthy: 0, watch: 0, stress: 0, attention: 0 };
    for (const co of data) {
      c[co.status]++;
      if (co.status !== "healthy") c.attention++;
    }
    return c;
  }, [data]);

  return (
    <>
      <PageHeader
        eyebrow="Portefeuille · Zitouna Capital"
        title="Toutes les sociétés"
        subtitle={
          data
            ? `${counts.all} sociétés · ${counts.stress} en stress · ${counts.watch} en surveillance · ${counts.attention} demandent votre attention`
            : "Chargement…"
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => setAddOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-full border-2 border-foreground bg-accent px-3 font-mono text-[11px] font-bold uppercase tracking-wider hover:bg-accent/85"
              title="Ajouter une nouvelle société au portefeuille"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajouter une société
            </button>
            <button
              data-tour="command-bar-hint"
              onClick={() => {
                // Open the command bar by dispatching a keyboard event so the
                // CommandBar's global listener catches it. Simpler than
                // sharing the open state through context.
                const e = new KeyboardEvent("keydown", {
                  key: "k",
                  metaKey: true,
                  bubbles: true,
                });
                window.dispatchEvent(e);
              }}
              className="inline-flex h-9 items-center gap-2 rounded-full border-2 border-foreground bg-card px-3 font-mono text-[11px] font-bold uppercase tracking-wider hover:bg-muted"
              title="Ouvrir Ask Wakil"
            >
              Ask Wakil
              <kbd className="rounded border border-foreground/40 bg-background px-1 py-px font-mono text-[9px]">
                ⌘K
              </kbd>
            </button>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher une société…"
                className="h-9 w-72 pl-9"
              />
            </div>
          </div>
        }
      />

      <AddCompanyModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onComplete={(name) => {
          setAddOpen(false);
          setJustOnboarded(name);
          setRefreshCounter((n) => n + 1);
        }}
      />

      {justOnboarded && (
        <div className="mx-auto mt-4 flex w-full max-w-7xl items-center justify-between gap-3 rounded-2xl border-2 border-foreground bg-accent px-5 py-3 text-foreground md:my-4">
          <div className="flex items-center gap-3">
            <Sparkles className="h-4 w-4" />
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/70">
                Société ajoutée
              </div>
              <div className="font-display text-base font-semibold leading-tight">
                {justOnboarded} · prêt pour les agents Wakil
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                navigate(`/app/company/${encodeURIComponent(justOnboarded)}`)
              }
            >
              Ouvrir <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
            <button
              onClick={() => setJustOnboarded(null)}
              aria-label="Masquer"
              className="rounded-full p-1 text-foreground/70 hover:text-foreground"
            >
              <span className="font-mono text-sm">×</span>
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-7xl px-6 py-8 space-y-4">
        <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
          <WeeklyBriefingCard />
          <CmfCirculaireCard />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
            Toutes · {counts.all}
          </FilterChip>
          <FilterChip active={filter === "attention"} onClick={() => setFilter("attention")}>
            <AlertTriangle className="h-3 w-3" /> Attention · {counts.attention}
          </FilterChip>
          <FilterChip active={filter === "stress"} onClick={() => setFilter("stress")}>
            <span className="h-1.5 w-1.5 rounded-full bg-destructive" /> Stress · {counts.stress}
          </FilterChip>
          <FilterChip active={filter === "watch"} onClick={() => setFilter("watch")}>
            <span className="h-1.5 w-1.5 rounded-full bg-warning" /> Watch · {counts.watch}
          </FilterChip>
          <FilterChip active={filter === "healthy"} onClick={() => setFilter("healthy")}>
            <span className="h-1.5 w-1.5 rounded-full bg-success" /> Healthy · {counts.healthy}
          </FilterChip>
        </div>

        {selected.length >= 2 && (
          <div className="flex items-center justify-between rounded-2xl border-2 border-foreground bg-accent px-4 py-2.5 text-foreground">
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider">
              {selected.length} société{selected.length > 1 ? "s" : ""} sélectionnée{selected.length > 1 ? "s" : ""}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                asChild
              >
                <Link to={`/app/compare?cos=${selected.map(encodeURIComponent).join(",")}`}>
                  <GitCompare className="h-3.5 w-3.5" /> Comparer
                </Link>
              </Button>
              <button
                onClick={() => setSelected([])}
                className="font-mono text-[11px] underline-offset-2 hover:underline"
              >
                Effacer
              </button>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="grid grid-cols-12 gap-4 border-b border-border bg-muted/40 px-5 py-2.5 label-eyebrow">
            <div className="col-span-3">Société</div>
            <div className="col-span-2">Fonds</div>
            <div className="col-span-2">Cadre</div>
            <div className="col-span-2">CA dernier</div>
            <div className="col-span-1">APII</div>
            <div className="col-span-2 text-right" data-tour="decision-column">
              Décision · Statut
            </div>
          </div>

          {error && (
            <div className="px-5 py-10 text-center text-sm text-destructive">
              Erreur : {error}. Le backend Wakil est-il démarré sur le port 8000 ?
            </div>
          )}

          {!data && !error && (
            <div className="px-5 py-10 text-center text-sm text-muted-foreground">
              Chargement du portefeuille…
            </div>
          )}

          {data && filtered.length === 0 && (
            <div className="px-5 py-10 text-center text-sm text-muted-foreground">
              Aucune société ne correspond.
            </div>
          )}

          <ul className="divide-y divide-border">
            {filtered.map((c) => {
              const decision = decisions[c.name];
              const verdict =
                decision?.recommendation ?? ("INCOMPLETE" as Recommendation);
              const isSelected = selected.includes(c.name);
              return (
                <li
                  key={c.id}
                  className={cn(
                    "grid grid-cols-12 gap-4 items-center px-5 py-3.5 text-sm hover:bg-muted/30 transition-colors group",
                    isSelected && "bg-accent/15",
                  )}
                >
                  <div className="col-span-3 flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelected(c.name)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Sélectionner ${c.name} pour comparaison`}
                      className="h-4 w-4 shrink-0 accent-foreground"
                    />
                    <span
                      className={cn(
                        "h-2 w-2 shrink-0 rounded-full",
                        c.status === "stress" && "bg-destructive",
                        c.status === "watch" && "bg-warning",
                        c.status === "healthy" && "bg-success",
                      )}
                    />
                    <Link
                      to={`/app/company/${encodeURIComponent(c.name)}`}
                      className="min-w-0 flex-1"
                    >
                      <div className="font-medium truncate">{c.name}</div>
                      <div className="mono-caption text-[10px] truncate">
                        {c.promoter} · {c.id}
                      </div>
                    </Link>
                  </div>

                  <div className="col-span-2 text-muted-foreground truncate">
                    {c.fonds}
                  </div>
                  <div className="col-span-2 text-muted-foreground truncate">
                    {c.cadre}
                  </div>

                  <div className="col-span-2 font-mono text-xs">
                    {c.last_revenue_kdt
                      ? `${(c.last_revenue_kdt / 1000).toFixed(2)} MTND`
                      : "—"}
                    {c.last_revenue_year && (
                      <span className="ml-1 text-muted-foreground">
                        ({c.last_revenue_year})
                      </span>
                    )}
                  </div>

                  <div
                    className="col-span-1 text-[11px] text-muted-foreground truncate"
                    title={c.apii_status || ""}
                  >
                    {c.apii_status || "—"}
                  </div>

                  <div className="col-span-2 flex justify-end items-center gap-1.5">
                    {decision && decision.composite != null ? (
                      <span
                        className={cn(
                          "inline-flex h-5 items-center gap-1 rounded-full border px-1.5 text-[9px] font-bold uppercase tracking-wider whitespace-nowrap",
                          recommendationClasses(verdict).pill,
                        )}
                        title={`${verdict} · ${recommendationLabel(verdict)}`}
                      >
                        <span className="tabular-nums">
                          {decision.composite.toFixed(0)}
                        </span>
                        <span className="opacity-50">·</span>
                        <span>{verdict.slice(0, 3)}</span>
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] text-foreground/40">
                        —
                      </span>
                    )}
                    <Link
                      to={`/app/company/${encodeURIComponent(c.name)}`}
                      aria-label={`Ouvrir ${c.name}`}
                      className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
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
        "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function StatusBadge({ status, label }: { status: CompanyStatus; label: string }) {
  const variant =
    status === "stress" ? "destructive" : status === "watch" ? "warning" : "success";
  return <Badge variant={variant}>{label || STATUS_LABEL[status]}</Badge>;
}
