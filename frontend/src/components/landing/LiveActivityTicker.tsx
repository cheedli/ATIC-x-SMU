/**
 * Sidebar live-activity ticker. Rotates through the last ~6 audit events
 * with a pulsing lime dot. Polls every 8s.
 */
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useFund } from "@/contexts/FundContext";
import { getRecentActivity, type ActivityItemEntry } from "@/lib/api";

const ROTATE_MS = 3200;
const POLL_MS = 8000;

export function LiveActivityTicker() {
  const { fundId } = useFund();
  const [items, setItems] = useState<ActivityItemEntry[]>([]);
  const [idx, setIdx] = useState(0);

  // Poll for fresh items.
  useEffect(() => {
    let alive = true;
    function fetchOnce() {
      getRecentActivity(fundId, 6)
        .then((r) => {
          if (alive) setItems(r.items);
        })
        .catch(() => {
          if (alive) setItems([]);
        });
    }
    fetchOnce();
    const t = window.setInterval(fetchOnce, POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [fundId]);

  // Rotate.
  useEffect(() => {
    if (items.length === 0) return;
    const t = window.setInterval(() => {
      setIdx((i) => (i + 1) % items.length);
    }, ROTATE_MS);
    return () => window.clearInterval(t);
  }, [items.length]);

  if (items.length === 0) {
    return (
      <div className="flex items-center gap-2 px-2 py-1.5 font-mono text-[9px] text-background/40">
        <span className="h-1.5 w-1.5 rounded-full bg-background/30" />
        <span>silence radio…</span>
      </div>
    );
  }
  const cur = items[idx];
  const time = cur.ts ? new Date(cur.ts + "Z").toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "";
  return (
    <div className="flex items-center gap-2 px-2 py-1.5">
      <span className="relative flex h-2 w-2">
        <span className="absolute inset-0 animate-ping rounded-full bg-accent/70" />
        <span className="relative h-2 w-2 rounded-full bg-accent" />
      </span>
      <AnimatePresence mode="wait">
        <motion.div
          key={cur.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
          className="min-w-0 flex-1 font-mono text-[10px] leading-tight text-background/80"
        >
          <div className="truncate font-bold text-background">{cur.label}</div>
          <div className="truncate text-background/55">
            {cur.detail} · {time}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
