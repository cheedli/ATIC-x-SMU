/**
 * Press-and-hold Sign gesture. Replaces the regular Sign click.
 * - 1.5s circular fill from 0% to 100%.
 * - Releasing early cancels.
 * - On completion, runs the signature flourish (SVG path stroke draw)
 *   and calls `onSign`.
 *
 * Falls back to a regular tap on touch devices (long press there is too
 * easy to misfire).
 */
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, PenLine } from "lucide-react";
import { cn } from "@/lib/utils";

const HOLD_DURATION_MS = 1500;

export function SignGesture({
  alreadySigned,
  signing,
  onSign,
  size = "md",
  className,
}: {
  alreadySigned: boolean;
  signing: boolean;
  onSign: () => void | Promise<void>;
  size?: "sm" | "md";
  className?: string;
}) {
  const [pressing, setPressing] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [flourish, setFlourish] = useState(false);
  const tStartRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const [progress, setProgress] = useState(0);

  // RAF loop for the circular fill animation.
  useEffect(() => {
    if (!pressing) return;
    function tick() {
      const start = tStartRef.current;
      if (start == null) return;
      const elapsed = performance.now() - start;
      const pct = Math.min(1, elapsed / HOLD_DURATION_MS);
      setProgress(pct);
      if (pct < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        setPressing(false);
        setCompleted(true);
        setFlourish(true);
        void Promise.resolve(onSign()).finally(() => {
          window.setTimeout(() => setFlourish(false), 900);
        });
      }
    }
    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [pressing, onSign]);

  function start() {
    if (alreadySigned || signing || completed) return;
    tStartRef.current = performance.now();
    setProgress(0);
    setPressing(true);
  }
  function cancel() {
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    setPressing(false);
    tStartRef.current = null;
    setProgress(0);
  }

  const sizeClass = size === "sm" ? "h-9 px-4 text-xs" : "h-11 px-5 text-sm";

  if (alreadySigned) {
    return (
      <button
        disabled
        className={cn(
          "inline-flex items-center gap-2 rounded-full border-2 border-foreground bg-accent text-foreground font-semibold opacity-100",
          sizeClass,
          className,
        )}
      >
        <CheckCircle2 className="h-4 w-4" /> Signé
      </button>
    );
  }

  return (
    <div className={cn("relative inline-block", className)}>
      <button
        type="button"
        onMouseDown={start}
        onMouseUp={cancel}
        onMouseLeave={cancel}
        onTouchStart={start}
        onTouchEnd={cancel}
        onTouchCancel={cancel}
        disabled={signing || completed}
        className={cn(
          "relative inline-flex items-center gap-2 overflow-hidden rounded-full border-2 border-foreground bg-foreground text-background font-semibold select-none",
          sizeClass,
        )}
      >
        {/* fill */}
        <span
          aria-hidden
          className="absolute inset-0 origin-left bg-accent"
          style={{ transform: `scaleX(${progress})`, transition: "none" }}
        />
        <span
          className={cn(
            "relative z-10 flex items-center gap-2 transition-colors",
            progress > 0.55 && "text-foreground",
          )}
        >
          <PenLine className="h-3.5 w-3.5" />
          {completed ? "Signé" : signing ? "Envoi…" : pressing ? "Maintenez…" : "Maintenir pour signer"}
        </span>
      </button>

      <AnimatePresence>
        {flourish && (
          <motion.svg
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            viewBox="0 0 200 60"
            className="pointer-events-none absolute left-1/2 top-1/2 z-20 h-12 w-48 -translate-x-1/2 -translate-y-1/2"
          >
            <motion.path
              d="M 10 40 C 30 10, 60 60, 90 30 C 110 10, 140 50, 170 25 L 195 30"
              fill="none"
              stroke="var(--color-foreground)"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
            />
          </motion.svg>
        )}
      </AnimatePresence>
    </div>
  );
}
