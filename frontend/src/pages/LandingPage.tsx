import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ShieldCheck,
  Activity,
  Leaf,
  Compass,
  Radar,
  Gauge,
  ScrollText,
  Sparkles,
  FileText,
  Inbox,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { WakilWordmark } from "@/components/brand/WakilLogo";
import { LanguageSwitcher } from "@/components/brand/LanguageSwitcher";
import { ThemeToggle } from "@/components/brand/ThemeToggle";
import { AGENTS } from "@/lib/agents";
import { cn } from "@/lib/utils";

export function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden">
      {/* Backdrop */}
      <div className="pointer-events-none absolute inset-0 grid-parchment opacity-50" />
      <div className="pointer-events-none absolute inset-0 vignette-gold" />

      <Nav />

      <main className="relative">
        <Hero />
        <Pressures />
        <AgentsSection />
        <Lighthouse_ />
        <DeliverableFlow />
        <ATICSection />
        <Roadmap />
        <CTA />
        <Footer />
      </main>
    </div>
  );
}

function Nav() {
  return (
    <header className="relative z-20 border-b border-border bg-background/60 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center">
          <WakilWordmark />
        </Link>
        <nav className="hidden items-center gap-7 text-sm md:flex">
          <a href="#agents" className="text-muted-foreground hover:text-foreground transition-colors">
            Agents
          </a>
          <a href="#lighthouse" className="text-muted-foreground hover:text-foreground transition-colors">
            Lighthouse
          </a>
          <a href="#flow" className="text-muted-foreground hover:text-foreground transition-colors">
            How it works
          </a>
          <a href="#atic" className="text-muted-foreground hover:text-foreground transition-colors">
            ATIC
          </a>
          <a href="#roadmap" className="text-muted-foreground hover:text-foreground transition-colors">
            Roadmap
          </a>
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher compact />
          <ThemeToggle />
          <Button asChild variant="ghost" size="sm" className="hidden md:inline-flex">
            <Link to="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/app">
              Open Wakil <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative">
      <div className="mx-auto max-w-7xl px-6 pt-16 pb-24 md:pt-24 md:pb-32">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mx-auto max-w-4xl text-center"
        >
          <Badge variant="gold" className="mb-6">
            <Sparkles className="h-3 w-3" /> Hackathon MVP · 16 May 2026 · ATIC stage 18 June
          </Badge>
          <h1 className="font-display text-5xl font-medium tracking-tight md:text-7xl">
            <span className="text-gradient-wakil">An AI operating system</span>
            <br />
            <span className="text-foreground">for Tunisia's PE industry.</span>
          </h1>
          <p className="mt-6 mx-auto max-w-2xl text-lg leading-relaxed text-muted-foreground">
            Four specialist agents. One shared observatory. Every deliverable traceable
            back to the exact paragraph of the exact regulation. Built for ATIC's{" "}
            <strong className="text-foreground">46 member funds</strong>. Trilingual.
            Deployable in days.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link to="/app">
                Try the live demo <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <a href="#agents">Meet the four agents</a>
            </Button>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs font-mono text-muted-foreground">
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-success" /> FR · AR · EN native
            </span>
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-success" /> Citations to source paragraph
            </span>
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-success" /> CMF · CTAF · IFRS · APII · UN GC
            </span>
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-success" /> .docx · .pdf · .xlsx output
            </span>
          </div>
        </motion.div>

        <HeroMosaic />
      </div>
    </section>
  );
}

function HeroMosaic() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.2 }}
      className="relative mx-auto mt-20 max-w-6xl"
    >
      <div className="relative rounded-2xl border border-border bg-card/60 p-3 shadow-2xl backdrop-blur-xl">
        <div className="absolute -inset-px rounded-2xl bg-gradient-to-r from-accent/20 via-transparent to-sky/20 opacity-50 blur-xl" />
        <div className="relative grid grid-cols-12 gap-3">
          {/* Agent strip */}
          <div className="col-span-12 grid grid-cols-2 gap-2 md:grid-cols-4">
            {AGENTS.map((a, i) => (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.08 }}
                className="rounded-lg border border-border bg-card p-3"
              >
                <div className="flex items-center gap-2">
                  <a.icon className="h-4 w-4 text-accent" />
                  <span className="text-sm font-semibold">{a.name}</span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2">
                  {a.tagline}
                </p>
              </motion.div>
            ))}
          </div>

          {/* Workspace mockup */}
          <div className="col-span-12 grid grid-cols-12 gap-2">
            {/* Left rail */}
            <div className="col-span-3 hidden flex-col gap-2 md:flex">
              <MiniTile label="Cases" value="47" trend="+3" />
              <MiniTile label="Drafts" value="12" trend="+5" />
              <MiniTile label="Alerts" value="6" tone="warning" />
              <MiniTile label="ESG drift" value="2" tone="destructive" />
            </div>

            {/* Center transcript */}
            <div className="col-span-12 md:col-span-6">
              <TranscriptMock />
            </div>

            {/* Right deliverable preview */}
            <div className="col-span-12 hidden md:col-span-3 md:block">
              <DeliverablePreview />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function MiniTile({
  label,
  value,
  trend,
  tone,
}: {
  label: string;
  value: string;
  trend?: string;
  tone?: "warning" | "destructive";
}) {
  return (
    <div className="rounded-md border border-border bg-card/50 p-3">
      <div className="label-eyebrow">{label}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="font-display text-2xl font-semibold">{value}</span>
        {trend && <span className="text-[10px] font-mono text-muted-foreground">{trend}</span>}
        {tone && (
          <span
            className={cn(
              "ml-auto h-1.5 w-1.5 rounded-full",
              tone === "warning" && "bg-warning",
              tone === "destructive" && "bg-destructive",
            )}
          />
        )}
      </div>
    </div>
  );
}

function TranscriptMock() {
  const steps = [
    {
      tool: "extract_clauses_from_oca()",
      result: "12 clauses identified · 3 covenant triggers",
      cite: "OCA Anava §8.2 · §11.4",
      status: "ok",
    },
    {
      tool: "screen_pep('Mehdi Slimane', '1978-04-12')",
      result: "No match · OFAC · UN · EU · CTAF",
      cite: "Sanctions feed 2026-05-15 14:02",
      status: "ok",
    },
    {
      tool: "score_distress(company_id='AVT-014')",
      result: "Composite 0.71 · ⚠ working capital trajectory",
      cite: "Trial balance Q1-2026 · FEC export 30-04",
      status: "warning",
    },
    {
      tool: "draft_advisory_letter()",
      result: "Generated · Pending CFO review",
      cite: "Template v3.2 · Fund signature line",
      status: "ok",
    },
  ];
  return (
    <div className="flex h-full flex-col rounded-md border border-border bg-card/60 p-4">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-clay" />
          <span className="text-sm font-semibold">Rakib · case #AVT-014</span>
        </div>
        <Badge variant="warning">distress 0.71</Badge>
      </div>
      <div className="mt-3 flex-1 space-y-2">
        {steps.map((s, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 + i * 0.15 }}
            className="rounded border border-border bg-background/50 p-2.5"
          >
            <div className="flex items-start gap-2">
              <span
                className={cn(
                  "mt-1 h-1.5 w-1.5 shrink-0 rounded-full",
                  s.status === "ok" && "bg-success",
                  s.status === "warning" && "bg-warning",
                )}
              />
              <div className="min-w-0 flex-1">
                <code className="text-[11px] text-foreground font-mono">{s.tool}</code>
                <div className="mt-0.5 text-[11px] text-muted-foreground">{s.result}</div>
                <div className="mt-1 text-[10px] font-mono text-accent">↳ {s.cite}</div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function DeliverablePreview() {
  return (
    <div className="flex h-full flex-col rounded-md border border-border bg-card/60 p-3">
      <div className="flex items-center gap-2 border-b border-border pb-2">
        <FileText className="h-4 w-4 text-accent" />
        <span className="text-xs font-semibold">advisory_AVT-014.docx</span>
      </div>
      <div className="mt-3 space-y-1.5 text-[10px] leading-relaxed text-muted-foreground">
        <div className="font-display text-foreground text-sm font-semibold">
          Lettre d'avis · Anava SARL
        </div>
        <div className="h-1" />
        <div className="font-mono text-[9px] uppercase tracking-wider text-accent">
          OBJET
        </div>
        <div>Dégradation du fonds de roulement Q1-2026</div>
        <div className="font-mono text-[9px] uppercase tracking-wider text-accent">
          CONSTAT
        </div>
        <div className="h-1.5 w-full rounded bg-muted" />
        <div className="h-1.5 w-11/12 rounded bg-muted" />
        <div className="h-1.5 w-10/12 rounded bg-muted" />
        <div className="h-1.5 w-9/12 rounded bg-muted" />
        <div className="font-mono text-[9px] uppercase tracking-wider text-accent">
          RECOMMANDATION
        </div>
        <div className="h-1.5 w-full rounded bg-muted" />
        <div className="h-1.5 w-10/12 rounded bg-muted" />
      </div>
      <div className="mt-3 border-t border-border pt-2">
        <Badge variant="success">Ready to sign</Badge>
      </div>
    </div>
  );
}

function Pressures() {
  const pressures = [
    {
      title: "Regulatory pressure",
      body:
        "January 2026 CMF regulation: AML / CTF / CFP. KYC, beneficial owners, sanctions screening, CTAF declarations. Permanent and continuous.",
      tag: "CMF · CTAF",
    },
    {
      title: "Reporting pressure",
      body:
        "International LPs — World Bank, EIB, French DFIs — gate capital on demonstrable ESG. ATIC committed to the UN Global Compact.",
      tag: "UN GC · DFIs",
    },
    {
      title: "Exit pressure",
      body:
        "Tunisian PE has a chronic liquidity gap. Holding periods drift past target, exit memos take weeks to assemble, acquirer outreach is relationship-driven and slow.",
      tag: "Exit · Liquidity",
    },
    {
      title: "Operational pressure",
      body:
        "Each investment manager tracks 15+ portfolio companies in parallel. KPIs scattered across Excel, email, drives, physical files.",
      tag: "Portfolio ops",
    },
  ];
  return (
    <section className="relative border-y border-border bg-muted/30">
      <div className="mx-auto max-w-7xl px-6 py-20">
        <div className="mb-12 max-w-2xl">
          <div className="label-eyebrow mb-3">Why now</div>
          <h2 className="font-display text-4xl font-medium tracking-tight md:text-5xl">
            Four pressures hit Tunisian PE at once.
          </h2>
          <p className="mt-4 text-muted-foreground">
            All four are structured, recurring, document-heavy. Exactly the shape AI
            agents handle best — if you build them for this industry instead of
            wrapping a chatbot around it.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {pressures.map((p, i) => (
            <motion.div
              key={p.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="rounded-lg border border-border bg-card p-5"
            >
              <Badge variant="outline" className="mb-3">
                {p.tag}
              </Badge>
              <h3 className="font-display text-xl font-semibold">{p.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{p.body}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function AgentsSection() {
  return (
    <section id="agents" className="relative">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="mb-14 flex items-end justify-between gap-8">
          <div>
            <div className="label-eyebrow mb-3">The four agents</div>
            <h2 className="font-display text-4xl font-medium tracking-tight md:text-5xl">
              One specialist <br /> for every pressure.
            </h2>
          </div>
          <p className="hidden max-w-md text-muted-foreground md:block">
            Each agent owns one pressure, has its own toolset, retrieves from its own
            corpus, and produces signed-ready deliverables. They collaborate on shared
            cases when needed.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {AGENTS.map((a, i) => (
            <motion.div
              key={a.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className={cn(
                "group relative overflow-hidden rounded-xl border border-border bg-card p-7 transition-all hover:border-foreground/30",
              )}
            >
              <div
                className={cn(
                  "absolute -right-20 -top-20 h-60 w-60 rounded-full bg-gradient-to-br opacity-40 blur-3xl",
                  a.hue,
                )}
              />
              <div className="relative">
                <div className="mb-5 flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-background">
                      <a.icon className="h-5 w-5 text-accent" />
                    </div>
                    <div>
                      <h3 className="font-display text-2xl font-semibold">{a.name}</h3>
                      <div className="mono-caption">{a.role}</div>
                    </div>
                  </div>
                  <Link
                    to={`/app/${a.id}`}
                    className="opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <Button variant="outline" size="sm">
                      Try it <ArrowRight className="h-3 w-3" />
                    </Button>
                  </Link>
                </div>
                <p className="text-base text-foreground/90">{a.tagline}</p>
                <p className="mt-2 text-sm text-muted-foreground">{a.description}</p>

                <div className="mt-5 rounded-md border border-warning/30 bg-warning/5 p-3">
                  <div className="label-eyebrow mb-1 text-warning">Pressure</div>
                  <p className="text-xs text-foreground/80">{a.pressure}</p>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="label-eyebrow mb-1.5">Inputs</div>
                    <ul className="space-y-0.5 text-muted-foreground">
                      {a.inputs.slice(0, 4).map((it) => (
                        <li key={it}>· {it}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="label-eyebrow mb-1.5">Outputs</div>
                    <ul className="space-y-0.5 text-muted-foreground">
                      {a.outputs.slice(0, 4).map((it) => (
                        <li key={it}>· {it}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Lighthouse_() {
  return (
    <section
      id="lighthouse"
      className="relative border-y border-border bg-primary text-primary-foreground"
    >
      <div className="absolute inset-0 star-eight opacity-30" />
      <div className="relative mx-auto max-w-7xl px-6 py-24">
        <div className="grid items-center gap-12 md:grid-cols-2">
          <div>
            <Badge variant="gold" className="mb-5">
              <Radar className="h-3 w-3" /> The Lighthouse
            </Badge>
            <h2 className="font-display text-4xl font-medium tracking-tight md:text-5xl">
              ATIC's 22-year mission, <br /> finally automated.
            </h2>
            <p className="mt-5 max-w-lg text-primary-foreground/80">
              The sector statistics ATIC has been producing by hand since 2004 — total
              invested by sector, average ticket, distress distribution, exit cadence,
              ESG profile — produce themselves as a side effect of the agents doing
              their daily work. No questionnaires. No email surveys. Live data,
              refreshed daily.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button asChild variant="gold" size="lg">
                <Link to="/app/lighthouse">
                  Open the Lighthouse <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <div className="text-xs font-mono text-primary-foreground/60">
                Each fund sees only its own data · ATIC sees the anonymised aggregate
              </div>
            </div>
          </div>

          <LighthouseMock />
        </div>
      </div>
    </section>
  );
}

function LighthouseMock() {
  const sectors = [
    { name: "Agro-tech", pct: 22, color: "var(--color-olive)" },
    { name: "Health", pct: 18, color: "var(--color-clay)" },
    { name: "Services", pct: 16, color: "var(--color-gold)" },
    { name: "Manufacturing", pct: 14, color: "var(--color-sky)" },
    { name: "ICT", pct: 12, color: "#9C7AC9" },
    { name: "Cleantech", pct: 10, color: "#5BA37A" },
    { name: "Other", pct: 8, color: "#7D7D7D" },
  ];
  return (
    <div className="relative rounded-xl border border-primary-foreground/20 bg-primary-foreground/5 p-6 backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-primary-foreground/15 pb-3">
        <div>
          <div className="text-xs font-mono uppercase tracking-wider text-primary-foreground/60">
            Lighthouse · live aggregate
          </div>
          <div className="mt-0.5 font-display text-lg font-semibold">
            Tunisia PE · all 46 funds
          </div>
        </div>
        <Badge variant="gold">Q2-2026</Badge>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-4">
        <Stat label="Deployed" value="724 MDT" sub="+8.2% YoY" />
        <Stat label="Companies" value="312" sub="across 46 funds" />
        <Stat label="Avg ticket" value="2.3 MDT" sub="median 1.4" />
      </div>

      <div className="mt-6">
        <div className="label-eyebrow mb-3 text-primary-foreground/60">
          Sector distribution
        </div>
        <div className="flex h-3 overflow-hidden rounded-full bg-primary-foreground/10">
          {sectors.map((s, i) => (
            <motion.div
              key={s.name}
              initial={{ width: 0 }}
              whileInView={{ width: `${s.pct}%` }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 * i, duration: 0.5 }}
              style={{ background: s.color }}
              title={`${s.name} ${s.pct}%`}
            />
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
          {sectors.map((s) => (
            <div key={s.name} className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              <span className="text-primary-foreground/80">{s.name}</span>
              <span className="ml-auto font-mono text-primary-foreground/60">{s.pct}%</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-primary-foreground/15 pt-3 text-[11px] font-mono text-primary-foreground/50">
        <span>· · · sector distress score 0.21 (low)</span>
        <span>last refresh 02:00 UTC</span>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div>
      <div className="label-eyebrow text-primary-foreground/60">{label}</div>
      <div className="mt-1 font-display text-2xl font-semibold">{value}</div>
      <div className="text-[10px] font-mono text-primary-foreground/50">{sub}</div>
    </div>
  );
}

function DeliverableFlow() {
  const steps = [
    {
      icon: Inbox,
      title: "Trigger",
      body: "KPI export lands. Deadline approaches. CMF publishes guidance. IM types a question.",
    },
    {
      icon: Sparkles,
      title: "Agent reasoning",
      body: "Observe → plan → call tool → observe → act. Frontier LLM with deterministic Python tools.",
    },
    {
      icon: ScrollText,
      title: "Audit trail",
      body: "Every tool call, every citation logged. Trace any output back to source paragraph.",
    },
    {
      icon: FileText,
      title: "Deliverable",
      body: ".docx in your inbox. Templates match your fund's existing documents. Sign and send.",
    },
  ];
  return (
    <section id="flow" className="relative">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="mb-14 max-w-2xl">
          <div className="label-eyebrow mb-3">How it works</div>
          <h2 className="font-display text-4xl font-medium tracking-tight md:text-5xl">
            From trigger to signed letter, in one coffee.
          </h2>
        </div>
        <div className="relative">
          <div className="absolute left-0 right-0 top-7 hidden h-px bg-gradient-to-r from-transparent via-border to-transparent md:block" />
          <div className="grid gap-6 md:grid-cols-4">
            {steps.map((s, i) => (
              <motion.div
                key={s.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="relative"
              >
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-border bg-card">
                  <s.icon className="h-5 w-5 text-accent" />
                </div>
                <div className="mono-caption mb-1">Step 0{i + 1}</div>
                <h3 className="font-display text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{s.body}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function ATICSection() {
  const checks = [
    "Compliance — Hakim covers the January 2026 CMF regulation end-to-end",
    "ESG — Tahir builds the UN Global Compact reporting layer ATIC needs",
    "Exit — Khariq closes the post-investment loop with acquirer matching and teasers",
    "Sector observatory — the Lighthouse delivers ATIC's 22-year mission",
    "FR · AR · EN trilingual native — built for the Maghreb, not retrofitted",
    "Audit trail to source paragraph — designed to pass CMF inspection",
  ];
  return (
    <section id="atic" className="relative border-y border-border">
      <div className="mx-auto grid max-w-7xl gap-12 px-6 py-24 md:grid-cols-2">
        <div>
          <div className="label-eyebrow mb-3">ATIC strategic fit</div>
          <h2 className="font-display text-4xl font-medium tracking-tight md:text-5xl">
            One platform, <br /> every ATIC pillar.
          </h2>
          <p className="mt-5 text-muted-foreground">
            Wakil maps one-to-one onto the association's published agenda. Every active
            priority gets a dedicated agent or layer. The pitch isn't "AI is exciting" —
            it's "here is the operational machinery for the four things ATIC is already
            chasing."
          </p>
          <div className="mt-7 rounded-lg border border-border bg-card p-5">
            <div className="label-eyebrow mb-2 text-accent">Q3 2026 · pilot target</div>
            <p className="text-foreground">
              Three ATIC member funds deploy Wakil in production, starting with Hakim
              (compliance is the easiest sell given the CMF deadline). Real data, real
              users, real feedback loop.
            </p>
          </div>
        </div>
        <div>
          <div className="rounded-xl border border-border bg-card p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-accent/10">
                <CheckCircle2 className="h-5 w-5 text-accent" />
              </div>
              <div>
                <div className="font-display text-lg font-semibold">
                  Mapped to ATIC's strategy
                </div>
                <div className="mono-caption">46 member funds · 700 MDT/year</div>
              </div>
            </div>
            <ul className="space-y-3">
              {checks.map((c) => (
                <li key={c} className="flex items-start gap-3 text-sm">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  <span className="text-foreground/90">{c}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function Roadmap() {
  const milestones = [
    { date: "16 May 2026", title: "Hackathon MVP", body: "One trigger, three tools, two deliverables. End-to-end demo on real anonymised data.", state: "now" as const },
    { date: "18 June 2026", title: "ATIC annual conference", body: "Wakil presented on stage. Pilot partners announced.", state: "next" as const },
    { date: "Q3 2026", title: "First three-fund pilot", body: "Production deployment starting with Hakim. Real users, real feedback loop.", state: "soon" as const },
    { date: "Q4 2026", title: "Scale to 10 funds", body: "LP-facing reports, exit pipeline tracker, international ESG feeds.", state: "later" as const },
    { date: "2027", title: "Maghreb expansion", body: "Morocco + Egypt regulatory packs. AMIC partnership. Regional standard.", state: "later" as const },
  ];
  return (
    <section id="roadmap" className="relative">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="mb-14 max-w-2xl">
          <div className="label-eyebrow mb-3">Roadmap</div>
          <h2 className="font-display text-4xl font-medium tracking-tight md:text-5xl">
            Hackathon today. Maghreb in 18 months.
          </h2>
        </div>
        <ol className="relative space-y-6 border-l border-border pl-8">
          {milestones.map((m) => (
            <motion.li
              key={m.date}
              initial={{ opacity: 0, x: -16 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="relative"
            >
              <span
                className={cn(
                  "absolute -left-[37px] mt-1.5 flex h-4 w-4 items-center justify-center rounded-full border-2 bg-background",
                  m.state === "now" && "border-accent",
                  m.state === "next" && "border-foreground/60",
                  m.state === "soon" && "border-border",
                  m.state === "later" && "border-border",
                )}
              >
                {m.state === "now" && <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />}
              </span>
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-sm text-accent">{m.date}</span>
                <h3 className="font-display text-xl font-semibold">{m.title}</h3>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{m.body}</p>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function CTA() {
  return (
    <section className="relative">
      <div className="mx-auto max-w-5xl px-6 py-24">
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-12 text-center">
          <div className="absolute inset-0 vignette-gold opacity-60" />
          <div className="relative">
            <h2 className="font-display text-4xl font-medium tracking-tight md:text-5xl">
              Wakil opens the file. <br />
              You sign the letter.
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-muted-foreground">
              The half-day workflow becomes a coffee break. Try the live demo —
              everything runs on real anonymised data from a Tunisian fund's portfolio.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg">
                <Link to="/app">
                  Open Wakil <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/login">Sign in to your fund</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-10 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <WakilWordmark />
          <Badge variant="outline">ATIC · 2026</Badge>
        </div>
        <div className="flex items-center gap-6 text-xs text-muted-foreground">
          <a href="#agents" className="hover:text-foreground">Agents</a>
          <a href="#lighthouse" className="hover:text-foreground">Lighthouse</a>
          <a href="#atic" className="hover:text-foreground">ATIC</a>
          <a href="#roadmap" className="hover:text-foreground">Roadmap</a>
          <Link to="/app/audit" className="hover:text-foreground inline-flex items-center gap-1">
            Audit trail <ChevronRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="font-mono text-[11px] text-muted-foreground">
          Built in Tunis · for the 46 funds · 16 May 2026
        </div>
      </div>
    </footer>
  );
}
