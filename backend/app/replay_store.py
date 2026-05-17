"""
Run replay reconstruction.

Given a `run_id`, produce a list of "activity items" the frontend can feed
back into the existing faux-OS animation components — the same shape that
the live SSE stream produces, but materialized from SQLite.

Thinking blocks are not stored in audit_events (the agent loop only logs
run_start / tool_call / run_end). We pull the markdown narrative from
`agent_results` instead and split it on blank-line boundaries so the
replay shows roughly the same per-chunk pacing.

Output shape (per item):
  {
    "kind": "thinking" | "tool",
    "id":   string,
    # for kind=tool:
    "name": string,
    "input": dict,
    "status": "ok" | "fail",
    "ms": int,
    "result": "short string preview",
    "rawResult": dict,
    # for kind=thinking:
    "text": string,
    # original timestamp from audit / synthetic for thinking
    "ts": ISO string,
  }
"""
from __future__ import annotations
import json
from typing import Any

from . import audit_store, results_store


def _short_result(result: Any, max_len: int = 100) -> str:
    """One-line preview used by the live LiveActivity panel."""
    if not isinstance(result, dict):
        return str(result)[:max_len]
    if "error" in result:
        return str(result["error"])[:max_len]
    keys = list(result.keys())
    if not keys:
        return "ok"
    parts = []
    for k in keys[:3]:
        v = result[k]
        if isinstance(v, (int, float)):
            parts.append(f"{k}={v}")
        elif isinstance(v, str):
            parts.append(f'{k}="{v[:30]}"')
        elif isinstance(v, list):
            parts.append(f"{k}[{len(v)}]")
        elif isinstance(v, dict):
            parts.append(f"{k}{{…}}")
        else:
            parts.append(f"{k}={v}")
    return " · ".join(parts)[:max_len]


def replay_run(run_id: str) -> dict[str, Any] | None:
    """
    Return `{run, items: [...]}` for a given run_id, or None if not found.
    """
    # Find the run record via list_runs (no scoping needed since run_ids are global).
    runs = audit_store.list_runs(limit=500)
    run = next((r for r in runs if r["id"] == run_id), None)
    if not run:
        return None

    items: list[dict[str, Any]] = []

    # Pull the markdown narrative if we have a stored result, split into
    # rough chunks to interleave with tool calls.
    markdown_blocks: list[str] = []
    if run.get("agent") and run.get("company"):
        latest = results_store.get_latest(run["agent"], run["company"])
        if latest and latest.get("markdown"):
            md = str(latest["markdown"]).strip()
            if md:
                markdown_blocks = [b.strip() for b in md.split("\n\n") if b.strip()]

    # Interleave: half the thinking blocks before the first tool, the rest
    # spread evenly between tool calls.
    steps = run.get("steps") or []
    # Determine split point so the first ~half of thinking lands before tools
    first_block_count = max(1, len(markdown_blocks) // 2) if markdown_blocks else 0
    pre_blocks = markdown_blocks[:first_block_count]
    rest_blocks = markdown_blocks[first_block_count:]

    for i, blk in enumerate(pre_blocks):
        items.append({
            "kind": "thinking",
            "id": f"{run_id}-pre-{i}",
            "text": blk,
            "ts": run.get("started_at"),
        })

    # Distribute remaining markdown blocks between tool steps
    per_gap = max(1, (len(rest_blocks) // max(1, len(steps))))
    block_cursor = 0
    for step_idx, step in enumerate(steps):
        # Tool item, finalized
        ok = bool(step.get("ok"))
        raw = step.get("result")
        if isinstance(raw, str):
            try:
                raw_obj = json.loads(raw)
            except json.JSONDecodeError:
                raw_obj = raw
        else:
            raw_obj = raw
        items.append({
            "kind": "tool",
            "id": f"{run_id}-tool-{step_idx}",
            "name": step.get("tool", ""),
            "input": step.get("input") or {},
            "status": "ok" if ok else "fail",
            "ms": step.get("ms") or 0,
            "result": _short_result(raw_obj),
            "rawResult": raw_obj if isinstance(raw_obj, dict) else None,
            "ts": step.get("ts"),
        })
        # Insert a markdown block after each tool if we have any left
        for _ in range(per_gap):
            if block_cursor < len(rest_blocks):
                items.append({
                    "kind": "thinking",
                    "id": f"{run_id}-mid-{block_cursor}",
                    "text": rest_blocks[block_cursor],
                    "ts": step.get("ts"),
                })
                block_cursor += 1

    # Anything left over goes at the end
    while block_cursor < len(rest_blocks):
        items.append({
            "kind": "thinking",
            "id": f"{run_id}-tail-{block_cursor}",
            "text": rest_blocks[block_cursor],
            "ts": run.get("finished_at"),
        })
        block_cursor += 1

    return {
        "run": {
            "id": run["id"],
            "agent": run.get("agent"),
            "company": run.get("company"),
            "fund_id": run.get("fund_id") or "zitouna",
            "started_at": run.get("started_at"),
            "finished_at": run.get("finished_at"),
            "deliverable": run.get("deliverable"),
            "status": run.get("status"),
        },
        "items": items,
    }


def latest_run_id(agent: str, company: str) -> str | None:
    """Find the most recent run id for (agent, company), or None."""
    runs = audit_store.list_runs(agent=agent, limit=50)
    for r in runs:
        if r.get("company") == company:
            return r["id"]
    return None
