/**
 * Floating "?" help button, always pinned bottom-right.
 *
 * Click → popover with the keyboard shortcut cheatsheet + a button to
 * replay the onboarding tour. The popover content overlaps the existing
 * `KeyboardShortcutsPanel` (triggered by typing `?`) but the FAB is the
 * discoverable surface for users who don't know the keyboard shortcut.
 */
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  HelpCircle,
  Command,
  Keyboard,
  MousePointerClick,
  UploadCloud,
  Repeat,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ONBOARDING_KEYS = ["wakil.tour-completed", "wakil.tour-company-completed"];

export function HelpFab() {
  const [open, setOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  // Click-outside closes the popover.
  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (!popoverRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, [open]);

  function replayTour() {
    try {
      for (const k of ONBOARDING_KEYS) localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
    // Force the tour to re-mount by reloading. The OnboardingTour component
    // gates on the keys being absent.
    window.location.reload();
  }

  return (
    <>
      <button
        data-tour="help-fab"
        onClick={() => setOpen((v) => !v)}
        aria-label="Aide & raccourcis"
        className={cn(
          "fixed bottom-5 right-5 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full border-2 border-foreground bg-accent text-foreground shadow-[0_4px_0_0_var(--color-foreground)] transition-all",
          "hover:translate-y-[2px] hover:shadow-[0_2px_0_0_var(--color-foreground)]",
        )}
      >
        <HelpCircle className="h-5 w-5" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={popoverRef}
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className="fixed bottom-20 right-5 z-40 w-80 overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_8px_0_0_var(--color-foreground)]"
          >
            <div className="flex items-center justify-between gap-3 border-b-2 border-foreground bg-accent px-4 py-2.5">
              <div className="flex items-center gap-2">
                <Keyboard className="h-4 w-4" />
                <span className="font-display text-sm font-semibold">
                  Aide rapide
                </span>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label="Fermer"
                className="rounded-full p-1 text-foreground/60 hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 px-4 py-3">
              <HelpRow
                icon={<Command className="h-3.5 w-3.5" />}
                title="Ask Wakil"
                shortcut={["⌘", "K"]}
                hint="Demandez n'importe quoi en français — Claude exécute."
              />
              <HelpRow
                icon={<Keyboard className="h-3.5 w-3.5" />}
                title="Tous les raccourcis"
                shortcut={["?"]}
                hint="Liste complète + raccourcis de navigation g+l, g+i…"
              />
              <HelpRow
                icon={<UploadCloud className="h-3.5 w-3.5" />}
                title="Glisser-déposer"
                hint="Déposez un FEC/PDF n'importe où — Wakil le route au bon agent."
              />
              <HelpRow
                icon={<MousePointerClick className="h-3.5 w-3.5" />}
                title="Sélecteur de fonds"
                hint="En bas de la sidebar : basculez entre Zitouna / AfricInvest / AVP."
              />
            </div>
            <div className="border-t-2 border-foreground/10 bg-muted px-4 py-2.5">
              <button
                onClick={replayTour}
                className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-foreground hover:underline"
              >
                <Repeat className="h-3.5 w-3.5" /> Rejouer le tour guidé
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function HelpRow({
  icon,
  title,
  shortcut,
  hint,
}: {
  icon: React.ReactNode;
  title: string;
  shortcut?: string[];
  hint: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-foreground/20 bg-background">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold">{title}</span>
          {shortcut?.map((k) => (
            <kbd
              key={k}
              className="rounded border border-foreground bg-background px-1 py-px font-mono text-[9px] font-bold"
            >
              {k}
            </kbd>
          ))}
        </div>
        <p className="text-[11px] leading-snug text-foreground/70">{hint}</p>
      </div>
    </div>
  );
}
