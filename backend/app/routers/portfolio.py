"""
Real portfolio data, powered by Portfolio Data.xlsx (Zitouna Capital).
Replaces the mock /api/companies endpoint with live data.
"""
from __future__ import annotations
from typing import Any
from fastapi import APIRouter, HTTPException

from ..rag.structured import list_companies, get_company_financials


router = APIRouter(prefix="/portfolio", tags=["portfolio"])

# Map FR analyst rating to canonical status for the frontend
RATING_TO_STATUS = {
    "Rassurante": "healthy",
    "Encourageante": "healthy",
    "Préoccupante": "watch",
    "Inquiétante": "stress",
    "Alarmante": "stress",
    "Non évaluée": "watch",
    "": "watch",
}


def _derive_status(rating: str) -> str:
    return RATING_TO_STATUS.get((rating or "").strip(), "watch")


def _compute_distress(financials: dict) -> float:
    """Deterministic distress score for frontend display."""
    from ..tools.rakib import compute_distress_score
    try:
        r = compute_distress_score(financials.get("name", ""))
        return float(r.get("distress_score", 0.5))
    except Exception:
        return 0.5


@router.get("/")
def list_portfolio_companies(status: str | None = None) -> list[dict[str, Any]]:
    """List all 47 Zitouna companies. Optionally filter by status."""
    raw = list_companies()
    out = []
    for c in raw:
        fin = get_company_financials(c["name"])
        metrics = fin.get("metrics", {})
        rev = metrics.get("revenue", {})
        last_rev_year = max(rev.keys()) if rev else None
        last_rev = rev.get(last_rev_year) if last_rev_year else None

        derived_status = _derive_status(c["activity_status"])
        if status and derived_status != status:
            continue

        out.append({
            "id": c["id"],
            "name": c["name"],
            "promoter": c["promoter"],
            "cadre": c["cadre"],
            "fonds": c["fonds"],
            "sector": fin.get("raw", {}).get("Secteur", ""),
            "activity_status": c["activity_status"],
            "status": derived_status,
            "last_revenue_kdt": last_rev,
            "last_revenue_year": last_rev_year,
            "apii_status": fin.get("apii_status", ""),
        })
    return out


@router.get("/{company_name}")
def get_company_detail(company_name: str) -> dict[str, Any]:
    """Full financial detail of one company."""
    fin = get_company_financials(company_name)
    if "error" in fin:
        raise HTTPException(status_code=404, detail=fin["error"])
    return fin


@router.get("/stats/summary")
def portfolio_summary() -> dict[str, Any]:
    """Lighthouse-style aggregate."""
    raw = list_companies()
    statuses = {"healthy": 0, "watch": 0, "stress": 0}
    by_fonds: dict[str, int] = {}
    by_cadre: dict[str, int] = {}
    total = 0
    total_revenue_kdt = 0.0
    distress_sum = 0.0
    distress_count = 0

    for c in raw:
        statuses[_derive_status(c["activity_status"])] += 1
        f = c["fonds"] or "Autres"
        by_fonds[f] = by_fonds.get(f, 0) + 1
        k = c["cadre"] or "Autres"
        by_cadre[k] = by_cadre.get(k, 0) + 1
        total += 1
        fin = get_company_financials(c["name"])
        rev = fin.get("metrics", {}).get("revenue", {})
        if rev:
            total_revenue_kdt += rev.get(max(rev.keys()), 0)
        score = _compute_distress(fin)
        if score:
            distress_sum += score
            distress_count += 1

    return {
        "portfolio_size": total,
        "statuses": statuses,
        "fonds_distribution": by_fonds,
        "cadre_distribution": by_cadre,
        "total_last_revenue_kdt": round(total_revenue_kdt, 1),
        "avg_distress": round(distress_sum / max(1, distress_count), 3),
    }
