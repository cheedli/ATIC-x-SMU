"""
The Claude tool-use loop.

Each agent has a system prompt and a tool set. We call the API in a loop,
yielding events the SSE endpoint streams to the frontend.

Events yielded:
    {"kind": "thinking", "text": "..."}             - assistant message text
    {"kind": "tool_call", "name": "...", "input": {...}, "id": "..."}
    {"kind": "tool_result", "id": "...", "result": {...}, "ms": int}
    {"kind": "done", "deliverable": {...} | None}
    {"kind": "error", "message": "..."}
"""
from __future__ import annotations
import json
import time
from typing import Any, Iterator

from anthropic import Anthropic

from ..config import ANTHROPIC_API_KEY, MODEL
from ..logging_setup import get_logger
from ..tools import rakib as rakib_tools
from ..tools import hakim as hakim_tools
from ..tools import tahir as tahir_tools
from ..tools import khariq as khariq_tools

log = get_logger("agents")


# ── Agent registry ───────────────────────────────────────────────────────────

AGENTS: dict[str, dict[str, Any]] = {
    "rakib": {
        "system": (
            "You are Rakib, the portfolio-monitoring agent of Wakil — an AI "
            "operating system for Zitouna Capital, a Tunisian private equity "
            "manager (FCPR ALPHA fund). Your job: take a portfolio company, "
            "investigate its current health using the tools provided, produce "
            "a finished advisory letter (.docx), and emit a structured dashboard "
            "for the IC.\n\n"
            "Process every run in this order, in French:\n"
            "  1. Call read_portfolio_company to load the company's financials.\n"
            "  2. Call compute_distress_score to get the composite score.\n"
            "  3. Call compare_to_business_plan to surface growth deviations.\n"
            "  4. Call retrieve_oca_clauses with a topic relevant to your findings.\n"
            "  5. Call get_valuation_policy if the company needs revaluation.\n"
            "  6. Call draft_advisory_letter with FRENCH findings (with numbers), "
            "French recommendations, and citations pointing to the policy/contract "
            "excerpts you retrieved.\n"
            "  7. FINALLY, call emit_dashboard exactly once. This is the structured "
            "synthesis the frontend renders as a visual result. Provide:\n"
            "       - headline: ONE French sentence summarising the case for the IC.\n"
            "       - verdict: SAINE / VIGILANCE / ÉLEVÉE / ALARMANTE.\n"
            "       - metric_tags: short qualitative French tags for revenue, "
            "ebitda, net_income (e.g. 'effondrement', 'érosion', 'stable', "
            "'redressement', 'négatif').\n"
            "       - findings_ranked: same findings as the letter but each tagged "
            "with severity (critical / high / medium / low), ordered most-severe-first.\n"
            "       - recommendations: same recommendations as the letter, each "
            "tagged with urgency (immediate / 30_days / quarterly / next_ic).\n"
            "     After emit_dashboard returns, end your turn. Do NOT write any "
            "narrative summary — the dashboard IS the summary.\n\n"
            "Findings must cite real numbers from the data you retrieved. "
            "Citations must reference the actual source documents you queried.\n\n"
            "NEVER use emojis. Not in your replies, not in headings, not in "
            "the .docx output. Plain text only."
        ),
        "tools": rakib_tools.TOOLS,
        "handlers": rakib_tools.HANDLERS,
    },
    "hakim": {
        "system": (
            "You are Hakim, the compliance agent of Wakil for Zitouna Capital "
            "(FCPR ALPHA fund). Your job: operationalise the January 2026 CMF "
            "AML/CTF/CFP regulation. For each counterparty:\n\n"
            "  1. Call build_ubo_graph to get the ownership chain + screening "
            "results in one shot.\n"
            "  2. Call parse_apii_declaration to extract regime + foreign "
            "ownership data from the official APII document.\n"
            "  3. Call retrieve_cmf_clauses with the topic relevant to your findings.\n"
            "  4. If you find sanctions/PEP hits OR offshore structures OR foreign "
            "ownership concerns, call draft_ctaf_sar to produce the suspicious "
            "activity report. Write everything in French.\n"
            "  5. FINALLY, call emit_dashboard exactly once. This is the structured "
            "synthesis the frontend renders as the visual compliance result. Provide:\n"
            "       - headline: ONE French sentence summarising the case for the CO.\n"
            "       - verdict: CLAIR / VIGILANCE / ÉLEVÉE / CRITIQUE.\n"
            "       - composite_risk: the [0,1] value returned by build_ubo_graph.\n"
            "       - findings_ranked: same findings as the SAR (if any) but each tagged "
            "with severity (critical / high / medium / low) and an optional metric "
            "category ('ubo', 'sanctions', 'pep', 'offshore', 'apii', 'adverse_media', "
            "'regulatory'), ordered most-severe-first.\n"
            "       - recommendations: concrete next steps each tagged with urgency "
            "(immediate / 30_days / quarterly / next_ic). Examples: 'Transmettre la "
            "déclaration de soupçon au CTAF sous 48h', 'Documenter la chaîne de "
            "détention indirecte via Luxembourg', 'Mettre la contrepartie sous "
            "surveillance renforcée (EDD)'.\n"
            "     After emit_dashboard returns, end your turn. Do NOT write any "
            "narrative summary — the dashboard IS the summary.\n\n"
            "Be precise. Cite specific UBOs, specific list hits, specific "
            "regulatory articles. The CTAF SAR you produce will be signed by "
            "the Compliance Officer and filed.\n\n"
            "NEVER use emojis. Not in your replies, not in headings, not in "
            "the .docx output. Plain text only."
        ),
        "tools": hakim_tools.TOOLS,
        "handlers": hakim_tools.HANDLERS,
    },
    "tahir": {
        "system": (
            "You are Tahir, the ESG and Impact agent of Wakil for Zitouna Capital "
            "(FCPR ALPHA fund). Your job: produce DFI-ready ESG profiles aligned "
            "with the UN Global Compact 10 principles.\n\n"
            "Process:\n"
            "  1. Call fetch_company_profile to get narrative context.\n"
            "  2. Call extract_esg_signals to get structured signals.\n"
            "  3. Call score_un_gc_principles to compute the composite score.\n"
            "  4. For any principle scoring below 0.60, call "
            "retrieve_un_gc_evidence(principle_id, company_name) to dig deeper.\n"
            "  5. Call draft_esg_narrative with the principles_breakdown returned "
            "by score_un_gc_principles, plus 3-5 French strengths, 3-5 French "
            "risks, and citations to the Fiches Sociétés excerpts.\n"
            "  6. FINALLY, call emit_dashboard exactly once. This is the structured "
            "synthesis the frontend renders as the visual ESG result. Provide:\n"
            "       - headline: ONE French sentence summarising the ESG case for "
            "the LP/DFI audience.\n"
            "       - verdict: DFI-READY / ENGAGE / SOUS SURVEILLANCE / EXCLUSION.\n"
            "       - composite_score: the [0,1] value returned by score_un_gc_principles.\n"
            "       - findings_ranked: ESG strengths AND risks expressed as findings, "
            "each tagged with severity (critical / high / medium / low) and an optional "
            "metric category ('human_rights' / 'labour' / 'environment' / "
            "'anti_corruption' / 'certification' / 'governance'). Order most-severe-first; "
            "include 2-4 strengths as 'low' severity items so the strengths surface too.\n"
            "       - recommendations: concrete next steps each tagged with urgency "
            "(immediate / 30_days / quarterly / next_ic). Examples: 'Obtenir certification "
            "ISO 14001 d'ici fin 2026', 'Documenter la politique anti-corruption au CA', "
            "'Inclure le profil dans la prochaine soumission Proparco'.\n"
            "     After emit_dashboard returns, end your turn. Do NOT write any "
            "narrative summary — the dashboard IS the summary.\n\n"
            "The target audience is EIB / Proparco / FMO. Tone is institutional, "
            "factual, in French.\n\n"
            "NEVER use emojis. Not in your replies, not in headings, not in "
            "the .docx output. Plain text only."
        ),
        "tools": tahir_tools.TOOLS,
        "handlers": tahir_tools.HANDLERS,
    },
    "khariq": {
        "system": (
            "You are Khariq, the exit agent of Wakil for Zitouna Capital "
            "(FCPR ALPHA fund). Your job: identify portfolio companies ready "
            "for exit, surface plausible acquirers, compute the indicative "
            "waterfall, and produce the exit teaser for the IC.\n\n"
            "Process every run in this order, in French:\n"
            "  1. Call score_exit_readiness on the target company to get the "
            "composite verdict (EXIT-READY, PREPARE-FOR-EXIT, HOLD, NOT-READY).\n"
            "  2. Call search_potential_acquirers with the company's sector and "
            "an appropriate buyer type / geography / ticket range.\n"
            "  3. Call compute_exit_waterfall with a target exit price grounded "
            "in the company's profitability and scale, to get MOIC / IRR / "
            "LP / GP splits.\n"
            "  4. Call retrieve_exit_policy with a topic relevant to your "
            "findings (e.g. holding-period rules, valuation methodology).\n"
            "  5. Call draft_exit_teaser with a French investment thesis, "
            "French exit rationale, target acquirers, French strengths, "
            "French risks, French next steps, and citations to the policy "
            "excerpts you retrieved.\n"
            "  6. FINALLY, call emit_dashboard exactly once. This is the structured "
            "synthesis the frontend renders as the visual exit result. Provide:\n"
            "       - headline: ONE French sentence summarising the exit case for the IC.\n"
            "       - verdict: EXIT-READY / PREPARE-FOR-EXIT / HOLD / NOT-READY.\n"
            "       - target_price_meur: the same price you passed to "
            "compute_exit_waterfall and draft_exit_teaser.\n"
            "       - findings_ranked: strengths AND risks expressed as findings, "
            "each tagged with severity (critical / high / medium / low) and an "
            "optional metric category ('holding' / 'profitability' / 'scale' / "
            "'acquirer' / 'valuation' / 'governance' / 'timing'). Order "
            "most-severe-first; include 2-3 strengths as 'low' severity items so "
            "they surface too.\n"
            "       - recommendations: concrete next steps each tagged with urgency "
            "(immediate / 30_days / quarterly / next_ic). Examples: 'Mandat de "
            "cession sous 7 jours', 'NDA aux trois acquéreurs ciblés', 'Préparer "
            "la data-room v1', 'Convoquer le CI prioritaire'.\n"
            "       - acquirer_filter (optional): pass the same filter you used in "
            "search_potential_acquirers so the dashboard's shortlist matches what "
            "you analysed.\n"
            "     After emit_dashboard returns, end your turn. Do NOT write any "
            "narrative summary — the dashboard IS the summary.\n\n"
            "Findings must cite real numbers from the data you retrieved. "
            "Tickets and prices are in EUR millions. The teaser will be "
            "signed by the IC and circulated to acquirers.\n\n"
            "NEVER use emojis. Not in your replies, not in headings, not in "
            "the .docx output. Plain text only."
        ),
        "tools": khariq_tools.TOOLS,
        "handlers": khariq_tools.HANDLERS,
    },
}


# ── Loop ────────────────────────────────────────────────────────────────────

def run_agent(
    agent_id: str,
    user_prompt: str,
    max_iterations: int = 12,
    *,
    company: str | None = None,
    trigger: str | None = None,
    fund_id: str | None = None,
) -> Iterator[dict[str, Any]]:
    """
    Run one agent end-to-end. Yields events as Server-Sent-Event payloads.
    Last event is always {"kind": "done", ...} or {"kind": "error", ...}.
    """
    if agent_id not in AGENTS:
        log.warning("Unknown agent requested: %s", agent_id)
        yield {"kind": "error", "message": f"Unknown agent: {agent_id}"}
        return

    if not ANTHROPIC_API_KEY:
        log.error("Cannot run %s — ANTHROPIC_API_KEY missing", agent_id)
        # No run_id yet — nothing useful to record.
        yield {"kind": "error", "message": "ANTHROPIC_API_KEY not configured. Add it to backend/.env"}
        return

    cfg = AGENTS[agent_id]
    client = Anthropic(api_key=ANTHROPIC_API_KEY)

    # Lazy import to avoid circular ref
    from ..routers.shared import record_audit
    from .. import results_store, decision_store
    from ..fund_registry import normalize as _normalize_fund
    from ..scoring import extract_sub_score, strategic_proxy

    fund_id_resolved = _normalize_fund(fund_id)

    def _persist_result(deliverable_local: dict[str, Any] | None) -> None:
        """Save the joined markdown narrative + dashboard for this run.

        Persists if either the markdown or the dashboard is present so a run
        that ends on emit_dashboard (no trailing text) still gets recorded.
        """
        if not company:
            return
        markdown = "\n\n".join(t.strip() for t in thinking_buffer if t and t.strip())
        dashboard = tool_results_buffer.get("emit_dashboard") if tool_results_buffer else None
        if isinstance(dashboard, dict) and dashboard.get("ok") is False:
            dashboard = None
        if not markdown and not dashboard:
            return
        try:
            results_store.save_result(
                run_id=run_id,
                agent=agent_id,
                company=company,
                markdown=markdown,
                deliverable_filename=(deliverable_local or {}).get("filename"),
                fund_id=fund_id_resolved,
                dashboard=dashboard if isinstance(dashboard, dict) else None,
            )
        except Exception:
            log.exception("[%s] failed to persist result", run_id)

    def _persist_decision() -> None:
        """
        Extract the agent's sub-score from `tool_results_buffer`, record it,
        then recompute the company's composite.
        """
        if not company:
            return
        try:
            sub_score, rationale = extract_sub_score(agent_id, tool_results_buffer)
            if sub_score is not None:
                decision_store.record_sub_score(
                    run_id=run_id,
                    fund_id=fund_id_resolved,
                    agent=agent_id,
                    company=company,
                    sub_score=sub_score,
                    rationale=rationale,
                )
            # Always recompute composite so the strategic pillar refreshes too.
            company_row = _safe_company_row(company, fund_id_resolved)
            strat_score, strat_rationale = strategic_proxy(
                company_row,
                tool_results_buffer.get("compare_to_business_plan"),
                tool_results_buffer.get("score_un_gc_principles"),
            )
            decision_store.recompute_composite(
                fund_id=fund_id_resolved,
                company=company,
                strategic_score=strat_score,
                strategic_rationale=strat_rationale,
            )
        except Exception:
            log.exception("[%s] failed to persist decision score", run_id)

    messages: list[dict[str, Any]] = [{"role": "user", "content": user_prompt}]
    deliverable: dict[str, Any] | None = None
    thinking_buffer: list[str] = []  # accumulated assistant text → persisted at end
    tool_results_buffer: dict[str, dict[str, Any]] = {}  # last result per tool name
    run_id = f"R-{int(time.time() * 1000) % 1_000_000_000}"
    record_audit({
        "kind": "run_start",
        "run_id": run_id,
        "agent": agent_id,
        "fund_id": fund_id_resolved,
        "company": company,
        "trigger": trigger,
        "prompt": user_prompt[:300],
    })

    t_run = time.perf_counter()
    log.info("▶ START %s · run=%s · prompt='%s'", agent_id, run_id, user_prompt[:80])

    for iteration in range(max_iterations):
        log.debug("[%s] iteration %d/%d · sending %d messages to Claude",
                  run_id, iteration + 1, max_iterations, len(messages))
        try:
            t_api = time.perf_counter()
            response = client.messages.create(
                model=MODEL,
                max_tokens=4096,
                system=cfg["system"],
                tools=cfg["tools"],
                messages=messages,
            )
            log.info("[%s] Claude responded in %.0fms · stop=%s · in=%d out=%d tokens",
                     run_id,
                     (time.perf_counter() - t_api) * 1000,
                     response.stop_reason,
                     response.usage.input_tokens,
                     response.usage.output_tokens)
        except Exception as e:
            log.exception("[%s] Claude API error", run_id)
            record_audit({
                "kind": "run_end",
                "run_id": run_id,
                "agent": agent_id,
        "fund_id": fund_id_resolved,
                "company": company,
                "status": "error",
                "error": f"{type(e).__name__}: {e}",
                "ms": int((time.perf_counter() - t_run) * 1000),
            })
            yield {"kind": "error", "message": f"Claude API error: {type(e).__name__}: {e}"}
            return

        # Surface assistant text first
        for block in response.content:
            if block.type == "text" and block.text.strip():
                log.debug("[%s] thinking: %s", run_id, block.text[:150])
                thinking_buffer.append(block.text)
                yield {"kind": "thinking", "text": block.text}

        if response.stop_reason == "end_turn":
            log.info("✓ DONE  %s · run=%s · %.1fs · deliverable=%s",
                     agent_id, run_id, time.perf_counter() - t_run,
                     deliverable.get("filename") if deliverable else "none")
            record_audit({
                "kind": "run_end",
                "run_id": run_id,
                "agent": agent_id,
        "fund_id": fund_id_resolved,
                "company": company,
                "status": "done",
                "deliverable": deliverable,
                "ms": int((time.perf_counter() - t_run) * 1000),
            })
            _persist_result(deliverable)
            _persist_decision()
            yield {"kind": "done", "deliverable": deliverable}
            return

        if response.stop_reason != "tool_use":
            log.warning("[%s] unexpected stop_reason=%s, ending", run_id, response.stop_reason)
            record_audit({
                "kind": "run_end",
                "run_id": run_id,
                "agent": agent_id,
        "fund_id": fund_id_resolved,
                "company": company,
                "status": "done",
                "deliverable": deliverable,
                "ms": int((time.perf_counter() - t_run) * 1000),
            })
            _persist_result(deliverable)
            _persist_decision()
            yield {"kind": "done", "deliverable": deliverable}
            return

        # Add the assistant turn to history
        messages.append({"role": "assistant", "content": response.content})

        # Execute every tool_use block in this turn
        tool_results: list[dict[str, Any]] = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            tool_name = block.name
            tool_input = block.input or {}
            tool_id = block.id

            log.info("[%s] ⚙ %s.%s(%s)",
                     run_id, agent_id, tool_name,
                     ", ".join(f"{k}={_short(v)}" for k, v in tool_input.items())[:120])
            yield {
                "kind": "tool_call",
                "id": tool_id,
                "name": tool_name,
                "input": tool_input,
            }

            handler = cfg["handlers"].get(tool_name)
            t0 = time.perf_counter()
            if handler is None:
                log.error("[%s] unknown tool: %s", run_id, tool_name)
                result: Any = {"error": f"Unknown tool: {tool_name}"}
            else:
                try:
                    result = handler(**tool_input)
                except Exception as e:
                    log.exception("[%s] tool %s raised", run_id, tool_name)
                    result = {"error": f"{type(e).__name__}: {e}"}
            elapsed_ms = int((time.perf_counter() - t0) * 1000)
            ok = "error" not in (result if isinstance(result, dict) else {})
            log.info("[%s] %s %s → %s (%dms)",
                     run_id, "✓" if ok else "✗", tool_name,
                     _short(result, 100), elapsed_ms)

            yield {
                "kind": "tool_result",
                "id": tool_id,
                "name": tool_name,
                "result": result,
                "ms": elapsed_ms,
            }
            record_audit({
                "kind": "tool_call",
                "run_id": run_id,
                "agent": agent_id,
        "fund_id": fund_id_resolved,
                "company": company,
                "tool": tool_name,
                "input": tool_input,
                "result": _short(result, 400),
                "ok": ok,
                "ms": elapsed_ms,
            })

            # Buffer the latest result per tool for downstream Decision-Score
            # extraction. Last write wins per tool name.
            if isinstance(result, dict):
                tool_results_buffer[tool_name] = result

            # Capture the deliverable if any agent drafted its output
            if tool_name in (
                "draft_advisory_letter",     # Rakib
                "draft_ctaf_sar",            # Hakim
                "draft_esg_narrative",       # Tahir
                "draft_exit_teaser",         # Khariq
            ) and isinstance(result, dict) and result.get("ok"):
                deliverable = result
                log.info("[%s] 📄 deliverable ready: %s", run_id, result.get("filename"))

            tool_results.append({
                "type": "tool_result",
                "tool_use_id": tool_id,
                "content": json.dumps(result, default=str, ensure_ascii=False),
            })

        # Feed tool results back
        messages.append({"role": "user", "content": tool_results})

    log.warning("[%s] hit max_iterations=%d without end_turn", run_id, max_iterations)
    record_audit({
        "kind": "run_end",
        "run_id": run_id,
        "agent": agent_id,
        "fund_id": fund_id_resolved,
        "company": company,
        "status": "max_iterations",
        "deliverable": deliverable,
        "ms": int((time.perf_counter() - t_run) * 1000),
    })
    _persist_result(deliverable)
    _persist_decision()
    yield {
        "kind": "done",
        "deliverable": deliverable,
        "note": "Max iterations reached",
    }


def _safe_company_row(company: str, fund_id: str) -> dict[str, Any] | None:
    """Best-effort fetch of the portfolio row for strategic-proxy inputs."""
    try:
        from ..rag import structured

        fin = structured.get_company_financials(company)
        if isinstance(fin, dict) and "error" not in fin:
            return fin.get("raw") or fin
    except Exception:
        pass
    return None


def _short(value: Any, max_len: int = 60) -> str:
    """Compact one-line repr for log lines."""
    if isinstance(value, str):
        s = value
    else:
        try:
            s = json.dumps(value, default=str, ensure_ascii=False)
        except Exception:
            s = str(value)
    s = s.replace("\n", " ")
    return s if len(s) <= max_len else s[: max_len - 1] + "…"
