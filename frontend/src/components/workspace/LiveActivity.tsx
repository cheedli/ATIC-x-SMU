import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, AlertCircle, Loader2, Sparkles } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { streamAgent, type AgentEvent, type Deliverable } from "@/lib/api";
import { useFund } from "@/contexts/FundContext";

export type ActivityItem =
  | { kind: "thinking"; id: string; text: string }
  | {
      kind: "tool";
      id: string;
      name: string;
      input: Record<string, unknown>;
      status: "running" | "ok" | "fail";
      ms?: number;
      result?: string;
      rawResult?: Record<string, unknown>;
    };

export type RunState =
  | { phase: "idle" }
  | { phase: "running"; agent: string }
  | { phase: "done"; agent: string; deliverable: Deliverable | null }
  | { phase: "error"; agent: string; message: string };

export function useAgentRun(companyName: string) {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [state, setState] = useState<RunState>({ phase: "idle" });
  const closer = useRef<{ close: () => void } | null>(null);
  const { fundId } = useFund();

  function clear() {
    setItems([]);
    setState({ phase: "idle" });
  }

  function run(agent: string, trigger: string = "manual") {
    closer.current?.close();
    clear();
    setState({ phase: "running", agent });
    let counter = 0;
    const nextId = () => `${agent}-${++counter}`;

    closer.current = streamAgent(
      agent,
      companyName,
      trigger,
      (ev: AgentEvent) => {
        if (ev.kind === "thinking") {
          setItems((prev) => [...prev, { kind: "thinking", id: nextId(), text: ev.text }]);
        } else if (ev.kind === "tool_call") {
          setItems((prev) => [
            ...prev,
            { kind: "tool", id: ev.id, name: ev.name, input: ev.input, status: "running" },
          ]);
        } else if (ev.kind === "tool_result") {
          setItems((prev) =>
            prev.map((it) =>
              it.kind === "tool" && it.id === ev.id
                ? {
                    ...it,
                    status: hasError(ev.result) ? "fail" : "ok",
                    ms: ev.ms,
                    result: shortResult(ev.result),
                    rawResult: ev.result,
                  }
                : it,
            ),
          );
        } else if (ev.kind === "done") {
          setState({ phase: "done", agent, deliverable: ev.deliverable });
        } else if (ev.kind === "error") {
          setState({ phase: "error", agent, message: ev.message });
        }
      },
      { fundId },
    );
  }

  useEffect(() => () => closer.current?.close(), []);

  return { items, state, run, clear };
}

function hasError(result: unknown): boolean {
  return !!(result && typeof result === "object" && "error" in (result as Record<string, unknown>));
}

function shortResult(result: Record<string, unknown>): string {
  if (hasError(result)) return String((result as Record<string, unknown>).error);
  const keys = Object.keys(result);
  if (keys.length === 0) return "ok";
  const preview = keys.slice(0, 3).map((k) => {
    const v = result[k];
    if (typeof v === "number") return `${k}=${v}`;
    if (typeof v === "string") return `${k}="${v.slice(0, 30)}"`;
    if (Array.isArray(v)) return `${k}[${v.length}]`;
    if (v && typeof v === "object") return `${k}{…}`;
    return `${k}=${v}`;
  });
  return preview.join(" · ");
}

/**
 * Concatenate every assistant `thinking` block into one markdown string.
 * The agent emits these incrementally; concatenating preserves order and
 * lets ReactMarkdown handle the whole document at once.
 */
export function joinThinkingMarkdown(items: ActivityItem[]): string {
  return items
    .filter((i): i is Extract<ActivityItem, { kind: "thinking" }> => i.kind === "thinking")
    .map((i) => i.text.trim())
    .filter(Boolean)
    .join("\n\n");
}

export function LiveActivity({
  items,
  state,
}: {
  items: ActivityItem[];
  state: RunState;
}) {
  const markdown = joinThinkingMarkdown(items);
  const hasContent = markdown.length > 0;

  if (state.phase === "idle" && !hasContent) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-foreground/25 bg-card/40 px-5 py-8 text-center">
        <Sparkles className="mx-auto h-5 w-5 text-muted-foreground" />
        <p className="mt-2 text-sm text-muted-foreground">
          Lancez un agent pour voir son raisonnement en direct.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card overflow-hidden shadow-[0_6px_0_0_var(--color-foreground)]">
      <div className="flex items-center justify-between border-b-2 border-foreground bg-muted px-5 py-3">
        <div className="flex items-center gap-2">
          {state.phase === "running" && (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-foreground" />
              <span className="text-sm font-semibold">
                {state.agent} travaille…
              </span>
            </>
          )}
          {state.phase === "done" && (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-foreground" />
              <span className="text-sm font-semibold">
                {state.agent} terminé
              </span>
            </>
          )}
          {state.phase === "error" && (
            <>
              <AlertCircle className="h-3.5 w-3.5 text-destructive" />
              <span className="text-sm font-semibold">Erreur</span>
            </>
          )}
          {state.phase === "idle" && (
            <span className="text-sm font-semibold text-muted-foreground">
              Inactif
            </span>
          )}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {hasContent ? (
          <motion.div
            key="content"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="max-h-[420px] overflow-y-auto px-5 py-4"
          >
            <MarkdownBody source={markdown} />
          </motion.div>
        ) : (
          <div className="flex items-center gap-3 px-5 py-6 text-sm text-muted-foreground">
            <Sparkles className="h-4 w-4 text-foreground/40" />
            <span>En attente du raisonnement…</span>
          </div>
        )}
      </AnimatePresence>

      {state.phase === "error" && (
        <div className="border-t-2 border-foreground bg-destructive/10 px-5 py-3 text-xs text-destructive">
          {state.message}
        </div>
      )}
    </div>
  );
}

/**
 * Reusable markdown renderer themed to match the Positivus design system.
 * Keep this in one place so the live feed and the final result card use
 * the same typography.
 */
export function MarkdownBody({ source }: { source: string }) {
  return (
    <div className="markdown-body text-sm leading-relaxed text-foreground/90">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ node, ...p }) => (
            <h1 className="mt-4 mb-2 font-display text-xl font-semibold tracking-tight first:mt-0" {...p} />
          ),
          h2: ({ node, ...p }) => (
            <h2 className="mt-4 mb-2 font-display text-lg font-semibold tracking-tight first:mt-0" {...p} />
          ),
          h3: ({ node, ...p }) => (
            <h3 className="mt-3 mb-1.5 font-display text-base font-semibold first:mt-0" {...p} />
          ),
          h4: ({ node, ...p }) => (
            <h4 className="mt-3 mb-1 font-display text-sm font-semibold uppercase tracking-wider text-foreground/70 first:mt-0" {...p} />
          ),
          p: ({ node, ...p }) => <p className="my-2 first:mt-0 last:mb-0" {...p} />,
          ul: ({ node, ...p }) => <ul className="my-2 ml-5 list-disc space-y-1 marker:text-foreground" {...p} />,
          ol: ({ node, ...p }) => <ol className="my-2 ml-5 list-decimal space-y-1 marker:text-foreground" {...p} />,
          li: ({ node, ...p }) => <li className="pl-1" {...p} />,
          strong: ({ node, ...p }) => <strong className="font-semibold text-foreground" {...p} />,
          em: ({ node, ...p }) => <em className="italic" {...p} />,
          code: ({ node, className, children, ...p }) => {
            const inline = !className;
            if (inline) {
              return (
                <code
                  className="rounded bg-muted px-1 py-0.5 font-mono text-[12px] text-foreground"
                  {...p}
                >
                  {children}
                </code>
              );
            }
            return (
              <code className="font-mono text-[12px]" {...p}>
                {children}
              </code>
            );
          },
          pre: ({ node, ...p }) => (
            <pre className="my-3 overflow-x-auto rounded-xl border-2 border-foreground bg-muted px-4 py-3 font-mono text-[12px]" {...p} />
          ),
          blockquote: ({ node, ...p }) => (
            <blockquote className="my-3 border-l-4 border-accent bg-muted/60 px-4 py-2 italic text-foreground/80" {...p} />
          ),
          a: ({ node, ...p }) => (
            <a className="font-medium text-foreground underline decoration-accent decoration-2 underline-offset-2 hover:bg-accent/40" {...p} />
          ),
          hr: () => <hr className="my-4 border-t-2 border-foreground/15" />,
          table: ({ node, ...p }) => (
            <div className="my-3 overflow-x-auto rounded-xl border-2 border-foreground">
              <table className="w-full text-xs" {...p} />
            </div>
          ),
          thead: ({ node, ...p }) => <thead className="bg-muted" {...p} />,
          th: ({ node, ...p }) => (
            <th className="border-b-2 border-foreground px-3 py-2 text-left font-semibold" {...p} />
          ),
          td: ({ node, ...p }) => (
            <td className="border-b border-foreground/10 px-3 py-2" {...p} />
          ),
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}

