"""Centralised configuration. Loaded once on import."""
from __future__ import annotations
import os
from pathlib import Path
from dotenv import load_dotenv

# Load .env from backend/ if present
_BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(_BACKEND_DIR / ".env")

ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")
MODEL = os.getenv("WAKIL_MODEL", "claude-sonnet-4-5-20250929")

CORPUS_DIR = Path(os.getenv(
    "WAKIL_CORPUS_DIR",
    "/Users/octa/Desktop/wakil/_CapAI-Anonymized documents",
))

CHROMA_DIR = Path(os.getenv(
    "WAKIL_CHROMA_DIR",
    str(_BACKEND_DIR / "app" / "data" / "chroma_db"),
))

OUTPUTS_DIR = Path(os.getenv(
    "WAKIL_OUTPUTS_DIR",
    str(_BACKEND_DIR / "app" / "data" / "outputs"),
))

AUDIT_DB_PATH = Path(os.getenv(
    "WAKIL_AUDIT_DB",
    str(_BACKEND_DIR / "app" / "data" / "audit.db"),
))

# Ensure dirs exist
CHROMA_DIR.mkdir(parents=True, exist_ok=True)
OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)
AUDIT_DB_PATH.parent.mkdir(parents=True, exist_ok=True)


def have_api_key() -> bool:
    return bool(ANTHROPIC_API_KEY and ANTHROPIC_API_KEY.startswith("sk-ant-"))
