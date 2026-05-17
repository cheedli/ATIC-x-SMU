"""
Demo-only company onboarding.

We ship one demo company — VNTR — with hand-crafted documents under
`data/companies/vntr/`. The folder contains ONLY the office files an
investment manager would actually open (no JSON sidecars):

    Portfolio_VNTR.xlsx           — financial extract
    ESG_Signals_VNTR.xlsx         — ESG signals + certifications
    Fiche_societe_VNTR.docx       — company profile narrative
    UBO_VNTR.docx                 — beneficial-owner table
    APII_declaration_VNTR.docx    — APII declaration form

When the user clicks "Ajouter une société (démo)" in the UI, the backend
activates VNTR for the current process. The agent tools then consume the
data by parsing those office files in place — same way they would consume
real documents an investment manager uploaded.

State is in-memory only:
    - no database writes
    - no Excel mutation
    - the activation flag resets when the backend process restarts
"""
from __future__ import annotations
import threading
from functools import lru_cache
from pathlib import Path
from typing import Any

from docx import Document
from openpyxl import load_workbook


_LOCK = threading.Lock()
_ACTIVE: dict[str, bool] = {}  # keyed by demo-company id

_FIXTURE_ROOT = Path(__file__).resolve().parent / "data" / "companies"


# Registered demo companies. Add new entries here to grow the catalogue.
_REGISTRY: dict[str, dict[str, Any]] = {
    "vntr": {
        "name": "VNTR",
        "fund_id": "zitouna",
        "tagline": "Company-brain AI · SaaS B2B export",
        "fixture_dir": _FIXTURE_ROOT / "vntr",
        "files": {
            "portfolio": "Portfolio_VNTR.xlsx",
            "esg": "ESG_Signals_VNTR.xlsx",
            "fiche": "Fiche_societe_VNTR.docx",
            "ubo": "UBO_VNTR.docx",
            "apii": "APII_declaration_VNTR.docx",
        },
    },
}


# ── Public state API ─────────────────────────────────────────────────────────

def list_registered() -> list[dict[str, Any]]:
    """Return the catalogue of demo companies (active or not)."""
    return [
        {
            "id": cid,
            "name": meta["name"],
            "fund_id": meta["fund_id"],
            "tagline": meta["tagline"],
            "active": _ACTIVE.get(cid, False),
        }
        for cid, meta in _REGISTRY.items()
    ]


def is_active(company_id: str) -> bool:
    return _ACTIVE.get(company_id, False)


def activate(company_id: str) -> dict[str, Any]:
    """Flip a demo company on. Idempotent."""
    if company_id not in _REGISTRY:
        return {"ok": False, "error": f"unknown demo company '{company_id}'"}
    with _LOCK:
        _ACTIVE[company_id] = True
    return {
        "ok": True,
        "id": company_id,
        "name": _REGISTRY[company_id]["name"],
        "active": True,
    }


def deactivate(company_id: str) -> dict[str, Any]:
    """Flip a demo company back off. Idempotent."""
    with _LOCK:
        _ACTIVE.pop(company_id, None)
    return {"ok": True, "id": company_id, "active": False}


def reset() -> None:
    """Clear all activations (useful for tests)."""
    with _LOCK:
        _ACTIVE.clear()


# ── Active-company resolution ────────────────────────────────────────────────

def active_companies_for_fund(fund_id: str) -> list[dict[str, Any]]:
    """Return the parsed portfolio rows of all active demo companies."""
    out: list[dict[str, Any]] = []
    for cid, meta in _REGISTRY.items():
        if not _ACTIVE.get(cid):
            continue
        if meta["fund_id"] != fund_id:
            continue
        row = _portfolio_row(cid)
        if row is not None:
            out.append(row)
    return out


def find_active_by_name(company_name: str) -> dict[str, Any] | None:
    """Find an active demo company by name (case-insensitive substring)."""
    n = company_name.strip().lower()
    for cid, meta in _REGISTRY.items():
        if not _ACTIVE.get(cid):
            continue
        if meta["name"].lower() == n or n in meta["name"].lower():
            return {
                "id": cid,
                "name": meta["name"],
                "fund_id": meta["fund_id"],
                "fixture_dir": meta["fixture_dir"],
            }
    return None


def portfolio_row_for_company(company_name: str) -> dict[str, Any] | None:
    """If `company_name` matches an active demo company, return its raw row."""
    match = find_active_by_name(company_name)
    if not match:
        return None
    return _portfolio_row(match["id"])


def is_active_company_name(company_name: str) -> bool:
    return find_active_by_name(company_name) is not None


# ── Office-file parsers (cached because each demo run hits them several times)

def _path(company_id: str, key: str) -> Path | None:
    meta = _REGISTRY.get(company_id)
    if not meta:
        return None
    filename = meta["files"].get(key)
    if not filename:
        return None
    p = meta["fixture_dir"] / filename
    return p if p.exists() else None


@lru_cache(maxsize=4)
def _portfolio_row(company_id: str) -> dict[str, Any] | None:
    """Parse Portfolio_*.xlsx back into a portfolio-row dict.

    The xlsx layout (produced by scripts/generate_vntr_docs.py) is:
        - "IDENTIFICATION" block: rows of (label, value) starting at row 5
        - financial table for CA / EBITDA / Résultat Net, 4 years across
        - growth-rate table
        - faits marquants / points d'attention paragraphs
    We parse it by walking rows and recognising the section headers.
    """
    path = _path(company_id, "portfolio")
    if path is None:
        return None
    wb = load_workbook(path, data_only=True)
    ws = wb.active
    if ws is None:
        return None

    row: dict[str, Any] = {}
    section: str | None = None

    # Mapping from xlsx label → portfolio-row key
    IDENT_MAP = {
        "Société": "Société",
        "Promoteur": "Promoteur",
        "Cadre Récap": "Cadre Récap",
        "Fonds Récap": "Fonds Récap",
        "Date MEP": "DATE MEP",
        "Durée d'investissement": "Durée D'investis.",
        "Capital (TND)": "Capital",
        "Détention K": "Dét. K",
        "Situation APII": "Situation APII",
        "Situation activité": "Situation de \nl'ACTIVITÉ",
        "Situation liquidité": "Situation de la\nLIQUIDITÉ",
    }
    GROWTH_HEADERS = {
        "Chiffre d'affaires": ("Taux de croissance CA 22/23",
                                "Taux de Croissance CA 23/24",
                                "Taux de Croissance CA 24/25"),
        "EBITDA": ("Taux de croissance EBITDA 22/23",
                   "Taux de croissance EBITDA 23/24",
                   "Taux de croissance EBITDA 24/25"),
    }
    METRIC_PREFIX = {
        "Chiffre d'affaires": "CA",
        "EBITDA": "EBITDA",
        "Résultat net": "Résultat Net",
    }

    facts_pending = False
    attention_pending = False

    for r in ws.iter_rows(values_only=False):
        a = r[0].value
        if a is None:
            continue

        # Section transitions
        if isinstance(a, str) and a.startswith("IDENTIFICATION"):
            section = "ident"
            continue
        if isinstance(a, str) and a.startswith("INDICATEURS FINANCIERS"):
            section = "metrics"
            continue
        if isinstance(a, str) and a.startswith("TAUX DE CROISSANCE"):
            section = "growth"
            continue
        if isinstance(a, str) and a.startswith("FAITS MARQUANTS"):
            section = "facts"
            facts_pending = True
            continue
        if isinstance(a, str) and a.startswith("POINTS D'ATTENTION"):
            section = "attention"
            attention_pending = True
            continue
        if isinstance(a, str) and a.startswith("Indicateur"):
            # header row of either table — skip
            continue

        if section == "ident" and isinstance(a, str) and a in IDENT_MAP:
            row[IDENT_MAP[a]] = r[1].value
            continue

        if section == "metrics" and isinstance(a, str) and a in METRIC_PREFIX:
            prefix = METRIC_PREFIX[a]
            for col_idx, year in enumerate((2022, 2023, 2024, 2025), start=1):
                val = r[col_idx].value
                if val is not None:
                    row[f"{prefix} {year}"] = val
            continue

        if section == "growth" and isinstance(a, str) and a in GROWTH_HEADERS:
            keys = GROWTH_HEADERS[a]
            for col_idx, key in enumerate(keys, start=1):
                val = r[col_idx].value
                if val is not None:
                    row[key] = val
            continue

        if section == "facts" and facts_pending and isinstance(a, str):
            row["LES FAITS MARQUANTS"] = a
            facts_pending = False
            continue

        if section == "attention" and attention_pending and isinstance(a, str):
            row["LES POINTS D'ATTENTION"] = a
            attention_pending = False
            continue

    return row


@lru_cache(maxsize=4)
def load_ubo(company_id: str) -> dict[str, Any] | None:
    """Parse UBO_*.docx back into the {ubos, holdings_chain, notes} shape."""
    path = _path(company_id, "ubo")
    if path is None:
        return None
    doc = Document(path)

    TYPE_MAP = {
        "Personne physique": "natural",
        "Personne morale": "legal",
        "Fonds": "fund",
        "Holding": "holding",
    }

    ubos: list[dict[str, Any]] = []
    if doc.tables:
        t = doc.tables[0]
        rows = list(t.rows)
        # Skip header
        for r in rows[1:]:
            cells = [c.text.strip() for c in r.cells]
            if not cells or not cells[0]:
                continue
            name, type_label, pct_str, meta = (cells + ["", "", "", ""])[:4]
            try:
                pct = float(pct_str.replace("%", "").replace(",", "."))
            except ValueError:
                pct = None
            meta_bits = [m.strip() for m in meta.split("·") if m.strip()]
            role = meta_bits[0] if meta_bits else None
            nationality = None
            jurisdiction = None
            for b in meta_bits[1:]:
                if b in {"Tunisie", "France", "Luxembourg", "Suisse", "Maroc",
                         "Algérie", "Allemagne", "Italie"}:
                    jurisdiction = b
                elif b.endswith("e") or b.endswith("nne"):  # Tunisienne, Française
                    nationality = b
                else:
                    # last fallback — guess jurisdiction
                    jurisdiction = jurisdiction or b
            ubos.append({
                "name": name,
                "type": TYPE_MAP.get(type_label, type_label.lower() or "legal"),
                "ownership_pct": pct,
                "layer": 1,
                "role": role,
                "nationality": nationality,
                "jurisdiction": jurisdiction,
            })

    # Notes paragraph — the one under "NOTES" in the docx
    notes = ""
    found_notes_section = False
    for p in doc.paragraphs:
        txt = p.text.strip()
        if not txt:
            continue
        if found_notes_section:
            notes = txt
            break
        if txt.startswith("NOTES"):
            found_notes_section = True

    return {
        "company": _REGISTRY[company_id]["name"],
        "ubos": ubos,
        "holdings_chain": [],
        "notes": notes,
    }


@lru_cache(maxsize=4)
def load_apii(company_id: str) -> dict[str, Any] | None:
    """Parse APII_declaration_*.docx back into {source, fields, flags} shape."""
    path = _path(company_id, "apii")
    if path is None:
        return None
    doc = Document(path)

    LABEL_TO_KEY = {
        "Date du projet": "date_projet",
        "Régime": "regime",
        "Secteur": "secteur",
        "Forme juridique": "forme_juridique",
        "Délégation": "delegation",
        "Gouvernorat": "gouvernorat",
        "Emplois prévus": "emplois_prevus",
        "Investissement total (DT)": "investissement_total_dt",
        "Taux de détention non-résidente": "taux_non_resident_pct",
        "Nationalité non-résident": "nationalite_non_resident",
    }

    fields: dict[str, str] = {}
    if doc.tables:
        for table in doc.tables:
            for r in table.rows:
                cells = [c.text.strip() for c in r.cells]
                if len(cells) < 2:
                    continue
                label, value = cells[0], cells[1]
                if label in LABEL_TO_KEY:
                    fields[LABEL_TO_KEY[label]] = value

    return {
        "source": str(path.relative_to(_FIXTURE_ROOT.parent)),
        "fields": fields,
        "flags": [],
    }


@lru_cache(maxsize=4)
def load_esg_signals(company_id: str) -> dict[str, Any] | None:
    """Parse ESG_Signals_*.xlsx back into the ESG signals dict."""
    path = _path(company_id, "esg")
    if path is None:
        return None
    wb = load_workbook(path, data_only=True)

    LABEL_TO_KEY = {
        "Secteur": "sector",
        "Activité": "activity",
        "Implantation": "location",
        "Forme juridique": "legal_form",
        "Effectif": "employees",
        "Effectif féminin (%)": "employees_female_pct",
        "Management féminin (%)": "management_female_pct",
        "Statut export": "export_status",
        "UN Global Compact (signataire)": "un_global_compact_signatory",
        "UN GC depuis": "un_global_compact_since",
        "Canal d'alerte": "whistleblowing_channel",
        "Politique anti-corruption": "anti_corruption_policy",
        "Formation anti-corruption": "anti_corruption_training",
    }
    BOOL_KEYS = {
        "un_global_compact_signatory",
        "whistleblowing_channel",
        "anti_corruption_policy",
    }

    signals: dict[str, Any] = {}
    if "Signaux" in wb.sheetnames:
        ws = wb["Signaux"]
        for r in ws.iter_rows(min_row=2, values_only=True):
            if not r or r[0] is None:
                continue
            label, value = r[0], r[1] if len(r) > 1 else None
            if not isinstance(label, str):
                continue
            key = LABEL_TO_KEY.get(label.strip())
            if key is None:
                continue
            if key in BOOL_KEYS:
                signals[key] = isinstance(value, str) and value.strip().upper() == "OUI"
            else:
                signals[key] = value

    certifications: list[str] = []
    if "Certifications" in wb.sheetnames:
        ws = wb["Certifications"]
        for r in ws.iter_rows(min_row=4, values_only=True):
            if not r or r[0] is None:
                continue
            if isinstance(r[0], str) and r[0].strip():
                certifications.append(r[0].strip())
    signals["certifications"] = certifications

    notes = ""
    if "Notes" in wb.sheetnames:
        ws = wb["Notes"]
        n = ws["A2"].value
        if isinstance(n, str):
            notes = n
    signals["notes"] = notes
    signals["company"] = _REGISTRY[company_id]["name"]
    return signals


def load_fiche_text(company_id: str) -> str:
    """Return the full plain-text content of the Fiche société .docx."""
    path = _path(company_id, "fiche")
    if path is None:
        return ""
    doc = Document(path)
    lines: list[str] = []
    for p in doc.paragraphs:
        txt = p.text.strip()
        if txt:
            lines.append(txt)
    return "\n".join(lines)
