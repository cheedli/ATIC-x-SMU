/**
 * Pricing page — `/pricing`. Three tiers tailored to Tunisian PE / ATIC /
 * DFI partners. Static content; signals to the Finance Jury that the
 * commercial model is thought through.
 */
import { Link } from "react-router-dom";
import { Check, ArrowLeft, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

type Tier = {
  name: string;
  price: string;
  cadence: string;
  audience: string;
  description: string;
  features: string[];
  featured?: boolean;
};

const TIERS: Tier[] = [
  {
    name: "Single Fund",
    price: "500 €",
    cadence: "par fonds / mois",
    audience: "FCPR Tunisie",
    description: "L'OS Wakil sur votre portefeuille existant. Quatre agents inclus.",
    features: [
      "Rakib · suivi + lettres d'avis",
      "Hakim · KYC + CTAF",
      "Tahir · ESG · DFI-ready",
      "Khariq · sortie + cession",
      "Audit trail SQLite",
      "Exports .docx illimités",
    ],
  },
  {
    name: "ATIC Member",
    price: "2 000 €",
    cadence: "par an",
    audience: "Membres ATIC",
    description: "Licence Wakil + observatoire Lighthouse partagé pour les 46 fonds ATIC.",
    featured: true,
    features: [
      "Tout Single Fund",
      "Multi-fund switcher",
      "Benchmark sectoriel anonymisé",
      "Rapport ATIC Q1/Q2/Q3/Q4",
      "Briefing hebdomadaire",
      "Support prioritaire ATIC",
    ],
  },
  {
    name: "DFI / LP",
    price: "sur devis",
    cadence: "annuel",
    audience: "EIB · Proparco · FMO",
    description: "Vue agrégée multi-fonds pour les bailleurs de fonds. Reporting DFI inclus.",
    features: [
      "Vue agrégée mondiale",
      "Reporting ESG DFI auto",
      "API d'export structuré",
      "SLA 99,9% · 24/7",
      "SOC2 (en cours)",
      "Onboarding dédié",
    ],
  },
];

export function PricingPage() {
  return (
    <>
      <PageHeader
        eyebrow="Tarification · Wakil OS"
        title="Trois manières d'embarquer"
        subtitle="Un seul fonds, un partenariat ATIC, ou une licence DFI. Tarifs en EUR HT, facturation trimestrielle."
      />

      <div className="mx-auto max-w-6xl px-6 py-8">
        <Link
          to="/app"
          className="mb-4 inline-flex items-center gap-1.5 font-mono text-xs text-foreground/70 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Retour au portefeuille
        </Link>

        <div className="grid gap-5 lg:grid-cols-3">
          {TIERS.map((t) => (
            <div
              key={t.name}
              className={cn(
                "relative rounded-[1.75rem] border-2 border-foreground p-6 shadow-[0_6px_0_0_var(--color-foreground)]",
                t.featured ? "bg-accent" : "bg-card",
              )}
            >
              {t.featured && (
                <span className="absolute -top-3 left-6 rounded-full border-2 border-foreground bg-foreground px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-background">
                  Le plus choisi
                </span>
              )}
              <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
                {t.audience}
              </div>
              <div className="mt-1 font-display text-2xl font-semibold">
                {t.name}
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-4xl font-semibold tabular-nums">
                  {t.price}
                </span>
                <span className="font-mono text-[11px] text-foreground/70">
                  {t.cadence}
                </span>
              </div>
              <p className="mt-2 text-sm text-foreground/80">{t.description}</p>

              <ul className="mt-5 space-y-2 text-sm">
                {t.features.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <Button
                variant={t.featured ? "primary" : "accent"}
                size="lg"
                className="mt-6 w-full"
              >
                {t.price === "sur devis" ? "Nous contacter" : "Démarrer"}
              </Button>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-[1.5rem] border-2 border-foreground bg-card p-5">
          <div className="flex items-start gap-3">
            <Sparkles className="h-5 w-5 shrink-0" />
            <div>
              <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
                Pourquoi pas un free tier ?
              </div>
              <p className="mt-1 text-sm leading-relaxed">
                L'OS Wakil consomme des appels Claude facturés à l'usage.
                Un fonds moyen consomme ~50 € d'API par mois. La marge sur
                le tier Single Fund couvre l'infra + le support local. Les
                tiers ATIC et DFI financent la R&D : agents supplémentaires,
                nouveaux régimes, partenariats data.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
