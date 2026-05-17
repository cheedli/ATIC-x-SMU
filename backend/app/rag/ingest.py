"""
Ingest the Tunisian PE corpus into ChromaDB.
Run once: `python -m app.rag.ingest`
"""
from __future__ import annotations
from pathlib import Path

from ..config import CORPUS_DIR
from .loaders import load_pdf, load_docx, load_xlsx_as_text, chunk_text
from .store import add_chunks, collection_stats


# Map source filename → (collection, kind)
DOC_MAP = {
    # Policy
    "2026-Politique Valorisation Provisionnement ZC VF.pdf": ("policy_docs", "pdf"),
    "Contrat OCA.docx": ("policy_docs", "docx"),
    "Modèle Pacte d'actionnaires.docx": ("policy_docs", "docx"),
    "Modèle Acte de garantie actif-passif.docx": ("policy_docs", "docx"),

    # Company profiles
    "Fiches Sociétés FCPR ALPHA au 30.06.2025.docx": ("company_profiles", "docx"),

    # Regulatory
    "Suivi API/DECLARATION_APII_APEX_anonymise.pdf": ("regulatory", "pdf"),

    # Fund reports
    "Rapport d'activité FCPR ALPHA au 31.12.2025.docx": ("fund_reports", "docx"),
    "1 Page Report FCPR ALPHA - 31.12.2025.docx": ("fund_reports", "docx"),
    "PV AGO - Exercice 2024 03.10.2025.docx": ("fund_reports", "docx"),
    "PV CA - Arrêté des comptes (2024) 03.10.2025.docx": ("fund_reports", "docx"),
}


LOADERS = {
    "pdf": load_pdf,
    "docx": load_docx,
    "xlsx": load_xlsx_as_text,
}


def ingest_all(verbose: bool = True) -> dict[str, int]:
    if not CORPUS_DIR.exists():
        raise FileNotFoundError(f"Corpus dir not found: {CORPUS_DIR}")

    total: dict[str, int] = {}
    for rel_path, (collection, kind) in DOC_MAP.items():
        path = CORPUS_DIR / rel_path
        if not path.exists():
            if verbose:
                print(f"  skip (not found): {rel_path}")
            continue
        if verbose:
            print(f"  loading {rel_path} → {collection}")
        loader = LOADERS[kind]
        text = loader(path)
        chunks = list(chunk_text(text))
        n = add_chunks(collection, chunks, source=str(rel_path))
        total[rel_path] = n
        if verbose:
            print(f"    indexed {n} chunks")

    return total


if __name__ == "__main__":
    print(f"Ingesting from: {CORPUS_DIR}")
    counts = ingest_all()
    print("\nFinal counts per collection:")
    for name, n in collection_stats().items():
        print(f"  {name}: {n}")
