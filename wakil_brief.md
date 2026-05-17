# Wakil — Full Product Brief

**An AI operating system for Tunisia's capital investment industry.**

Built for ATIC's 46 member funds. Four specialist AI agents, three cross-cutting layers, one shared industry observatory. Trilingual (French / Arabic / English), audit-trailed end to end, deployable in days.

---

## 1. The opportunity

Tunisia's private equity industry manages hundreds of portfolio companies across 46 funds, with roughly 700 MDT deployed annually and growing. Every fund runs the same recurring workflows by hand: compliance checks, KPI monitoring, ESG reporting, deal sourcing, exit memos. Each workflow is structured, document-heavy, and recurring — exactly the shape AI is best at automating.

Wakil is the platform that does the automation. One installation per fund, four specialist agents working in parallel, every output traceable back to the exact paragraph of the exact regulation or contract it came from. On top of the fund layer sits a sector-wide observatory ATIC can use to finally produce the real-time industry statistics it has been chasing manually since 2004.

The goal is not to replace investment managers. It is to give every Tunisian fund a senior analyst that never sleeps, speaks French, Arabic, and English natively, and shows its work.

---

## 2. The four pressures Wakil solves

**Regulatory pressure.** In January 2026 the CMF published a new regulation strengthening anti-money-laundering, counter-terrorism-financing, and proliferation-of-arms controls. Every fund must now run rigorous KYC, identify the beneficial owner chain behind every counterparty, screen against sanctions and PEP lists, and produce suspicious-activity reports for CTAF. Most funds run this on Excel and PDFs today. The compliance burden is now permanent and continuous.

**Reporting pressure.** International LPs — the World Bank, the EIB, French DFIs — increasingly refuse to commit capital to a Tunisian fund that cannot demonstrate ESG performance. ATIC joined the UN Global Compact and is pushing the industry to embed ESG monitoring across the holding period, not just at entry. Today ESG reporting is mostly retrospective and inconsistent across funds.

**Exit pressure.** Tunisian PE has a chronic liquidity gap. Holding periods drift past target, strategic buyers are thin, the IPO route is effectively closed, and secondary sales to other FCPRs move slowly. Exit memos are assembled by hand over weeks. Funds carry positions longer than their thesis warrants because the operational machinery to crystallise value at the right moment does not exist.

**Operational pressure.** After investing, each investment manager tracks 15+ portfolio companies in parallel — KPIs, board meetings, valuation refreshes, contractual deadlines, APII filings. The work is structured but scattered across Excel, email, drives, and physical files. One file in distress can consume half of an investment manager's bandwidth.

ATIC has been trying for 22 years to fulfil one of its founding missions: collect data on the profession and produce reference statistics on the sector's economic weight. It still produces these manually, with significant lag. The industry has never had a real-time view of itself.

---

## 3. Product architecture — three stacked layers

### 3.1 The Agent layer

Four specialist AI agents — **Hakim, Rakib, Tahir, Khariq** — each owning one of the four pressures above, and together covering the full post-investment lifecycle from monitoring through exit. Each agent has its own toolset and contributes one pillar to a unified Decision Score per portfolio company.

### 3.2 The Fund layer

Each ATIC member fund gets a private workspace where it sees its own portfolio companies, its own contracts, its own KPIs. Strict tenant isolation. Data never crosses fund boundaries unless explicitly authorised.

### 3.3 The Industry layer — the Lighthouse

ATIC sees an anonymised, aggregated view across all participating funds: total invested by sector, average ticket size, distress-rate distribution, ESG distribution, exit cadence, geographic concentration. The sector statistics ATIC has been producing by hand are now generated automatically as a side effect of the agents doing their daily work. No questionnaires, no email surveys, no consultant reports.

---

## 4. Multi-agent system architecture

Wakil is a multi-agent system, not a chatbot. The distinction matters: each agent plans its own workflow, calls tools, observes results, decides the next step, and produces side effects in the real world.

### 4.1 Triggers

An agent runs when something changes:
- **Scheduled triggers** — nightly batch refreshes
- **Event triggers** — a file uploaded, a KPI export landed, a contractual deadline approaching, the CMF publishing new guidance
- **On-demand triggers** — an investment manager pings the agent through the Ask Wakil interface

### 4.2 Reasoning loop

Each agent runs the standard observe → plan → act → observe loop, powered by a frontier LLM with tool use. The agent decides which tool to call based on current state, calls it, reads the result, and either acts (produces a deliverable) or calls another tool. The loop terminates when the task is complete or escalates to a human.

### 4.3 Tool layer

Tools are deterministic Python functions returning structured JSON. They are the only way agents touch the world — no free-form code execution. Example signatures:
- `read_kpis(company_id)`
- `extract_clauses_from_oca(contract_path)`
- `screen_pep(name, dob)`
- `score_esg(company_id)`
- `score_exit_readiness(company_id)`
- `compute_exit_waterfall(company_id, target_price)`
- `apply_valuation_policy(company_id)`

### 4.4 Knowledge layer (RAG)

The Tunisian regulatory and contractual corpus — CMF circulars, IFRS standards, valuation policies, shareholder pact templates, OCA conventions, APII forms — is loaded into a retrieval-augmented store. Agents query it on demand. Every citation resolves to a specific paragraph in a specific source document.

### 4.5 Output layer — the Deliverable Factory

Finished `.docx`, `.pdf`, and `.xlsx` files are generated from versioned templates, populated by agents, passed through compliance and ESG gates, and dropped in the user's inbox. Template-driven, not freeform — every output matches the funds' existing document conventions, only faster.

### 4.6 Audit trail

Every tool call, every intermediate finding, every citation is logged and shown alongside the deliverable. A regulator, a CAC, or an internal compliance officer can audit any Wakil output and trace it back to source.

---

## 5. The four agents

### 5.1 Hakim — the Compliance Agent

**Arabic name meaning:** "the wise / the judge."

**Pressure it owns.** The January 2026 CMF regulation is the single most urgent compliance shift in two decades. Every fund must operationalise it. Every counterparty must be screened. Every suspicious transaction must be reported. Funds that fail face supervision, sanctions, and reputational damage with international LPs.

**What Hakim does.**
- Ingests registration certificates, shareholder registers, board resolutions, beneficial-owner declarations
- Builds a graph of who ultimately owns whom, walking through layered holding companies
- Screens every identified person and entity against international sanctions lists, PEP databases, and adverse media feeds
- Maintains a continuous risk score per counterparty
- When a transaction crosses a threshold or a screening hit comes back positive, pre-drafts the suspicious-activity report for CTAF in the regulator's required format

**Inputs.** Company registration documents, shareholder pacts, board minutes, transaction logs, the CMF circular itself.

**Outputs.** Beneficial-owner graphs, KYC files, PEP and sanctions screening reports, draft CTAF declarations, ongoing risk scores.

**Why it leads the product.** Hakim is the only agent with a regulatory deadline already in force. Every ATIC member needs the capability now. A working Hakim closes the conversation with a fund's compliance officer in one demo.

---

### 5.2 Rakib — the Monitoring Agent

**Arabic name meaning:** "the watcher / the observer."

**Pressure it owns.** Each investment manager carries 15+ portfolio companies in parallel. Each company has its own KPIs, its own business plan, its own contractual deadlines, its own APII clock. Manual tracking through quarterly Excel refreshes catches problems months too late.

**What Rakib does.**
- Pulls KPI data from accounting exports (trial balance, FEC) and operational reports
- Normalises across charts of accounts
- Compares each company against its own business plan and against sector peers
- Computes a composite distress score weighing cash trajectory, working capital, margin compression, and deadline risk
- When a score crosses a threshold or a covenant approaches breach, generates an alert, drafts an advisory letter to management, and suggests escalation steps to the investment committee

**Inputs.** Accounting exports, operational reports, business plans, peer financials, contractual clauses (parsed by Hakim), APII declarations.

**Outputs.** Per-company KPI cards, distress scores, ranked watch-lists, pre-drafted advisory letters, escalation memos, refreshed factsheets, valuation memos for the committee.

**Why it matters.** This is where the biggest time savings sit. Recurring deliverables — semi-annual factsheets, quarterly LP updates, year-end valuation memos — are produced automatically from data Rakib has already aggregated. The investment manager moves from data plumbing to actual strategy.

---

### 5.3 Tahir — the ESG and Impact Agent

**Arabic name meaning:** "the pure / the clean."

**Pressure it owns.** International LPs and DFIs increasingly gate capital commitments on demonstrable ESG performance across the holding period. ATIC's UN Global Compact membership commits the industry to the ten principles. Funds that cannot report cleanly will lose access to international capital.

**What Tahir does.**
- Builds an ESG profile for every portfolio company across the ten UN Global Compact principles: human rights, labour standards, environmental responsibility, anti-corruption
- Pulls signals from company self-reports, public data, news monitoring, and operational metrics
- Computes sub-pillar and aggregate scores
- Tracks drift over time and alerts when ratios approach exclusion thresholds
- Auto-generates ESG sections of LP reports and DFI applications, with citations to underlying evidence

**Inputs.** Company activity descriptions, revenue mix, labour records, environmental compliance filings, public reporting, news feeds.

**Outputs.** ESG scorecards per company, drift alerts, ESG trajectory charts per fund, pre-drafted impact narratives, DFI-ready ESG sections for fundraising decks.

**Strategic value.** Tahir gives a fund the data foundation to credibly engage international LPs. It also gives ATIC sector-wide ESG aggregates — fuel for the association's UN Global Compact reporting and for international positioning.

---

### 5.4 Khariq — the Exit Agent

**Arabic name meaning:** "the breakthrough / the extraordinary."

**Pressure it owns.** Tunisian PE has a chronic liquidity gap. Strategic buyers are scarce, the IPO route is effectively closed, secondary sales to other FCPRs move slowly. Most funds hold positions past their thesis because no one inside the fund has the bandwidth to assemble exit memos and run acquirer outreach in parallel with daily monitoring. Carry is left on the table, IRRs decay, LP confidence erodes.

**What Khariq does.**
- Scores every portfolio company for exit-readiness using a composite of holding-period clock, profitability trajectory, scale, and analyst rating
- Matches each exit-ready company against a curated acquirer book — strategic corporates, regional PE, secondary FCPRs, family offices — filtered by sector, geography, and ticket range
- Computes the indicative European waterfall on a target exit price: return of capital, preferred return, GP catch-up, LP carry, with MOIC and approximate IRR surfaced
- Pre-drafts the exit teaser the IC will sign and circulate

**Inputs.** Portfolio financials, holding-period clock, fund valuation policy and Rapport d'activité, acquirer book, pacte d'actionnaires (exit clauses), IFRS 13 fair-value methodology.

**Outputs.** Exit-readiness scores per company with verdicts (EXIT-READY / PREPARE-FOR-EXIT / HOLD / NOT-READY), ranked acquirer shortlists, waterfall projections with MOIC and IRR, pre-drafted exit teasers, IC notes.

**Why now.** Khariq closes the post-investment loop. Rakib monitors, Hakim re-verifies, Tahir re-rates, and Khariq decides when and to whom. Every fund has a "should we exit this year?" conversation every quarter — Khariq is the operational layer for it. Exit memos are the highest-value `.docx` you can hand a GP.

---

## 6. The cross-cutting layers

### 6.1 The Lighthouse — industry observatory

A live map of every portfolio company across every participating fund. Each fund sees only its own companies in detail. ATIC sees the anonymised aggregate: total invested by sector and stage, average ticket size, distress-rate distribution, ESG-score distribution, exit cadence, geographic concentration, regulatory exposure.

This is the deliverable ATIC has been pursuing manually since 2004. With Wakil deployed across N funds, the statistics produce themselves as a side effect of the agents doing their daily work. No questionnaires. No surveys. No consultant reports. Live data, refreshed daily.

For ATIC, the Lighthouse is the platform's strategic gift: a sector observatory it can publish, present at international peer associations (France Invest, AVCA), and use to lobby the CMF on regulatory evolution.

### 6.2 The Stress Test slider

A macro shock simulator. Drag a slider for:
- Exchange-rate devaluation (TND/EUR, TND/USD)
- Interest-rate spike
- Energy-price shock
- Sector-specific growth collapse

Every portfolio company's distress score and every fund's NAV recompute in real time. Companies that flip to red light up. Contagion clusters — companies sharing the same promoter, sector, supplier, or input — are visualised so investment managers see where systemic exposure sits.

For a fund manager this is a board-meeting tool. For ATIC it is a sector-resilience monitor.

### 6.3 The Audit Trail

Every agent decision is shown step by step, with citations resolving to specific paragraphs in source documents: the CMF regulation, the OCA contract, the shareholder pact, the APII declaration, the IFRS standard, the UN Global Compact principle. Nothing is a black box. A regulator, a CAC, or an internal compliance officer can audit any Wakil output and trace it back to source.

This is not optional. It is the only way an AI platform earns the right to operate inside a regulated industry.

### 6.4 The Deliverable Factory

At the end of every agent's reasoning chain, finished documents land in the user's inbox as `.docx` files: compliance briefs, monitoring alerts, advisory letters, valuation memos, ESG reports, exit teasers, LP updates. Templates match the funds' existing document conventions. Outputs pass through compliance and ESG gates before they leave the system. The investment manager reviews, edits if needed, signs.

The half-day workflow becomes a coffee break.

### 6.5 The Decision Score

Each portfolio company carries a unified Decision Score composed of four pillars, one per agent:
- **Compliance pillar** (Hakim) — KYC completeness, screening hits, SAR exposure
- **Monitoring pillar** (Rakib) — distress score, covenant headroom, deadline risk
- **ESG pillar** (Tahir) — UNGC alignment, drift trajectory, exclusion proximity
- **Exit pillar** (Khariq) — readiness score, acquirer match strength, waterfall attractiveness

The composite Decision Score is the one number an investment committee can act on. Drilling into any pillar surfaces the underlying agent reasoning and citations.

### 6.6 Ask Wakil

A natural-language interface where an investment manager can ask any question across the fund's portfolio in French, Arabic, or English. Questions are routed to the appropriate agent(s); the answer is returned with citations and links to the underlying deliverables. Examples:
- *"Quels sont mes top 3 candidats à la sortie en 2026 ?"*
- *"أيها الشركات تواجه خطر امتثال هذا الشهر؟"*
- *"Which companies are within 10% of an ESG exclusion threshold?"*

---

## 7. Application surface — what the user sees

### 7.1 Public surface

- **Landing page** — public marketing site, positioning Wakil as the ATIC-aligned platform
- **Pricing page** — per-fund SaaS tiers with the ATIC partner discount
- **Trust page** — security posture, audit-trail demonstration, data residency, compliance certifications
- **Login** — fund-scoped authentication, SSO support

### 7.2 Authenticated fund workspace

- **Overview** — the fund's home dashboard: Decision Scores across the portfolio, recent agent activity, urgent alerts
- **Portfolio list** — every portfolio company with current Decision Score, last-updated, and quick filters by sector, stage, ticket size, agent verdict
- **Company workspace** — the single-company deep view: KPIs (Rakib), compliance status (Hakim), ESG scorecard (Tahir), exit readiness (Khariq), document tray, audit trail
- **Agent pages** — one page per agent (Hakim / Rakib / Tahir / Khariq) showing that agent's work across the entire portfolio
- **Compare** — side-by-side comparison of two or more portfolio companies
- **Stress test** — the macro shock simulator
- **Inbox** — generated deliverables awaiting review and signature
- **Audit page** — full step-by-step reasoning logs and citations for any agent run
- **Onboarding** — guided setup for a new fund: upload portfolio data, configure templates, invite team

### 7.3 ATIC industry workspace

- **Lighthouse** — sector-wide anonymised observatory
- **ATIC quarterly reports** — auto-generated industry reports (e.g. ATIC Q1 2026 summary)
- **Peer benchmark** — fund-level peer comparison across the participating cohort
- **Activity ticker** — live cross-fund activity feed (anonymised)
- **Briefing** — automated executive briefings for ATIC leadership

---

## 8. Backend system map

Wakil's backend is a dependency-light Python application designed for auditability and tenant isolation.

### 8.1 Core modules

- `app/agents/` — agent reasoning loops
- `app/tools/` — deterministic tool functions, one module per agent (`hakim.py`, `rakib.py`, `tahir.py`, `khariq.py`)
- `app/rag/` — retrieval-augmented knowledge layer: loaders, structured extractors, vector store, ingestion pipeline
- `app/reports/` — templated industry reports (e.g. ATIC quarterly)
- `app/templates/` — `.docx` deliverable templates
- `app/routers/` — HTTP API surface (see below)
- `app/scoring.py` — Decision Score composition
- `app/fund_registry.py` — registry of supported funds (Zitouna Capital, AfricInvest Tunisia, AVP Capital at MVP)
- `app/audit_store.py`, `app/decision_store.py`, `app/inbox_state.py`, `app/replay_store.py`, `app/results_store.py` — persistence layers for audit logs, decisions, inbox state, replay history, and agent results

### 8.2 API surface (FastAPI routers)

- `agent_run.py` — trigger an agent run on a company
- `ask_wakil.py` — natural-language question routing
- `briefing.py` — generate executive briefings
- `decision.py` — read and act on Decision Scores
- `files.py` — upload / download portfolio files
- `funds.py`, `funds_portfolio.py` — fund metadata and portfolio listing
- `portfolio.py` — per-company portfolio operations
- `peer_bench.py` — peer benchmarking
- `reports.py` — generate and retrieve reports
- `activity_ticker.py` — live cross-fund activity stream
- `shared.py` — shared response helpers

### 8.3 Data layer

- Per-fund Postgres schema for tenant isolation
- Vector store for the regulatory corpus (CMF, IFRS, APII, OCA, pact templates, UN Global Compact)
- Object storage for source documents and generated deliverables
- Audit log table append-only, every agent action recorded

---

## 9. Frontend system map

React + TypeScript + Vite single-page app with a fund-scoped routing model.

### 9.1 Pages

`LandingPage`, `LoginPage`, `OnboardingPage`, `OverviewPage`, `PortfolioListPage`, `CompanyWorkspacePage`, `HakimPage`, `RakibPage`, `TahirPage`, `KhariqPage`, `LighthousePage`, `StressTestPage`, `ComparePage`, `InboxPage`, `AuditPage`, `TrustPage`, `PricingPage`, `NotFoundPage`.

### 9.2 Component zones

- `components/AppShell.tsx` — top-level chrome
- `components/agents/` — agent-specific visualisations
- `components/brand/` — brand primitives (wordmark, arrow motif, lime canvas)
- `components/command/` — command palette and quick actions
- `components/decision/` — Decision Score visualisation
- `components/dropzone/` — document upload
- `components/inbox/` — inbox list and deliverable preview
- `components/landing/` — public marketing sections
- `components/lighthouse/` — industry observatory views
- `components/onboarding/` — guided setup
- `components/primitive/` — low-level building blocks
- `components/ui/` — styled UI primitives
- `components/workspace/` — company workspace components

### 9.3 Languages and accessibility

- Trilingual UI (FR / AR / EN) with RTL support for Arabic
- Keyboard-first navigation
- WCAG AA contrast
- All citations clickable, opening the source document at the cited paragraph

---

## 10. Who uses Wakil

- **Investment managers** — daily users. Live in Rakib for monitoring, reach for Khariq when an exit window opens.
- **Compliance officers and risk teams** — Hakim is their daily workspace.
- **Fund CFOs and finance teams** — Rakib's valuation refresh and Tahir's ESG aggregation feed their reporting cycles.
- **LPs** — indirect users. They receive Wakil-generated reports — faster, more consistent, traceable to source.
- **ATIC** — the sector-level user. The Lighthouse observatory is their dashboard for industry advocacy, statistics, and international representation.

---

## 11. Business model

- **Per-fund SaaS.** Annual subscription per fund, tiered by AUM and number of portfolio companies. Each fund gets its private workspace, all four agents, the deliverable factory.
- **ATIC strategic partnership.** ATIC subsidises or co-funds the Lighthouse layer in exchange for access to anonymised aggregate data. Fast adoption channel: funds adopt Wakil because their association recommends it.
- **International LP and DFI funding for the ESG layer.** Tahir's ESG capability directly serves international capital. Co-financing from the EIB, French DFIs, or the UN Global Compact network is realistic given the alignment.
- **Future: Maghreb expansion licensing.** Once Wakil works for Tunisia, the same product layered with local regulatory packs serves Morocco and Egypt first, then the broader Maghreb.

---

## 12. Roadmap

- **16 May 2026 — hackathon MVP.** One trigger, three tools, two deliverables. End-to-end demo on real anonymised data: pick a portfolio company, watch the agent investigate live, receive a pre-drafted advisory letter and a draft compliance brief.
- **Late May to mid-June — full scaffold.** All four agents wired against the actual document corpus. Lighthouse view with mock multi-fund data. Stress-test slider operational. Trilingual UI.
- **18 June 2026 — ATIC annual conference.** Wakil presented on stage as the winning hackathon project. Announce pilot partners.
- **Q3 2026 — first pilot.** Three ATIC member funds deploy Wakil in production, starting with Hakim (compliance is the easiest sell given the CMF deadline). Real data, real users, real feedback loop.
- **Q4 2026 — scale to ten funds.** Add LP-facing reports, expand the exit pipeline tracker, integrate first international ESG feeds.
- **2027 — Maghreb expansion.** Morocco and Egypt regulatory packs. Conversations with AMIC (Morocco) and equivalent bodies. The product becomes the regional standard.

---

## 13. Why Wakil wins

- **It speaks the industry's language, not one fund's.** Wakil is positioned as a federation-level platform from day one.
- **It hits ATIC's strategic pillars exactly.** Compliance, ESG, exit liquidity, sector statistics — every active priority gets a dedicated agent or layer.
- **It solves a real regulatory deadline.** Hakim alone is enough to justify the platform. The CMF January 2026 regulation gives every fund a budget and an urgency.
- **It has a defensible Tunisia and Maghreb moat.** No US or EU PE platform encodes FCPR, SICAR, CMF, APII, IFRS, or Shariah-compliance rules natively, in French and Arabic. A Tunisian-built solution has a structural advantage no international entrant can copy quickly.
- **It gives ATIC something to announce.** "We are piloting Wakil across N member funds" is a headline for the 18 June conference. The platform becomes the association's flagship modernisation project.

---

## 14. Anti-risks

**The agent hallucinates a clause.** Every tool returns structured JSON with citations. The audit trail surfaces the source paragraph. The investment manager signs every deliverable — the agent drafts, the human approves.

**Data privacy across funds.** Strict tenant isolation in the fund layer. The Lighthouse only consumes anonymised aggregates explicitly opted into.

**Regulatory acceptance.** Wakil is built for auditability from day one. Citations, logs, deterministic tools, signed templates. The platform is designed to pass a CMF inspection, not to dodge one.

**Adoption inertia.** Funds are conservative. The wedge is Hakim — the only agent solving a problem with a regulatory deadline. Once Hakim is in the building, the other three follow.

**Talent and maintenance.** The platform is built on a small set of well-understood components: an LLM with tool use, a Python tool layer, a template engine, a Postgres backend. Maintainable by a small Tunisian engineering team.

---

## 15. UN Sustainable Development Goals alignment

Wakil directly advances:
- **SDG 8 — Decent Work & Economic Growth.** Healthier portfolio companies, fewer distressed exits, more capital efficiently deployed into Tunisian SMEs.
- **SDG 9 — Industry, Innovation & Infrastructure.** Modernising the financial infrastructure of an entire industry with AI-native tools built for an emerging market.
- **SDG 16 — Peace, Justice & Strong Institutions.** Hakim operationalises AML / CTF / proliferation controls; the audit trail ensures regulator-grade transparency.
- **SDG 17 — Partnerships for the Goals.** Tahir aligns Tunisian funds with the UN Global Compact's ten principles, unlocking international DFI partnerships (EIB, World Bank, French DFIs).

Cross-cutting: **SDGs 5 (Gender), 10 (Reduced Inequalities), and 13 (Climate Action)** all surface inside Tahir's ESG scoring.

---

*Document version: pitch-ready brief for the ATIC Hackathon, 16 May 2026. Compiled from project source (`Wakil.md`), backend module map (`backend/app/`), and frontend application surface (`frontend/src/pages/`, `frontend/src/components/`).*
