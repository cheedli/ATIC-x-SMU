"""
Fund registry — the static list of funds Wakil supports.

Phase 0 ships with three demo funds. Zitouna Capital maps to the real
`Portfolio Data.xlsx`; the other two are synthetic (see scripts/seed_funds.py).

This module is intentionally dependency-free so any layer can import it
without cycles.
"""
from __future__ import annotations
from typing import Any

DEFAULT_FUND = "zitouna"

KNOWN_FUNDS: list[dict[str, Any]] = [
    {
        "id": "zitouna",
        "name": "Zitouna Capital",
        "label": "FCPR ALPHA",
        "portfolio_size": 12,
        "tagline": "Tunisian PE manager · FCPR ALPHA · ATIC member",
        "currency": "TND",
        "country": "Tunisia",
        "tier": "founding",
    },
    {
        "id": "africinvest_tunisia",
        "name": "AfricInvest Tunisia",
        "label": "Pan-African Series",
        "portfolio_size": 18,
        "tagline": "Pan-African growth equity · FCPR Maghreb",
        "currency": "TND",
        "country": "Tunisia",
        "tier": "pilot",
    },
    {
        "id": "avp_capital",
        "name": "AVP Capital",
        "label": "FIS Africa",
        "portfolio_size": 6,
        "tagline": "FIS-eligible deal sourcing · Africa-focused",
        "currency": "EUR",
        "country": "Tunisia",
        "tier": "pilot",
    },
]


def is_valid(fund_id: str | None) -> bool:
    """Return True if `fund_id` is a known fund."""
    if not fund_id:
        return False
    return any(f["id"] == fund_id for f in KNOWN_FUNDS)


def normalize(fund_id: str | None) -> str:
    """Return `fund_id` if known, else the default. Never raises."""
    return fund_id if is_valid(fund_id) else DEFAULT_FUND


def get(fund_id: str) -> dict[str, Any] | None:
    """Return the registry entry for `fund_id`, or None."""
    return next((f for f in KNOWN_FUNDS if f["id"] == fund_id), None)
