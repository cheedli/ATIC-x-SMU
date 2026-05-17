/**
 * "Latest CMF circulaire" widget — fake but plausible card that signals
 * the system stays current with regulation.
 */
import { FileText, Sparkles } from "lucide-react";

export function CmfCirculaireCard() {
  return (
    <div className="rounded-[1.75rem] border-2 border-foreground bg-card shadow-[0_6px_0_0_var(--color-foreground)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-foreground bg-foreground px-5 py-3 text-background">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em]">
            CMF · Régulation
          </span>
        </div>
        <span className="font-mono text-[10px] text-background/60">il y a 3 h</span>
      </div>
      <div className="px-5 py-4">
        <div className="font-display text-base font-semibold">
          Nouvelle circulaire CMF 2026-02
        </div>
        <p className="mt-1 text-sm text-foreground/80">
          Renforcement des exigences KYC pour les structures offshore (≥ 25 %
          de participation indirecte). Hakim a déjà mis à jour ses règles de
          screening — aucun changement requis côté gestionnaire.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border-2 border-foreground bg-accent px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider">
            <Sparkles className="h-3 w-3" /> auto-appliquée
          </span>
          <span className="font-mono text-[10px] text-foreground/60">
            CMF circulaire 2026-02 · art. 12.7
          </span>
        </div>
      </div>
    </div>
  );
}
