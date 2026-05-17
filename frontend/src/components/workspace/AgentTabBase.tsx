/**
 * Shared base for every per-agent tab inside a company workspace.
 *
 * Purely presentational — receives a controller from the page above
 * (so the same launcher button can live in the tabs row).
 *
 * Layout:
 *   ┌──────────────────────────────┬─────────────────────┐
 *   │ Workspace animation          │  Activité en direct │
 *   │ (faux-OS or placeholder)     │  (live tool feed)   │
 *   └──────────────────────────────┴─────────────────────┘
 *   Historique des livrables (full-width, below)
 *
 * Behaviour notes:
 *   - History reloads on mount, on every state transition, and on a 4-second
 *     poll while the run is in progress. Files in backend `outputs/` are the
 *     persistence layer — no extra DB needed.
 */
import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, FileText, Loader2, Play, PlayCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  LiveActivity,
  MarkdownBody,
  joinThinkingMarkdown,
  useAgentRun,
  type ActivityItem,
} from "./LiveActivity";
import { DocumentPreview } from "./DocumentPreview";
import { RakibDesktopAnimation } from "./RakibDesktopAnimation";
import { HakimDesktopAnimation } from "./HakimDesktopAnimation";
import { TahirDesktopAnimation } from "./TahirDesktopAnimation";
import { KhariqDesktopAnimation } from "./KhariqDesktopAnimation";
import { RakibDashboard } from "./RakibDashboard";
import { HakimDashboard } from "./HakimDashboard";
import { TahirDashboard } from "./TahirDashboard";
import { KhariqDashboard } from "./KhariqDashboard";
import { useRunReplay } from "@/lib/replay";
import {
  getInbox,
  getAgentResult,
  type Deliverable,
  type AgentResult,
  type AgentDashboard,
  type RakibDashboard as RakibDashboardData,
  type HakimDashboard as HakimDashboardData,
  type TahirDashboard as TahirDashboardData,
  type KhariqDashboard as KhariqDashboardData,
} from "@/lib/api";

export type AgentId = "rakib" | "hakim" | "tahir" | "khariq";

export const AGENT_LABEL: Record<AgentId, string> = {
  rakib: "Rakib",
  hakim: "Hakim",
  tahir: "Tahir",
  khariq: "Khariq",
};

/* ──────────────── controller hook ────────────────
 *
 * Owns the agent-run state, the animation visibility lifecycle, and an
 * incrementing animationRunId so the workspace animation re-mounts on each
 * launch.  Lives at the page level so a launch button can be rendered in
 * the tabs row while the body shows the activity feed.
 */
export type AgentRunController = ReturnType<typeof useAgentRunController>;

export function useAgentRunController(companyName: string, agentId: AgentId) {
  const { items, state, run } = useAgentRun(companyName);
  const [animationRunId, setAnimationRunId] = useState(0);

  function launch() {
    setAnimationRunId((n) => n + 1);
    run(agentId, `manual depuis l'onglet ${agentId}`);
  }

  return { items, state, animationRunId, launch, agentId };
}

/* ──────────────── launcher button (used in the tabs row) ──────────────── */

export function AgentLauncherButton({ controller }: { controller: AgentRunController }) {
  const running = controller.state.phase === "running";
  return (
    <Button
      variant="accent"
      size="md"
      disabled={running}
      onClick={controller.launch}
    >
      {running ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" /> En cours…
        </>
      ) : (
        <>
          <Play className="h-4 w-4" /> Lancer {AGENT_LABEL[controller.agentId]}
        </>
      )}
    </Button>
  );
}

/* ──────────────── body ──────────────── */

export function AgentTabBase({
  companyName,
  controller,
  children,
}: {
  companyName: string;
  controller: AgentRunController;
  /** Optional intro panel rendered above the two-column block. */
  children?: React.ReactNode;
}) {
  const { items, state, animationRunId, launch, agentId } = controller;
  const [history, setHistory] = useState<Deliverable[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const [persistedResult, setPersistedResult] = useState<AgentResult | null>(null);
  const pollRef = useRef<number | null>(null);

  async function refreshResult() {
    try {
      setPersistedResult(await getAgentResult(agentId, companyName));
    } catch (_) {
      // ignore — leave previous value or null
    }
  }

  async function refresh() {
    try {
      const all = await getInbox();
      const slug = companyName.toLowerCase().replace(/\s+/g, "_");
      setHistory(
        all.filter(
          (d) =>
            d.agent === agentId &&
            d.filename.toLowerCase().includes(slug),
        ),
      );
    } catch (_) {
      setHistory([]);
    }
  }

  useEffect(() => {
    refresh();
    refreshResult();
  }, [companyName, agentId]);

  useEffect(() => {
    refresh();
    // After a run ends, give the backend a beat to persist before we fetch.
    if (state.phase === "done" || state.phase === "error") {
      const t = window.setTimeout(refreshResult, 600);
      return () => window.clearTimeout(t);
    }
  }, [state.phase]);

  // Poll every 4 s while running so mid-run deliverables surface promptly.
  useEffect(() => {
    if (state.phase === "running") {
      pollRef.current = window.setInterval(refresh, 4000);
    }
    return () => {
      if (pollRef.current) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [state.phase]);

  const agentLabel = AGENT_LABEL[agentId];

  return (
    <div className="space-y-6">
      <DocumentPreview filename={preview} onClose={() => setPreview(null)} />

      {children}

      {(() => {
        // Prefer in-memory markdown right after a run completes (instant);
        // fall back to the persisted result loaded from the DB.
        const freshMarkdown =
          state.phase === "done" ? joinThinkingMarkdown(items) : "";
        const markdown = freshMarkdown || persistedResult?.markdown || "";
        // Pull the dashboard payload, preferring the in-flight tool result
        // (instant on `done`) over the DB-persisted copy.
        const freshDashboard =
          state.phase === "done"
            ? extractDashboard(items as ActivityItem[])
            : null;
        const dashboard: AgentDashboard | null =
          freshDashboard ?? persistedResult?.dashboard ?? null;
        const showResult =
          state.phase !== "running" &&
          (markdown.length > 0 || dashboard != null);
        return showResult ? (
          <ResultCard
            agentLabel={agentLabel}
            agentId={agentId}
            companyName={companyName}
            markdown={markdown}
            dashboard={dashboard}
            createdAt={
              freshMarkdown ? null : persistedResult?.created_at ?? null
            }
            runId={persistedResult?.run_id ?? null}
            onRelaunch={launch}
          />
        ) : (
        /* Two-column block: workspace animation (left, wide) + live activity (right) */
        <div className="grid gap-5 lg:grid-cols-5">
          <div className="lg:col-span-3">
            {state.phase === "running" || state.phase === "error" ? (
              <>
                <div className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
                  Workspace de {agentLabel} · démo
                </div>
                {agentId === "rakib" ? (
                  <RakibDesktopAnimation
                    key={animationRunId}
                    items={items as ActivityItem[]}
                    companyName={companyName}
                  />
                ) : agentId === "hakim" ? (
                  <HakimDesktopAnimation
                    key={animationRunId}
                    items={items as ActivityItem[]}
                    companyName={companyName}
                  />
                ) : agentId === "tahir" ? (
                  <TahirDesktopAnimation
                    key={animationRunId}
                    items={items as ActivityItem[]}
                    companyName={companyName}
                  />
                ) : agentId === "khariq" ? (
                  <KhariqDesktopAnimation
                    key={animationRunId}
                    items={items as ActivityItem[]}
                    companyName={companyName}
                  />
                ) : (
                  <WorkspacePlaceholder agentLabel={agentLabel} />
                )}
              </>
            ) : (
              <IdleWorkspace agentLabel={agentLabel} />
            )}
          </div>

          <div className="lg:col-span-2">
            <div className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
              Activité en direct
            </div>
            <LiveActivity items={items} state={state} />
          </div>
        </div>
        );
      })()}

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
            Historique des livrables
          </div>
          {history.length > 0 && (
            <span className="font-mono text-[10px] text-muted-foreground">
              {history.length} document{history.length > 1 ? "s" : ""}
            </span>
          )}
        </div>
        {history.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-foreground/25 bg-card/40 px-5 py-6 text-center text-sm text-muted-foreground">
            Aucun document généré par {agentLabel} pour cette société.
          </div>
        ) : (
          <ul className="divide-y-2 divide-foreground/10 rounded-[1.5rem] border-2 border-foreground bg-card overflow-hidden">
            {history.map((d) => (
              <li key={d.id} className="flex items-center gap-3 px-5 py-3">
                <div className="flex-1 min-w-0">
                  <div className="truncate font-mono text-xs font-semibold">
                    {d.filename}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                    {new Date(d.created_at).toLocaleString("fr-FR")} ·{" "}
                    {(d.size_bytes / 1024).toFixed(1)} KB
                  </div>
                </div>
                <button
                  onClick={() => setPreview(d.filename)}
                  className="rounded-full border-2 border-foreground bg-accent px-3 py-1 text-[11px] font-bold uppercase tracking-wider hover:bg-accent/90"
                >
                  Aperçu
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ──────────────── tiles ──────────────── */

function WorkspacePlaceholder({ agentLabel }: { agentLabel: string }) {
  return (
    <div className="flex h-[520px] w-full items-center justify-center rounded-[1.75rem] border-2 border-dashed border-foreground/25 bg-card/40 px-6 text-center">
      <div className="max-w-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-foreground bg-accent">
          <Play className="h-5 w-5" />
        </div>
        <div className="mt-4 font-display text-lg font-semibold">
          Workspace de {agentLabel}
        </div>
        <p className="mt-1 text-xs text-muted-foreground leading-snug">
          La visualisation animée pour {agentLabel} arrive bientôt. En attendant,
          suivez l'exécution dans l'activité en direct à droite.
        </p>
      </div>
    </div>
  );
}

function IdleWorkspace({ agentLabel }: { agentLabel: string }) {
  return (
    <div className="flex h-[520px] w-full items-center justify-center rounded-[1.75rem] border-2 border-dashed border-foreground/25 bg-card/40 px-6 text-center">
      <div className="max-w-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-foreground bg-card">
          <Play className="h-5 w-5 text-foreground/60" />
        </div>
        <div className="mt-4 font-display text-lg font-semibold">
          Workspace de {agentLabel}
        </div>
        <p className="mt-1 text-xs text-muted-foreground leading-snug">
          Lancez {agentLabel} depuis le bouton en haut à droite pour voir son
          raisonnement en direct.
        </p>
      </div>
    </div>
  );
}

/* ──────────────── result card (shown when state === "done") ──────────────── */

/** Walk the live activity feed back-to-front and find the last `emit_dashboard`
 * tool result. Used as an instant fallback before the persisted DB row reloads
 * after a run finishes. Each agent's emit_dashboard returns a different shape;
 * the per-agent component knows how to render its own. */
function extractDashboard(items: ActivityItem[]): AgentDashboard | null {
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.kind === "tool" && it.name === "emit_dashboard" && it.rawResult) {
      const r = it.rawResult as AgentDashboard & { ok?: boolean };
      if (r && (r.ok === undefined || r.ok)) return r;
    }
  }
  return null;
}

/** Per-agent dispatch: render the right dashboard component for the result.
 * Returns null when the agent has no dashboard component yet (Tahir / Khariq
 * fall back to the markdown narrative until their dashboards ship). */
function renderDashboard(agentId: AgentId, dashboard: AgentDashboard): React.ReactNode {
  if (agentId === "rakib") {
    return <RakibDashboard data={dashboard as RakibDashboardData} />;
  }
  if (agentId === "hakim") {
    return <HakimDashboard data={dashboard as HakimDashboardData} />;
  }
  if (agentId === "tahir") {
    return <TahirDashboard data={dashboard as TahirDashboardData} />;
  }
  if (agentId === "khariq") {
    return <KhariqDashboard data={dashboard as KhariqDashboardData} />;
  }
  return null;
}

function ResultCard({
  agentLabel,
  agentId,
  companyName,
  markdown,
  dashboard,
  createdAt,
  runId,
  onRelaunch,
}: {
  agentLabel: string;
  agentId: AgentId;
  companyName: string;
  markdown: string;
  dashboard: AgentDashboard | null;
  createdAt: string | null;
  runId: string | null;
  onRelaunch: () => void;
}) {
  const [replayTrigger, setReplayTrigger] = useState(0);
  const [replayOpen, setReplayOpen] = useState(false);

  const subtitle =
    createdAt != null
      ? `Dernier résultat · ${new Date(createdAt + "Z").toLocaleString("fr-FR")}`
      : `${agentLabel} terminé`;

  function toggleReplay() {
    setReplayOpen((v) => !v);
    setReplayTrigger((t) => t + 1);
  }

  return (
    <div className="overflow-hidden rounded-[1.75rem] border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-foreground bg-accent px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-foreground bg-background">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/70">
              {subtitle}
            </div>
            <div className="font-display text-lg font-semibold leading-tight">
              Résultat de l'analyse
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {runId && (
            <Button
              variant="outline"
              size="sm"
              onClick={toggleReplay}
              title="Rejouer le raisonnement de l'agent dans son workspace"
            >
              <PlayCircle className="h-3.5 w-3.5" /> {replayOpen ? "Fermer" : "Rejouer"}
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={onRelaunch}>
            <RotateCcw className="h-3.5 w-3.5" /> Relancer
          </Button>
        </div>
      </div>

      {(() => {
        const rendered = dashboard ? renderDashboard(agentId, dashboard) : null;
        if (rendered) return rendered;
        return (
          <div className="px-7 py-6">
            {markdown.trim().length === 0 ? (
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <FileText className="h-4 w-4 text-foreground/40" />
                <span>L'agent a terminé sans message texte. Consultez le livrable ci-dessous.</span>
              </div>
            ) : (
              <MarkdownBody source={markdown} />
            )}
          </div>
        );
      })()}

      {runId && replayOpen && (
        <div className="border-t-2 border-foreground/10 bg-muted/40 px-6 py-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
              Rejouer · {agentLabel} · run {runId}
            </div>
            <Button variant="ghost" size="sm" onClick={() => setReplayTrigger((t) => t + 1)}>
              <RotateCcw className="h-3.5 w-3.5" /> Recommencer
            </Button>
          </div>
          <ReplayPanel
            agentId={agentId}
            companyName={companyName}
            runId={runId}
            trigger={replayTrigger}
          />
        </div>
      )}
    </div>
  );
}

function ReplayPanel({
  agentId,
  companyName,
  runId,
  trigger,
}: {
  agentId: AgentId;
  companyName: string;
  runId: string;
  trigger: number;
}) {
  const replay = useRunReplay(runId, { instant: false, trigger });
  if (replay.error) {
    return (
      <div className="rounded-xl border-2 border-destructive bg-destructive/10 px-4 py-3 text-xs text-destructive">
        Rejeu indisponible : {replay.error}
      </div>
    );
  }
  if (replay.loading || !replay.envelope) {
    return (
      <div className="rounded-xl border-2 border-foreground/15 bg-card px-4 py-3 font-mono text-xs text-muted-foreground">
        Chargement du rejeu…
      </div>
    );
  }
  return renderAnimation(agentId, replay.items, companyName);
}

function renderAnimation(
  agentId: AgentId,
  items: ActivityItem[],
  companyName: string,
) {
  if (agentId === "rakib") {
    return <RakibDesktopAnimation items={items} companyName={companyName} />;
  }
  if (agentId === "hakim") {
    return <HakimDesktopAnimation items={items} companyName={companyName} />;
  }
  if (agentId === "tahir") {
    return <TahirDesktopAnimation items={items} companyName={companyName} />;
  }
  if (agentId === "khariq") {
    return <KhariqDesktopAnimation items={items} companyName={companyName} />;
  }
  return (
    <div className="rounded-xl border-2 border-dashed border-foreground/20 px-4 py-6 text-center text-xs text-muted-foreground">
      Rejeu non disponible pour {agentId}.
    </div>
  );
}
