"""
SQLite-backed Decision Score store.

Two tables:
- `decision_scores`: one row per agent-run sub-score. Append-only, keyed by
  (fund_id, agent, company, run_id).
- `decision_composite`: one row per (fund_id, company). Upserted by
  `recompute_composite()` whenever a new sub-score arrives.

Reuses the same `_init_lock` / `_ensure_schema` / per-op `_connect` pattern
as audit_store and results_store. Shares the AUDIT_DB_PATH SQLite file.
"""
from __future__ import annotations
import json
import sqlite3
import threading
from datetime import datetime
from typing import Any

from .config import AUDIT_DB_PATH
from .scoring import SUB_COLUMNS, compose

_init_lock = threading.Lock()
_initialised = False


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(AUDIT_DB_PATH, isolation_level=None)
    conn.row_factory = sqlite3.Row
    return conn


def _ensure_schema() -> None:
    global _initialised
    if _initialised:
        return
    with _init_lock:
        if _initialised:
            return
        with _connect() as conn:
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS decision_scores (
                    id          INTEGER PRIMARY KEY AUTOINCREMENT,
                    run_id      TEXT    NOT NULL,
                    fund_id     TEXT    NOT NULL DEFAULT 'zitouna',
                    agent       TEXT    NOT NULL,
                    company     TEXT    NOT NULL,
                    sub_score   REAL    NOT NULL,
                    rationale   TEXT,
                    created_at  TEXT    NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_decision_scores_lookup
                ON decision_scores(fund_id, company, agent, id)
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS decision_composite (
                    fund_id        TEXT NOT NULL,
                    company        TEXT NOT NULL,
                    sub_financial  REAL,
                    sub_compliance REAL,
                    sub_esg        REAL,
                    sub_strategic  REAL,
                    rationale      TEXT,
                    composite      REAL,
                    recommendation TEXT,
                    partial        INTEGER NOT NULL DEFAULT 0,
                    computed_at    TEXT NOT NULL,
                    PRIMARY KEY (fund_id, company)
                )
                """
            )
        _initialised = True


# ── writes ──────────────────────────────────────────────────────────────────

def record_sub_score(
    *,
    run_id: str,
    fund_id: str,
    agent: str,
    company: str,
    sub_score: float,
    rationale: dict[str, Any] | None = None,
) -> None:
    """Persist one agent's sub-score for one company/run."""
    if sub_score is None:
        return
    _ensure_schema()
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO decision_scores
              (run_id, fund_id, agent, company, sub_score, rationale, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                run_id,
                fund_id or "zitouna",
                agent,
                company,
                float(sub_score),
                json.dumps(rationale or {}, ensure_ascii=False, default=str),
                datetime.utcnow().isoformat(timespec="seconds"),
            ),
        )


# Map of agent → sub-column for composite assembly. Strategic is computed
# from existing data (not from a single agent run) so it is recomputed in
# `recompute_composite` from scratch.
AGENT_TO_SUB_COL: dict[str, str] = {
    "rakib": "sub_financial",
    "hakim": "sub_compliance",
    "tahir": "sub_esg",
}


def _latest_sub_per_agent(
    conn: sqlite3.Connection, fund_id: str, company: str
) -> dict[str, dict[str, Any]]:
    """Return {agent: {sub_score, rationale}} for each agent's latest run."""
    rows = conn.execute(
        """
        SELECT s.agent, s.sub_score, s.rationale
        FROM decision_scores s
        INNER JOIN (
            SELECT agent, MAX(id) AS max_id
            FROM decision_scores
            WHERE fund_id = ? AND company = ?
            GROUP BY agent
        ) m ON s.id = m.max_id
        """,
        (fund_id, company),
    ).fetchall()
    out: dict[str, dict[str, Any]] = {}
    for r in rows:
        try:
            rationale = json.loads(r["rationale"]) if r["rationale"] else {}
        except json.JSONDecodeError:
            rationale = {}
        out[r["agent"]] = {"sub_score": float(r["sub_score"]), "rationale": rationale}
    return out


def recompute_composite(
    *,
    fund_id: str,
    company: str,
    strategic_score: float | None = None,
    strategic_rationale: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """
    Pull the latest per-agent sub-scores for (fund, company), combine them
    with the supplied strategic score, and upsert into decision_composite.
    Returns the upserted row as a dict.
    """
    _ensure_schema()
    fund_id = fund_id or "zitouna"
    with _connect() as conn:
        latest = _latest_sub_per_agent(conn, fund_id, company)

        subs: dict[str, float | None] = {
            "sub_financial": None,
            "sub_compliance": None,
            "sub_esg": None,
            "sub_strategic": strategic_score,
        }
        rationales: dict[str, Any] = {}
        for agent, col in AGENT_TO_SUB_COL.items():
            payload = latest.get(agent)
            if payload:
                subs[col] = payload["sub_score"]
                rationales[col] = payload["rationale"]
        if strategic_score is not None:
            rationales["sub_strategic"] = strategic_rationale or {
                "agent": "strategic",
                "headline": f"strategic = {strategic_score:.0f}",
            }

        result = compose(subs)
        rationale_blob = json.dumps(rationales, ensure_ascii=False, default=str)
        computed_at = datetime.utcnow().isoformat(timespec="seconds")

        conn.execute(
            """
            INSERT INTO decision_composite
              (fund_id, company, sub_financial, sub_compliance, sub_esg, sub_strategic,
               rationale, composite, recommendation, partial, computed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(fund_id, company) DO UPDATE SET
              sub_financial  = excluded.sub_financial,
              sub_compliance = excluded.sub_compliance,
              sub_esg        = excluded.sub_esg,
              sub_strategic  = excluded.sub_strategic,
              rationale      = excluded.rationale,
              composite      = excluded.composite,
              recommendation = excluded.recommendation,
              partial        = excluded.partial,
              computed_at    = excluded.computed_at
            """,
            (
                fund_id,
                company,
                subs["sub_financial"],
                subs["sub_compliance"],
                subs["sub_esg"],
                subs["sub_strategic"],
                rationale_blob,
                result["composite"],
                result["recommendation"],
                1 if result["partial"] else 0,
                computed_at,
            ),
        )

    return get_composite(fund_id=fund_id, company=company) or {}


# ── reads ───────────────────────────────────────────────────────────────────

def get_composite(*, fund_id: str, company: str) -> dict[str, Any] | None:
    """Return the latest composite row for (fund, company), or None."""
    _ensure_schema()
    with _connect() as conn:
        row = conn.execute(
            """
            SELECT * FROM decision_composite
            WHERE fund_id = ? AND company = ?
            """,
            (fund_id, company),
        ).fetchone()
    return _row_to_composite(row) if row else None


def list_composites(*, fund_id: str) -> list[dict[str, Any]]:
    """Return every composite row for one fund, newest computation first."""
    _ensure_schema()
    with _connect() as conn:
        rows = conn.execute(
            """
            SELECT * FROM decision_composite
            WHERE fund_id = ?
            ORDER BY computed_at DESC
            """,
            (fund_id,),
        ).fetchall()
    return [_row_to_composite(r) for r in rows]


def list_sub_scores(
    *, fund_id: str, company: str
) -> list[dict[str, Any]]:
    """Return historical sub-scores for one (fund, company), newest first."""
    _ensure_schema()
    with _connect() as conn:
        rows = conn.execute(
            """
            SELECT run_id, agent, sub_score, rationale, created_at
            FROM decision_scores
            WHERE fund_id = ? AND company = ?
            ORDER BY id DESC
            """,
            (fund_id, company),
        ).fetchall()
    out: list[dict[str, Any]] = []
    for r in rows:
        try:
            rat = json.loads(r["rationale"]) if r["rationale"] else {}
        except json.JSONDecodeError:
            rat = {}
        out.append(
            {
                "run_id": r["run_id"],
                "agent": r["agent"],
                "sub_score": float(r["sub_score"]),
                "rationale": rat,
                "created_at": r["created_at"],
            }
        )
    return out


def _row_to_composite(row: sqlite3.Row) -> dict[str, Any]:
    try:
        rationale = json.loads(row["rationale"]) if row["rationale"] else {}
    except json.JSONDecodeError:
        rationale = {}
    return {
        "fund_id": row["fund_id"],
        "company": row["company"],
        "sub_financial": row["sub_financial"],
        "sub_compliance": row["sub_compliance"],
        "sub_esg": row["sub_esg"],
        "sub_strategic": row["sub_strategic"],
        "rationale": rationale,
        "composite": row["composite"],
        "recommendation": row["recommendation"],
        "partial": bool(row["partial"]),
        "computed_at": row["computed_at"],
    }


__all__ = [
    "record_sub_score",
    "recompute_composite",
    "get_composite",
    "list_composites",
    "list_sub_scores",
    "SUB_COLUMNS",
]
