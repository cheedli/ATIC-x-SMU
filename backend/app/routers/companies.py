"""
Demo-company onboarding endpoint.

Used by the "Ajouter une société (démo)" button on the portfolio page.
Activating a demo company causes it to appear in /api/portfolio (and the
fund-specific portfolio endpoints) and routes the agent tools that need
KYC / APII / ESG data to read from the company's fixture folder.

This is a session-only flip — restart the backend and the portfolio is
clean again.
"""
from __future__ import annotations
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel

from .. import demo_companies

router = APIRouter(prefix="/companies", tags=["companies"])


class OnboardRequest(BaseModel):
    company_id: str


@router.get("/demo")
def list_demo_companies() -> list[dict[str, Any]]:
    """Return the catalogue of demo companies (active or not)."""
    return demo_companies.list_registered()


@router.post("/onboard-demo")
def onboard_demo(req: OnboardRequest) -> dict[str, Any]:
    """Activate a demo company. Idempotent."""
    return demo_companies.activate(req.company_id.strip().lower())


@router.post("/offboard-demo")
def offboard_demo(req: OnboardRequest) -> dict[str, Any]:
    """Deactivate a demo company. Idempotent."""
    return demo_companies.deactivate(req.company_id.strip().lower())
