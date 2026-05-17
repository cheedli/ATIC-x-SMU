/**
 * Welcome animation that fires on first load of `/app`. The four agent
 * icons fly in from the four corners and assemble into a centered
 * "Wakil OS" mark. ~1.2s total. Gated by a localStorage flag so it
 * only runs once per browser.
 */
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, ShieldCheck, Leaf, DoorOpen, Sparkles } from "lucide-react";

const STORAGE_KEY = "wakil.seen-welcome";

const AGENTS = [
  { id: "rakib", icon: Activity, from: { x: -240, y: -120 } },
  { id: "hakim", icon: ShieldCheck, from: { x: 240, y: -120 } },
  { id: "tahir", icon: Leaf, from: { x: -240, y: 120 } },
  { id: "khariq", icon: DoorOpen, from: { x: 240, y: 120 } },
];

export function WelcomeAnimation() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      const seen = localStorage.getItem(STORAGE_KEY);
      if (!seen) {
        setShow(true);
        const t = window.setTimeout(() => {
          setShow(false);
          try {
            localStorage.setItem(STORAGE_KEY, "1");
          } catch {
            /* ignore */
          }
        }, 1700);
        return () => window.clearTimeout(t);
      }
    } catch {
      /* ignore */
    }
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-background"
        >
          <div className="relative">
            {AGENTS.map(({ id, icon: Icon, from }) => (
              <motion.div
                key={id}
                initial={{ x: from.x, y: from.y, opacity: 0, scale: 0.6 }}
                animate={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-foreground bg-accent shadow-[0_4px_0_0_var(--color-foreground)]">
                  <Icon className="h-6 w-6" />
                </div>
              </motion.div>
            ))}
            <motion.div
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.65, duration: 0.35 }}
              className="relative"
            >
              <div className="flex items-center gap-2 rounded-full border-2 border-foreground bg-foreground px-5 py-2 text-background shadow-[0_4px_0_0_var(--color-foreground)]">
                <Sparkles className="h-4 w-4" />
                <span className="font-display text-base font-semibold tracking-tight">
                  Wakil
                </span>
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
