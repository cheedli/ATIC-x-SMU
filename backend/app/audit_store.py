"""
SQLite-backed audit log for agent runs.

One row per event. `data` holds anything that isn't a top-level column
(prompt, input, result, deliverable, etc.) as a JSON blob.

Connections are short-lived and opened per call — fine for the volumes
we expect and avoids cross-thread issues with FastAPI's worker model.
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
    """True if `column` is present on `table`. Used for additive migrations."""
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
                CREATE TABLE IF NOT EXISTS audit_events (
                    id        INTEGER PRIMARY KEY AUTOINCREMENT,
                    ts        TEXT    NOT NULL,
                    kind      TEXT    NOT NULL,
                    run_id    TEXT,
                    agent     TEXT,
                    company   TEXT,
                    fund_id   TEXT    DEFAULT 'zitouna',
                    trigger   TEXT,
                    tool      TEXT,
                    ok        INTEGER,
                    ms        INTEGER,
                    data      TEXT
                )
                """
            )
            # Phase 0 additive migration: existing DBs need `fund_id`.
            if not _column_exists(conn, "audit_events", "fund_id"):
                conn.execute(
                    "ALTER TABLE audit_events ADD COLUMN fund_id TEXT DEFAULT 'zitouna'"
                )
                conn.execute(
                    "UPDATE audit_events SET fund_id = 'zitouna' WHERE fund_id IS NULL"
                )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_audit_run ON audit_events(run_id)"
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_audit_agent_ts ON audit_events(agent, ts)"
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_audit_fund ON audit_events(fund_id, ts)"
            )
        _initialised = True


_TOP_LEVEL = {"kind", "run_id", "agent", "company", "fund_id", "trigger", "tool", "ok", "ms", "ts"}


def record(event: dict[str, Any]) -> None:
    """Insert one audit event. Adds `ts` if missing."""
    _ensure_schema()
    ev = dict(event)
    ev.setdefault("ts", datetime.utcnow().isoformat(timespec="seconds"))
    extras = {k: v for k, v in ev.items() if k not in _TOP_LEVEL}
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO audit_events (ts, kind, run_id, agent, company, fund_id, trigger, tool, ok, ms, data)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                ev["ts"],
                ev.get("kind", ""),
                ev.get("run_id"),
                ev.get("agent"),
                ev.get("company"),
                ev.get("fund_id") or "zitouna",
                ev.get("trigger"),
                ev.get("tool"),
                1 if ev.get("ok") else 0 if "ok" in ev else None,
                ev.get("ms"),
                json.dumps(extras, default=str, ensure_ascii=False) if extras else None,
            ),
        )


def list_events(
    agent: str | None = None,
    limit: int = 200,
    fund_id: str | None = None,
) -> list[dict[str, Any]]:
    """Return most recent events first, optionally scoped to agent and/or fund."""
    _ensure_schema()
    clauses: list[str] = []
    params: list[Any] = []
    if agent:
        clauses.append("agent = ?")
        params.append(agent)
    if fund_id:
        clauses.append("fund_id = ?")
        params.append(fund_id)
    where = (" WHERE " + " AND ".join(clauses)) if clauses else ""
    params.append(limit)
    with _connect() as conn:
        rows = conn.execute(
            f"SELECT * FROM audit_events{where} ORDER BY id DESC LIMIT ?",
            tuple(params),
        ).fetchall()
    return [_row_to_event(r) for r in rows]


def list_runs(
    agent: str | None = None,
    limit: int = 50,
    fund_id: str | None = None,
) -> list[dict[str, Any]]:
    """
    Aggregate events into runs. Returns runs newest-first, each with
    its ordered list of step events (oldest-first inside the run).
    Optionally scoped to a specific agent and/or fund.
    """
    _ensure_schema()
    clauses: list[str] = ["run_id IS NOT NULL"]
    params: list[Any] = []
    if agent:
        clauses.append("agent = ?")
        params.append(agent)
    if fund_id:
        clauses.append("fund_id = ?")
        params.append(fund_id)
    params.append(limit)
    with _connect() as conn:
        run_ids = conn.execute(
            f"""
            SELECT run_id FROM audit_events
            WHERE {" AND ".join(clauses)}
            GROUP BY run_id
            ORDER BY MAX(id) DESC
            LIMIT ?
            """,
            tuple(params),
        ).fetchall()

        runs: list[dict[str, Any]] = []
        for row in run_ids:
            rid = row["run_id"]
            evs = conn.execute(
                "SELECT * FROM audit_events WHERE run_id = ? ORDER BY id ASC",
                (rid,),
            ).fetchall()
            runs.append(_aggregate_run(rid, [_row_to_event(e) for e in evs]))
    return runs


def count_events() -> int:
    _ensure_schema()
    with _connect() as conn:
        return conn.execute("SELECT COUNT(*) FROM audit_events").fetchone()[0]


# ── helpers ──────────────────────────────────────────────────────────────────

def _row_to_event(row: sqlite3.Row) -> dict[str, Any]:
    # Tolerate older SQLite rows that pre-date the fund_id column.
    keys = row.keys() if hasattr(row, "keys") else []
    fund_id = row["fund_id"] if "fund_id" in keys else None
    ev: dict[str, Any] = {
        "id": row["id"],
        "ts": row["ts"],
        "kind": row["kind"],
        "run_id": row["run_id"],
        "agent": row["agent"],
        "company": row["company"],
        "fund_id": fund_id or "zitouna",
        "trigger": row["trigger"],
        "tool": row["tool"],
        "ms": row["ms"],
    }
    if row["ok"] is not None:
        ev["ok"] = bool(row["ok"])
    if row["data"]:
        try:
            ev.update(json.loads(row["data"]))
        except json.JSONDecodeError:
            pass
    return {k: v for k, v in ev.items() if v is not None}


def _aggregate_run(run_id: str, events: list[dict[str, Any]]) -> dict[str, Any]:
    """Collapse events for one run into a UI-friendly object."""
    start = next((e for e in events if e["kind"] == "run_start"), None)
    end = next((e for e in events if e["kind"] == "run_end"), None)
    tools = [e for e in events if e["kind"] == "tool_call"]

    agent = (start or end or (tools[0] if tools else {})).get("agent")
    company = (start or end or {}).get("company")
    trigger = (start or {}).get("trigger") or "manual"
    started_at = (start or events[0])["ts"]
    finished_at = end["ts"] if end else None
    deliverable = (end or {}).get("deliverable")

    return {
        "id": run_id,
        "agent": agent,
        "company": company,
        "trigger": trigger,
        "started_at": started_at,
        "finished_at": finished_at,
        "deliverable": deliverable,
        "status": (end or {}).get("status") or ("running" if not end else "done"),
        "steps": [
            {
                "tool": e.get("tool"),
                "input": e.get("input"),
                "result": e.get("result"),
                "ok": e.get("ok", True),
                "ms": e.get("ms"),
                "ts": e["ts"],
            }
            for e in tools
        ],
    }
