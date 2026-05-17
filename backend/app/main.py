import time
import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

# Initialise logging *before* any router import so module-level loggers
# inherit the right handler.
from .logging_setup import setup_logging, get_logger
setup_logging()

from .routers import (  # noqa: E402
    agent_run,
    portfolio,
    shared,
    files as files_router,
    funds as funds_router,
    decision as decision_router,
    ask_wakil as ask_wakil_router,
    funds_portfolio as funds_portfolio_router,
    peer_bench as peer_bench_router,
    briefing as briefing_router,
    activity_ticker as activity_router,
    reports as reports_router,
    companies as companies_router,
)

log = get_logger("api")

app = FastAPI(
    title="Wakil API",
    description="AI operating system for Tunisia's PE industry — real Zitouna Capital data",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def request_log(request: Request, call_next):
    """Tag every request with a short id, log path + status + duration."""
    req_id = uuid.uuid4().hex[:8]
    t0 = time.perf_counter()
    log.info("→ [%s] %s %s", req_id, request.method, request.url.path)
    try:
        response = await call_next(request)
    except Exception as e:  # pragma: no cover - defensive
        log.exception("✗ [%s] unhandled error: %s", req_id, e)
        raise
    elapsed = (time.perf_counter() - t0) * 1000
    level = log.info if response.status_code < 400 else log.warning
    level(
        "← [%s] %s %s → %d (%.0fms)",
        req_id,
        request.method,
        request.url.path,
        response.status_code,
        elapsed,
    )
    return response


@app.on_event("startup")
async def on_startup():
    from .config import (
        ANTHROPIC_API_KEY, MODEL, CORPUS_DIR, CHROMA_DIR, OUTPUTS_DIR, have_api_key,
    )
    from .rag.store import collection_stats

    log.info("=" * 60)
    log.info("Wakil API starting up")
    log.info("  Model:        %s", MODEL)
    log.info("  Anthropic key %s", "present" if have_api_key() else "MISSING")
    log.info("  Corpus dir:   %s", CORPUS_DIR)
    log.info("  Chroma dir:   %s", CHROMA_DIR)
    log.info("  Outputs dir:  %s", OUTPUTS_DIR)
    try:
        stats = collection_stats()
        for name, n in stats.items():
            log.info("  RAG %-18s %d chunks", name + ":", n)
    except Exception as e:
        log.warning("  RAG stats unavailable: %s", e)
    log.info("=" * 60)


@app.on_event("shutdown")
async def on_shutdown():
    log.info("Wakil API shutting down")


app.include_router(portfolio.router, prefix="/api")
app.include_router(shared.router, prefix="/api")
app.include_router(agent_run.router, prefix="/api")
app.include_router(agent_run.file_router, prefix="/api")
app.include_router(files_router.router, prefix="/api")
app.include_router(funds_router.router, prefix="/api")
app.include_router(decision_router.router, prefix="/api")
app.include_router(decision_router.list_router, prefix="/api")
app.include_router(ask_wakil_router.router, prefix="/api")
app.include_router(funds_portfolio_router.router, prefix="/api")
app.include_router(peer_bench_router.router, prefix="/api")
app.include_router(briefing_router.router, prefix="/api")
app.include_router(activity_router.router, prefix="/api")
app.include_router(reports_router.router, prefix="/api")
app.include_router(reports_router.lp_router, prefix="/api")
app.include_router(companies_router.router, prefix="/api")


@app.get("/api/health")
def health() -> dict:
    from .config import have_api_key
    from .rag.store import collection_stats
    return {
        "status": "ok",
        "service": "wakil-api",
        "version": "0.2.0",
        "anthropic_key": have_api_key(),
        "rag": collection_stats(),
    }


@app.get("/api/overview")
def overview() -> dict:
    from .rag.structured import list_companies
    from .routers.portfolio import _derive_status
    from . import audit_store
    from .config import OUTPUTS_DIR

    raw = list_companies()
    statuses = {"healthy": 0, "watch": 0, "stress": 0}
    for c in raw:
        statuses[_derive_status(c["activity_status"])] += 1

    drafts = len(list(OUTPUTS_DIR.iterdir())) if OUTPUTS_DIR.exists() else 0

    return {
        "portfolio_count": len(raw),
        "by_status": statuses,
        "drafts_ready": drafts,
        "audit_events": audit_store.count_events(),
    }
