"""
Centralised logging for Wakil.

Format:
    HH:MM:SS LEVEL  module:line  message

Levels are controlled by env var WAKIL_LOG_LEVEL (default INFO).
Uvicorn's own loggers are routed through the same handler so every log
line in the terminal has the same shape.
"""
from __future__ import annotations
import logging
import os
import sys


_CONFIGURED = False


def setup_logging() -> None:
    global _CONFIGURED
    if _CONFIGURED:
        return
    _CONFIGURED = True

    level_name = os.getenv("WAKIL_LOG_LEVEL", "INFO").upper()
    level = getattr(logging, level_name, logging.INFO)

    fmt = "%(asctime)s %(levelname)-5s %(name)s:%(lineno)d  %(message)s"
    datefmt = "%H:%M:%S"

    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(logging.Formatter(fmt, datefmt=datefmt))

    root = logging.getLogger()
    root.handlers.clear()
    root.addHandler(handler)
    root.setLevel(level)

    # Route uvicorn's loggers through the root handler
    for name in ("uvicorn", "uvicorn.access", "uvicorn.error"):
        ulog = logging.getLogger(name)
        ulog.handlers.clear()
        ulog.propagate = True
        ulog.setLevel(level)

    # Less noise from chatty libraries
    logging.getLogger("chromadb").setLevel(logging.WARNING)
    logging.getLogger("sentence_transformers").setLevel(logging.WARNING)
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("anthropic").setLevel(logging.INFO)
    logging.getLogger("pdfminer").setLevel(logging.WARNING)
    logging.getLogger("pdfplumber").setLevel(logging.WARNING)

    log = logging.getLogger("wakil.startup")
    log.info("Logging initialised · level=%s", level_name)


def get_logger(name: str) -> logging.Logger:
    """Convenience getter so every module uses the wakil.* namespace."""
    return logging.getLogger(f"wakil.{name}")
