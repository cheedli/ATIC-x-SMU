"""
ChromaDB-backed vector store.

Uses sentence-transformers' all-MiniLM-L6-v2 model (90MB, downloads once).
Persists to disk under CHROMA_DIR.

Collections:
    policy_docs        - Politique Valorisation, Pacte d'actionnaires, OCA contract
    company_profiles   - Fiches Sociétés (per-company chunks)
    regulatory         - APII declarations, CMF circulars
    fund_reports       - Rapport d'activité, 1-page reports
"""
from __future__ import annotations
from pathlib import Path
from typing import Optional

import chromadb
from chromadb.utils import embedding_functions

from ..config import CHROMA_DIR

COLLECTIONS = [
    "policy_docs",
    "company_profiles",
    "regulatory",
    "fund_reports",
]


_client: Optional[chromadb.PersistentClient] = None
_embed_fn = None


def client() -> chromadb.PersistentClient:
    global _client
    if _client is None:
        _client = chromadb.PersistentClient(path=str(CHROMA_DIR))
    return _client


def embedder():
    """Lazy-init the sentence-transformers embedding function."""
    global _embed_fn
    if _embed_fn is None:
        _embed_fn = embedding_functions.SentenceTransformerEmbeddingFunction(
            model_name="all-MiniLM-L6-v2",
        )
    return _embed_fn


def get_or_create(name: str):
    return client().get_or_create_collection(
        name=name,
        embedding_function=embedder(),
        metadata={"hnsw:space": "cosine"},
    )


def add_chunks(
    collection_name: str,
    chunks: list[str],
    source: str,
    extra_meta: Optional[dict] = None,
) -> int:
    """Add chunks to a collection. Returns number added."""
    if not chunks:
        return 0
    coll = get_or_create(collection_name)
    base_id = Path(source).stem.replace(" ", "_")
    ids = [f"{base_id}::{i}" for i in range(len(chunks))]
    metadatas = []
    for i in range(len(chunks)):
        m = {"source": source, "chunk": i}
        if extra_meta:
            m.update(extra_meta)
        metadatas.append(m)
    # Overwrite if re-ingesting
    try:
        coll.delete(ids=ids)
    except Exception:
        pass
    coll.add(documents=chunks, ids=ids, metadatas=metadatas)
    return len(chunks)


def query(collection_name: str, q: str, k: int = 4) -> list[dict]:
    """Semantic search. Returns list of {text, source, distance, metadata}."""
    coll = get_or_create(collection_name)
    try:
        res = coll.query(query_texts=[q], n_results=k)
    except Exception as e:
        return [{"error": str(e)}]
    out: list[dict] = []
    docs = res.get("documents", [[]])[0]
    metas = res.get("metadatas", [[]])[0]
    dists = res.get("distances", [[]])[0]
    for doc, meta, dist in zip(docs, metas, dists):
        out.append({
            "text": doc,
            "source": (meta or {}).get("source", "unknown"),
            "distance": dist,
            "metadata": meta or {},
        })
    return out


def collection_stats() -> dict[str, int]:
    """Count of chunks per collection."""
    out: dict[str, int] = {}
    for name in COLLECTIONS:
        try:
            coll = client().get_collection(name=name, embedding_function=embedder())
            out[name] = coll.count()
        except Exception:
            out[name] = 0
    return out
