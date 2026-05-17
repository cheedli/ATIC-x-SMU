"""
Document loaders for the Tunisian PE corpus.
Each loader returns plain text chunks ready for embedding.
"""
from __future__ import annotations
from pathlib import Path
from typing import Iterator

import pdfplumber
from docx import Document
from openpyxl import load_workbook


def load_pdf(path: Path) -> str:
    """Extract all text from a PDF. Page boundaries marked with [PAGE n]."""
    out: list[str] = []
    with pdfplumber.open(path) as pdf:
        for i, page in enumerate(pdf.pages, start=1):
            text = page.extract_text() or ""
            if text.strip():
                out.append(f"[PAGE {i}]\n{text}")
    return "\n\n".join(out)


def load_docx(path: Path) -> str:
    """Extract all text from a .docx, paragraphs and tables."""
    doc = Document(str(path))
    parts: list[str] = []
    for para in doc.paragraphs:
        if para.text.strip():
            parts.append(para.text)
    for table in doc.tables:
        for row in table.rows:
            cells = [c.text.strip() for c in row.cells if c.text.strip()]
            if cells:
                parts.append(" | ".join(cells))
    return "\n".join(parts)


def load_xlsx_as_text(path: Path) -> str:
    """Flatten every sheet of an .xlsx into text. Good for RAG indexing."""
    wb = load_workbook(filename=str(path), data_only=True, read_only=True)
    parts: list[str] = []
    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
        parts.append(f"[SHEET {sheet_name}]")
        for row in ws.iter_rows(values_only=True):
            row_str = " | ".join("" if c is None else str(c) for c in row)
            if row_str.strip("| "):
                parts.append(row_str)
    return "\n".join(parts)


def chunk_text(text: str, max_chars: int = 1600, overlap: int = 300) -> Iterator[str]:
    """
    Naive paragraph-aware chunking. Splits on blank lines, then packs
    into chunks of at most `max_chars`. ~400 tokens per chunk.
    """
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    buf: list[str] = []
    buf_len = 0
    for para in paragraphs:
        if buf_len + len(para) + 2 > max_chars and buf:
            yield "\n\n".join(buf)
            # Keep overlap: last paragraph if it fits in overlap window
            if buf and len(buf[-1]) <= overlap:
                buf = [buf[-1]]
                buf_len = len(buf[-1])
            else:
                buf = []
                buf_len = 0
        buf.append(para)
        buf_len += len(para) + 2
    if buf:
        yield "\n\n".join(buf)
