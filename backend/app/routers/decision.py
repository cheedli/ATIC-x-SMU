"""
Decision Score endpoints.

- GET  /api/funds/{fund_id}/decision/{company}  → latest composite + sub-scores
- GET  /api/funds/{fund_id}/decisions           → list every composite for the fund
- POST /api/funds/{fund_id}/decision/{company}/recompute → recompute strategic

The recompute endpoint is mostly for the UI's "Recalculer" button — it
re-evaluates the strategic pillar from current portfolio + latest tahir/rakib
results without requiring an agent run.
"""
from __future__ import annotations
from typing import Any

from fastapi import APIRouter, HTTPException

from .. import decision_store, results_store
from ..fund_registry import is_valid
from ..scoring import strategic_proxy


router = APIRouter(prefix="/funds/{fund_id}/decision", tags=["decision"])


def _check_fund(fund_id: str) -> None:
    if not is_valid(fund_id):
        raise HTTPException(status_code=404, detail=f"Unknown fund: {fund_id}")


@router.get("/{company}")
def get_company_decision(fund_id: str, company: str) -> dict[str, Any]:
    """Return the latest composite + sub-score history for one company."""
    _check_fund(fund_id)
    composite = decision_store.get_composite(fund_id=fund_id, company=company)
    history = decision_store.list_sub_scores(fund_id=fund_id, company=company)
    return {
        "fund_id": fund_id,
        "company": company,
        "composite": composite,
        "history": history,
    }


@router.post("/{company}/recompute")
def recompute_company_decision(fund_id: str, company: str) -> dict[str, Any]:
    """
    Manually recompute the composite. Re-derives the strategic pillar from
    the latest Rakib (BP compare) + Tahir (DFI-ready) results. Does NOT
    re-run any agent — only the strategic pillar refreshes.
    """
    _check_fund(fund_id)
    # Pull the company row + latest rakib/tahir markdown payloads (we
    # don't have raw tool results without rerunning; degrade gracefully).
    row = _portfolio_row(company)
    rakib_latest = results_store.get_latest("rakib", company, fund_id=fund_id)
    tahir_latest = results_store.get_latest("tahir", company, fund_id=fund_id)
    score, rationale = strategic_proxy(
        row,
        rakib_latest,  # markdown payload not the dict — strategic_proxy is tolerant
        tahir_latest,
    )
    composite = decision_store.recompute_composite(
        fund_id=fund_id,
        company=company,
        strategic_score=score,
        strategic_rationale=rationale,
    )
    return {"composite": composite}


@router.get("", include_in_schema=False)
@router.get("/")
def list_decisions(fund_id: str) -> dict[str, Any]:
    """Return every composite known for this fund."""
    _check_fund(fund_id)
    return {
        "fund_id": fund_id,
        "items": decision_store.list_composites(fund_id=fund_id),
    }


# A second router so the listing endpoint mounts cleanly at
# /api/funds/{fund_id}/decisions (plural) without colliding with the
# /{company} path above.
list_router = APIRouter(prefix="/funds/{fund_id}", tags=["decision"])


@list_router.get("/decisions")
def list_decisions_plural(fund_id: str) -> dict[str, Any]:
    _check_fund(fund_id)
    return {
        "fund_id": fund_id,
        "items": decision_store.list_composites(fund_id=fund_id),
    }


def _portfolio_row(company: str) -> dict[str, Any] | None:
    """Best-effort portfolio row lookup for the strategic proxy."""
    try:
        from ..rag import structured

        fin = structured.get_company_financials(company)
        if isinstance(fin, dict) and "error" not in fin:
            return fin.get("raw") or fin
    except Exception:
        pass
    return None
