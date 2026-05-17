/**
 * 3-step onboarding flow. Lives at `/onboarding`. Mostly mock for the
 * demo — picks a fund, uploads a PCT plan, runs the first agent. The
 * value is showing the Finance Jury that deployment was thought through.
 */
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Check, ArrowLeft, ArrowRight, UploadCloud, Building2 } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { useFund } from "@/contexts/FundContext";
import { cn } from "@/lib/utils";

type Step = "fund" | "upload" | "first-run" | "done";

const STEPS: { id: Step; title: string; subtitle: string }[] = [
  { id: "fund", title: "Choisissez votre fonds", subtitle: "Sélectionnez le fonds que Wakil va opérer." },
  { id: "upload", title: "Importez votre plan PCT", subtitle: "Wakil mappera vos comptes au plan comptable tunisien." },
  { id: "first-run", title: "Lancez le premier agent", subtitle: "Rakib analysera une société pour calibrer le score." },
  { id: "done", title: "Tout est prêt", subtitle: "Bienvenue dans Wakil OS." },
];

export function OnboardingPage() {
  const [step, setStep] = useState<Step>("fund");
  const navigate = useNavigate();
  const { fund, funds, setFundId } = useFund();
  const [uploadName, setUploadName] = useState<string | null>(null);

  const idx = STEPS.findIndex((s) => s.id === step);

  function next() {
    if (idx < STEPS.length - 1) {
      setStep(STEPS[idx + 1].id);
    } else {
      navigate("/app");
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Onboarding · 3 étapes"
        title="Bienvenue dans Wakil"
        subtitle="Vous serez opérationnel en moins de cinq minutes."
      />

      <div className="mx-auto max-w-3xl px-6 py-8">
        <Link
          to="/app"
          className="mb-4 inline-flex items-center gap-1.5 font-mono text-xs text-foreground/70 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Sauter l'onboarding
        </Link>

        {/* Stepper */}
        <ol className="mb-6 flex items-center gap-2">
          {STEPS.slice(0, -1).map((s, i) => {
            const passed = i < idx;
            const active = i === idx;
            return (
              <li key={s.id} className="flex flex-1 items-center gap-2">
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full border-2 border-foreground font-mono text-[11px] font-bold",
                    passed && "bg-accent text-foreground",
                    active && "bg-foreground text-background",
                    !passed && !active && "bg-card text-foreground/50",
                  )}
                >
                  {passed ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span
                  className={cn(
                    "font-mono text-[10px] font-bold uppercase tracking-wider",
                    active ? "text-foreground" : "text-foreground/50",
                  )}
                >
                  {s.title}
                </span>
                {i < STEPS.length - 2 && (
                  <span className="h-px flex-1 bg-foreground/20" />
                )}
              </li>
            );
          })}
        </ol>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            className="rounded-[1.75rem] border-2 border-foreground bg-card p-6 shadow-[0_6px_0_0_var(--color-foreground)]"
          >
            <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground/60">
              Étape {Math.min(idx + 1, STEPS.length - 1)} / {STEPS.length - 1}
            </div>
            <h2 className="mt-1 font-display text-2xl font-semibold">
              {STEPS[idx].title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {STEPS[idx].subtitle}
            </p>

            <div className="mt-6">
              {step === "fund" && (
                <div className="grid gap-2">
                  {funds.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setFundId(f.id)}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors",
                        fund.id === f.id
                          ? "border-foreground bg-accent/30"
                          : "border-foreground/15 bg-card hover:border-foreground/40",
                      )}
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-foreground bg-card font-display text-sm font-bold">
                        {f.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                      </div>
                      <div className="flex-1">
                        <div className="font-semibold">{f.name}</div>
                        <div className="font-mono text-[10px] text-foreground/60">
                          {f.tagline || f.label}
                        </div>
                      </div>
                      {fund.id === f.id && <Check className="h-4 w-4" />}
                    </button>
                  ))}
                </div>
              )}

              {step === "upload" && (
                <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-foreground/30 bg-muted/30 px-6 py-12 text-center transition-colors hover:border-foreground">
                  <UploadCloud className="mx-auto h-7 w-7" />
                  <div className="mt-3 font-display text-base font-semibold">
                    {uploadName ? uploadName : "Glissez votre plan PCT (.xlsx)"}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-foreground/60">
                    Le plan comptable tunisien standard fonctionne aussi.
                  </div>
                  <input
                    type="file"
                    accept=".xlsx,.csv"
                    className="hidden"
                    onChange={(e) => setUploadName(e.target.files?.[0]?.name ?? null)}
                  />
                </label>
              )}

              {step === "first-run" && (
                <div className="rounded-2xl border-2 border-foreground bg-accent/15 p-5">
                  <Building2 className="h-7 w-7" />
                  <p className="mt-2 text-sm">
                    Wakil va analyser une société de votre portefeuille pour
                    calibrer le Decision Score. Vous pouvez surveiller le
                    raisonnement de l'agent en direct dans le workspace.
                  </p>
                </div>
              )}

              {step === "done" && (
                <div className="rounded-2xl border-2 border-foreground bg-accent p-5 text-center">
                  <Check className="mx-auto h-7 w-7" />
                  <div className="mt-2 font-display text-lg font-semibold">
                    Wakil est opérationnel.
                  </div>
                  <p className="mt-1 text-sm text-foreground/80">
                    Ouvrez le portefeuille et lancez votre premier agent.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 flex items-center justify-between">
              <Button
                variant="outline"
                size="md"
                onClick={() => setStep(STEPS[Math.max(0, idx - 1)].id)}
                disabled={idx === 0}
              >
                Précédent
              </Button>
              <Button variant="accent" size="md" onClick={next}>
                {idx < STEPS.length - 1 ? "Continuer" : "Ouvrir Wakil"}{" "}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </>
  );
}
