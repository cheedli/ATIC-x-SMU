import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Building2, Lock, Mail, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { WakilWordmark } from "@/components/brand/WakilLogo";
import { LanguageSwitcher } from "@/components/brand/LanguageSwitcher";
import { ThemeToggle } from "@/components/brand/ThemeToggle";

const FUNDS = [
  "AfricInvest Tunisia",
  "SwiCorp Ventures",
  "United Gulf Financial Services",
  "Maxula Gestion",
  "ATD-SICAR",
  "STB Manager",
];

export function LoginPage() {
  const navigate = useNavigate();
  const [fund, setFund] = useState(FUNDS[0]);

  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none absolute inset-0 grid-parchment opacity-40" />
      <div className="pointer-events-none absolute inset-0 vignette-gold" />

      <header className="relative z-20 border-b border-border bg-background/60 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center">
            <WakilWordmark />
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="relative mx-auto grid min-h-[calc(100vh-72px)] max-w-7xl items-center gap-12 px-6 py-12 md:grid-cols-2">
        <div className="hidden md:block">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <Badge variant="gold" className="mb-5">
              <ShieldCheck className="h-3 w-3" /> ATIC member access · pilot 2026
            </Badge>
            <h1 className="font-display text-5xl font-medium leading-[1.05] tracking-tight">
              Sign in to your <br />
              <span className="text-gradient-wakil">fund's Wakil</span>.
            </h1>
            <p className="mt-5 max-w-md text-muted-foreground">
              Each fund's workspace is isolated. Your data never crosses fund
              boundaries. Only anonymised aggregates feed the Lighthouse, and only
              when you opt in.
            </p>

            <div className="mt-10 grid grid-cols-3 gap-3">
              {[
                { label: "Funds onboarded", value: "3" },
                { label: "Companies", value: "47" },
                { label: "Languages", value: "FR · AR · EN" },
              ].map((s) => (
                <div key={s.label} className="rounded-lg border border-border bg-card p-4">
                  <div className="label-eyebrow">{s.label}</div>
                  <div className="mt-1 font-display text-2xl font-semibold">
                    {s.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-10 space-y-3 text-sm text-muted-foreground">
              {[
                "Audit trail to source paragraph",
                "Citations resolve to CMF / IFRS / UN GC",
                "Outputs match your fund's templates",
              ].map((c) => (
                <div key={c} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-success" />
                  {c}
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
          className="mx-auto w-full max-w-md"
        >
          <div className="rounded-2xl border border-border bg-card p-8 shadow-xl">
            <div className="mb-7 text-center">
              <h2 className="font-display text-2xl font-semibold">Welcome back.</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Use your ATIC member credentials.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                navigate("/app");
              }}
              className="space-y-4"
            >
              <Field label="Fund" icon={Building2}>
                <select
                  value={fund}
                  onChange={(e) => setFund(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-border bg-card px-3 py-1 text-sm shadow-sm focus-visible:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none"
                >
                  {FUNDS.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </Field>
              <Field label="Email" icon={Mail}>
                <Input
                  type="email"
                  placeholder="vous@fonds.tn"
                  defaultValue="m.slimane@atic-fund.tn"
                  autoComplete="email"
                />
              </Field>
              <Field label="Password" icon={Lock}>
                <Input
                  type="password"
                  placeholder="••••••••"
                  defaultValue="atic-pilot-2026"
                  autoComplete="current-password"
                />
              </Field>

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-muted-foreground">
                  <input
                    type="checkbox"
                    defaultChecked
                    className="h-3.5 w-3.5 rounded border-border accent-accent"
                  />
                  Keep me signed in
                </label>
                <a href="#" className="text-foreground hover:underline">
                  Forgot password?
                </a>
              </div>

              <Button type="submit" className="w-full" size="lg">
                Sign in <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="my-6 flex items-center gap-3 text-[11px] font-mono text-muted-foreground">
              <div className="h-px flex-1 bg-border" />
              OR
              <div className="h-px flex-1 bg-border" />
            </div>

            <Button variant="outline" className="w-full">
              Continue with ATIC SSO
            </Button>

            <p className="mt-6 text-center text-xs text-muted-foreground">
              Not yet on the pilot?{" "}
              <Link to="/" className="text-foreground hover:underline">
                Talk to your ATIC liaison
              </Link>
            </p>
          </div>
        </motion.div>
      </main>
    </div>
  );
}

function Field({
  label,
  icon: Icon,
  children,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="h-3 w-3" />
        {label}
      </label>
      {children}
    </div>
  );
}
