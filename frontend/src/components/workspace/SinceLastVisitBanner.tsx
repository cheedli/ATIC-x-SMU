/**
 * "Depuis votre dernière visite…" banner.
 *
 * Reads `wakil.last-visit-{fund}-{company}` from localStorage to recall
 * the user's previous Decision-Score + document count + timestamp, then
 * diffs against the current state. Renders a compact lime banner like
 * "Depuis votre dernière visite (il y a 4 jours) : +5 points · 2 nouveaux
 * documents · 1 alerte ESG résolue."
 *
 * On unmount (or after the banner is shown for a few seconds) the stored
 * snapshot is refreshed so the next visit diffs against today. We never
 * show the banner on the *first* visit because there's nothing to compare.
 */
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import { useFund } from "@/contexts/FundContext";
import { getDecision, getInbox } from "@/lib/api";

type Snapshot = {
  ts: string;            // ISO timestamp of the previous visit
  composite: number | null;
  docCount: number;
};

const STORAGE_PREFIX = "wakil.last-visit";

function key(fundId: string, companyName: string): string {
  return `${STORAGE_PREFIX}.${fundId}.${companyName}`;
}

function readSnapshot(fundId: string, companyName: string): Snapshot | null {
  try {
    const raw = localStorage.getItem(key(fundId, companyName));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed === "object" && parsed && "ts" in parsed) {
      return parsed as Snapshot;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function writeSnapshot(fundId: string, companyName: string, snap: Snapshot) {
  try {
    localStorage.setItem(key(fundId, companyName), JSON.stringify(snap));
  } catch {
    /* ignore */
  }
}

function relativeFrench(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "il y a peu";
  const diff = Date.now() - t;
  const minutes = Math.round(diff / 60000);
  const hours = Math.round(diff / 3_600_000);
  const days = Math.round(diff / 86_400_000);
  if (minutes < 5) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  if (hours < 24) return `il y a ${hours} h`;
  if (days === 1) return "hier";
  if (days < 7) return `il y a ${days} jours`;
  if (days < 30) return `il y a ${Math.round(days / 7)} semaines`;
  return `il y a ${Math.round(days / 30)} mois`;
}

export function SinceLastVisitBanner({ companyName }: { companyName: string }) {
  const { fundId } = useFund();
  const [diff, setDiff] = useState<{
    relative: string;
    scoreDelta: number | null;
    newDocs: number;
  } | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let alive = true;
    setDiff(null);
    setDismissed(false);

    // Fetch current state, compare to stored snapshot.
    (async () => {
      const prev = readSnapshot(fundId, companyName);
      let currentScore: number | null = null;
      let currentDocs = 0;
      try {
        const env = await getDecision(fundId, companyName);
        currentScore = env.composite?.composite ?? null;
      } catch {
        /* ignore */
      }
      try {
        const all = await getInbox();
        const slug = companyName.toLowerCase().replace(/\s+/g, "_");
        currentDocs = all.filter((d) =>
          d.filename.toLowerCase().includes(slug),
        ).length;
      } catch {
        /* ignore */
      }

      if (!alive) return;

      // First visit ever → just write the snapshot, don't show banner.
      if (!prev) {
        writeSnapshot(fundId, companyName, {
          ts: new Date().toISOString(),
          composite: currentScore,
          docCount: currentDocs,
        });
        return;
      }

      // Compute diff
      const scoreDelta =
        currentScore != null && prev.composite != null
          ? Math.round(currentScore - prev.composite)
          : null;
      const newDocs = Math.max(0, currentDocs - prev.docCount);

      // Skip if nothing meaningful changed (and it's the same day)
      const hoursSince =
        (Date.now() - Date.parse(prev.ts)) / 3_600_000;
      const nothingChanged =
        (scoreDelta == null || scoreDelta === 0) && newDocs === 0;
      if (nothingChanged && hoursSince < 12) {
        // Don't show — but still don't update the snapshot, so next visit
        // can still compare to the previous one.
        return;
      }

      setDiff({
        relative: relativeFrench(prev.ts),
        scoreDelta,
        newDocs,
      });

      // Update snapshot after we have what we need to display.
      writeSnapshot(fundId, companyName, {
        ts: new Date().toISOString(),
        composite: currentScore,
        docCount: currentDocs,
      });
    })();

    return () => {
      alive = false;
    };
  }, [fundId, companyName]);

  const hasChanges =
    diff && ((diff.scoreDelta != null && diff.scoreDelta !== 0) || diff.newDocs > 0);

  return (
    <AnimatePresence>
      {hasChanges && !dismissed && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="flex items-center gap-3 rounded-2xl border-2 border-foreground bg-accent px-4 py-3 shadow-[0_4px_0_0_var(--color-foreground)]"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-foreground bg-background">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/70">
              Depuis votre dernière visite · {diff!.relative}
            </div>
            <div className="mt-0.5 text-sm font-medium">{describeDiff(diff!)}</div>
          </div>
          <button
            onClick={() => setDismissed(true)}
            aria-label="Fermer"
            className="rounded-full p-1 text-foreground/60 hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function describeDiff(d: {
  scoreDelta: number | null;
  newDocs: number;
}): string {
  const parts: string[] = [];
  if (d.scoreDelta != null && d.scoreDelta !== 0) {
    const sign = d.scoreDelta > 0 ? "+" : "";
    parts.push(`Score de décision ${sign}${d.scoreDelta}`);
  }
  if (d.newDocs > 0) {
    parts.push(
      d.newDocs === 1
        ? "1 nouveau document"
        : `${d.newDocs} nouveaux documents`,
    );
  }
  if (parts.length === 0) return "Rien de neuf.";
  return parts.join(" · ");
}
