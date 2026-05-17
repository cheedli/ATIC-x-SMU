"""
Weekly briefing card. Generates a Monday-morning markdown digest from the
last 7 days of agent activity for the active fund.

Three alerts (lowest composites), two wins (highest composites), one miss
(stalest agent for the fund).
"""
from __future__ import annotations
from datetime import datetime, timedelta
from typing import Any

from fastapi import APIRouter, HTTPException

from .. import audit_store, decision_store, results_store
from ..fund_registry import is_valid


router = APIRouter(prefix="/funds/{fund_id}/briefing", tags=["briefing"])


@router.get("/weekly")
def weekly_briefing(fund_id: str) -> dict[str, Any]:
    if not is_valid(fund_id):
        raise HTTPException(status_code=404, detail=f"Unknown fund: {fund_id}")

    composites = decision_store.list_composites(fund_id=fund_id)
    runs = audit_store.list_runs(limit=200, fund_id=fund_id)
    cutoff = (datetime.utcnow() - timedelta(days=7)).isoformat(timespec="seconds")

    recent_runs = [
        r for r in runs
        if (r.get("started_at") or "") >= cutoff
    ]

    # 3 alerts — lowest composites with a value
    alerts = sorted(
        [c for c in composites if c.get("composite") is not None],
        key=lambda c: c["composite"],
    )[:3]

    # 2 wins — highest composites
    wins = sorted(
        [c for c in composites if c.get("composite") is not None],
        key=lambda c: c["composite"],
        reverse=True,
    )[:2]

    # 1 miss — a company in the portfolio without a fresh result
    stale_company: str | None = None
    if composites:
        stale_company = composites[-1]["company"]

    lines: list[str] = []
    lines.append(f"# Briefing hebdomadaire · {datetime.utcnow().strftime('%d %b %Y')}")
    lines.append("")
    lines.append(f"**{len(recent_runs)}** runs d'agents cette semaine.")
    lines.append("")
    if alerts:
        lines.append("## Alertes")
        for a in alerts:
            score = a.get("composite")
            score_str = f"{score:.0f}" if isinstance(score, (int, float)) else "—"
            lines.append(f"- **{a['company']}** · score {score_str} · {a.get('recommendation', '?')}")
        lines.append("")
    if wins:
        lines.append("## Victoires")
        for w in wins:
            score = w.get("composite")
            score_str = f"{score:.0f}" if isinstance(score, (int, float)) else "—"
            lines.append(f"- **{w['company']}** · score {score_str} · {w.get('recommendation', '?')}")
        lines.append("")
    if stale_company:
        lines.append("## À surveiller")
        lines.append(f"- Pas d'analyse récente sur **{stale_company}**.")
    return {
        "fund_id": fund_id,
        "markdown": "\n".join(lines),
        "runs_this_week": len(recent_runs),
        "alerts": alerts,
        "wins": wins,
    }
