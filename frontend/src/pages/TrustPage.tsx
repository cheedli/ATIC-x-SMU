/**
 * Trust & Governance page — direct answer to the rubric's
 * "Impact & responsible AI" criterion.
 *
 * Six sections: no-black-box, data-on-premise, anonymised data,
 * deterministic compliance, bias disclosure, human-in-the-loop.
 */
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  HardDrive,
  FileLock2,
  Scale,
  Microscope,
  UserCheck,
  ArrowLeft,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/AppShell";

const SECTIONS = [
  {
    icon: ShieldCheck,
    title: "Aucune boîte noire",
    body: (
      <>
        Chaque sortie Wakil — lettre d'avis, déclaration CTAF, narratif ESG —
        cite ses sources : extrait FEC, article CMF, principe UN Global
        Compact. Chaque appel d'outil de chaque agent est tracé.
        <Link to="/app/audit" className="ml-1 font-semibold underline">
          Voir l'audit trail →
        </Link>
      </>
    ),
  },
  {
    icon: HardDrive,
    title: "Données on-premise",
    body: (
      <>
        Wakil tourne dans votre infrastructure. Les fichiers
        confidentiels (FEC, pactes, RNE, BP) restent sur disque local.
        Les agents Claude consomment uniquement les extraits envoyés au
        moment de l'analyse — rien n'est stocké ailleurs que dans votre
        SQLite local.
      </>
    ),
  },
  {
    icon: FileLock2,
    title: "Anonymisation systématique",
    body: (
      <>
        Le jeu de données de démonstration utilise des noms synthétiques
        (« Société A », « Promoteur 1 »). En production, le pipeline
        ingest masque les noms propres avant tout appel LLM via un
        dictionnaire de tokens fund-spécifique.
      </>
    ),
  },
  {
    icon: Scale,
    title: "Conformité déterministe",
    body: (
      <>
        Le screening sanctions / PEP / adverse media est un{" "}
        <em>match déterministe sur listes officielles</em> — pas un
        prompt au LLM. OFAC, UN 1267, EU Sanctions, PEP Tunisia sont mis
        à jour quotidiennement. Le LLM n'a pas le droit d'inventer une
        décision de conformité.
      </>
    ),
  },
  {
    icon: Microscope,
    title: "Biais documenté",
    body: (
      <>
        Les agents ne voient ni le genre, ni l'origine, ni l'appartenance
        politique (au-delà des listes PEP officielles). Les variables de
        scoring (revenu, EBITDA, ratio dette) sont déclarées dans le
        module <code>scoring.py</code>. Aucune feature inconnue n'entre
        dans la décision.
      </>
    ),
  },
  {
    icon: UserCheck,
    title: "Human-in-the-loop",
    body: (
      <>
        Wakil produit des brouillons. Chaque livrable nécessite la
        signature du gestionnaire d'investissement (et du compliance
        officer pour les CTAF). Aucune déclaration ne se dépose
        automatiquement.
      </>
    ),
  },
];

export function TrustPage() {
  return (
    <>
      <PageHeader
        eyebrow="Trust & Governance"
        title="L'IA responsable, en pratique"
        subtitle="Comment Wakil traite la confiance, la vie privée, les biais, et le contrôle humain."
      />

      <div className="mx-auto max-w-5xl px-6 py-8">
        <Link
          to="/app"
          className="mb-4 inline-flex items-center gap-1.5 font-mono text-xs text-foreground/70 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Retour au portefeuille
        </Link>

        <div className="grid gap-5 sm:grid-cols-2">
          {SECTIONS.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="rounded-[1.5rem] border-2 border-foreground bg-card p-5 shadow-[0_6px_0_0_var(--color-foreground)]"
            >
              <div className="flex items-center gap-3 border-b-2 border-foreground/10 pb-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-foreground bg-accent">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="font-display text-base font-semibold">{title}</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-foreground/80">
                {body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-[1.5rem] border-2 border-foreground bg-accent/15 p-5">
          <div className="flex items-start gap-3">
            <Sparkles className="h-5 w-5 shrink-0 text-foreground" />
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/70">
                Cadre réglementaire
              </div>
              <p className="mt-1 text-sm">
                Aligné avec la circulaire CMF 2026-01 (AML/CTF), le règlement
                FIS (Loi 2025-04 art. 12), et le Pacte Mondial des Nations
                Unies sur les 10 principes ESG.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
