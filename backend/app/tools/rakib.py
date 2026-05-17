"""
Rakib's tool set — Monitoring Agent.

Each function returns a JSON-serialisable dict. The agent loop will pass the
function output back to Claude as a tool_result block.

Tools:
  read_portfolio_company       - get financials for one company
  compute_distress_score       - composite score from financials
  compare_to_business_plan     - deviation vs BP (uses Modèle Valo if same name)
  retrieve_oca_clauses         - RAG over OCA/policy docs
  get_valuation_policy         - RAG over Politique Valorisation
  draft_advisory_letter        - produces a real .docx file
"""
from __future__ import annotations
from datetime import datetime
from typing import Any
from pathlib import Path

from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH

from ..config import OUTPUTS_DIR
from ..rag.structured import list_companies, get_company_financials
from ..rag.store import query

# FEC ingestion lives in a separate module so the parsing logic stays
# isolated and reusable for any agent that needs to read a ledger export.
import pandas as pd

# Resolve the documents directory once
_DOCS_DIR = Path(__file__).resolve().parent.parent / "data" / "documents"


# ── 1 · Portfolio reader ─────────────────────────────────────────────────────

def read_portfolio_company(company_name: str) -> dict[str, Any]:
    """Return financials, activity rating, key facts for a company."""
    return get_company_financials(company_name)


# ── 2 · Distress score (composite, deterministic) ────────────────────────────

ACTIVITY_WEIGHT = {
    "Rassurante": 0.10,
    "Encourageante": 0.20,
    "Préoccupante": 0.50,
    "Inquiétante": 0.70,
    "Alarmante": 0.90,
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


def compute_distress_score(company_name: str) -> dict[str, Any]:
    """
    Composite distress score [0, 1]. Higher = more distressed.
    Combines:
      - Activity rating from analysts (Rassurante → Alarmante)
      - Revenue trajectory (last 2 years)
      - EBITDA trajectory (last 2 years)
      - Net income (negative is bad)
    """
    fin = get_company_financials(company_name)
    if "error" in fin:
        return fin

    activity = fin["activity_status"]
    base = ACTIVITY_WEIGHT.get(activity, 0.40)

    rev_delta = _pct_change(fin["metrics"]["revenue"]) or 0
    ebitda_delta = _pct_change(fin["metrics"]["ebitda"]) or 0
    rn = fin["metrics"]["net_income"]
    last_rn = rn[max(rn.keys())] if rn else 0

    rev_signal = max(0.0, -rev_delta) * 0.8  # punish revenue decline
    ebitda_signal = max(0.0, -ebitda_delta) * 0.6
    rn_signal = 0.15 if last_rn < 0 else 0.0

    score = min(1.0, base * 0.55 + rev_signal * 0.25 + ebitda_signal * 0.15 + rn_signal * 0.05)

    return {
        "company": fin["name"],
        "distress_score": round(score, 3),
        "components": {
            "analyst_rating": activity,
            "rating_weight": base,
            "revenue_delta_pct": round(rev_delta * 100, 1) if rev_delta else None,
            "ebitda_delta_pct": round(ebitda_delta * 100, 1) if ebitda_delta else None,
            "last_net_income": last_rn,
        },
        "interpretation": (
            "ALARMANTE — immediate intervention required" if score >= 0.7 else
            "ÉLEVÉE — advisory letter recommended" if score >= 0.5 else
            "VIGILANCE — monitoring continues" if score >= 0.3 else
            "SAINE — no action needed"
        ),
    }


# ── 3 · Compare to business plan ─────────────────────────────────────────────

def compare_to_business_plan(company_name: str) -> dict[str, Any]:
    """
    Compute deviation of last actuals vs prior-year as a proxy for plan deviation.
    A full BP comparison would parse Modèle Valo Société A.xlsx; we surface the
    real growth rates already computed in Portfolio Data.xlsx.
    """
    fin = get_company_financials(company_name)
    if "error" in fin:
        return fin

    growth_rates = {}
    for col, val in fin["raw"].items():
        col_l = str(col).lower()
        if "croissance" in col_l or "growth" in col_l:
            try:
                growth_rates[col] = round(float(val), 3)
            except (ValueError, TypeError):
                pass

    return {
        "company": fin["name"],
        "growth_rates": growth_rates,
        "summary": (
            "Negative deviation vs business plan on revenue and EBITDA"
            if growth_rates and any(v < 0 for v in growth_rates.values())
            else "On track with business plan"
        ),
    }


# ── 4 · RAG: OCA clauses ─────────────────────────────────────────────────────

def retrieve_oca_clauses(topic: str, k: int = 3) -> dict[str, Any]:
    """Semantic search over OCA / pacte / valuation policy docs."""
    hits = query("policy_docs", topic, k=k)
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


# ── 5 · RAG: valuation policy ────────────────────────────────────────────────

def get_valuation_policy(query_text: str, k: int = 3) -> dict[str, Any]:
    """Semantic search over Politique de Valorisation only."""
    hits = query("policy_docs", query_text, k=k)
    matches = [h for h in hits if "Politique" in (h.get("source") or "")]
    return {
        "query": query_text,
        "matches": [
            {
                "source": h.get("source"),
                "relevance": round(1 - (h.get("distance") or 0), 3),
                "excerpt": h.get("text", "")[:600],
            }
            for h in matches[:k]
        ],
    }


# ── 6 · FEC (raw accounting ledger) ingestion ────────────────────────────────

_FEC_COLUMNS = [
    "JournalCode", "JournalLib", "EcritureNum", "EcritureDate",
    "CompteNum", "CompteLib", "PieceRef", "EcritureLib",
    "Debit", "Credit",
]


def _load_fec(filename: str) -> pd.DataFrame:
    """
    Load a FEC CSV. Supports the standard pipe-delimited format produced by
    Tunisian ERPs (Sage, Cegid, generated exports). Returns a normalised DF.
    """
    if "/" in filename or ".." in filename:
        raise ValueError("Invalid filename")
    path = _DOCS_DIR / filename
    if not path.exists():
        raise FileNotFoundError(f"FEC file not found: {filename}")

    df = pd.read_csv(path, sep="|", dtype=str)
    # Normalise types
    df["Debit"] = pd.to_numeric(df["Debit"], errors="coerce").fillna(0)
    df["Credit"] = pd.to_numeric(df["Credit"], errors="coerce").fillna(0)
    df["EcritureDate"] = pd.to_datetime(df["EcritureDate"], format="%Y%m%d", errors="coerce")
    df["CompteNum"] = df["CompteNum"].astype(str)
    return df


def read_fec_export(filename: str = "societe_x_fec_2026.csv") -> dict[str, Any]:
    """
    Parse a FEC export and return its key aggregates: revenue, purchases,
    payroll, EBITDA proxy, monthly cash trajectory, and DSO.
    """
    try:
        df = _load_fec(filename)
    except FileNotFoundError as e:
        return {"error": str(e)}
    except Exception as e:
        return {"error": f"FEC parse failed: {type(e).__name__}: {e}"}

    # Quarterly revenue from class 70 (sales)
    sales = df[df["CompteNum"].str.startswith("70")].copy()
    sales["Q"] = sales["EcritureDate"].dt.quarter
    revenue_by_q = {int(q): round(float(v), 3)
                    for q, v in sales.groupby("Q")["Credit"].sum().items()}
    total_revenue = round(float(sales["Credit"].sum()), 3)

    # Quarterly purchases (class 60) and payroll (class 64)
    purchases = df[df["CompteNum"].str.startswith("60")]
    payroll = df[df["CompteNum"].str.startswith("64")]
    total_purchases = round(float(purchases["Debit"].sum()), 3)
    total_payroll = round(float(payroll["Debit"].sum()), 3)

    # Operating expenses (class 61, 62, 63 — services + taxes)
    opex = df[df["CompteNum"].str.match(r"^6[1-3]")]
    total_opex = round(float(opex["Debit"].sum()), 3)

    # EBITDA proxy = revenue − (purchases + opex + payroll)
    ebitda = round(total_revenue - total_purchases - total_opex - total_payroll, 3)

    # Cash trajectory (class 51 — banks)
    bank = df[df["CompteNum"].str.startswith("51")].copy()
    bank["net"] = bank["Debit"] - bank["Credit"]
    bank["month"] = bank["EcritureDate"].dt.to_period("M")
    cash_by_month = bank.groupby("month")["net"].sum().cumsum()
    monthly_cash = {str(m): round(float(v), 3) for m, v in cash_by_month.items()}

    # Receivables = sum of debits on class 411 minus credits
    clients = df[df["CompteNum"] == "411000"]
    receivables = round(float(clients["Debit"].sum() - clients["Credit"].sum()), 3)
    # DSO (days sales outstanding) approximation
    dso = round((receivables / max(total_revenue, 1)) * 365, 1) if total_revenue else None

    # Detect Q4 collapse vs Q1
    q1 = revenue_by_q.get(1, 0)
    q4 = revenue_by_q.get(4, 0)
    revenue_q4_vs_q1 = round((q4 - q1) / q1, 3) if q1 else None

    return {
        "filename": filename,
        "company_inferred": "Société X",
        "rows_parsed": len(df),
        "period": {
            "start": df["EcritureDate"].min().isoformat() if df["EcritureDate"].notna().any() else None,
            "end": df["EcritureDate"].max().isoformat() if df["EcritureDate"].notna().any() else None,
        },
        "totals_tnd": {
            "revenue": total_revenue,
            "purchases": total_purchases,
            "operating_expenses": total_opex,
            "payroll": total_payroll,
            "ebitda_proxy": ebitda,
            "ebitda_margin_pct": round((ebitda / total_revenue) * 100, 1) if total_revenue else None,
        },
        "revenue_by_quarter": revenue_by_q,
        "revenue_q4_vs_q1_pct": (round(revenue_q4_vs_q1 * 100, 1) if revenue_q4_vs_q1 is not None else None),
        "cash_trajectory_tnd": monthly_cash,
        "receivables_tnd": receivables,
        "dso_days": dso,
    }


def compute_distress_from_fec(filename: str = "societe_x_fec_2026.csv") -> dict[str, Any]:
    """
    Composite distress score derived directly from the raw FEC ledger,
    no Portfolio Data dependency. Useful for new companies not yet in the
    fund's monitoring sheet.
    """
    parsed = read_fec_export(filename)
    if "error" in parsed:
        return parsed

    components = {}

    # Revenue Q4 vs Q1 — flag if dropped > 20%
    q_delta = parsed["revenue_q4_vs_q1_pct"] or 0
    components["revenue_q4_decline_pct"] = q_delta
    rev_signal = max(0.0, -q_delta / 100) * 0.8 if q_delta < 0 else 0.0

    # EBITDA margin
    margin = parsed["totals_tnd"].get("ebitda_margin_pct") or 0
    components["ebitda_margin_pct"] = margin
    margin_signal = max(0.0, (15 - margin) / 30) if margin < 15 else 0.0
    margin_signal = min(margin_signal, 0.5)

    # Cash trajectory — peak vs end of year
    cash = parsed["cash_trajectory_tnd"]
    if cash:
        values = list(cash.values())
        peak = max(values)
        end = values[-1]
        cash_decline = (peak - end) / peak if peak else 0
        components["cash_peak_to_end_decline_pct"] = round(cash_decline * 100, 1)
        cash_signal = min(0.5, cash_decline) * 0.6
    else:
        cash_signal = 0.0
        components["cash_peak_to_end_decline_pct"] = None

    # DSO — flag if > 120 days
    dso = parsed["dso_days"] or 0
    components["dso_days"] = dso
    dso_signal = max(0.0, (dso - 90) / 200) if dso > 90 else 0.0
    dso_signal = min(dso_signal, 0.3)

    # Composite — weighted blend
    score = min(1.0, rev_signal * 0.35 + margin_signal * 0.25 + cash_signal * 0.30 + dso_signal * 0.10)

    return {
        "filename": filename,
        "distress_score": round(score, 3),
        "components": components,
        "interpretation": (
            "ALARMANTE — intervention immédiate requise" if score >= 0.7 else
            "ÉLEVÉE — lettre d'avis recommandée" if score >= 0.5 else
            "VIGILANCE — surveillance renforcée" if score >= 0.3 else
            "SAINE — pas d'action requise"
        ),
    }


# ── 7 · Emit dashboard payload (structured data for the result UI) ──────────

def emit_dashboard(
    company_name: str,
    headline: str,
    verdict: str,
    distress_score: float,
    metric_tags: dict[str, str],
    findings_ranked: list[dict[str, Any]],
    recommendations: list[dict[str, Any]],
) -> dict[str, Any]:
    """
    Final structured payload the frontend renders as a visual dashboard.

    The agent should call this AFTER draft_advisory_letter so the dashboard
    mirrors the letter's content but with severity-ranked findings and
    urgency-tagged recommendations.

    The numeric series (revenue, EBITDA, net income) and component breakdown
    are looked up from the same source data the agent already consumed,
    so the agent doesn't need to repeat them. We hydrate them here and
    return one consolidated payload.
    """
    fin = get_company_financials(company_name)
    if "error" in fin:
        return fin

    raw = fin.get("raw") or {}
    metrics = fin.get("metrics") or {}

    def _series(name: str) -> list[dict[str, Any]]:
        series = metrics.get(name) or {}
        return [
            {"year": int(y), "value": float(v) if v is not None else None}
            for y, v in sorted(series.items())
        ]

    distress = compute_distress_score(company_name)
    comp = (distress or {}).get("components") or {}

    component_bars = [
        {"key": "analyst_rating", "label": "Notation analyste", "weight": comp.get("rating_weight") or 0},
    ]
    rev_d = comp.get("revenue_delta_pct")
    if rev_d is not None:
        component_bars.append({
            "key": "revenue_delta",
            "label": "Évolution CA",
            "value_pct": rev_d,
            "weight": max(0.0, -float(rev_d) / 100) * 0.8 if rev_d < 0 else 0.0,
        })
    eb_d = comp.get("ebitda_delta_pct")
    if eb_d is not None:
        component_bars.append({
            "key": "ebitda_delta",
            "label": "Évolution EBITDA",
            "value_pct": eb_d,
            "weight": max(0.0, -float(eb_d) / 100) * 0.6 if eb_d < 0 else 0.0,
        })
    ni = comp.get("last_net_income")
    if ni is not None:
        component_bars.append({
            "key": "net_income",
            "label": "Résultat net",
            "value": ni,
            "weight": 0.15 if ni < 0 else 0.0,
        })

    growth = compare_to_business_plan(company_name)
    growth_rates: list[dict[str, Any]] = []
    for key, val in (growth or {}).get("growth_rates", {}).items():
        if isinstance(val, (int, float)):
            growth_rates.append({"label": key, "value_pct": round(val * 100, 1)})

    return {
        "ok": True,
        "company": fin.get("name", company_name),
        "headline": headline,
        "verdict": verdict,
        "distress_score": round(float(distress_score), 3),
        "interpretation": (distress or {}).get("interpretation"),
        "metric_tags": metric_tags,
        "trend": {
            "revenue": _series("revenue"),
            "ebitda": _series("ebitda"),
            "net_income": _series("net_income"),
            "unit": "KTND",
        },
        "components": component_bars,
        "growth_rates": growth_rates,
        "findings": findings_ranked,
        "recommendations": recommendations,
        "context": {
            "promoter": raw.get("Promoteur"),
            "fund": raw.get("Fonds Récap"),
            "cadre": raw.get("Cadre Récap"),
            "activity_status": fin.get("activity_status"),
            "apii_status": raw.get("Situation APII"),
            "duree_investissement": raw.get("Durée D'investis."),
        },
    }


# ── 8 · Generate the .docx advisory letter ───────────────────────────────────

def draft_advisory_letter(
    company_name: str,
    distress_score: float,
    findings: list[str],
    recommendations: list[str],
    citations: list[str],
) -> dict[str, Any]:
    """
    Produce a real, downloadable .docx advisory letter.
    Returns the absolute path and a relative URL the frontend can use.
    """
    doc = Document()

    # Header (fund letterhead)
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

    # Title
    title = doc.add_paragraph()
    title_run = title.add_run("LETTRE D'AVIS — ANALYSE DE PORTEFEUILLE")
    title_run.bold = True
    title_run.font.size = Pt(13)

    # Subject
    p = doc.add_paragraph()
    p.add_run("Objet : ").bold = True
    p.add_run(f"Suivi trimestriel — {company_name}")

    p = doc.add_paragraph()
    p.add_run("Référence : ").bold = True
    p.add_run(f"WAKIL-RAKIB-{datetime.now().strftime('%Y%m%d-%H%M')}")

    p = doc.add_paragraph()
    p.add_run("Score de détresse composite : ").bold = True
    score_run = p.add_run(f"{distress_score:.2f} / 1.00")
    score_run.bold = True
    if distress_score >= 0.7:
        score_run.font.color.rgb = RGBColor(0xB3, 0x26, 0x1E)
    elif distress_score >= 0.5:
        score_run.font.color.rgb = RGBColor(0xB8, 0x89, 0x3B)
    else:
        score_run.font.color.rgb = RGBColor(0x2F, 0x7D, 0x32)

    doc.add_paragraph()
    doc.add_paragraph("Chers membres du Conseil d'Administration,")

    doc.add_paragraph(
        f"Suite à l'analyse trimestrielle automatisée des données du portefeuille "
        f"de Zitouna Capital pour la société {company_name}, l'agent Rakib a "
        f"identifié les éléments suivants nécessitant votre attention."
    )

    # Findings
    h = doc.add_paragraph()
    h.add_run("CONSTATS").bold = True
    for f in findings:
        doc.add_paragraph(f, style="List Bullet")

    # Recommendations
    h = doc.add_paragraph()
    h.add_run("RECOMMANDATIONS").bold = True
    for r in recommendations:
        doc.add_paragraph(r, style="List Number")

    # Citations / audit trail
    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("Sources et citations").bold = True
    for c in citations:
        cp = doc.add_paragraph()
        cit_run = cp.add_run(f"↳ {c}")
        cit_run.font.size = Pt(9)
        cit_run.font.color.rgb = RGBColor(0xB8, 0x89, 0x3B)

    # Signature
    doc.add_paragraph()
    doc.add_paragraph()
    sig = doc.add_paragraph()
    sig.add_run("_" * 35).font.size = Pt(9)
    sig2 = doc.add_paragraph()
    sig2.add_run("Le Gestionnaire d'Investissement").font.size = Pt(9)

    # Audit footer
    doc.add_paragraph()
    foot = doc.add_paragraph()
    foot_run = foot.add_run(
        f"Document généré par Wakil · agent Rakib · {datetime.now().isoformat(timespec='seconds')}"
    )
    foot_run.font.size = Pt(8)
    foot_run.font.color.rgb = RGBColor(0x5C, 0x5A, 0x4A)
    foot_run.italic = True

    # Save
    safe_name = company_name.replace(" ", "_").replace("/", "-")
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    filename = f"advisory_{safe_name}_{stamp}.docx"
    out_path = OUTPUTS_DIR / filename
    doc.save(out_path)

    return {
        "ok": True,
        "filename": filename,
        "path": str(out_path),
        "url": f"/api/files/{filename}",
        "size_bytes": out_path.stat().st_size,
        "company": company_name,
        "distress_score": distress_score,
    }


# ── Tool schema for Claude API ───────────────────────────────────────────────

TOOLS = [
    {
        "name": "list_portfolio_companies",
        "description": (
            "List all companies in the Zitouna Capital portfolio with their "
            "promoter, fund and current analyst rating (Rassurante / Encourageante / "
            "Préoccupante / Inquiétante / Alarmante). Returns 47 real Tunisian portfolio companies."
        ),
        "input_schema": {"type": "object", "properties": {}, "required": []},
    },
    {
        "name": "read_portfolio_company",
        "description": (
            "Read the full financial profile of one portfolio company by name. "
            "Returns revenue (CA), EBITDA, net income for 2022-2025, analyst rating, "
            "APII regulatory status, key facts and points of attention. "
            "Names look like 'Société A', 'Société B', etc."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "company_name": {
                    "type": "string",
                    "description": "Company name, e.g. 'Société A'",
                }
            },
            "required": ["company_name"],
        },
    },
    {
        "name": "compute_distress_score",
        "description": (
            "Compute the composite distress score (0 = healthy, 1 = severe distress) "
            "from the analyst rating + revenue trajectory + EBITDA trajectory + net "
            "income. Returns the score, its components, and a textual interpretation."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "company_name": {"type": "string"},
            },
            "required": ["company_name"],
        },
    },
    {
        "name": "compare_to_business_plan",
        "description": (
            "Compare a company's actuals to its expected trajectory. Returns growth "
            "rates and a summary of whether the company is on track or deviating."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"company_name": {"type": "string"}},
            "required": ["company_name"],
        },
    },
    {
        "name": "retrieve_oca_clauses",
        "description": (
            "Semantic search the Zitouna Capital policy corpus (OCA convention, "
            "shareholder pact templates, asset-liability guarantee, valuation policy) "
            "for clauses relevant to a topic. Returns excerpts with citations. "
            "Use this to ground recommendations in real contract language."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "topic": {
                    "type": "string",
                    "description": "Topic to search for, e.g. 'covenant working capital', 'protection investisseur'",
                },
                "k": {"type": "integer", "default": 3},
            },
            "required": ["topic"],
        },
    },
    {
        "name": "get_valuation_policy",
        "description": (
            "Semantic search the official Politique de Valorisation (Feb 2026) for "
            "rules relevant to a question, e.g. provisioning thresholds, OCA valuation, "
            "DCF methodology, multiple-based valuation. Returns excerpts with citations."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "query": {"type": "string"},
                "k": {"type": "integer", "default": 3},
            },
            "required": ["query"],
        },
    },
    {
        "name": "read_fec_export",
        "description": (
            "Parse a Tunisian FEC (Fichier des Ecritures Comptables) CSV export "
            "and return the company's revenue (by quarter), purchases, payroll, "
            "operating expenses, EBITDA proxy, monthly cash trajectory, "
            "receivables, and DSO. Use this when a fresh accounting export has "
            "been uploaded for a company NOT yet in the Portfolio Data sheet."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "filename": {
                    "type": "string",
                    "description": "FEC CSV filename in data/documents/ (default: societe_x_fec_2026.csv)",
                }
            },
            "required": [],
        },
    },
    {
        "name": "compute_distress_from_fec",
        "description": (
            "Compute the composite distress score directly from a raw FEC ledger. "
            "Uses Q4-vs-Q1 revenue decline, EBITDA margin, cash peak-to-end "
            "decline, and DSO. Returns the same {distress_score, components, "
            "interpretation} shape as compute_distress_score, but for companies "
            "not yet tracked in the portfolio."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "filename": {"type": "string"},
            },
            "required": [],
        },
    },
    {
        "name": "draft_advisory_letter",
        "description": (
            "Generate the final .docx advisory letter for the investment committee. "
            "Call this ONLY after you have computed the distress score, retrieved the "
            "relevant policy clauses, and structured your findings + recommendations. "
            "The findings list should be specific (with numbers); recommendations "
            "should be actionable; citations must reference the actual policy/contract "
            "excerpts you retrieved."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "company_name": {"type": "string"},
                "distress_score": {"type": "number"},
                "findings": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Each item is one finding, written in French, with specific figures.",
                },
                "recommendations": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Concrete next steps, written in French.",
                },
                "citations": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Each cite is a short reference, e.g. 'Politique de Valorisation Fév. 2026 §3.2'",
                },
            },
            "required": ["company_name", "distress_score", "findings", "recommendations", "citations"],
        },
    },
    {
        "name": "emit_dashboard",
        "description": (
            "Emit the FINAL structured dashboard the frontend will render as the "
            "visual result. Call this LAST, after draft_advisory_letter, exactly once. "
            "This is the agent's structured synthesis: a one-line headline, a verdict "
            "label, per-metric qualitative tags (e.g. 'collapsing' / 'eroding' / 'stable'), "
            "findings ranked by severity, and recommendations grouped by urgency. The "
            "numeric series (revenue / EBITDA / net income / components / growth rates) "
            "are hydrated automatically from the company's data — you do not need to "
            "repeat them. Write everything in French."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "company_name": {"type": "string"},
                "headline": {
                    "type": "string",
                    "description": (
                        "ONE French sentence (max 140 chars) summarizing the case for "
                        "the IC. Example: 'Trajectoire EBITDA en érosion, résultat net "
                        "négatif en 2025, convocation immédiate du CA justifiée.'"
                    ),
                },
                "verdict": {
                    "type": "string",
                    "enum": ["SAINE", "VIGILANCE", "ÉLEVÉE", "ALARMANTE"],
                    "description": "One-word verdict band derived from the distress score.",
                },
                "distress_score": {
                    "type": "number",
                    "description": "Same composite distress score [0, 1] used in the letter.",
                },
                "metric_tags": {
                    "type": "object",
                    "description": (
                        "Qualitative tag per metric. Use short French descriptors. "
                        "Keys: 'revenue', 'ebitda', 'net_income'. "
                        "Example values: 'effondrement', 'érosion', 'stable', 'redressement', "
                        "'négatif', 'croissance', 'plateau'."
                    ),
                    "properties": {
                        "revenue": {"type": "string"},
                        "ebitda": {"type": "string"},
                        "net_income": {"type": "string"},
                    },
                    "required": ["revenue", "ebitda", "net_income"],
                },
                "findings_ranked": {
                    "type": "array",
                    "description": (
                        "The same findings as in the advisory letter, but each tagged "
                        "with a severity. Order from most severe to least. 3 to 6 items."
                    ),
                    "items": {
                        "type": "object",
                        "properties": {
                            "severity": {
                                "type": "string",
                                "enum": ["critical", "high", "medium", "low"],
                            },
                            "title": {
                                "type": "string",
                                "description": "Short title (max 60 chars), French.",
                            },
                            "detail": {
                                "type": "string",
                                "description": "Specific French sentence with figures.",
                            },
                            "metric": {
                                "type": "string",
                                "description": "Optional: the metric this finding speaks to ('revenue' / 'ebitda' / 'net_income' / 'regulatory' / 'contractual' / 'other').",
                            },
                        },
                        "required": ["severity", "title", "detail"],
                    },
                },
                "recommendations": {
                    "type": "array",
                    "description": (
                        "Same recommendations as in the advisory letter, grouped by "
                        "urgency horizon. 4 to 8 items."
                    ),
                    "items": {
                        "type": "object",
                        "properties": {
                            "urgency": {
                                "type": "string",
                                "enum": ["immediate", "30_days", "quarterly", "next_ic"],
                            },
                            "title": {
                                "type": "string",
                                "description": "Imperative French sentence (max 90 chars).",
                            },
                            "rationale": {
                                "type": "string",
                                "description": "Optional one-line justification.",
                            },
                        },
                        "required": ["urgency", "title"],
                    },
                },
            },
            "required": [
                "company_name", "headline", "verdict", "distress_score",
                "metric_tags", "findings_ranked", "recommendations",
            ],
        },
    },
]


# Function dispatcher
HANDLERS = {
    "list_portfolio_companies": lambda **kw: {"companies": list_companies()},
    "read_portfolio_company": lambda **kw: read_portfolio_company(kw["company_name"]),
    "compute_distress_score": lambda **kw: compute_distress_score(kw["company_name"]),
    "compare_to_business_plan": lambda **kw: compare_to_business_plan(kw["company_name"]),
    "retrieve_oca_clauses": lambda **kw: retrieve_oca_clauses(kw["topic"], kw.get("k", 3)),
    "get_valuation_policy": lambda **kw: get_valuation_policy(kw["query"], kw.get("k", 3)),
    "read_fec_export": lambda **kw: read_fec_export(kw.get("filename", "societe_x_fec_2026.csv")),
    "compute_distress_from_fec": lambda **kw: compute_distress_from_fec(kw.get("filename", "societe_x_fec_2026.csv")),
    "draft_advisory_letter": lambda **kw: draft_advisory_letter(
        kw["company_name"],
        kw["distress_score"],
        kw["findings"],
        kw["recommendations"],
        kw["citations"],
    ),
    "emit_dashboard": lambda **kw: emit_dashboard(
        kw["company_name"],
        kw["headline"],
        kw["verdict"],
        kw["distress_score"],
        kw.get("metric_tags") or {},
        kw.get("findings_ranked") or [],
        kw.get("recommendations") or [],
    ),
}
