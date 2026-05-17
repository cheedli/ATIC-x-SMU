"""
Fund discovery endpoints. Surfaces the static fund registry to the frontend so
the FundSwitcher can populate without hardcoding.
"""
from __future__ import annotations
from typing import Any

from fastapi import APIRouter, HTTPException

from ..fund_registry import KNOWN_FUNDS, DEFAULT_FUND, get as get_fund


router = APIRouter(prefix="/funds", tags=["funds"])


@router.get("")
@router.get("/")
def list_funds() -> dict[str, Any]:
    """Return all known funds plus the default fund id."""
    return {"default": DEFAULT_FUND, "funds": KNOWN_FUNDS}


@router.get("/{fund_id}")
def get_fund_detail(fund_id: str) -> dict[str, Any]:
    fund = get_fund(fund_id)
    if not fund:
        raise HTTPException(status_code=404, detail=f"Unknown fund: {fund_id}")
    return fund
