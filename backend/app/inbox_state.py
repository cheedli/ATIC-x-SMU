"""
SQLite-backed inbox state — currently just the `signed` flag per filename.

Files in `outputs/` are immutable artefacts. The inbox endpoint joins those
filenames against this table to surface `status: "signed"` when the user has
signed off on a given deliverable.

Same DB file as audit_store / results_store.
"""
from __future__ import annotations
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
                CREATE TABLE IF NOT EXISTS inbox_state (
                    filename   TEXT PRIMARY KEY,
                    fund_id    TEXT DEFAULT 'zitouna',
                    signed_at  TEXT NOT NULL
                )
                """
            )
            if not _column_exists(conn, "inbox_state", "fund_id"):
                conn.execute(
                    "ALTER TABLE inbox_state ADD COLUMN fund_id TEXT DEFAULT 'zitouna'"
                )
                conn.execute(
                    "UPDATE inbox_state SET fund_id = 'zitouna' WHERE fund_id IS NULL"
                )
        _initialised = True


def mark_signed(filename: str, fund_id: str = "zitouna") -> dict[str, Any]:
    _ensure_schema()
    ts = datetime.utcnow().isoformat(timespec="seconds")
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO inbox_state (filename, fund_id, signed_at) VALUES (?, ?, ?)
            ON CONFLICT(filename) DO UPDATE SET signed_at = excluded.signed_at, fund_id = excluded.fund_id
            """,
            (filename, fund_id or "zitouna", ts),
        )
    return {"filename": filename, "signed_at": ts, "fund_id": fund_id or "zitouna"}


def unmark_signed(filename: str) -> None:
    _ensure_schema()
    with _connect() as conn:
        conn.execute("DELETE FROM inbox_state WHERE filename = ?", (filename,))


def signed_filenames() -> set[str]:
    _ensure_schema()
    with _connect() as conn:
        rows = conn.execute("SELECT filename FROM inbox_state").fetchall()
    return {r["filename"] for r in rows}


def signed_at(filename: str) -> str | None:
    _ensure_schema()
    with _connect() as conn:
        row = conn.execute(
            "SELECT signed_at FROM inbox_state WHERE filename = ?", (filename,)
        ).fetchone()
    return row["signed_at"] if row else None
