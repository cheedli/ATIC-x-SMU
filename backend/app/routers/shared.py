"""
Shared / cross-cutting endpoints:
  - GET /api/lighthouse  → sector observatory aggregates from real data
  - POST /api/stress     → apply macro shocks to real portfolio companies
  - GET /api/inbox       → list real .docx files in outputs/
  - GET /api/audit       → list real agent runs (in-memory ring buffer)
"""
from __future__ import annotations
from datetime import datetime
from typing import Any
from pathlib import Path

from fastapi import APIRouter
from pydantic import BaseModel

from ..config import OUTPUTS_DIR
from ..rag.structured import list_companies, get_company_financials
from ..rag.store import collection_stats
from .. import audit_store, inbox_state, replay_store, results_store
from .portfolio import _derive_status, _compute_distress


router = APIRouter(prefix="", tags=["shared"])


def record_audit(event: dict[str, Any]) -> None:
    """Called from the agent loop hook. Persists to SQLite."""
    audit_store.record(event)


# ── Lighthouse ───────────────────────────────────────────────────────────────

@router.get("/lighthouse")
def lighthouse() -> dict[str, Any]:
    """Aggregate observatory across the real Zitouna portfolio."""
    raw = list_companies()
    statuses = {"healthy": 0, "watch": 0, "stress": 0}
    fonds: dict[str, int] = {}
    cadres: dict[str, int] = {}
    sectors: dict[str, int] = {}

    total_rev_kdt = 0.0
    total_ebitda_kdt = 0.0
    total_invested_kdt = 0.0
    distress_total = 0.0
    distress_n = 0

    for c in raw:
        st = _derive_status(c["activity_status"])
        statuses[st] += 1
        fonds[c["fonds"] or "Autres"] = fonds.get(c["fonds"] or "Autres", 0) + 1
        cadres[c["cadre"] or "Autres"] = cadres.get(c["cadre"] or "Autres", 0) + 1

        fin = get_company_financials(c["name"])
        sec = (fin.get("raw") or {}).get("Secteur") or "Non renseigné"
        sectors[sec] = sectors.get(sec, 0) + 1

        rev = fin.get("metrics", {}).get("revenue", {})
        if rev:
            total_rev_kdt += rev.get(max(rev.keys()), 0)
        ebitda = fin.get("metrics", {}).get("ebitda", {})
        if ebitda:
            total_ebitda_kdt += ebitda.get(max(ebitda.keys()), 0)
        valeur_entree = (fin.get("raw") or {}).get("Valeur d'entrée")
        if isinstance(valeur_entree, (int, float)):
            total_invested_kdt += float(valeur_entree) / 1000

        score = _compute_distress(fin)
        distress_total += score
        distress_n += 1

    return {
        "as_of": datetime.utcnow().date().isoformat(),
        "portfolio_size": len(raw),
        "statuses": statuses,
        "fonds_distribution": fonds,
        "cadre_distribution": cadres,
        "sector_distribution": sectors,
        "total_last_revenue_mdt": round(total_rev_kdt / 1000, 1),
        "total_last_ebitda_mdt": round(total_ebitda_kdt / 1000, 1),
        "total_invested_mdt": round(total_invested_kdt, 1),
        "avg_distress_score": round(distress_total / max(1, distress_n), 3),
        "corpus_stats": collection_stats(),
    }


# ── Stress test ──────────────────────────────────────────────────────────────

class StressInput(BaseModel):
    fx_pct: float = 0          # TND devaluation
    rate_bps: float = 0        # interest rate spike
    energy_pct: float = 0      # energy shock
    sector_pct: float = 0      # sector growth collapse


SECTOR_SENSITIVITY = {
    "Manufacturing": {"fx": 0.6, "rate": 0.5, "energy": 0.7, "sector": 0.5},
    "Industries manufacturières": {"fx": 0.6, "rate": 0.5, "energy": 0.7, "sector": 0.5},
    "Agritech": {"fx": 0.4, "rate": 0.4, "energy": 0.5, "sector": 0.5},
    "Health": {"fx": 0.4, "rate": 0.4, "energy": 0.3, "sector": 0.3},
    "Cleantech": {"fx": 0.5, "rate": 0.4, "energy": 0.4, "sector": 0.5},
    "ICT": {"fx": 0.3, "rate": 0.4, "energy": 0.2, "sector": 0.6},
    "Services": {"fx": 0.4, "rate": 0.4, "energy": 0.5, "sector": 0.4},
}
DEFAULT_SENS = {"fx": 0.4, "rate": 0.4, "energy": 0.4, "sector": 0.4}


@router.post("/stress")
def stress_test(payload: StressInput) -> dict[str, Any]:
    """Apply macro shocks to all real portfolio companies."""
    companies = list_companies()
    out = []
    flipped = 0
    sector_impact: dict[str, dict[str, float]] = {}

    for c in companies:
        fin = get_company_financials(c["name"])
        base = _compute_distress(fin)
        sec = (fin.get("raw") or {}).get("Secteur") or "Non renseigné"
        sens = SECTOR_SENSITIVITY.get(sec, DEFAULT_SENS)

        shock = (
            sens["fx"] * payload.fx_pct
            + sens["rate"] * (payload.rate_bps / 100)
            + sens["energy"] * payload.energy_pct
            + sens["sector"] * payload.sector_pct
        ) / 100
        new_score = min(1.0, base + shock)
        delta = round(new_score - base, 3)

        if base < 0.6 and new_score >= 0.6:
            flipped += 1

        out.append({
            "id": c["id"],
            "name": c["name"],
            "sector": sec,
            "base_score": round(base, 3),
            "new_score": round(new_score, 3),
            "delta": delta,
            "fonds": c["fonds"],
        })

        s = sector_impact.setdefault(sec, {"sum": 0.0, "count": 0, "avg": 0.0})
        s["sum"] += delta
        s["count"] += 1

    for sec, v in sector_impact.items():
        v["avg"] = round(v["sum"] / max(1, v["count"]), 3)

    avg_delta = round(sum(c["delta"] for c in out) / max(1, len(out)), 3)
    return {
        "shocks_applied": payload.model_dump(),
        "companies": out,
        "summary": {
            "flipped_to_red": flipped,
            "avg_distress_delta": avg_delta,
            "sector_impact": {k: v["avg"] for k, v in sector_impact.items()},
        },
    }


# ── Inbox (real generated files) ─────────────────────────────────────────────

AGENT_BY_PREFIX = {
    "advisory": "rakib",
    "ctaf_sar": "hakim",
    "esg": "tahir",
    "exit_teaser": "khariq",
}

DOC_TYPE = {
    "advisory": "advisory",
    "ctaf_sar": "ctaf",
    "esg": "esg",
    "exit_teaser": "exit-teaser",
}


@router.get("/inbox")
def list_inbox(status: str | None = None) -> list[dict[str, Any]]:
    """List every generated .docx in outputs/ as an inbox item."""
    if not OUTPUTS_DIR.exists():
        return []
    signed = inbox_state.signed_filenames()
    items: list[dict[str, Any]] = []
    for p in sorted(OUTPUTS_DIR.iterdir(), key=lambda x: x.stat().st_mtime, reverse=True):
        if not p.is_file() or p.suffix not in (".docx", ".pdf", ".xlsx"):
            continue
        prefix = next((k for k in AGENT_BY_PREFIX if p.name.startswith(k)), "advisory")
        is_signed = p.name in signed
        items.append({
            "id": p.stem,
            "filename": p.name,
            "agent": AGENT_BY_PREFIX.get(prefix, "rakib"),
            "type": DOC_TYPE.get(prefix, "advisory"),
            "size_bytes": p.stat().st_size,
            "created_at": datetime.fromtimestamp(p.stat().st_mtime).isoformat(timespec="seconds"),
            "url": f"/api/files/{p.name}",
            "fmt": p.suffix.lstrip("."),
            "status": "signed" if is_signed else "ready",
            "signed_at": inbox_state.signed_at(p.name) if is_signed else None,
        })
    if status:
        items = [i for i in items if i["status"] == status]
    return items


@router.post("/inbox/{filename}/sign")
def sign_inbox_item(filename: str) -> dict[str, Any]:
    """Mark a deliverable as signed."""
    if "/" in filename or ".." in filename:
        return {"error": "invalid filename"}
    return inbox_state.mark_signed(filename)


@router.post("/inbox/{filename}/unsign")
def unsign_inbox_item(filename: str) -> dict[str, Any]:
    """Reverse the sign (used by Edit, since editing should re-open for review)."""
    if "/" in filename or ".." in filename:
        return {"error": "invalid filename"}
    inbox_state.unmark_signed(filename)
    return {"filename": filename, "signed_at": None}


# ── Audit trail (real runs recorded by agent loop) ───────────────────────────

@router.get("/audit")
def list_audit(agent: str | None = None, limit: int = 200) -> list[dict[str, Any]]:
    """Flat event stream. Newest first."""
    return audit_store.list_events(agent=agent, limit=limit)


@router.get("/audit/runs")
def list_audit_runs(agent: str | None = None, limit: int = 50) -> list[dict[str, Any]]:
    """Events aggregated into runs, ready for the audit UI."""
    return audit_store.list_runs(agent=agent, limit=limit)


# ── Persisted agent results (markdown narratives) ────────────────────────────

@router.get("/results/{agent}/{company}")
def get_agent_result(agent: str, company: str) -> dict[str, Any] | None:
    """Return the most recent persisted result for (agent, company), or null."""
    return results_store.get_latest(agent, company)


@router.get("/results/company/{company}")
def list_company_results(company: str) -> list[dict[str, Any]]:
    """Latest result per agent for one company."""
    return results_store.list_for_company(company)


# ── Run replay (audit → ActivityItem reconstruction) ─────────────────────────

@router.get("/replay/{run_id}")
def replay_run(run_id: str) -> dict[str, Any]:
    """Return a synthesized item list reconstructing the original SSE stream."""
    payload = replay_store.replay_run(run_id)
    if not payload:
        return {"error": f"run {run_id} not found"}
    return payload


@router.get("/replay/latest/{agent}/{company}")
def replay_latest(agent: str, company: str) -> dict[str, Any]:
    """Shortcut: find the latest run for (agent, company) and replay it."""
    run_id = replay_store.latest_run_id(agent, company)
    if not run_id:
        return {"error": "no run for this agent/company"}
    payload = replay_store.replay_run(run_id)
    return payload or {"error": "run not found"}
