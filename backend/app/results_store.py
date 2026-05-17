"""
SQLite-backed store for agent run results — the final markdown narrative
that an agent emits at the end of a run.

Keyed on (agent, company): we only keep the *latest* result per pair so the
workspace can display "the most recent analysis" without scrolling history.
A separate `run_id` column lets you trace it back to the audit trail.

Reuses the same DB file as audit_store (one SQLite file per process is fine
for our volumes).
"""
from __future__ import annotations
import json
import sqlite3
import threading
from datetime import datetime
from typing import Any

from .config import AUDIT_DB_PATH

_init_lock = threading.Lock()
_initialised = False


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(AUDIT_DB_PATH, isolation_level=None)
    conn.row_factory = sqlite3.Row
    return conn


def _column_exists(conn: sqlite3.Connection, table: str, column: str) -> bool:
    info = conn.execute(f"PRAGMA table_info({table})").fetchall()
    return any(row["name"] == column for row in info)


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
                CREATE TABLE IF NOT EXISTS agent_results (
                    id          INTEGER PRIMARY KEY AUTOINCREMENT,
                    run_id      TEXT    NOT NULL,
                    agent       TEXT    NOT NULL,
                    company     TEXT    NOT NULL,
                    fund_id     TEXT    DEFAULT 'zitouna',
                    markdown    TEXT    NOT NULL,
                    deliverable TEXT,
                    created_at  TEXT    NOT NULL
                )
                """
            )
            if not _column_exists(conn, "agent_results", "fund_id"):
                conn.execute(
                    "ALTER TABLE agent_results ADD COLUMN fund_id TEXT DEFAULT 'zitouna'"
                )
                conn.execute(
                    "UPDATE agent_results SET fund_id = 'zitouna' WHERE fund_id IS NULL"
                )
            if not _column_exists(conn, "agent_results", "dashboard"):
                conn.execute(
                    "ALTER TABLE agent_results ADD COLUMN dashboard TEXT"
                )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_results_agent_company ON agent_results(agent, company, id)"
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_results_fund ON agent_results(fund_id, company, id)"
            )
        _initialised = True


def save_result(
    *,
    run_id: str,
    agent: str,
    company: str,
    markdown: str,
    deliverable_filename: str | None = None,
    fund_id: str = "zitouna",
    dashboard: dict[str, Any] | None = None,
) -> None:
    """Persist the final markdown + optional dashboard for one run.

    Skips when both the markdown and the dashboard are empty.
    """
    has_markdown = bool(markdown and markdown.strip())
    if not has_markdown and not dashboard:
        return
    _ensure_schema()
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO agent_results (run_id, agent, company, fund_id, markdown, deliverable, dashboard, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                run_id,
                agent,
                company,
                fund_id or "zitouna",
                markdown or "",
                deliverable_filename,
                json.dumps(dashboard, default=str, ensure_ascii=False) if dashboard else None,
                datetime.utcnow().isoformat(timespec="seconds"),
            ),
        )


def _hydrate(row: sqlite3.Row | None) -> dict[str, Any] | None:
    """Convert a sqlite Row into a dict and parse the dashboard JSON."""
    if row is None:
        return None
    rec = dict(row)
    raw = rec.get("dashboard")
    if raw:
        try:
            rec["dashboard"] = json.loads(raw)
        except Exception:
            rec["dashboard"] = None
    else:
        rec["dashboard"] = None
    return rec


def get_latest(
    agent: str, company: str, fund_id: str | None = None
) -> dict[str, Any] | None:
    """Return the most recent result for (agent, company), or None.
    Optionally scope by fund_id; default (None) matches any fund.
    """
    _ensure_schema()
    with _connect() as conn:
        if fund_id:
            row = conn.execute(
                """
                SELECT run_id, agent, company, fund_id, markdown, deliverable, dashboard, created_at
                FROM agent_results
                WHERE agent = ? AND company = ? AND fund_id = ?
                ORDER BY id DESC
                LIMIT 1
                """,
                (agent, company, fund_id),
            ).fetchone()
        else:
            row = conn.execute(
                """
                SELECT run_id, agent, company, fund_id, markdown, deliverable, dashboard, created_at
                FROM agent_results
                WHERE agent = ? AND company = ?
                ORDER BY id DESC
                LIMIT 1
                """,
                (agent, company),
            ).fetchone()
    return _hydrate(row)


def list_for_company(
    company: str, fund_id: str | None = None
) -> list[dict[str, Any]]:
    """Return the latest result per agent for this company."""
    _ensure_schema()
    with _connect() as conn:
        if fund_id:
            rows = conn.execute(
                """
                SELECT r.run_id, r.agent, r.company, r.fund_id, r.markdown, r.deliverable, r.dashboard, r.created_at
                FROM agent_results r
                INNER JOIN (
                    SELECT agent, MAX(id) AS max_id
                    FROM agent_results
                    WHERE company = ? AND fund_id = ?
                    GROUP BY agent
                ) m ON r.id = m.max_id
                ORDER BY r.created_at DESC
                """,
                (company, fund_id),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT r.run_id, r.agent, r.company, r.fund_id, r.markdown, r.deliverable, r.dashboard, r.created_at
                FROM agent_results r
                INNER JOIN (
                    SELECT agent, MAX(id) AS max_id
                    FROM agent_results
                    WHERE company = ?
                    GROUP BY agent
                ) m ON r.id = m.max_id
                ORDER BY r.created_at DESC
                """,
                (company,),
            ).fetchall()
    return [r for r in (_hydrate(r) for r in rows) if r is not None]
