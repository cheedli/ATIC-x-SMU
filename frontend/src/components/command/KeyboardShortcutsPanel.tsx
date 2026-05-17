/**
 * `?` opens this overlay listing every keyboard shortcut Wakil knows.
 *
 * Keeps a tight focus: shortcuts only — no settings, no tweaks. Closes on
 * Esc or click outside.
 */
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Keyboard, X } from "lucide-react";

type Shortcut = { keys: string[]; label: string };

const SHORTCUTS: { group: string; items: Shortcut[] }[] = [
  {
    group: "Globaux",
    items: [
      { keys: ["⌘", "K"], label: "Ouvrir Ask Wakil" },
      { keys: ["?"], label: "Afficher ce panneau" },
      { keys: ["Esc"], label: "Fermer une modale" },
    ],
  },
  {
    group: "Navigation",
    items: [
      { keys: ["G", "P"], label: "Portefeuille" },
      { keys: ["G", "L"], label: "Lighthouse" },
      { keys: ["G", "I"], label: "Inbox" },
      { keys: ["G", "A"], label: "Audit" },
    ],
  },
  {
    group: "Sur une société",
    items: [
      { keys: ["R"], label: "Lancer l'agent actif" },
      { keys: ["1", "2", "3", "4"], label: "Onglets Rakib / Hakim / Tahir / Khariq" },
      { keys: ["⌘", "⇧", "C"], label: "Comparer la sélection" },
    ],
  },
];

export function KeyboardShortcutsPanel() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      // Don't trigger when the user is typing somewhere.
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || (e.target as HTMLElement | null)?.isContentEditable) {
        return;
      }
      if (e.key === "?") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-sm px-4"
        >
          <motion.div
            initial={{ scale: 0.95, y: 8 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 8 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-[1.75rem] border-2 border-foreground bg-card shadow-[0_10px_0_0_var(--color-foreground)]"
          >
            <div className="flex items-center justify-between border-b-2 border-foreground bg-muted px-5 py-3">
              <div className="flex items-center gap-2">
                <Keyboard className="h-4 w-4" />
                <span className="font-display text-base font-semibold">
                  Raccourcis clavier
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

            <div className="space-y-4 px-5 py-4">
              {SHORTCUTS.map((group) => (
                <div key={group.group}>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/60">
                    {group.group}
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {group.items.map((s) => (
                      <li
                        key={s.label}
                        className="flex items-center justify-between gap-3"
                      >
                        <span className="text-sm">{s.label}</span>
                        <span className="flex items-center gap-1">
                          {s.keys.map((k) => (
                            <kbd
                              key={k}
                              className="rounded border-2 border-foreground bg-background px-1.5 py-0.5 font-mono text-[10px] font-bold"
                            >
                              {k}
                            </kbd>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
