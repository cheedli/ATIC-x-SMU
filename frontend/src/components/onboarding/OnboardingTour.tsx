/**
 * First-visit interactive tour.
 *
 * Fires once (gated on `localStorage["wakil.tour-completed"]`). Walks the
 * user through 6 anchored coachmarks:
 *   1. Fund switcher
 *   2. Live activity ticker
 *   3. Decision Score column
 *   4. ⌘K command bar
 *   5. Drag-drop file routing
 *   6. Help button
 *
 * Each step anchors to a DOM node identified by `data-tour="..."`. We
 * compute the node's bounding rect on every step and draw a dimmed
 * overlay with a cutout around it + a popover next to it.
 *
 * To re-run the tour, the HelpFab clears the localStorage key and reloads.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Command,
  Building2,
  UploadCloud,
  Activity,
  HelpCircle,
  ChevronRight,
  X,
} from "lucide-react";
import { useLocation } from "react-router-dom";

const TOUR_KEYS = {
  portfolio: "wakil.tour-completed",
  company: "wakil.tour-company-completed",
} as const;

type Step = {
  target: string;
  title: string;
  body: string;
  icon: React.ReactNode;
  placement?: "top" | "bottom" | "left" | "right";
};

const STEPS_PORTFOLIO: Step[] = [
  {
    target: "fund-switcher",
    title: "Trois fonds, un seul écran",
    body:
      "Wakil gère plusieurs fonds en parallèle. Cliquez pour basculer entre Zitouna, AfricInvest et AVP — tout le portefeuille suit.",
    icon: <Building2 className="h-4 w-4" />,
    placement: "right",
  },
  {
    target: "activity-ticker",
    title: "Activité en direct",
    body:
      "Le point lime pulse à chaque action d'agent. Hakim, Rakib, Tahir, Khariq travaillent en arrière-plan.",
    icon: <Activity className="h-4 w-4" />,
    placement: "right",
  },
  {
    target: "decision-column",
    title: "Score de Décision",
    body:
      "Pour chaque société, Wakil agrège les quatre agents en un score 0–100 avec une recommandation : Renforcer, Suivre, Engager, Sortir.",
    icon: <Sparkles className="h-4 w-4" />,
    placement: "bottom",
  },
  {
    target: "command-bar-hint",
    title: "Demandez à Wakil",
    body:
      "Appuyez sur ⌘K (ou Ctrl+K) pour parler à Wakil en français : « Comparer Société A et B », « Lancer Hakim sur Société C ».",
    icon: <Command className="h-4 w-4" />,
    placement: "bottom",
  },
  {
    target: "help-fab",
    title: "L'aide est là",
    body:
      "Le bouton ? en bas à droite rappelle tous les raccourcis. Cliquez-le pour rejouer ce tour quand vous voulez.",
    icon: <HelpCircle className="h-4 w-4" />,
    placement: "left",
  },
];

const STEPS_COMPANY: Step[] = [
  {
    target: "decision-card",
    title: "Score de Décision · vue société",
    body:
      "Le composite 0–100 et les quatre sous-scores (financier, conformité, ESG, stratégique). Chaque agent qui termine met à jour une barre.",
    icon: <Sparkles className="h-4 w-4" />,
    placement: "bottom",
  },
  {
    target: "company-tabs",
    title: "Quatre agents spécialisés",
    body:
      "Rakib (suivi financier), Hakim (conformité KYC/CTAF), Tahir (ESG/UN Global Compact), Khariq (sortie & cession). Chaque onglet est un workspace.",
    icon: <Building2 className="h-4 w-4" />,
    placement: "bottom",
  },
  {
    target: "agent-launch",
    title: "Lancer un agent",
    body:
      "Cliquez « Lancer » sur n'importe quel onglet d'agent. Vous verrez son raisonnement en direct dans le faux-OS — Wakil opère un ordinateur sous vos yeux.",
    icon: <Activity className="h-4 w-4" />,
    placement: "left",
  },
  {
    target: "command-bar-hint",
    title: "Toujours ⌘K",
    body:
      "Même sur la page société, ⌘K reste disponible. « Lancer Hakim », « Comparer cette société à X », « Score ESG ».",
    icon: <Command className="h-4 w-4" />,
    placement: "bottom",
  },
  {
    target: "help-fab",
    title: "L'aide est là",
    body:
      "Le bouton ? en bas à droite rappelle tous les raccourcis et rejoue ce tour.",
    icon: <HelpCircle className="h-4 w-4" />,
    placement: "left",
  },
];

export function OnboardingTour() {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [popoverSize, setPopoverSize] = useState<{ w: number; h: number }>({
    w: 320,
    h: 200,
  });
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const location = useLocation();

  // Pick the right step set per route. Company-workspace gets its own tour
  // since the anchors (Decision Card, agent tabs, Lancer button) only exist
  // there. Other /app routes share the portfolio tour.
  const onCompanyRoute = location.pathname.startsWith("/app/company/");
  const onAppRoute = location.pathname.startsWith("/app");
  const STEPS = onCompanyRoute ? STEPS_COMPANY : STEPS_PORTFOLIO;
  const tourKey = onCompanyRoute ? TOUR_KEYS.company : TOUR_KEYS.portfolio;

  // Recompute `active` whenever the route changes. We let users dismiss
  // each tour variant independently.
  const [dismissed, setDismissed] = useState<Record<string, boolean>>(() => {
    try {
      const m: Record<string, boolean> = {};
      m[TOUR_KEYS.portfolio] = !!localStorage.getItem(TOUR_KEYS.portfolio);
      m[TOUR_KEYS.company] = !!localStorage.getItem(TOUR_KEYS.company);
      return m;
    } catch {
      return {} as Record<string, boolean>;
    }
  });
  const active = !dismissed[tourKey];
  const shouldShow = active && onAppRoute;

  // Reset step index when the route type changes (portfolio ↔ company).
  // Keeps the user from landing on step 5 of the other tour.
  useEffect(() => {
    setStepIdx(0);
  }, [onCompanyRoute]);

  // Find the current step's target and measure its bounding rect.
  useLayoutEffect(() => {
    if (!shouldShow) return;
    const sel = `[data-tour="${STEPS[stepIdx].target}"]`;
    function measure() {
      const el = document.querySelector(sel) as HTMLElement | null;
      if (el) {
        // Scroll the target into view if it's outside the viewport, so the
        // ring + popover don't end up half off-screen.
        const r = el.getBoundingClientRect();
        const offscreen =
          r.top < 0 ||
          r.bottom > window.innerHeight ||
          r.left < 0 ||
          r.right > window.innerWidth;
        if (offscreen) {
          el.scrollIntoView({ block: "center", behavior: "smooth" });
          window.setTimeout(() => {
            setRect(el.getBoundingClientRect());
          }, 220);
        } else {
          setRect(r);
        }
      } else {
        setRect(null);
      }
    }
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    // Re-measure shortly after mount in case the target animates in.
    const t = window.setTimeout(measure, 300);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      window.clearTimeout(t);
    };
  }, [stepIdx, shouldShow]);

  // After the popover renders, measure its actual size so positioning math
  // uses the real height instead of the 180px guess.
  useLayoutEffect(() => {
    if (!shouldShow) return;
    if (!popoverRef.current) return;
    const r = popoverRef.current.getBoundingClientRect();
    if (r.width && r.height) {
      setPopoverSize({ w: r.width, h: r.height });
    }
  }, [stepIdx, shouldShow, rect]);

  // ESC closes the tour without marking complete.
  useEffect(() => {
    if (!shouldShow) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeTour();
      else if (e.key === "ArrowRight" || e.key === "Enter") advance();
      else if (e.key === "ArrowLeft") setStepIdx((i) => Math.max(0, i - 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShow, stepIdx]);

  function closeTour() {
    setDismissed((d) => ({ ...d, [tourKey]: true }));
    try {
      localStorage.setItem(tourKey, "1");
    } catch {
      /* ignore */
    }
  }

  function advance() {
    if (stepIdx >= STEPS.length - 1) closeTour();
    else setStepIdx((i) => i + 1);
  }

  if (!shouldShow) return null;
  const step = STEPS[stepIdx];

  // Compute popover position. If we can't find the rect, centre the popover.
  const popoverStyle = rect
    ? popoverFor(rect, step.placement || "bottom", popoverSize)
    : ({ top: "50%", left: "50%", transform: "translate(-50%, -50%)" } as React.CSSProperties);

  return (
    <>
      {/* Dimmed backdrop with a transparent "cutout" around the target */}
      <div
        className="pointer-events-none fixed inset-0 z-[60]"
        style={{
          background: rect
            ? `radial-gradient(circle at ${rect.left + rect.width / 2}px ${rect.top + rect.height / 2}px, transparent 0, transparent ${Math.max(rect.width, rect.height) / 2 + 20}px, rgba(25,26,35,0.55) ${Math.max(rect.width, rect.height) / 2 + 60}px)`
            : "rgba(25,26,35,0.55)",
        }}
      />

      {/* Target outline (lime ring) */}
      {rect && (
        <div
          className="pointer-events-none fixed z-[61] rounded-2xl ring-4 ring-accent"
          style={{
            top: rect.top - 6,
            left: rect.left - 6,
            width: rect.width + 12,
            height: rect.height + 12,
          }}
        />
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={stepIdx}
          ref={popoverRef}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.18 }}
          className="fixed z-[62] w-[320px] overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[0_8px_0_0_var(--color-foreground)]"
          style={popoverStyle}
        >
          <div className="flex items-center justify-between gap-3 border-b-2 border-foreground bg-accent px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-foreground bg-background">
                {step.icon}
              </span>
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/70">
                Étape {stepIdx + 1} / {STEPS.length}
              </span>
            </div>
            <button
              onClick={closeTour}
              aria-label="Fermer le tour"
              className="rounded-full p-1 text-foreground/70 hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="px-4 py-3">
            <div className="font-display text-base font-semibold">
              {step.title}
            </div>
            <p className="mt-1 text-sm leading-relaxed text-foreground/80">
              {step.body}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 border-t-2 border-foreground/10 bg-muted px-4 py-2.5">
            <button
              onClick={closeTour}
              className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground/60 hover:text-foreground"
            >
              Passer
            </button>
            <div className="flex items-center gap-1">
              {STEPS.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full transition-all ${
                    i === stepIdx ? "w-4 bg-foreground" : "w-1.5 bg-foreground/25"
                  }`}
                />
              ))}
            </div>
            <button
              onClick={advance}
              className="inline-flex items-center gap-1 rounded-full border-2 border-foreground bg-foreground px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-background hover:bg-foreground/90"
            >
              {stepIdx === STEPS.length - 1 ? "Terminé" : "Suivant"}
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    </>
  );
}

function popoverFor(
  rect: DOMRect,
  placement: "top" | "bottom" | "left" | "right",
  size: { w: number; h: number },
): React.CSSProperties {
  const POPOVER_W = size.w || 320;
  const POPOVER_H = size.h || 200;
  const PAD = 16;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // Compute fit for each candidate placement; pick the supplied one if it
  // fits, otherwise flip to the opposite axis.
  const fits = {
    top: rect.top - POPOVER_H - PAD >= 8,
    bottom: rect.bottom + POPOVER_H + PAD <= vh - 8,
    left: rect.left - POPOVER_W - PAD >= 8,
    right: rect.right + POPOVER_W + PAD <= vw - 8,
  } as const;

  let actual: "top" | "bottom" | "left" | "right" = placement;
  if (!fits[placement]) {
    const opposite: Record<typeof placement, typeof placement> = {
      top: "bottom",
      bottom: "top",
      left: "right",
      right: "left",
    };
    actual = fits[opposite[placement]] ? opposite[placement] : placement;
  }

  let top = 0;
  let left = 0;
  if (actual === "bottom") {
    top = rect.bottom + PAD;
    left = rect.left + rect.width / 2 - POPOVER_W / 2;
  } else if (actual === "top") {
    top = rect.top - POPOVER_H - PAD;
    left = rect.left + rect.width / 2 - POPOVER_W / 2;
  } else if (actual === "right") {
    top = rect.top + rect.height / 2 - POPOVER_H / 2;
    left = rect.right + PAD;
  } else {
    top = rect.top + rect.height / 2 - POPOVER_H / 2;
    left = rect.left - POPOVER_W - PAD;
  }

  // Clamp so the popover is fully visible (with 8px margin).
  top = Math.max(8, Math.min(vh - POPOVER_H - 8, top));
  left = Math.max(8, Math.min(vw - POPOVER_W - 8, left));
  return { top, left };
}
