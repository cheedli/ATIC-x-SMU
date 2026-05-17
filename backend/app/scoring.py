"""
Decision Score math — pure functions, no side effects.

For each agent's tool results, extract a normalized "higher = better" sub-score
in [0, 100]. Combine the four sub-scores into a composite + recommendation
band. When fewer than 2 sub-scores exist, the composite is undefined and the
recommendation is INCOMPLETE.

This module is intentionally side-effect-free so it's trivial to unit-test
and so the decision_store module can call it from inside its lock without
risking deadlocks.
"""
from __future__ import annotations
from typing import Any, Iterable


# ── Recommendation bands ─────────────────────────────────────────────────────

INVEST_FLOOR = 72.0
MONITOR_FLOOR = 55.0
ENGAGE_FLOOR = 35.0


def band_for(composite: float | None) -> str:
    """Return the recommendation band for a 0-100 composite, or INCOMPLETE."""
    if composite is None:
        return "INCOMPLETE"
    if composite >= INVEST_FLOOR:
        return "INVEST"
    if composite >= MONITOR_FLOOR:
        return "MONITOR"
    if composite >= ENGAGE_FLOOR:
        return "ENGAGE"
    return "EXIT"


# ── Sub-score weights (sum = 1.0) ────────────────────────────────────────────

WEIGHTS: dict[str, float] = {
    "sub_financial": 0.35,
    "sub_compliance": 0.30,
    "sub_esg": 0.25,
    "sub_strategic": 0.10,
}

# Agent → sub-score column. Khariq (exit) maps to the strategic pillar:
# exit-readiness *is* the strategic signal at the portfolio-company level.
# `strategic_proxy` remains as a fallback when no Khariq run is available.
AGENT_TO_SUB: dict[str, str] = {
    "rakib": "sub_financial",
    "hakim": "sub_compliance",
    "tahir": "sub_esg",
    "khariq": "sub_strategic",
}


# ── Sub-score extraction from tool results ──────────────────────────────────

def extract_sub_score(
    agent: str, tool_results: dict[str, dict[str, Any]]
) -> tuple[float | None, dict[str, Any]]:
    """
    Given an agent id and `tool_results` (a {tool_name: last_result} map for
    that agent's run), return `(score_0_to_100, rationale_dict)`.

    Returns (None, {"reason": "..."}) when the expected headline tool didn't
    run or its result is malformed.
    """
    if agent == "rakib":
        r = tool_results.get("compute_distress_score") or tool_results.get(
            "compute_distress_from_fec"
        )
        if not isinstance(r, dict):
            return None, {"reason": "compute_distress_score did not run"}
        try:
            distress = float(r.get("distress_score"))
        except (TypeError, ValueError):
            return None, {"reason": "distress_score missing or not numeric"}
        score = max(0.0, min(100.0, 100.0 * (1.0 - distress)))
        rationale = {
            "agent": "rakib",
            "headline": f"distress = {distress:.2f}",
            "interpretation": r.get("interpretation"),
            "drivers": _rakib_drivers(r.get("components") or {}),
        }
        return score, rationale

    if agent == "hakim":
        r = tool_results.get("build_ubo_graph")
        if not isinstance(r, dict):
            return None, {"reason": "build_ubo_graph did not run"}
        try:
            risk = float(r.get("composite_risk"))
        except (TypeError, ValueError):
            return None, {"reason": "composite_risk missing or not numeric"}
        score = max(0.0, min(100.0, 100.0 * (1.0 - risk)))
        ubos = r.get("ubos") or []
        hit_count = sum(
            1
            for u in ubos
            if isinstance(u, dict) and (u.get("screening") or {}).get("hits")
        )
        rationale = {
            "agent": "hakim",
            "headline": f"composite_risk = {risk:.2f}",
            "ubo_count": r.get("ubo_count"),
            "hits": hit_count,
        }
        return score, rationale

    if agent == "tahir":
        r = tool_results.get("score_un_gc_principles")
        if not isinstance(r, dict):
            return None, {"reason": "score_un_gc_principles did not run"}
        try:
            composite = float(r.get("composite_score"))
        except (TypeError, ValueError):
            return None, {"reason": "composite_score missing or not numeric"}
        score = max(0.0, min(100.0, 100.0 * composite))
        rationale = {
            "agent": "tahir",
            "headline": f"composite_score = {composite:.2f}",
            "dfi_ready": bool(r.get("dfi_ready")),
            "weakest": _tahir_weakest(r.get("principles") or {}),
        }
        return score, rationale

    if agent == "khariq":
        r = tool_results.get("score_exit_readiness")
        if not isinstance(r, dict):
            return None, {"reason": "score_exit_readiness did not run"}
        try:
            readiness = float(r.get("exit_readiness"))
        except (TypeError, ValueError):
            return None, {"reason": "exit_readiness missing or not numeric"}
        score = max(0.0, min(100.0, 100.0 * readiness))
        rationale = {
            "agent": "khariq",
            "headline": f"exit_readiness = {readiness:.2f}",
            "verdict": r.get("verdict"),
            "years_held": (r.get("components") or {}).get("years_held"),
        }
        return score, rationale

    return None, {"reason": f"no sub-score extractor for agent={agent}"}


def _rakib_drivers(components: dict[str, Any]) -> list[str]:
    out: list[str] = []
    rev = components.get("revenue_delta_pct")
    eb = components.get("ebitda_delta_pct")
    rn = components.get("last_net_income")
    if isinstance(rev, (int, float)):
        out.append(f"revenue Δ = {rev:+.1f}%")
    if isinstance(eb, (int, float)):
        out.append(f"EBITDA Δ = {eb:+.1f}%")
    if isinstance(rn, (int, float)) and rn < 0:
        out.append(f"net income négatif ({rn:,.0f})")
    return out[:3]


def _tahir_weakest(principles: dict[str, Any]) -> str | None:
    """Return the lowest-scoring principle key, e.g. 'P4'."""
    items = []
    for key, val in (principles or {}).items():
        if isinstance(val, dict) and isinstance(val.get("score"), (int, float)):
            items.append((float(val["score"]), key))
    if not items:
        return None
    items.sort()
    return items[0][1]


# ── Strategic proxy ─────────────────────────────────────────────────────────

def strategic_proxy(
    company_row: dict[str, Any] | None,
    rakib_result: dict[str, Any] | None,
    tahir_result: dict[str, Any] | None,
) -> tuple[float, dict[str, Any]]:
    """
    Strategic score derived from existing data, used as a fallback when no
    Khariq run is available. Returns (score_0_to_100, rationale).

    +50 baseline
    +20 if `cadre` mentions FIS or `Export` is True
    +15 if Rakib's compare_to_business_plan shows positive growth
    +15 if Tahir's dfi_ready is true
    """
    score = 50.0
    drivers: list[str] = []

    cadre = ""
    if isinstance(company_row, dict):
        cadre = str(company_row.get("Cadre Récap") or company_row.get("cadre") or "")
        is_exporter = bool(
            company_row.get("Export") is True
            or "exportateur" in str(company_row.get("Régime") or "").lower()
        )
    else:
        is_exporter = False

    if "FIS" in cadre.upper() or is_exporter:
        score += 20.0
        drivers.append("FIS-cadre / export-oriented")

    if isinstance(rakib_result, dict):
        bp = rakib_result.get("growth_rates") or {}
        if isinstance(bp, dict) and bp and all(
            isinstance(v, (int, float)) and v >= 0 for v in bp.values()
        ):
            score += 15.0
            drivers.append("BP growth ≥ 0")

    if isinstance(tahir_result, dict) and tahir_result.get("dfi_ready"):
        score += 15.0
        drivers.append("DFI-ready")

    return min(score, 100.0), {
        "agent": "strategic",
        "headline": f"strategic = {score:.0f}",
        "drivers": drivers or ["baseline only"],
    }


# ── Composite ───────────────────────────────────────────────────────────────

SUB_COLUMNS = ("sub_financial", "sub_compliance", "sub_esg", "sub_strategic")


def compose(subs: dict[str, float | None]) -> dict[str, Any]:
    """
    Given a {sub_column: value_or_None} map, compute the weighted composite,
    recommendation band, and `partial` flag. Re-normalizes weights over the
    present pillars when some are missing.

    Returns: {"composite": float|None, "recommendation": str, "partial": bool}
    """
    present: list[tuple[str, float]] = [
        (k, float(v))
        for k, v in subs.items()
        if k in WEIGHTS and isinstance(v, (int, float))
    ]
    if len(present) < 2:
        return {"composite": None, "recommendation": "INCOMPLETE", "partial": True}

    total_weight = sum(WEIGHTS[k] for k, _ in present)
    if total_weight <= 0:
        return {"composite": None, "recommendation": "INCOMPLETE", "partial": True}

    composite = sum(WEIGHTS[k] * v for k, v in present) / total_weight
    composite = max(0.0, min(100.0, round(composite, 1)))
    partial = len(present) < len(SUB_COLUMNS)
    return {
        "composite": composite,
        "recommendation": band_for(composite),
        "partial": partial,
    }


def iter_sub_columns() -> Iterable[str]:
    return iter(SUB_COLUMNS)
