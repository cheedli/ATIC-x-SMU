/**
 * Replay a finished agent run by reconstructing the items list from the
 * backend audit trail + persisted markdown. The hook returns the same
 * `ActivityItem[]` shape the live `useAgentRun` produces, so the existing
 * faux-OS animation components can consume it without changes.
 *
 * Two modes:
 *   - `instant: true`  → all items returned in one shot (good for static views)
 *   - `instant: false` → items dribble in on a setTimeout chain to mimic
 *     the original run pacing (good for the keynote demo)
 *
 * Original-timing pacing uses `step.ts` deltas, floored at 200ms and
 * capped at 1500ms so neither a too-fast nor a too-slow run breaks the
 * feel.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { getReplay, getLatestReplay, type ReplayEnvelope, type ReplayItem } from "./api";
import type { ActivityItem } from "@/components/workspace/LiveActivity";

const MIN_DELAY_MS = 200;
const MAX_DELAY_MS = 1500;
const DEFAULT_DELAY_MS = 600;

function replayItemToActivity(it: ReplayItem): ActivityItem {
  if (it.kind === "thinking") {
    return { kind: "thinking", id: it.id, text: it.text };
  }
  return {
    kind: "tool",
    id: it.id,
    name: it.name,
    input: it.input,
    status: it.status === "fail" ? "fail" : "ok",
    ms: it.ms,
    result: it.result,
    rawResult: it.rawResult ?? undefined,
  };
}

function deltaMs(prev?: string, next?: string): number {
  if (!prev || !next) return DEFAULT_DELAY_MS;
  const a = Date.parse(prev + "Z");
  const b = Date.parse(next + "Z");
  if (!Number.isFinite(a) || !Number.isFinite(b)) return DEFAULT_DELAY_MS;
  const d = b - a;
  if (!Number.isFinite(d) || d <= 0) return DEFAULT_DELAY_MS;
  return Math.max(MIN_DELAY_MS, Math.min(MAX_DELAY_MS, d));
}

export type ReplayState = {
  /** Run metadata from the audit trail, or `null` while loading. */
  envelope: ReplayEnvelope | null;
  /** Items revealed so far (everything when `instant`, dribbled when not). */
  items: ActivityItem[];
  loading: boolean;
  error: string | null;
  done: boolean;
};

export type ReplayOptions = {
  instant?: boolean;
  /** Used to force a re-mount of the replay (e.g. on a "Rejouer" click). */
  trigger?: number;
};

export function useRunReplay(
  runId: string | null,
  opts: ReplayOptions = {},
): ReplayState {
  const [envelope, setEnvelope] = useState<ReplayEnvelope | null>(null);
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    let alive = true;
    setItems([]);
    setEnvelope(null);
    setLoading(true);
    setError(null);
    setDone(false);
    if (!runId) {
      setLoading(false);
      return () => {
        alive = false;
      };
    }
    getReplay(runId)
      .then((env) => {
        if (!alive) return;
        setEnvelope(env);
      })
      .catch((e) => {
        if (alive) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
    };
  }, [runId, opts.trigger]);

  // Stage the items in (instant or paced).
  useEffect(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    if (!envelope) return;
    const all = envelope.items.map(replayItemToActivity);
    if (opts.instant) {
      setItems(all);
      setDone(true);
      return;
    }
    let elapsed = 0;
    setItems([]);
    setDone(false);
    envelope.items.forEach((raw, idx) => {
      const prev = idx > 0 ? envelope.items[idx - 1].ts : envelope.run.started_at;
      elapsed += deltaMs(prev, raw.ts);
      const t = window.setTimeout(() => {
        setItems((curr) => [...curr, replayItemToActivity(raw)]);
        if (idx === envelope.items.length - 1) setDone(true);
      }, elapsed);
      timersRef.current.push(t);
    });
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
    };
  }, [envelope, opts.instant]);

  return { envelope, items, loading, error, done };
}

// Convenience: replay the most recent run for (agent, company).
export async function fetchLatestReplay(
  agent: string,
  company: string,
): Promise<ReplayEnvelope | null> {
  try {
    return await getLatestReplay(agent, company);
  } catch {
    return null;
  }
}

export function useMemoizedItems(items: ActivityItem[]): ActivityItem[] {
  // The 4 desktop-animation components key off `items` reference; useMemo
  // helps avoid re-renders when nothing changed.
  return useMemo(() => items, [items]);
}
