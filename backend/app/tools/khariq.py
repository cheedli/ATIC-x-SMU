"""
Khariq's tool set — Exit Agent.

Khariq closes the post-investment lifecycle. For every portfolio company in
the fund, it scores exit-readiness, surfaces plausible acquirers, computes
the indicative waterfall the GP would distribute to LPs, and produces an
exit teaser the IC can sign and circulate.

Tools:
  score_exit_readiness          - composite [0,1] score per portfolio company
  search_potential_acquirers    - filter the acquirer book by sector / type / geography
  compute_exit_waterfall        - hurdle + carry waterfall on a target exit price
  retrieve_exit_policy          - RAG over the fund's exit / valuation policy
  draft_exit_teaser             - produces the .docx teaser for the IC
"""
from __future__ import annotations
from datetime import datetime
from typing import Any

from docx import Document
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH

from ..config import OUTPUTS_DIR
from ..rag.store import query
from ..rag.structured import get_company_financials


# ── Synthetic but realistic acquirer book ────────────────────────────────────
# In production this would be sourced from M&A trackers, strategic-buyer
# databases, and the fund's own LP / co-investor network. For the demo we
# ship a hand-curated set that spans the three buyer archetypes a Tunisian
# FCPR meets in practice: strategic corporate, regional PE, secondary FCPR.

ACQUIRER_BOOK = [
    {
        "id": "ACQ-2026-001",
        "name": "Maghreb Industrial Holding",
        "type": "Strategic",
        "geography": "Tunisia / Algeria",
        "sectors": ["Industrial", "Manufacturing", "Agro-industriel"],
        "ticket_range_meur": [5, 25],
        "rationale": "Active consolidator in North African industrial mid-market, two add-ons closed in 2025.",
    },
    {
        "id": "ACQ-2026-002",
        "name": "AfricInvest Growth Fund IV",
        "type": "Financial — Regional PE",
        "geography": "Pan-African",
        "sectors": ["Health", "Consumer", "Services", "Industrial"],
        "ticket_range_meur": [3, 15],
        "rationale": "Secondary buyer of Tunisian growth assets, established LP relationship with ATIC funds.",
    },
    {
        "id": "ACQ-2026-003",
        "name": "Mediterranean Strategic Partners",
        "type": "Strategic",
        "geography": "France / Italy / Tunisia",
        "sectors": ["Agro-industriel", "Consumer", "Services"],
        "ticket_range_meur": [4, 20],
        "rationale": "Euro-Med buyer with mandate to take Tunisian assets EU-side.",
    },
    {
        "id": "ACQ-2026-004",
        "name": "STB Manager — Secondary FCPR",
        "type": "Financial — Secondary FCPR",
        "geography": "Tunisia",
        "sectors": ["All sectors"],
        "ticket_range_meur": [1, 8],
        "rationale": "Domestic secondary buyer for tail-end FCPR positions, active in liquidity-provision deals.",
    },
    {
        "id": "ACQ-2026-005",
        "name": "Gulf MENA Capital Partners",
        "type": "Financial — Sovereign-linked",
        "geography": "GCC + MENA",
        "sectors": ["Health", "Industrial", "Cleantech"],
        "ticket_range_meur": [8, 40],
        "rationale": "Sovereign-anchored MENA fund, mandate to deploy in Tunisia via FIS / SICAR routes.",
    },
    {
        "id": "ACQ-2026-006",
        "name": "Local Industrial Promoter Group",
        "type": "Strategic — Family Office",
        "geography": "Tunisia",
        "sectors": ["Industrial", "Manufacturing", "Construction"],
        "ticket_range_meur": [1, 6],
        "rationale": "Tunisian family-office archetype for promoter-led buybacks and management buyouts.",
    },
]


# ── 1 · Exit-readiness score ─────────────────────────────────────────────────
# Heuristic composite [0, 1]. Higher = more ready to exit.
# Combines: holding-period clock, profitability trajectory, analyst rating,
# absolute scale (revenue), and recent revenue growth.

ACTIVITY_WEIGHT = {
    "Rassurante": 0.85,
    "Encourageante": 0.70,
    "Préoccupante": 0.40,
    "Inquiétante": 0.20,
    "Alarmante": 0.10,
    "Non évaluée": 0.40,
}


def _pct_change(series: dict[int, float]) -> float | None:
    years = sorted(series.keys())
    if len(years) < 2:
        return None
    last, prev = series[years[-1]], series[years[-2]]
    if prev == 0:
        return None
    return (last - prev) / abs(prev)


def _years_held(date_mep: str | None) -> float | None:
    if not date_mep:
        return None
    try:
        d = datetime.fromisoformat(date_mep.split("T")[0])
    except Exception:
        return None
    return (datetime.now() - d).days / 365.25


def score_exit_readiness(company_name: str) -> dict[str, Any]:
    """
    Composite exit-readiness score [0, 1]. Higher = more ready.
    Components: holding-period maturity, EBITDA trajectory, net-income
    profitability, analyst rating, revenue scale.
    """
    fin = get_company_financials(company_name)
    if "error" in fin:
        return fin

    activity = fin.get("activity_status", "Non évaluée")
    rating_signal = ACTIVITY_WEIGHT.get(activity, 0.40)

    held = _years_held((fin.get("raw") or {}).get("DATE MEP"))
    if held is None:
        holding_signal = 0.50
    elif held < 2:
        holding_signal = 0.10
    elif held < 4:
        holding_signal = 0.40
    elif held < 6:
        holding_signal = 0.85
    elif held < 8:
        holding_signal = 0.95
    else:
        holding_signal = 0.80  # very long holds drag — quality risk

    ebitda_delta = _pct_change(fin["metrics"]["ebitda"]) or 0
    ebitda_signal = max(0.0, min(1.0, 0.5 + ebitda_delta))

    rn = fin["metrics"]["net_income"]
    last_rn = rn[max(rn.keys())] if rn else 0
    profitability_signal = 0.80 if last_rn > 0 else 0.25

    rev = fin["metrics"]["revenue"]
    last_rev = rev[max(rev.keys())] if rev else 0
    if last_rev >= 30000:
        scale_signal = 0.85
    elif last_rev >= 10000:
        scale_signal = 0.65
    elif last_rev >= 3000:
        scale_signal = 0.45
    else:
        scale_signal = 0.25

    score = (
        holding_signal * 0.30
        + ebitda_signal * 0.20
        + profitability_signal * 0.20
        + rating_signal * 0.20
        + scale_signal * 0.10
    )
    score = round(min(1.0, max(0.0, score)), 3)

    if score >= 0.75:
        verdict = "EXIT-READY"
    elif score >= 0.55:
        verdict = "PREPARE-FOR-EXIT"
    elif score >= 0.35:
        verdict = "HOLD"
    else:
        verdict = "NOT-READY"

    return {
        "company": fin["name"],
        "exit_readiness": score,
        "verdict": verdict,
        "components": {
            "years_held": round(held, 1) if held is not None else None,
            "holding_signal": round(holding_signal, 2),
            "analyst_rating": activity,
            "rating_signal": round(rating_signal, 2),
            "ebitda_delta_pct": round(ebitda_delta * 100, 1) if ebitda_delta else None,
            "ebitda_signal": round(ebitda_signal, 2),
            "last_net_income": last_rn,
            "profitability_signal": round(profitability_signal, 2),
            "last_revenue": last_rev,
            "scale_signal": round(scale_signal, 2),
        },
    }


# ── 2 · Acquirer search ──────────────────────────────────────────────────────

def search_potential_acquirers(
    sector: str | None = None,
    buyer_type: str | None = None,
    geography: str | None = None,
    min_ticket_meur: float | None = None,
    max_ticket_meur: float | None = None,
) -> dict[str, Any]:
    """Filter the acquirer book by sector / type / geography / ticket range."""
    results = ACQUIRER_BOOK
    if sector:
        s = sector.lower()
        results = [
            a for a in results
            if any(s in sec.lower() for sec in a["sectors"]) or "all sectors" in [x.lower() for x in a["sectors"]]
        ]
    if buyer_type:
        results = [a for a in results if buyer_type.lower() in a["type"].lower()]
    if geography:
        results = [a for a in results if geography.lower() in a["geography"].lower()]
    if min_ticket_meur is not None:
        results = [a for a in results if a["ticket_range_meur"][1] >= min_ticket_meur]
    if max_ticket_meur is not None:
        results = [a for a in results if a["ticket_range_meur"][0] <= max_ticket_meur]
    return {"matches": results, "total": len(results)}


# ── 3 · Exit waterfall ───────────────────────────────────────────────────────

def compute_exit_waterfall(
    company_name: str,
    exit_price_meur: float,
    fund_stake_pct: float = 0.40,
    invested_meur: float | None = None,
    preferred_return_pct: float = 0.08,
    carry_pct: float = 0.20,
) -> dict[str, Any]:
    """
    Indicative waterfall on a hypothetical exit price (EUR millions).

    Simplified European waterfall:
      1. Return of invested capital to LPs
      2. Preferred return at `preferred_return_pct` (compounded over holding period)
      3. GP catch-up (capped at the carry rate)
      4. Carry split: 80% LPs / 20% GP (configurable)

    Numbers are indicative — the IC will run the audited version against the
    Politique Valorisation.
    """
    fin = get_company_financials(company_name)
    if "error" in fin:
        return fin

    raw = fin.get("raw") or {}

    if invested_meur is None:
        # Equity is in TND minor units in the source xlsx — convert roughly to EUR M.
        # 1 TND ≈ 0.29 EUR; the demo data uses the value as-is per million.
        equity_local = raw.get("Equity") or raw.get("TOTAL") or 0
        invested_meur = round((equity_local or 0) / 1_000_000 * 0.29, 2)

    proceeds_to_fund = exit_price_meur * fund_stake_pct

    held = _years_held(raw.get("DATE MEP")) or 4.0
    pref_threshold = invested_meur * ((1 + preferred_return_pct) ** held)

    remaining = proceeds_to_fund
    return_of_capital = min(remaining, invested_meur)
    remaining -= return_of_capital

    pref_paid = min(remaining, max(0, pref_threshold - invested_meur))
    remaining -= pref_paid

    catch_up_target = (pref_paid * carry_pct) / (1 - carry_pct) if carry_pct < 1 else 0
    catch_up = min(remaining, catch_up_target)
    remaining -= catch_up

    lp_carry = remaining * (1 - carry_pct)
    gp_carry = remaining * carry_pct

    moic = (proceeds_to_fund / invested_meur) if invested_meur > 0 else None
    irr_approx = ((proceeds_to_fund / invested_meur) ** (1 / held) - 1) if invested_meur > 0 and held > 0 else None

    return {
        "company": fin["name"],
        "exit_price_meur": exit_price_meur,
        "fund_stake_pct": fund_stake_pct,
        "proceeds_to_fund_meur": round(proceeds_to_fund, 2),
        "invested_meur": round(invested_meur, 2),
        "years_held": round(held, 1),
        "moic": round(moic, 2) if moic is not None else None,
        "irr_approx_pct": round(irr_approx * 100, 1) if irr_approx is not None else None,
        "waterfall": {
            "return_of_capital": round(return_of_capital, 2),
            "preferred_return_paid": round(pref_paid, 2),
            "gp_catch_up": round(catch_up + gp_carry, 2),
            "lp_carry": round(lp_carry, 2),
            "lp_total": round(return_of_capital + pref_paid + lp_carry, 2),
            "gp_total": round(catch_up + gp_carry, 2),
        },
        "assumptions": {
            "preferred_return_pct": preferred_return_pct,
            "carry_pct": carry_pct,
            "structure": "European waterfall — fund-level",
        },
    }


# ── 4 · Exit policy RAG ──────────────────────────────────────────────────────

def retrieve_exit_policy(topic: str, k: int = 3) -> dict[str, Any]:
    """RAG over the fund's exit / valuation policy and Rapport d'activité."""
    hits = query("fund_reports", topic, k=k)
    return {
        "topic": topic,
        "matches": [
            {
                "source": h.get("source"),
                "relevance": round(1 - (h.get("distance") or 0), 3),
                "excerpt": h.get("text", "")[:500],
            }
            for h in hits if "error" not in h
        ],
    }


# ── 5 · Exit teaser generator ────────────────────────────────────────────────

def draft_exit_teaser(
    company_name: str,
    investment_thesis: str,
    exit_rationale: str,
    target_price_meur: float,
    target_acquirers: list[str],
    strengths: list[str],
    risks: list[str],
    next_steps: list[str],
    citations: list[str],
) -> dict[str, Any]:
    """Generate the .docx exit teaser for the investment committee."""
    fin = get_company_financials(company_name)
    if "error" in fin:
        return fin

    raw = fin.get("raw") or {}

    doc = Document()

    h = doc.add_paragraph()
    h.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = h.add_run("ZITOUNA CAPITAL")
    run.bold = True
    run.font.size = Pt(14)
    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    sub_run = sub.add_run(f"Tunis · {datetime.now().strftime('%d %B %Y')}")
    sub_run.font.size = Pt(9)
    sub_run.font.color.rgb = RGBColor(0x5C, 0x5A, 0x4A)

    doc.add_paragraph()
    title = doc.add_paragraph()
    title_run = title.add_run("NOTE DE SORTIE — COMITÉ D'INVESTISSEMENT")
    title_run.bold = True
    title_run.font.size = Pt(13)

    p = doc.add_paragraph()
    p.add_run("Société : ").bold = True
    p.add_run(fin["name"])

    p = doc.add_paragraph()
    p.add_run("Promoteur : ").bold = True
    p.add_run(str(raw.get("Promoteur") or "Non renseigné"))

    p = doc.add_paragraph()
    p.add_run("Date de mise en place : ").bold = True
    mep = raw.get("DATE MEP")
    p.add_run(mep.split("T")[0] if isinstance(mep, str) else "Non renseignée")

    p = doc.add_paragraph()
    p.add_run("Durée de détention : ").bold = True
    p.add_run(str(raw.get("Durée D'investis.") or "Non renseignée"))

    p = doc.add_paragraph()
    p.add_run("Prix de cession cible : ").bold = True
    p.add_run(f"EUR {target_price_meur:.2f}M")

    p = doc.add_paragraph()
    p.add_run("Cadre réglementaire : ").bold = True
    p.add_run("Politique de valorisation FCPR ALPHA · IFRS 13")

    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("THÈSE D'INVESTISSEMENT").bold = True
    doc.add_paragraph(investment_thesis)

    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("RATIONALE DE SORTIE").bold = True
    doc.add_paragraph(exit_rationale)

    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("ACQUÉREURS POTENTIELS").bold = True
    for acq in target_acquirers:
        doc.add_paragraph(acq, style="List Bullet")

    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("POINTS FORTS").bold = True
    for s in strengths:
        doc.add_paragraph(s, style="List Bullet")

    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("RISQUES IDENTIFIÉS").bold = True
    for r in risks:
        doc.add_paragraph(r, style="List Bullet")

    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("PROCHAINES ÉTAPES").bold = True
    for n in next_steps:
        doc.add_paragraph(n, style="List Number")

    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("Sources et citations").bold = True
    for c in citations:
        cp = doc.add_paragraph()
        cit_run = cp.add_run(f"↳ {c}")
        cit_run.font.size = Pt(9)
        cit_run.font.color.rgb = RGBColor(0xB8, 0x89, 0x3B)

    doc.add_paragraph()
    doc.add_paragraph()
    sig = doc.add_paragraph()
    sig.add_run("_" * 30 + "      " + "_" * 30).font.size = Pt(9)
    sig2 = doc.add_paragraph()
    sig2.add_run("Comité d'Investissement      Directeur Général").font.size = Pt(9)

    doc.add_paragraph()
    foot = doc.add_paragraph()
    foot_run = foot.add_run(
        f"Document généré par Wakil · agent Khariq · {datetime.now().isoformat(timespec='seconds')} · "
        f"note de sortie."
    )
    foot_run.font.size = Pt(8)
    foot_run.font.color.rgb = RGBColor(0x5C, 0x5A, 0x4A)
    foot_run.italic = True

    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    safe = "".join(c if c.isalnum() else "_" for c in fin["name"])[:40]
    filename = f"exit_teaser_{safe}_{stamp}.docx"
    out_path = OUTPUTS_DIR / filename
    doc.save(out_path)

    return {
        "ok": True,
        "filename": filename,
        "path": str(out_path),
        "url": f"/api/files/{filename}",
        "size_bytes": out_path.stat().st_size,
        "company": fin["name"],
        "target_price_meur": target_price_meur,
    }


def emit_dashboard(
    company_name: str,
    headline: str,
    verdict: str,
    target_price_meur: float,
    findings_ranked: list[dict[str, Any]],
    recommendations: list[dict[str, Any]],
    acquirer_filter: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """
    Final structured payload the frontend renders as the Khariq exit dashboard.

    The agent supplies the qualitative fields (headline, verdict band,
    target price, severity-ranked findings, urgency-grouped recommendations).
    The handler hydrates the deterministic data: exit-readiness score and
    components, indicative European waterfall, MOIC/IRR, the curated
    acquirer shortlist (optionally filtered to a sector/type), and the
    holding-period context.
    """
    fin = get_company_financials(company_name)
    if "error" in fin:
        return fin

    raw = fin.get("raw") or {}

    readiness = score_exit_readiness(company_name)
    if "error" in readiness:
        return readiness

    waterfall = compute_exit_waterfall(company_name, target_price_meur)
    if "error" in waterfall:
        return waterfall

    # Build the waterfall bar series the frontend renders
    w = waterfall.get("waterfall") or {}
    waterfall_bars = [
        {
            "key": "return_of_capital",
            "label": "Capital restitué",
            "value_meur": float(w.get("return_of_capital") or 0),
            "tone": "muted",
        },
        {
            "key": "preferred_return",
            "label": f"Hurdle (préf. {int((waterfall.get('assumptions') or {}).get('preferred_return_pct', 0.08) * 100)}%)",
            "value_meur": float(w.get("preferred_return_paid") or 0),
            "tone": "foreground",
        },
        {
            "key": "gp_catch_up",
            "label": "Catch-up GP",
            "value_meur": float(w.get("gp_catch_up") or 0),
            "tone": "warning",
        },
        {
            "key": "lp_carry",
            "label": f"Carry LP ({int((1 - (waterfall.get('assumptions') or {}).get('carry_pct', 0.20)) * 100)}%)",
            "value_meur": float(w.get("lp_carry") or 0),
            "tone": "accent",
        },
    ]

    # Acquirer shortlist — apply the agent's optional filter (so the dashboard
    # reflects the same acquirers the agent searched on)
    af = acquirer_filter or {}
    acq_payload = search_potential_acquirers(
        sector=af.get("sector"),
        buyer_type=af.get("buyer_type"),
        geography=af.get("geography"),
        min_ticket_meur=af.get("min_ticket_meur"),
        max_ticket_meur=af.get("max_ticket_meur"),
    )
    acquirers = (acq_payload or {}).get("matches") or []

    # Components → bar payload for the dashboard
    comp = readiness.get("components") or {}
    component_bars = [
        {
            "key": "holding",
            "label": "Durée de détention",
            "weight": float(comp.get("holding_signal") or 0),
            "value": (f"{comp.get('years_held'):.1f} ans"
                      if isinstance(comp.get("years_held"), (int, float))
                      else None),
        },
        {
            "key": "ebitda",
            "label": "Trajectoire EBITDA",
            "weight": float(comp.get("ebitda_signal") or 0),
            "value_pct": comp.get("ebitda_delta_pct"),
        },
        {
            "key": "profitability",
            "label": "Profitabilité",
            "weight": float(comp.get("profitability_signal") or 0),
            "value": ("résultat net positif"
                      if isinstance(comp.get("last_net_income"), (int, float))
                      and comp["last_net_income"] >= 0
                      else "résultat net négatif"
                      if isinstance(comp.get("last_net_income"), (int, float))
                      else None),
        },
        {
            "key": "rating",
            "label": "Notation analyste",
            "weight": float(comp.get("rating_signal") or 0),
            "value": comp.get("analyst_rating"),
        },
        {
            "key": "scale",
            "label": "Échelle de revenu",
            "weight": float(comp.get("scale_signal") or 0),
            "value": (f"{comp.get('last_revenue'):,.0f} KTND"
                      if isinstance(comp.get("last_revenue"), (int, float))
                      else None),
        },
    ]

    return {
        "ok": True,
        "company": fin.get("name", company_name),
        "headline": headline,
        "verdict": verdict,
        "readiness_score": readiness.get("exit_readiness"),
        "readiness_verdict": readiness.get("verdict"),
        "components": component_bars,
        "target_price_meur": float(target_price_meur),
        "moic": waterfall.get("moic"),
        "irr_approx_pct": waterfall.get("irr_approx_pct"),
        "years_held": waterfall.get("years_held"),
        "invested_meur": waterfall.get("invested_meur"),
        "proceeds_to_fund_meur": waterfall.get("proceeds_to_fund_meur"),
        "fund_stake_pct": waterfall.get("fund_stake_pct"),
        "waterfall": waterfall_bars,
        "waterfall_totals": {
            "lp_total": float(w.get("lp_total") or 0),
            "gp_total": float(w.get("gp_total") or 0),
        },
        "assumptions": waterfall.get("assumptions"),
        "acquirers": [
            {
                "id": a.get("id"),
                "name": a.get("name"),
                "type": a.get("type"),
                "geography": a.get("geography"),
                "ticket_range_meur": a.get("ticket_range_meur"),
                "rationale": a.get("rationale"),
            }
            for a in acquirers
        ],
        "context": {
            "promoter": raw.get("Promoteur"),
            "fund": raw.get("Fonds Récap"),
            "cadre": raw.get("Cadre Récap"),
            "date_mep": (raw.get("DATE MEP").split("T")[0]
                          if isinstance(raw.get("DATE MEP"), str)
                          else None),
            "duree_investissement": raw.get("Durée D'investis."),
        },
        "findings": findings_ranked,
        "recommendations": recommendations,
    }


TOOLS = [
    {
        "name": "score_exit_readiness",
        "description": (
            "Compute the composite exit-readiness score for a portfolio company "
            "(holding period, profitability trajectory, analyst rating, scale). "
            "Returns a verdict: EXIT-READY, PREPARE-FOR-EXIT, HOLD, NOT-READY."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"company_name": {"type": "string"}},
            "required": ["company_name"],
        },
    },
    {
        "name": "search_potential_acquirers",
        "description": (
            "Search the acquirer book by sector, buyer type "
            "(Strategic / Financial / Secondary FCPR / Family Office), geography, "
            "and ticket range. Returns matching acquirers with rationale."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "sector": {"type": "string"},
                "buyer_type": {"type": "string"},
                "geography": {"type": "string"},
                "min_ticket_meur": {"type": "number"},
                "max_ticket_meur": {"type": "number"},
            },
            "required": [],
        },
    },
    {
        "name": "compute_exit_waterfall",
        "description": (
            "Compute the indicative European waterfall on a hypothetical exit "
            "price (EUR millions). Returns MOIC, approximate IRR, LP / GP splits, "
            "preferred return paid, and catch-up. Numbers are indicative."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "company_name": {"type": "string"},
                "exit_price_meur": {"type": "number"},
                "fund_stake_pct": {"type": "number"},
                "invested_meur": {"type": "number"},
                "preferred_return_pct": {"type": "number"},
                "carry_pct": {"type": "number"},
            },
            "required": ["company_name", "exit_price_meur"],
        },
    },
    {
        "name": "retrieve_exit_policy",
        "description": (
            "RAG over the fund's exit / valuation policy and Rapport d'activité "
            "for context on exit criteria, holding-period rules, valuation methodology."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "topic": {"type": "string"},
                "k": {"type": "integer", "default": 3},
            },
            "required": ["topic"],
        },
    },
    {
        "name": "draft_exit_teaser",
        "description": (
            "Generate the .docx exit teaser for the investment committee. Call "
            "after scoring exit-readiness, identifying acquirers, and running "
            "the waterfall. All sections must be in French."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "company_name": {"type": "string"},
                "investment_thesis": {"type": "string"},
                "exit_rationale": {"type": "string"},
                "target_price_meur": {"type": "number"},
                "target_acquirers": {"type": "array", "items": {"type": "string"}},
                "strengths": {"type": "array", "items": {"type": "string"}},
                "risks": {"type": "array", "items": {"type": "string"}},
                "next_steps": {"type": "array", "items": {"type": "string"}},
                "citations": {"type": "array", "items": {"type": "string"}},
            },
            "required": [
                "company_name", "investment_thesis", "exit_rationale",
                "target_price_meur", "target_acquirers",
                "strengths", "risks", "next_steps", "citations",
            ],
        },
    },
    {
        "name": "emit_dashboard",
        "description": (
            "Emit the FINAL structured exit dashboard the frontend renders. "
            "Call this LAST, after draft_exit_teaser, exactly once.\n\n"
            "The agent supplies:\n"
            "  - headline: ONE French sentence summarising the exit case for the IC.\n"
            "  - verdict: EXIT-READY / PREPARE-FOR-EXIT / HOLD / NOT-READY.\n"
            "  - target_price_meur: the indicative exit price (EUR millions) used "
            "in the waterfall.\n"
            "  - findings_ranked: strengths AND risks as findings, each tagged with "
            "severity (critical / high / medium / low) and an optional metric "
            "category ('holding' / 'profitability' / 'scale' / 'acquirer' / "
            "'valuation' / 'governance' / 'timing' / 'other'). Order most-severe-first; "
            "include 2-3 strengths as 'low' severity items so the strengths surface too.\n"
            "  - recommendations: concrete next steps each tagged with urgency "
            "(immediate / 30_days / quarterly / next_ic).\n"
            "  - acquirer_filter (optional): if you searched acquirers with a "
            "specific filter, pass the same filter here so the dashboard's "
            "shortlist matches.\n\n"
            "The exit-readiness score, components, waterfall, MOIC/IRR, and "
            "acquirer shortlist are hydrated automatically. Write in French."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "company_name": {"type": "string"},
                "headline": {
                    "type": "string",
                    "description": "ONE French sentence (max 160 chars) for the IC.",
                },
                "verdict": {
                    "type": "string",
                    "enum": ["EXIT-READY", "PREPARE-FOR-EXIT", "HOLD", "NOT-READY"],
                },
                "target_price_meur": {"type": "number"},
                "findings_ranked": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "severity": {
                                "type": "string",
                                "enum": ["critical", "high", "medium", "low"],
                            },
                            "title": {"type": "string"},
                            "detail": {"type": "string"},
                            "metric": {"type": "string"},
                        },
                        "required": ["severity", "title", "detail"],
                    },
                },
                "recommendations": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "urgency": {
                                "type": "string",
                                "enum": ["immediate", "30_days", "quarterly", "next_ic"],
                            },
                            "title": {"type": "string"},
                            "rationale": {"type": "string"},
                        },
                        "required": ["urgency", "title"],
                    },
                },
                "acquirer_filter": {
                    "type": "object",
                    "description": "Optional filter matching the one you passed to search_potential_acquirers.",
                    "properties": {
                        "sector": {"type": "string"},
                        "buyer_type": {"type": "string"},
                        "geography": {"type": "string"},
                        "min_ticket_meur": {"type": "number"},
                        "max_ticket_meur": {"type": "number"},
                    },
                },
            },
            "required": [
                "company_name", "headline", "verdict", "target_price_meur",
                "findings_ranked", "recommendations",
            ],
        },
    },
]


HANDLERS = {
    "score_exit_readiness": lambda **kw: score_exit_readiness(kw["company_name"]),
    "search_potential_acquirers": lambda **kw: search_potential_acquirers(
        kw.get("sector"), kw.get("buyer_type"), kw.get("geography"),
        kw.get("min_ticket_meur"), kw.get("max_ticket_meur"),
    ),
    "compute_exit_waterfall": lambda **kw: compute_exit_waterfall(
        kw["company_name"], kw["exit_price_meur"],
        kw.get("fund_stake_pct", 0.40), kw.get("invested_meur"),
        kw.get("preferred_return_pct", 0.08), kw.get("carry_pct", 0.20),
    ),
    "retrieve_exit_policy": lambda **kw: retrieve_exit_policy(kw["topic"], kw.get("k", 3)),
    "draft_exit_teaser": lambda **kw: draft_exit_teaser(
        kw["company_name"], kw["investment_thesis"], kw["exit_rationale"],
        kw["target_price_meur"], kw["target_acquirers"],
        kw["strengths"], kw["risks"], kw["next_steps"], kw["citations"],
    ),
    "emit_dashboard": lambda **kw: emit_dashboard(
        kw["company_name"],
        kw["headline"],
        kw["verdict"],
        kw["target_price_meur"],
        kw.get("findings_ranked") or [],
        kw.get("recommendations") or [],
        kw.get("acquirer_filter"),
    ),
}
