"""
Ask Wakil — the ⌘K command bar.

POST /api/ask-wakil  → SSE stream

Each request runs a short Claude tool-use loop with FIVE tools:
  - navigate(route)            client navigates to a known route
  - run_agent(agent, company)  client launches an agent run
  - filter_portfolio(criteria) client applies a portfolio filter
  - compare(companies)         client opens /app/compare with 2-3 cos
  - answer(markdown)           client renders markdown in the modal

The model can call any subset; the loop terminates as soon as Claude
emits an `answer` action or hits the 3-round safety cap. Actions are
emitted as JSON envelopes in the SSE stream so the frontend can dispatch
them as they arrive.

Safety:
  - `route` is enum-restricted to the list sent in `available_routes`
  - `agent` is enum-restricted to {rakib, hakim, tahir, khariq}
  - `company` is fuzzy-matched against the active fund's portfolio; bad
    matches are rewritten to an `answer` action with a suggestion
  - `run_agent` capped at 1 invocation per request
  - 3-round hard cap; round 3 forces an answer prompt
"""
from __future__ import annotations
import json
from typing import Any, AsyncIterator

from anthropic import Anthropic
from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from rapidfuzz import process

from ..config import ANTHROPIC_API_KEY, MODEL
from ..fund_registry import normalize as _normalize_fund
from ..logging_setup import get_logger
from ..rag import structured

log = get_logger("ask_wakil")

router = APIRouter(prefix="/ask-wakil", tags=["ask-wakil"])


KNOWN_AGENTS = ["rakib", "hakim", "tahir", "khariq"]
DEFAULT_ROUTES = [
    "/app",
    "/app/compare",
    "/app/lighthouse",
    "/app/stress",
    "/app/inbox",
    "/app/audit",
    "/app/hakim",
    "/app/rakib",
    "/app/tahir",
    "/app/khariq",
]


class AskWakilRequest(BaseModel):
    query: str
    fund_id: str | None = None
    current_route: str | None = None
    current_company: str | None = None
    available_routes: list[str] | None = None


def _tools(routes: list[str]) -> list[dict[str, Any]]:
    return [
        {
            "name": "navigate",
            "description": (
                "Navigate the user to one of the app's pages. Only call this "
                "when answering would require the user to be on a different "
                "screen (e.g. to compare companies, to view the audit trail)."
            ),
            "input_schema": {
                "type": "object",
                "required": ["route"],
                "properties": {
                    "route": {"type": "string", "enum": routes},
                },
            },
        },
        {
            "name": "run_agent",
            "description": (
                "Launch one of the four specialist agents on a portfolio "
                "company. Use this only when the user explicitly asks for "
                "an analysis to be run."
            ),
            "input_schema": {
                "type": "object",
                "required": ["agent", "company"],
                "properties": {
                    "agent": {"type": "string", "enum": KNOWN_AGENTS},
                    "company": {"type": "string"},
                },
            },
        },
        {
            "name": "filter_portfolio",
            "description": (
                "Apply filters to the portfolio list (then navigate to /app). "
                "Use when the user asks to see a subset of companies."
            ),
            "input_schema": {
                "type": "object",
                "properties": {
                    "status": {
                        "type": "string",
                        "enum": ["healthy", "watch", "stress", "attention"],
                    },
                    "min_decision": {"type": "integer", "minimum": 0, "maximum": 100},
                    "max_decision": {"type": "integer", "minimum": 0, "maximum": 100},
                    "search": {"type": "string"},
                },
            },
        },
        {
            "name": "compare",
            "description": (
                "Open the comparison view with 2 or 3 companies side-by-side. "
                "Use when the user asks to compare specific companies."
            ),
            "input_schema": {
                "type": "object",
                "required": ["companies"],
                "properties": {
                    "companies": {
                        "type": "array",
                        "minItems": 2,
                        "maxItems": 3,
                        "items": {"type": "string"},
                    },
                },
            },
        },
        {
            "name": "answer",
            "description": (
                "Provide the markdown answer the user will see in the command "
                "bar. ALWAYS call this exactly once before ending the turn, "
                "even if you also called other tools. The markdown can use "
                "headings, bullet lists, bold/italic, code, tables."
            ),
            "input_schema": {
                "type": "object",
                "required": ["markdown"],
                "properties": {
                    "markdown": {"type": "string"},
                },
            },
        },
    ]


def _system_prompt(fund_id: str, current_route: str | None, current_company: str | None) -> str:
    return (
        "You are Wakil's command-bar assistant for a Tunisian private equity "
        f"fund (currently scoped to fund_id='{fund_id}'). The user types a "
        "short question or instruction in French (or English). You answer by "
        "calling the provided tools.\n\n"
        f"Current page: {current_route or 'unknown'}.\n"
        f"Current company: {current_company or 'none'}.\n\n"
        "Rules:\n"
        " 1. You MUST call the `answer` tool exactly once with a French "
        "    markdown response before ending your turn. The markdown is what "
        "    the user reads.\n"
        " 2. Call `navigate`, `run_agent`, `filter_portfolio`, or `compare` "
        "    ONLY when the user's intent maps cleanly to one of them. Do not "
        "    invent actions.\n"
        " 3. `run_agent` may be called at most once per request.\n"
        " 4. Company names must be drawn from the active fund's portfolio. "
        "    If the user mentions a company that doesn't exist, do NOT call "
        "    run_agent or compare; instead, suggest the closest match in your "
        "    `answer`.\n"
        " 5. Be terse. The user typed one line. Don't lecture. 3-6 sentences "
        "    of markdown is plenty.\n"
        " 6. NEVER use emojis. Plain text only.\n"
    )


def _resolve_company(name: str, fund_id: str) -> tuple[str | None, str | None]:
    """
    Return `(resolved_name, suggestion)`. If the input matches a portfolio
    company exactly or fuzzy ≥ 85, return that name. Otherwise return None
    and the closest suggestion (or None if portfolio empty).
    """
    try:
        companies = [c["name"] for c in structured.list_companies()]
    except Exception:
        return None, None
    if not companies:
        return None, None
    if name in companies:
        return name, None
    match = process.extractOne(name, companies)
    if not match:
        return None, None
    suggested, score, _ = match
    if score >= 85:
        return suggested, None
    return None, suggested


def _sse(payload: dict) -> bytes:
    return f"data: {json.dumps(payload, ensure_ascii=False, default=str)}\n\n".encode("utf-8")


@router.post("")
@router.post("/")
async def ask_wakil(req: AskWakilRequest) -> StreamingResponse:
    if not ANTHROPIC_API_KEY:
        async def err() -> AsyncIterator[bytes]:
            yield _sse({
                "kind": "answer",
                "markdown": "L'API Claude n'est pas configurée (ANTHROPIC_API_KEY manquante).",
            })
            yield _sse({"kind": "done"})
        return StreamingResponse(err(), media_type="text/event-stream")

    fund_id = _normalize_fund(req.fund_id)
    routes = req.available_routes or DEFAULT_ROUTES
    tools = _tools(routes)
    system = _system_prompt(fund_id, req.current_route, req.current_company)
    client = Anthropic(api_key=ANTHROPIC_API_KEY)

    async def event_stream() -> AsyncIterator[bytes]:
        run_agent_calls = 0
        messages: list[dict[str, Any]] = [
            {"role": "user", "content": req.query},
        ]
        try:
            for round_idx in range(3):
                response = client.messages.create(
                    model=MODEL,
                    max_tokens=1024,
                    system=system,
                    tools=tools,
                    messages=messages,
                )

                # Emit text + actions as we encounter them.
                tool_uses: list[Any] = []
                for block in response.content:
                    if block.type == "text" and block.text.strip():
                        yield _sse({"kind": "thinking", "text": block.text})
                    elif block.type == "tool_use":
                        tool_uses.append(block)

                if not tool_uses and response.stop_reason == "end_turn":
                    # No `answer` was called — synthesize one from any text.
                    yield _sse({
                        "kind": "answer",
                        "markdown": "Je n'ai pas pu formuler de réponse claire à cette demande.",
                    })
                    break

                tool_results_for_model: list[dict[str, Any]] = []
                hit_answer = False
                for use in tool_uses:
                    name = use.name
                    inp = use.input or {}
                    handled_result: dict[str, Any] = {"ok": True}

                    if name == "answer":
                        markdown = str(inp.get("markdown") or "").strip()
                        if markdown:
                            yield _sse({"kind": "answer", "markdown": markdown})
                            hit_answer = True

                    elif name == "navigate":
                        route = str(inp.get("route") or "")
                        if route in routes:
                            yield _sse({"kind": "action", "type": "navigate", "route": route})
                        else:
                            handled_result = {"error": f"unknown route: {route}"}

                    elif name == "run_agent":
                        if run_agent_calls >= 1:
                            handled_result = {"error": "run_agent already used in this request"}
                        else:
                            agent = str(inp.get("agent") or "")
                            raw_company = str(inp.get("company") or "")
                            resolved, suggestion = _resolve_company(raw_company, fund_id)
                            if agent in KNOWN_AGENTS and resolved:
                                yield _sse({
                                    "kind": "action",
                                    "type": "run_agent",
                                    "agent": agent,
                                    "company": resolved,
                                    "fund_id": fund_id,
                                })
                                run_agent_calls += 1
                                handled_result = {"company_resolved_to": resolved}
                            else:
                                handled_result = {
                                    "error": f"could not resolve company '{raw_company}'",
                                    "suggestion": suggestion,
                                }

                    elif name == "filter_portfolio":
                        yield _sse({
                            "kind": "action",
                            "type": "filter_portfolio",
                            "criteria": {k: v for k, v in inp.items() if v is not None},
                        })

                    elif name == "compare":
                        raw = inp.get("companies") or []
                        resolved_list: list[str] = []
                        suggestions: list[str] = []
                        for r in raw:
                            res, sug = _resolve_company(str(r), fund_id)
                            if res:
                                resolved_list.append(res)
                            elif sug:
                                suggestions.append(sug)
                        if len(resolved_list) >= 2:
                            yield _sse({
                                "kind": "action",
                                "type": "compare",
                                "companies": resolved_list[:3],
                            })
                        else:
                            handled_result = {
                                "error": "could not resolve 2+ companies",
                                "suggestions": suggestions,
                            }

                    else:
                        handled_result = {"error": f"unknown tool: {name}"}

                    tool_results_for_model.append({
                        "type": "tool_result",
                        "tool_use_id": use.id,
                        "content": json.dumps(handled_result, ensure_ascii=False),
                    })

                if hit_answer:
                    break

                # Push tool results back to Claude.
                messages.append({"role": "assistant", "content": response.content})
                messages.append({"role": "user", "content": tool_results_for_model})

                # On the final allowed round, nudge an answer if not yet produced.
                if round_idx == 1:
                    messages.append({
                        "role": "user",
                        "content": (
                            "Please now call the `answer` tool with a concise French "
                            "markdown answer summarizing what was done."
                        ),
                    })

            yield _sse({"kind": "done"})
        except Exception as e:
            log.exception("ask_wakil error")
            yield _sse({"kind": "answer", "markdown": f"Erreur : {type(e).__name__}: {e}"})
            yield _sse({"kind": "done"})

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
