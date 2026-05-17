"""
Real agent run with Claude tool_use and SSE streaming.

POST /api/agents/run  → triggers a run, returns immediately with the run id
GET  /api/agents/stream?agent=rakib&company=Société A → SSE stream
GET  /api/files/{filename} → download generated .docx
"""
from __future__ import annotations
import json
from pathlib import Path
from typing import AsyncIterator

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel

from ..config import OUTPUTS_DIR
from ..agents.loop import run_agent, AGENTS
from ..logging_setup import get_logger

log = get_logger("agent_run")


router = APIRouter(prefix="/agents", tags=["agents"])


class AgentRunRequest(BaseModel):
    agent: str
    company: str
    trigger: str = "manual"


@router.get("/")
def list_agents():
    return {"agents": list(AGENTS.keys())}


@router.get("/stream")
async def stream(
    agent: str = Query(...),
    company: str = Query(...),
    trigger: str = Query("manual"),
    fund_id: str = Query("zitouna"),
) -> StreamingResponse:
    """Server-Sent Events stream of an agent run."""
    if agent not in AGENTS:
        raise HTTPException(status_code=400, detail=f"Unknown agent: {agent}")

    prompt = _build_prompt(agent, company, trigger)

    async def event_stream() -> AsyncIterator[bytes]:
        log.info(
            "SSE open · agent=%s company=%s trigger=%s fund=%s",
            agent, company, trigger, fund_id,
        )
        events = 0
        yield _sse({"kind": "start", "agent": agent, "company": company, "fund_id": fund_id})
        try:
            for event in run_agent(
                agent, prompt, company=company, trigger=trigger, fund_id=fund_id,
            ):
                events += 1
                yield _sse(event)
                if event.get("kind") in ("done", "error"):
                    break
        except Exception as e:
            log.exception("SSE error")
            yield _sse({"kind": "error", "message": f"{type(e).__name__}: {e}"})
        log.info("SSE close · agent=%s company=%s · %d events", agent, company, events)

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


def _sse(payload: dict) -> bytes:
    return f"data: {json.dumps(payload, ensure_ascii=False, default=str)}\n\n".encode("utf-8")


def _build_prompt(agent: str, company: str, trigger: str) -> str:
    if agent == "rakib":
        return (
            f"Trigger: {trigger}. Analyse the portfolio company '{company}' end-to-end. "
            f"Pull its financials, compute the distress score, compare to business plan, "
            f"retrieve relevant OCA/policy clauses, and produce a finished advisory letter "
            f"for the investment committee. Write everything in French. Be specific with "
            f"numbers and cite the actual source documents."
        )
    if agent == "hakim":
        return (
            f"Trigger: {trigger}. Run the full KYC / AML / CTF / CFP analysis on the "
            f"counterparty '{company}'. Build the UBO graph, screen every node, parse "
            f"the APII declaration, retrieve relevant CMF/regulatory clauses, and if "
            f"the analysis surfaces hits or offshore structures, produce the CTAF SAR "
            f"declaration. Write everything in French."
        )
    if agent == "tahir":
        return (
            f"Trigger: {trigger}. Produce the DFI-ready ESG profile for '{company}'. "
            f"Fetch the company profile, extract ESG signals, score the 10 UN Global "
            f"Compact principles, dig deeper on any weak principle, and produce the "
            f"ESG narrative .docx. Audience: EIB / Proparco. Language: French."
        )
    if agent == "khariq":
        return (
            f"Trigger: {trigger}. Run the full exit analysis on '{company}'. Score "
            f"exit-readiness, identify potential acquirers matching the company's "
            f"sector and scale, compute the indicative waterfall on a realistic "
            f"target price, retrieve relevant exit-policy excerpts, and produce "
            f"the exit teaser for the IC. Write everything in French."
        )
    return f"Run the {agent} agent on '{company}'. Trigger: {trigger}."


# ── File download ────────────────────────────────────────────────────────────

file_router = APIRouter(prefix="/files", tags=["files"])


@file_router.get("/{filename}")
def download_file(filename: str):
    # Basic path safety: no slashes/traversal
    if "/" in filename or ".." in filename:
        raise HTTPException(status_code=400, detail="Invalid filename")
    path = OUTPUTS_DIR / filename
    if not path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    media_type = {
        ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ".pdf": "application/pdf",
        ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }.get(path.suffix, "application/octet-stream")
    return FileResponse(path, media_type=media_type, filename=filename)


@file_router.get("/")
def list_files():
    out = []
    if OUTPUTS_DIR.exists():
        for p in sorted(OUTPUTS_DIR.iterdir(), key=lambda x: x.stat().st_mtime, reverse=True):
            if p.is_file():
                out.append({
                    "filename": p.name,
                    "size_bytes": p.stat().st_size,
                    "url": f"/api/files/{p.name}",
                })
    return out
