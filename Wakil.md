# Wakil

**An AI operating system for Tunisia's capital investment industry.**

Built for ATIC's 46 member funds. Four specialist AI agents, two cross-cutting layers, one shared industry observatory. Trilingual, audit-trailed, deployable in days.

---

## 1. Vision

Tunisia's private equity industry manages hundreds of portfolio companies across 46 funds, with roughly 700 MDT deployed annually and growing. Every fund runs the same recurring workflows by hand: compliance checks, KPI monitoring, ESG reporting, deal sourcing. Each workflow is structured, document-heavy, and recurring — exactly the shape AI is best at automating.

Wakil is the platform that does the automation. One installation per fund, four specialist agents working in parallel, every output traceable back to the exact paragraph of the exact regulation or contract it came from. On top of the fund layer sits a sector-wide observatory ATIC can use to finally produce the real-time industry statistics it has been chasing manually since 2004.

The goal isn't to replace investment managers. It's to give every Tunisian fund a senior analyst that never sleeps, speaks French, Arabic, and English, and shows its work.

---

## 2. The problem we're solving

Tunisia's PE industry faces four simultaneous pressures, all of them recently intensified:

**Regulatory pressure.** In January 2026 the CMF published a new regulation strengthening anti-money-laundering, counter-terrorism-financing, and proliferation-of-arms controls. Every fund must now run rigorous KYC, identify the beneficial owner chain behind every counterparty, screen against sanctions and PEP lists, and produce suspicious-activity reports for CTAF. Most funds run this on Excel and PDFs. The compliance burden is now permanent and continuous.

**Reporting pressure.** International LPs — the World Bank, the EIB, French DFIs — increasingly refuse to commit capital to a Tunisian fund that can't demonstrate ESG performance. ATIC joined the UN Global Compact and is pushing the whole industry to embed ESG monitoring across the holding period, not just at entry. Today ESG reporting is mostly retrospective and inconsistent across funds.

**Exit pressure.** Tunisian PE has a chronic liquidity gap. Holding periods drift past target, strategic buyers are thin on the ground, the IPO route is effectively closed, and secondary sales to other FCPRs move slowly. Exit memos are assembled by hand over weeks. Funds carry positions longer than their thesis warrants because the operational machinery to crystallise value at the right moment doesn't exist.

**Operational pressure.** After investing, each fund's investment managers track 15+ portfolio companies in parallel — KPIs, board meetings, valuation refreshes, contractual deadlines, APII filings. The work is structured but scattered across Excel, email, drives, and physical files. One file in distress can consume half of an investment manager's bandwidth and pull focus from healthy files.

ATIC has been trying for 22 years to fulfil one of its founding missions: collect data on the profession and produce reference statistics on the sector's economic weight. It still produces these manually, with significant lag. The industry has never had a real-time view of itself.

---

## 3. Product overview

Wakil is a single platform with three layers stacked on top of each other:

**The agent layer.** Four specialist AI agents — Hakim, Rakib, Tahir, Khariq — each owning one of the four pressures above, and together covering the full post-investment lifecycle from monitoring through exit. Each agent has its own toolset: parsers for regulatory PDFs, readers for KPI exports, ESG scorers, exit-readiness models, generators for finished deliverables. Agents share the same portfolio company and contribute four pillars of one Decision Score.

**The fund layer.** Each ATIC member fund gets a private workspace where it sees its own portfolio companies, its own contracts, its own KPIs. Data never crosses fund boundaries unless explicitly authorised.

**The industry layer — the Lighthouse.** ATIC sees an anonymised, aggregated view across all participating funds: total invested by sector, average ticket size, distress rate, ESG distribution, exit cadence. The sector statistics ATIC has been producing by hand are now generated automatically as a side effect of the agents doing their daily work, with no extra data collection.

The whole platform speaks French, Arabic, and English natively. Every recommendation carries an audit trail back to the source document. Every deliverable lands in the user's inbox as a finished `.docx` ready to print, sign, and send.

---

## 4. Architecture

Wakil is a multi-agent system, not a chatbot. The distinction matters: each agent plans its own workflow, calls tools, observes results, decides the next step, and produces side effects in the real world.

**Triggers.** An agent runs when something changes: a KPI export lands, a contractual deadline approaches, the CMF publishes new guidance, a portfolio company files updated accounts, an investment manager asks a direct question. Triggers fire on a schedule (nightly batch), on events (a file uploaded), or on demand (a human pings the agent).

**Reasoning loop.** Each agent runs the standard observe-plan-act-observe loop powered by a frontier LLM with tool use. The agent decides which tool to call based on the current state, calls it, reads the result, and either acts (produces a deliverable) or calls another tool. The loop terminates when the task is complete or escalates to a human.

**Tool layer.** Tools are deterministic Python functions returning structured JSON. Examples: `read_kpis(company_id)`, `extract_clauses_from_oca(contract_path)`, `screen_pep(name, dob)`, `score_esg(company_id)`, `score_exit_readiness(company_id)`, `compute_exit_waterfall(company_id, target_price)`, `apply_valuation_policy(company_id)`. Tools are the only way the agent touches the world — there's no free-form code execution.

**Knowledge layer.** The actual Tunisian regulatory and contractual corpus — CMF circulars, IFRS standards, valuation policies, shareholder pact templates, OCA conventions, APII forms — is injected into the agent's context or retrieved on demand. Citations resolve to specific paragraphs.

**Output layer.** Finished `.docx`, `.pdf`, and `.xlsx` files are generated from versioned templates, populated by the agents, passed through compliance and ESG gates, and dropped in the user's inbox. The factory is template-driven, not freeform — every output looks like the funds' existing documents, only faster.

**Audit trail.** Every tool call, every intermediate finding, every citation is logged and shown alongside the deliverable. A regulator could audit any Wakil output and trace it back to the exact source.

---

## 5. The four agents

### 5.1 Hakim — the Compliance Agent

**The pressure.** The January 2026 CMF regulation is the single most urgent compliance shift in two decades. Every fund must operationalise it, every counterparty must be screened, every suspicious transaction must be reported. Funds that fail face supervision, sanctions, and reputational damage with international LPs.

**What Hakim does.** Ingests company documents — registration certificates, shareholder registers, board resolutions, beneficial-owner declarations. Builds a graph of who ultimately owns whom, walking through layered holding companies. Screens every identified person and entity against international sanctions lists, PEP databases, and adverse media feeds. Maintains a continuous risk score per counterparty. When a transaction crosses a threshold or a screening hit comes back positive, pre-drafts the suspicious-activity report for CTAF in the regulator's required format.

**Inputs.** Company registration documents, shareholder pacts, board minutes, transaction logs, the CMF circular itself.

**Outputs.** Beneficial-owner graphs, KYC files, PEP and sanctions screening reports, draft CTAF declarations, ongoing risk scores.

**Why it leads the product.** Of the four agents, Hakim is the only one with a regulatory deadline already in force. Every ATIC member needs the capability now. A working Hakim closes the conversation with a fund's compliance officer in one demo.

---

### 5.2 Rakib — the Monitoring Agent

**The pressure.** Each investment manager carries 15+ portfolio companies in parallel. Each company has its own KPIs, its own business plan, its own contractual deadlines, its own APII clock. Manual tracking through quarterly Excel refreshes catches problems months too late.

**What Rakib does.** Pulls KPI data from accounting exports (trial balance, FEC) and operational reports. Normalises across charts of accounts. Compares each company against its own business plan and against sector peers. Computes a composite distress score weighing cash trajectory, working capital, margin compression, and deadline risk. When a score crosses a threshold or a covenant approaches breach, generates an alert, drafts an advisory letter to the company's management, and suggests escalation steps to the investment committee.

**Inputs.** Accounting exports, operational reports, business plans, peer financials, contractual clauses (from Hakim's parsed corpus), APII declarations.

**Outputs.** Per-company KPI cards, distress scores, ranked watch-lists, pre-drafted advisory letters, escalation memos, refreshed factsheets, valuation memos for the committee.

**Why it matters.** This is where the biggest time savings sit. Recurring deliverables — semi-annual factsheets, quarterly LP updates, year-end valuation memos — are produced automatically from data Rakib has already aggregated. The investment manager moves from data plumbing to actual strategy.

---

### 5.3 Tahir — the ESG and Impact Agent

**The pressure.** International LPs and DFIs increasingly gate capital commitments on demonstrable ESG performance across the holding period. ATIC's UN Global Compact membership commits the industry to the ten principles. Funds that can't report cleanly will lose access to international capital.

**What Tahir does.** Builds an ESG profile for every portfolio company across the ten UN Global Compact principles: human rights, labour standards, environmental responsibility, anti-corruption. Pulls signals from company self-reports, public data, news monitoring, and operational metrics. Computes sub-pillar and aggregate scores. Tracks drift over time and alerts when ratios approach exclusion thresholds. Auto-generates ESG sections of LP reports and DFI applications, with citations to underlying evidence.

**Inputs.** Company activity descriptions, revenue mix, labour records, environmental compliance filings, public reporting, news feeds.

**Outputs.** ESG scorecards per company, drift alerts, ESG trajectory charts per fund, pre-drafted impact narratives, DFI-ready ESG sections for fundraising decks.

**Strategic value.** Tahir gives a fund the data foundation to credibly engage international LPs. It also gives ATIC sector-wide ESG aggregates — fuel for the association's UN Global Compact reporting and for international positioning.

---

### 5.4 Khariq — the Exit Agent

**The pressure.** Tunisian PE has a chronic liquidity gap. Strategic buyers are scarce, the IPO route is effectively closed, secondary sales to other FCPRs move slowly. Most funds hold positions past their thesis because no one inside the fund has the bandwidth to assemble exit memos and run acquirer outreach in parallel with the daily monitoring workload. Carry is left on the table, IRRs decay, LP confidence erodes.

**What Khariq does.** Scores every portfolio company for exit-readiness using a composite of holding-period clock, profitability trajectory, scale, and analyst rating. Matches each exit-ready company against a curated acquirer book — strategic corporates, regional PE, secondary FCPRs, family offices — filtered by sector, geography, and ticket range. Computes the indicative European waterfall on a target exit price: return of capital, preferred return, GP catch-up, LP carry, with MOIC and approximate IRR surfaced. Pre-drafts the exit teaser the IC will sign and circulate.

**Inputs.** Portfolio financials, holding-period clock, fund's valuation policy and Rapport d'activité, acquirer book, pacte d'actionnaires (exit clauses), IFRS 13 fair-value methodology.

**Outputs.** Exit-readiness scores per company with verdicts (EXIT-READY / PREPARE-FOR-EXIT / HOLD / NOT-READY), ranked acquirer shortlists, waterfall projections with MOIC and IRR, pre-drafted exit teasers, IC notes.

**Why now.** Khariq closes the post-investment loop. Rakib monitors, Hakim re-verifies, Tahir re-rates, and Khariq decides when and to whom. Every fund has a "should we exit this year?" conversation every quarter — Khariq is the operational layer for it. Exit memos are the highest-value `.docx` you can hand a GP.

---

## 6. The cross-cutting layers

### 6.1 The Lighthouse — industry observatory

A live map of every portfolio company across every participating fund. Each fund sees only its own companies in detail. ATIC sees the anonymised aggregate: total invested by sector and stage, average ticket size, distress rate distribution, ESG score distribution, exit cadence, geographic concentration, regulatory exposure.

This is the deliverable ATIC has been pursuing manually since 2004. With Wakil deployed across N funds, the statistics produce themselves as a side effect of the agents doing their daily work. No questionnaires, no email surveys, no consultant reports. Live data, refreshed daily.

For ATIC, this is the platform's strategic gift: a sector observatory it can publish, present at international peer associations (France Invest, AVCA), and use to lobby the CMF on regulatory evolution.

### 6.2 The Stress Test slider

A macro shock simulator. Drag a slider for exchange-rate devaluation, interest-rate spike, energy-price shock, or sector-specific growth collapse. Every portfolio company's distress score and every fund's NAV recompute in real time. Companies that flip to red light up. Contagion clusters — companies sharing the same promoter, sector, supplier, or input — are visualised so investment managers see where systemic exposure sits.

For a fund manager this is a board-meeting tool. For ATIC it's a sector-resilience monitor.

### 6.3 The Audit Trail

Every agent decision is shown step by step, with citations resolving to specific paragraphs in source documents: the CMF regulation, the OCA contract, the shareholder pact, the APII declaration, the IFRS standard, the UN Global Compact principle. Nothing is a black box. A regulator, a CAC, or an internal compliance officer can audit any Wakil output and trace it back to source.

This isn't optional. It's the only way an AI platform earns the right to operate inside a regulated industry.

### 6.4 The Deliverable Factory

At the end of every agent's reasoning chain, finished documents land in the user's inbox as `.docx` files: compliance briefs, monitoring alerts, advisory letters, valuation memos, ESG reports, exit teasers, LP updates. Templates match the funds' existing document conventions. Outputs pass through compliance and ESG gates before they leave the system. The investment manager reviews, edits if needed, signs.

The half-day workflow becomes a coffee break. That's the line that sells the product.

---

## 7. Who uses Wakil

**Investment managers** — the day-to-day users. They live in Rakib for monitoring and reach for Khariq when an exit window opens.

**Compliance officers and risk teams** — Hakim is their daily workspace.

**Fund CFOs and finance teams** — Rakib's valuation refresh and Tahir's ESG aggregation feed their reporting cycles.

**LPs** — indirect users. They receive Wakil-generated reports faster, more consistent, and traceable to source data.

**ATIC** — the sector-level user. The Lighthouse observatory is their dashboard for industry advocacy, statistics, and international representation.

---

## 8. Business model

**Per-fund SaaS.** Annual subscription per fund, tiered by AUM and number of portfolio companies. Each fund gets its private workspace, all four agents, the deliverable factory.

**ATIC strategic partnership.** ATIC subsidises or co-funds the Lighthouse layer in exchange for access to anonymised aggregate data. This is the route to fast adoption — funds adopt Wakil because their association recommends it.

**International LP and DFI funding for the ESG layer.** Tahir's ESG capability directly serves international capital. Co-financing from the EIB, French DFIs, or the UN Global Compact network is realistic given the alignment.

**Future: Maghreb expansion licensing.** Once Wakil works for Tunisia, the same product layered with local regulatory packs serves Morocco and Egypt first, then the broader Maghreb. The platform plays the same role in every Maghreb PE association.

---

## 9. Roadmap

**16 May 2026 — hackathon MVP.** One trigger, three tools, two deliverables. End-to-end demo on real anonymised data: pick a portfolio company, watch the agent investigate live, receive a pre-drafted advisory letter and a draft compliance brief.

**Late May to mid-June — full scaffold.** All four agents wired against the actual document corpus. Lighthouse view with mock multi-fund data. Stress test slider operational. Trilingual UI.

**18 June 2026 — ATIC annual conference.** Wakil presented on stage as the winning hackathon project. Announce pilot partners.

**Q3 2026 — first pilot.** Three ATIC member funds deploy Wakil in production, starting with Hakim (compliance is the easiest sell given the CMF deadline). Real data, real users, real feedback loop.

**Q4 2026 — scale to ten funds.** Add LP-facing reports, expand the exit pipeline tracker, integrate first international ESG feeds.

**2027 — Maghreb expansion.** Morocco and Egypt regulatory packs. Conversations with AMIC (Morocco) and EVCA-style bodies. The product becomes the regional standard.

---

## 10. Why this wins

**It speaks the industry's language, not one fund's.** The 16 May jury and the 18 June ATIC stage both care about the whole sector. Wakil is positioned as a federation-level platform from day one.

**It hits ATIC's strategic pillars exactly.** Compliance, ESG, exit liquidity, sector statistics — every active priority gets a dedicated agent or layer. The pitch maps one-to-one onto the association's published agenda.

**It solves a real regulatory deadline.** Hakim alone is enough to justify the platform. The CMF January 2026 regulation gives every fund a budget and an urgency.

**It has a defensible Tunisia and Maghreb moat.** No US or EU PE platform encodes FCPR, SICAR, CMF, APII, IFRS, or Shariah-compliance rules natively, in French and Arabic. A Tunisian-built solution has a structural advantage no international entrant can copy quickly.

**It gives ATIC something to announce.** "We're piloting Wakil across N member funds" is a headline for the 18 June conference. The platform becomes the association's flagship modernisation project.

---

## 11. Anti-risks

What could break, and how we handle it.

**The agent hallucinates a clause.** Every tool returns structured JSON with citations. The audit trail surfaces the source paragraph. The investment manager signs every deliverable — the agent drafts, the human approves.

**Data privacy across funds.** Strict tenant isolation in the fund layer. The Lighthouse only consumes anonymised aggregates explicitly opted into.

**Regulatory acceptance.** Wakil is built for auditability from day one. Citations, logs, deterministic tools, signed templates. The platform is designed to pass a CMF inspection, not to dodge one.

**Adoption inertia.** Funds are conservative. The wedge is Hakim — the only agent solving a problem with a regulatory deadline. Once Hakim is in the building, the other three follow.

**Talent and maintenance.** The platform is built on a small set of well-understood components: an LLM with tool use, a Python tool layer, a template engine, a Postgres backend. Maintainable by a small Tunisian engineering team.
