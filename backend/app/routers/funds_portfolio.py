"""
Fund-scoped portfolio router. Re-implements `/api/funds/{fund_id}/portfolio/...`
on top of the multi-fund-aware `structured.load_portfolio(fund_id)` helper.

The original `/api/portfolio/...` routes remain live as the zitouna shortcut.
"""
from __future__ import annotations
from typing import Any
from fastapi import APIRouter, HTTPException

from ..fund_registry import is_valid
from ..rag.structured import list_companies, get_company_financials
from .portfolio import _derive_status, _compute_distress


router = APIRouter(prefix="/funds/{fund_id}/portfolio", tags=["portfolio"])


def _check_fund(fund_id: str) -> None:
    if not is_valid(fund_id):
        raise HTTPException(status_code=404, detail=f"Unknown fund: {fund_id}")


@router.get("")
@router.get("/")
def list_fund_portfolio(fund_id: str, status: str | None = None) -> list[dict[str, Any]]:
    _check_fund(fund_id)
    raw = list_companies(fund_id)
    out: list[dict[str, Any]] = []
    for c in raw:
        fin = get_company_financials(c["name"], fund_id)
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
def get_fund_company(fund_id: str, company_name: str) -> dict[str, Any]:
    _check_fund(fund_id)
    fin = get_company_financials(company_name, fund_id)
    if "error" in fin:
        raise HTTPException(status_code=404, detail=fin["error"])
    return fin


@router.get("/stats/summary")
def fund_portfolio_summary(fund_id: str) -> dict[str, Any]:
    _check_fund(fund_id)
    raw = list_companies(fund_id)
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
        fin = get_company_financials(c["name"], fund_id)
        rev = fin.get("metrics", {}).get("revenue", {})
        if rev:
            total_revenue_kdt += rev.get(max(rev.keys()), 0)
        score = _compute_distress(fin)
        if score:
            distress_sum += score
            distress_count += 1

    return {
        "fund_id": fund_id,
        "portfolio_size": total,
        "statuses": statuses,
        "fonds_distribution": by_fonds,
        "cadre_distribution": by_cadre,
        "total_last_revenue_kdt": round(total_revenue_kdt, 1),
        "avg_distress": round(distress_sum / max(1, distress_count), 3),
    }
