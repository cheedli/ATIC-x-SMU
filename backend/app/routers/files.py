"""
File ingestion + preview.

Endpoints:
  POST /api/companies/{name}/upload       - upload a source file for a company
  GET  /api/companies/{name}/files        - list uploaded source files
  GET  /api/files/preview/{filename}      - render a generated .docx as HTML
"""
from __future__ import annotations
import re
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, HTTPException, UploadFile, File
from fastapi.responses import HTMLResponse

from docx import Document

from ..config import OUTPUTS_DIR
from ..logging_setup import get_logger

log = get_logger("files")

# Where uploaded files land (one folder per company)
UPLOADS_DIR = Path(__file__).resolve().parent.parent / "data" / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

MAX_BYTES = 50 * 1024 * 1024  # 50MB
ALLOWED_EXT = {".csv", ".xlsx", ".xls", ".pdf", ".docx", ".doc", ".txt"}


router = APIRouter(prefix="", tags=["files"])


def _slug(name: str) -> str:
    """Folder-safe company key. Strips accents, replaces spaces."""
    s = name.strip().lower()
    s = re.sub(r"\s+", "_", s)
    s = re.sub(r"[^a-z0-9_\-]", "", s)
    return s or "unknown"


@router.post("/companies/{company}/upload")
async def upload_for_company(company: str, file: UploadFile = File(...)) -> dict:
    """Accept a file for a company. Saves to data/uploads/<company-slug>/."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename")
    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXT:
        raise HTTPException(status_code=400, detail=f"Extension {ext} not allowed")
    contents = await file.read()
    if len(contents) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="File too large (max 50MB)")

    target_dir = UPLOADS_DIR / _slug(company)
    target_dir.mkdir(parents=True, exist_ok=True)
    target = target_dir / file.filename
    target.write_bytes(contents)
    log.info("Upload · company=%s file=%s size=%d bytes",
             company, file.filename, len(contents))

    return {
        "ok": True,
        "company": company,
        "filename": file.filename,
        "size_bytes": len(contents),
        "path": str(target.relative_to(UPLOADS_DIR.parent.parent)),
        "uploaded_at": datetime.utcnow().isoformat(timespec="seconds"),
    }


@router.get("/companies/{company}/files")
def list_company_files(company: str) -> list[dict]:
    """List uploaded files for a company."""
    target_dir = UPLOADS_DIR / _slug(company)
    if not target_dir.exists():
        return []
    out = []
    for p in sorted(target_dir.iterdir(), key=lambda x: x.stat().st_mtime, reverse=True):
        if p.is_file():
            out.append({
                "filename": p.name,
                "size_bytes": p.stat().st_size,
                "uploaded_at": datetime.fromtimestamp(p.stat().st_mtime).isoformat(timespec="seconds"),
                "ext": p.suffix.lstrip("."),
            })
    return out


@router.get("/files/preview/{filename}", response_class=HTMLResponse)
def preview_docx(filename: str) -> HTMLResponse:
    """Render a generated .docx as inline HTML for the workspace preview pane."""
    if "/" in filename or ".." in filename:
        raise HTTPException(status_code=400, detail="Invalid filename")
    path = OUTPUTS_DIR / filename
    if not path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    if path.suffix.lower() != ".docx":
        raise HTTPException(status_code=400, detail="Only .docx previews supported")

    doc = Document(str(path))
    parts: list[str] = []
    for para in doc.paragraphs:
        text = para.text
        if not text.strip():
            parts.append("<p>&nbsp;</p>")
            continue
        # Detect role from python-docx run formatting
        runs_html: list[str] = []
        any_bold = False
        for run in para.runs:
            t = (run.text or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            if not t:
                continue
            if run.bold:
                any_bold = True
                t = f"<strong>{t}</strong>"
            if run.italic:
                t = f"<em>{t}</em>"
            color = getattr(run.font.color, "rgb", None)
            if color is not None:
                t = f'<span style="color:#{color}">{t}</span>'
            runs_html.append(t)
        body = "".join(runs_html) if runs_html else text
        style = (para.style.name or "").lower() if para.style else ""
        if "heading" in style or "title" in style:
            parts.append(f'<h3 class="wakil-heading">{body}</h3>')
        elif "bullet" in style:
            parts.append(f'<li class="wakil-bullet">{body}</li>')
        elif "number" in style:
            parts.append(f'<li class="wakil-number">{body}</li>')
        elif any_bold and len(text) < 60:
            parts.append(f'<p class="wakil-eyebrow">{body}</p>')
        else:
            parts.append(f"<p>{body}</p>")

    html = (
        '<div class="wakil-doc">'
        + "".join(parts)
        + "</div>"
    )
    return HTMLResponse(content=html)
