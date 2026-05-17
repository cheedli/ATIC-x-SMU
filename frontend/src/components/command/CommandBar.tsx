/**
 * Ask-Wakil ⌘K command bar.
 *
 * - Global keyboard trigger: ⌘K / Ctrl+K from any page (Esc closes).
 * - Streams the Claude response from POST /api/ask-wakil.
 * - Renders the markdown answer in-place using `MarkdownBody` (the same
 *   component the company workspace uses for result cards).
 * - Dispatches actions returned by the model: navigate, run_agent, compare,
 *   filter_portfolio. Non-navigation actions fire optimistically; navigate
 *   is the last thing executed so the page transitions to a primed state.
 *
 * The bar mounts once at the app root via App.tsx.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Sparkles, X } from "lucide-react";
import { askWakilStream, type AskWakilEvent } from "@/lib/api";
import { useFund } from "@/contexts/FundContext";
import { MarkdownBody } from "@/components/workspace/LiveActivity";
import { cn } from "@/lib/utils";

type PendingAction =
  | { type: "navigate"; route: string }
  | { type: "run_agent"; agent: string; company: string; fund_id: string }
  | { type: "filter_portfolio"; criteria: Record<string, unknown> }
  | { type: "compare"; companies: string[] };

const KNOWN_ROUTES = [
  "/app",
  "/app/compare",
  "/app/lighthouse",
  "/app/stress",
  "/app/inbox",
  "/app/audit",
];

export function CommandBar() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [markdown, setMarkdown] = useState("");
  const [actions, setActions] = useState<PendingAction[]>([]);
  const [thinkingPreview, setThinkingPreview] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const { fundId } = useFund();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    setBusy(false);
    setMarkdown("");
    setActions([]);
    setThinkingPreview("");
    setQuery("");
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  // Global ⌘K / Ctrl+K trigger + Esc to close.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
        return;
      }
      if (e.key === "Escape" && open) {
        e.preventDefault();
        close();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  useEffect(() => {
    if (open) {
      // Focus the input after the modal mounts.
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  // Build the available_routes list for the model — include /app/company/X
  // when the user is on a company workspace.
  const availableRoutes = useMemo(() => {
    const base = [...KNOWN_ROUTES];
    if (location.pathname.startsWith("/app/company/")) {
      base.push(location.pathname);
    }
    return base;
  }, [location.pathname]);

  const currentCompany = useMemo(() => {
    const m = location.pathname.match(/^\/app\/company\/([^/]+)/);
    return m ? decodeURIComponent(m[1]) : undefined;
  }, [location.pathname]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim() || busy) return;
    setBusy(true);
    setMarkdown("");
    setActions([]);
    setThinkingPreview("");
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    const collectedActions: PendingAction[] = [];
    try {
      await askWakilStream(
        {
          query: query.trim(),
          fund_id: fundId,
          current_route: location.pathname,
          current_company: currentCompany,
          available_routes: availableRoutes,
        },
        (ev: AskWakilEvent) => {
          if (ev.kind === "thinking") {
            setThinkingPreview((prev) =>
              (prev + " " + ev.text).slice(-220),
            );
          } else if (ev.kind === "answer") {
            setMarkdown(ev.markdown);
          } else if (ev.kind === "action") {
            collectedActions.push(ev as PendingAction);
            setActions((prev) => [...prev, ev as PendingAction]);
          }
        },
        ac.signal,
      );
    } catch (err) {
      if (!ac.signal.aborted) {
        setMarkdown(
          `_Erreur de communication avec l'agent : ${
            err instanceof Error ? err.message : String(err)
          }_`,
        );
      }
    } finally {
      if (!ac.signal.aborted) setBusy(false);
    }

    // Dispatch the collected actions: non-navigation first (optimistic), then
    // navigate last so the destination page mounts after side effects fire.
    setTimeout(() => {
      let navTo: string | null = null;
      for (const a of collectedActions) {
        if (a.type === "navigate") {
          navTo = a.route;
        } else if (a.type === "compare") {
          navTo =
            "/app/compare?cos=" +
            a.companies.map(encodeURIComponent).join(",");
        } else if (a.type === "filter_portfolio") {
          // For now just navigate to /app — the filter chip in the URL can
          // be wired later. We pass the criteria via query string so the
          // listing page can pick it up.
          const params = new URLSearchParams();
          for (const [k, v] of Object.entries(a.criteria || {})) {
            if (v != null) params.set(k, String(v));
          }
          navTo = "/app" + (params.toString() ? `?${params}` : "");
        } else if (a.type === "run_agent") {
          // Best-effort: navigate to the company workspace; the user can
          // click Lancer when they arrive.
          navTo = `/app/company/${encodeURIComponent(a.company)}`;
        }
      }
      if (navTo) {
        navigate(navTo);
        close();
      }
    }, 250);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-foreground/30 backdrop-blur-sm px-4 pt-[12vh]"
          onClick={close}
        >
          <motion.div
            initial={{ y: -16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -16, opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-[1.75rem] border-2 border-foreground bg-card shadow-[0_10px_0_0_var(--color-foreground)]"
          >
            <form
              onSubmit={onSubmit}
              className="flex items-center gap-3 border-b-2 border-foreground bg-muted px-5 py-3"
            >
              <Sparkles className="h-5 w-5 text-foreground" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Demandez à Wakil… (ex: « comparer Société A et B », « lancer Hakim sur Société A »)"
                className="flex-1 bg-transparent text-sm placeholder:text-foreground/40 focus:outline-none"
              />
              <kbd className="hidden rounded border border-foreground/30 bg-card px-1.5 py-0.5 font-mono text-[10px] text-foreground/60 sm:inline">
                ESC
              </kbd>
              <button
                type="button"
                onClick={close}
                aria-label="Fermer"
                className="rounded-full p-1 text-foreground/60 hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </form>

            <div className="max-h-[60vh] overflow-y-auto px-5 py-4">
              {busy && (
                <div className="flex items-center gap-2 font-mono text-[11px] text-foreground/60">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Wakil réfléchit…
                </div>
              )}

              {thinkingPreview && !markdown && (
                <div className="mt-2 rounded-xl border border-foreground/15 bg-muted/40 px-3 py-2 font-mono text-[11px] italic text-foreground/70">
                  {thinkingPreview.trim()}
                </div>
              )}

              {markdown && (
                <div className="mt-1">
                  <MarkdownBody source={markdown} />
                </div>
              )}

              {actions.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {actions.map((a, i) => (
                    <span
                      key={i}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border-2 border-foreground bg-accent px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider",
                      )}
                    >
                      {describeAction(a)}
                    </span>
                  ))}
                </div>
              )}

              {!busy && !markdown && !thinkingPreview && (
                <div className="space-y-2 py-2 font-mono text-[11px] text-foreground/60">
                  <div className="font-bold uppercase tracking-wider text-foreground/80">
                    Exemples
                  </div>
                  <ul className="space-y-1">
                    <li>« Quelles sociétés ont besoin d'attention ? »</li>
                    <li>« Comparer Société A et Société B »</li>
                    <li>« Ouvrir le tableau de stress »</li>
                    <li>« Quel est le score ESG de Société A ? »</li>
                  </ul>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function describeAction(a: PendingAction): string {
  switch (a.type) {
    case "navigate":
      return `→ ${a.route}`;
    case "run_agent":
      return `▶ ${a.agent} · ${a.company}`;
    case "filter_portfolio":
      return `filter · ${Object.keys(a.criteria || {}).join(", ") || "all"}`;
    case "compare":
      return `compare · ${a.companies.join(", ")}`;
  }
}
