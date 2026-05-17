"""
Auto-generated report endpoints.

- GET  /api/reports/atic-q1-2026  → generate (idempotent-ish) + return JSON
                                    with the file metadata.
- POST /api/lp-pack               → merge selected deliverable files into a
                                    single PDF and return JSON with the
                                    merged filename. Source files that are
                                    .docx are pre-converted via python-docx
                                    if `docx2pdf` is available; otherwise
                                    we return only the available .pdf files
                                    concatenated.
"""
from __future__ import annotations
import io
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from pypdf import PdfWriter, PdfReader

from ..config import OUTPUTS_DIR
from ..reports.atic_q1_2026 import generate_atic_q1_2026


router = APIRouter(prefix="/reports", tags=["reports"])
lp_router = APIRouter(prefix="/lp-pack", tags=["lp-pack"])


@router.get("/atic-q1-2026")
def atic_q1_2026() -> dict[str, Any]:
    """Generate (and overwrite) the Q1 2026 ATIC observatory report."""
    return generate_atic_q1_2026()


class LPPackRequest(BaseModel):
    filenames: list[str]


@lp_router.post("")
@lp_router.post("/")
def lp_pack(req: LPPackRequest) -> dict[str, Any]:
    """
    Merge selected files from `outputs/` into a single PDF.
    Currently restricted to .pdf inputs — .docx merging requires LibreOffice
    or Word which we can't guarantee on every host.
    """
    if not req.filenames:
        raise HTTPException(status_code=400, detail="filenames is empty")

    pdf_inputs: list[Path] = []
    skipped: list[str] = []
    for f in req.filenames:
        if "/" in f or ".." in f:
            raise HTTPException(status_code=400, detail=f"invalid filename: {f}")
        path = OUTPUTS_DIR / f
        if not path.exists():
            skipped.append(f"{f} (not found)")
            continue
        if path.suffix.lower() != ".pdf":
            skipped.append(f"{f} (non-pdf — pre-export to pdf before adding)")
            continue
        pdf_inputs.append(path)

    if not pdf_inputs:
        return {
            "ok": False,
            "error": "no .pdf inputs available to merge",
            "skipped": skipped,
        }

    writer = PdfWriter()
    for p in pdf_inputs:
        try:
            r = PdfReader(str(p))
            for page in r.pages:
                writer.add_page(page)
        except Exception as e:
            skipped.append(f"{p.name} ({type(e).__name__}: {e})")

    buf = io.BytesIO()
    writer.write(buf)
    buf.seek(0)

    from datetime import datetime
    stamp = datetime.utcnow().strftime("%Y%m%d-%H%M%S")
    out_name = f"lp_pack_{stamp}.pdf"
    out_path = OUTPUTS_DIR / out_name
    with out_path.open("wb") as f:
        f.write(buf.read())

    return {
        "ok": True,
        "filename": out_name,
        "url": f"/api/files/{out_name}",
        "size_bytes": out_path.stat().st_size,
        "merged_count": len(pdf_inputs),
        "skipped": skipped,
    }
