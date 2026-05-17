"""
Sidebar live-activity ticker. Returns the most recent ~10 audit events
across all agents, lightly normalized for display.
"""
from __future__ import annotations
from typing import Any

from fastapi import APIRouter, Query

from .. import audit_store
from ..fund_registry import normalize as _normalize_fund


router = APIRouter(prefix="/activity", tags=["activity"])


@router.get("/recent")
def recent_activity(
    fund_id: str = Query("zitouna"),
    limit: int = Query(10, ge=1, le=50),
) -> dict[str, Any]:
    fid = _normalize_fund(fund_id)
    events = audit_store.list_events(limit=limit * 3, fund_id=fid)
    # Pick the most relevant kinds.
    interesting = [
        e
        for e in events
        if e.get("kind") in ("tool_call", "run_start", "run_end")
    ][:limit]

    out: list[dict[str, Any]] = []
    for e in interesting:
        company = e.get("company") or "—"
        agent = e.get("agent") or "wakil"
        kind = e.get("kind")
        tool = e.get("tool")
        ts = e.get("ts")
        if kind == "tool_call" and tool:
            label = f"{agent} · {tool}"
            detail = company
        elif kind == "run_start":
            label = f"{agent} démarre"
            detail = company
        elif kind == "run_end":
            label = f"{agent} terminé"
            detail = company
        else:
            label = kind or "—"
            detail = company
        out.append({
            "id": e.get("id"),
            "label": label,
            "detail": detail,
            "agent": agent,
            "ts": ts,
        })
    return {"fund_id": fid, "items": out}
