"""
Structured parsers for the Excel + Word files that have tabular data.
These return clean dicts the agent tools can call without thinking.

Multi-fund support: each fund has its own dataframe. The default fund
`zitouna` is loaded from `Portfolio Data.xlsx`. Other funds load from
`backend/app/data/funds/<fund_id>.json` if present, else a deterministic
synthetic remix of zitouna's data.
"""
from __future__ import annotations
import json
from pathlib import Path
from typing import Optional, Any

import pandas as pd
from openpyxl import load_workbook

from ..config import CORPUS_DIR
from .. import demo_companies

# Cached at module level — one DataFrame per fund id.
_portfolio_cache: dict[str, pd.DataFrame] = {}


def _portfolio_path() -> Path:
    return CORPUS_DIR / "Portfolio Data.xlsx"


def _fund_json_path(fund_id: str) -> Path:
    """Seeded synthetic data path; see backend/app/scripts/seed_funds.py."""
    return CORPUS_DIR.parent / "data" / "funds" / f"{fund_id}.json"


def _load_synthetic_fund(fund_id: str, base: pd.DataFrame) -> pd.DataFrame:
    """
    Build a deterministic synthetic fund DataFrame from the real zitouna one.
    Strategy: re-sample rows + apply per-row multipliers seeded by fund_id.

    We never mutate `base`; this returns a new DataFrame.
    """
    import random
    rng = random.Random(fund_id)
    if base.empty:
        return base
    target_size = {"africinvest_tunisia": 18, "avp_capital": 6}.get(fund_id, len(base))
    # Allow oversampling — duplicate rows with new names if needed.
    n = len(base)
    indices: list[int] = []
    while len(indices) < target_size:
        indices.append(rng.randrange(n))
    df = base.iloc[indices].copy().reset_index(drop=True)

    # Rename + tweak numerics deterministically so funds feel distinct.
    name_col = "Société" if "Société" in df.columns else df.columns[1]
    suffix_map = {"africinvest_tunisia": "AFI", "avp_capital": "AVP"}
    suffix = suffix_map.get(fund_id, fund_id.upper()[:3])

    for col in df.columns:
        scol = str(col).lower()
        if "ca " in scol or "chiffre" in scol or "ebitda" in scol or "résultat" in scol or "resultat" in scol:
            try:
                df[col] = pd.to_numeric(df[col], errors="coerce") * pd.Series(
                    [rng.uniform(0.75, 1.30) for _ in range(len(df))]
                )
            except Exception:
                pass

    df[name_col] = [
        f"{str(v).strip()} · {suffix} {i + 1:02d}"
        for i, v in enumerate(df[name_col])
    ]
    return df


def load_portfolio(fund_id: str = "zitouna") -> pd.DataFrame:
    """
    Load the portfolio for `fund_id`. Cached per fund.

    - `zitouna` → real `Portfolio Data.xlsx`
    - other funds → seeded JSON if present, else deterministic synthetic
      derived from zitouna
    """
    if fund_id in _portfolio_cache:
        return _portfolio_cache[fund_id]

    if fund_id == "zitouna":
        path = _portfolio_path()
        if not path.exists():
            raise FileNotFoundError(f"Portfolio file not found: {path}")
        df = pd.read_excel(path, sheet_name="Reporting SUIVI", header=8, engine="openpyxl")
        df = df.dropna(axis=0, how="all")
        if "Société" in df.columns:
            df = df[df["Société"].notna()]
            df = df[df["Société"].astype(str).str.strip() != ""]
        df = df.reset_index(drop=True)
        _portfolio_cache[fund_id] = df
        return df

    # Non-default fund: prefer seeded JSON, else synthesize from zitouna.
    json_path = _fund_json_path(fund_id)
    if json_path.exists():
        try:
            with json_path.open("r", encoding="utf-8") as f:
                rows = json.load(f)
            df = pd.DataFrame(rows)
            _portfolio_cache[fund_id] = df
            return df
        except Exception:
            pass

    # Synthesize on the fly.
    base = load_portfolio("zitouna")
    df = _load_synthetic_fund(fund_id, base)
    _portfolio_cache[fund_id] = df
    return df


def _find_col(df: pd.DataFrame, hints: list[str]) -> Optional[str]:
    """Find first column whose name contains any of the hints (case-insensitive)."""
    cols = [str(c) for c in df.columns]
    for hint in hints:
        for c in cols:
            if hint.lower() in c.lower():
                return c
    return None


def list_companies(fund_id: str = "zitouna") -> list[dict[str, Any]]:
    """Return a list of {id, name, promoter, status} from the portfolio file.

    Active demo companies (e.g. VNTR after the user clicks the onboarding
    button) are appended on top.
    """
    df = load_portfolio(fund_id)
    name_col = "Société" if "Société" in df.columns else df.columns[1]
    promoter_col = _find_col(df, ["Promoteur"])
    activity_col = _find_col(df, ["ACTIVITÉ", "ACTIVITE"])
    cadre_col = _find_col(df, ["Cadre"])
    fonds_col = _find_col(df, ["Fonds"])

    out: list[dict[str, Any]] = []
    for idx, row in df.iterrows():
        name = row.get(name_col)
        if pd.isna(name):
            continue
        name_s = str(name).strip()
        if not name_s or name_s.lower() in ("total", "nan", "société"):
            continue
        out.append({
            "id": f"ZC-{idx + 1:03d}",
            "name": name_s,
            "promoter": str(row.get(promoter_col, "") or "").strip() if promoter_col else "",
            "cadre": str(row.get(cadre_col, "") or "").strip() if cadre_col else "",
            "fonds": str(row.get(fonds_col, "") or "").strip() if fonds_col else "",
            "activity_status": str(row.get(activity_col, "") or "").strip() if activity_col else "",
        })

    # Overlay active demo companies (VNTR, etc.)
    for demo_row in demo_companies.active_companies_for_fund(fund_id):
        out.append({
            "id": f"DEMO-{(demo_row.get('Société') or 'X').upper()}",
            "name": str(demo_row.get("Société") or "").strip(),
            "promoter": str(demo_row.get("Promoteur") or "").strip(),
            "cadre": str(demo_row.get("Cadre Récap") or "").strip(),
            "fonds": str(demo_row.get("Fonds Récap") or "").strip(),
            "activity_status": str(demo_row.get("Situation de \nl'ACTIVITÉ")
                                   or demo_row.get("Situation de l'ACTIVITÉ")
                                   or "").strip(),
            "demo": True,
        })
    return out


def get_company_financials(company_name: str, fund_id: str = "zitouna") -> dict[str, Any]:
    """
    Return raw financials for a company by name (substring, case-insensitive).

    If the name matches an active demo company (e.g. VNTR), build the response
    from the fixture file instead of the Portfolio Data DataFrame.
    """
    demo_row = demo_companies.portfolio_row_for_company(company_name)
    if demo_row is not None:
        return _financials_from_row(demo_row)

    df = load_portfolio(fund_id)
    name_col = _find_col(df, ["Société", "Societe", "Company", "Nom"]) or df.columns[0]
    mask = df[name_col].astype(str).str.strip().str.lower() == company_name.strip().lower()
    if not mask.any():
        # Try contains
        mask = df[name_col].astype(str).str.lower().str.contains(company_name.strip().lower(), na=False)
    if not mask.any():
        return {"error": f"Company '{company_name}' not found"}
    row = df[mask].iloc[0]

    # Build the financial dict — surface every non-NaN cell
    fin: dict[str, Any] = {}
    for col in df.columns:
        val = row[col]
        if pd.isna(val):
            continue
        col_s = str(col).strip()
        if col_s.lower().startswith("unnamed"):
            continue
        fin[col_s] = val.item() if hasattr(val, "item") else val

    # Pull out the metrics that matter for distress scoring
    ca_cols = {y: _find_col(df, [f"CA {y}", f"Chiffre {y}"]) for y in (2022, 2023, 2024, 2025)}
    ebitda_cols = {y: _find_col(df, [f"EBITDA {y}"]) for y in (2022, 2023, 2024, 2025)}
    rn_cols = {y: _find_col(df, [f"Résultat Net {y}", f"Resultat Net {y}", f"Net {y}"]) for y in (2022, 2023, 2024, 2025)}

    metrics: dict[str, dict[int, float]] = {"revenue": {}, "ebitda": {}, "net_income": {}}
    for y, c in ca_cols.items():
        if c and c in row.index and not pd.isna(row[c]):
            try:
                metrics["revenue"][y] = float(row[c])
            except (ValueError, TypeError):
                pass
    for y, c in ebitda_cols.items():
        if c and c in row.index and not pd.isna(row[c]):
            try:
                metrics["ebitda"][y] = float(row[c])
            except (ValueError, TypeError):
                pass
    for y, c in rn_cols.items():
        if c and c in row.index and not pd.isna(row[c]):
            try:
                metrics["net_income"][y] = float(row[c])
            except (ValueError, TypeError):
                pass

    activity_col = _find_col(df, ["Situation de l'ACTIVITÉ", "ACTIVITE"])
    activity_status = str(row[activity_col]).strip() if activity_col and not pd.isna(row[activity_col]) else "Non évaluée"

    facts_col = _find_col(df, ["FAITS MARQUANTS", "Faits"])
    attention_col = _find_col(df, ["POINTS D'ATTENTION", "Attention"])
    apii_col = _find_col(df, ["APII", "API"])

    return {
        "name": str(row[name_col]).strip(),
        "metrics": metrics,
        "activity_status": activity_status,
        "key_facts": str(row[facts_col]).strip() if facts_col and not pd.isna(row[facts_col]) else "",
        "attention_points": str(row[attention_col]).strip() if attention_col and not pd.isna(row[attention_col]) else "",
        "apii_status": str(row[apii_col]).strip() if apii_col and not pd.isna(row[apii_col]) else "",
        "raw": fin,
    }


def _financials_from_row(row: dict[str, Any]) -> dict[str, Any]:
    """Build the same shape as get_company_financials() from a fixture dict."""
    def _num(k: str) -> float | None:
        v = row.get(k)
        if v is None:
            return None
        try:
            return float(v)
        except (TypeError, ValueError):
            return None

    metrics: dict[str, dict[int, float]] = {"revenue": {}, "ebitda": {}, "net_income": {}}
    for y in (2022, 2023, 2024, 2025):
        rv = _num(f"CA {y}")
        if rv is not None:
            metrics["revenue"][y] = rv
        eb = _num(f"EBITDA {y}")
        if eb is not None:
            metrics["ebitda"][y] = eb
        ni = _num(f"Résultat Net {y}") or _num(f"Resultat Net {y}")
        if ni is not None:
            metrics["net_income"][y] = ni

    activity_status = (
        row.get("Situation de \nl'ACTIVITÉ")
        or row.get("Situation de l'ACTIVITÉ")
        or "Non évaluée"
    )

    fin = {k: v for k, v in row.items() if v is not None}
    return {
        "name": str(row.get("Société") or "").strip(),
        "metrics": metrics,
        "activity_status": str(activity_status).strip(),
        "key_facts": str(row.get("LES FAITS MARQUANTS") or "").strip(),
        "attention_points": str(row.get("LES POINTS D'ATTENTION") or "").strip(),
        "apii_status": str(row.get("Situation APII") or "").strip(),
        "raw": fin,
    }
