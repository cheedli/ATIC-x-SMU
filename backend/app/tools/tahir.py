"""
Tahir's tool set — ESG & Impact Agent.

Tools:
  fetch_company_profile         - RAG over Fiches Sociétés for one company
  extract_esg_signals           - structured signals (sector, employees, exports, certifications)
  retrieve_un_gc_evidence       - RAG for one specific principle
  score_un_gc_principles        - aggregate score across the 10 principles
  draft_esg_narrative           - DFI-ready ESG section as .docx
"""
from __future__ import annotations
import re
from datetime import datetime
from typing import Any

from docx import Document
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH

from ..config import OUTPUTS_DIR
from ..rag.store import query
from ..rag.structured import get_company_financials
from .. import demo_companies


UN_GC_PRINCIPLES = [
    {"id": 1, "group": "Human Rights", "title": "Soutenir et respecter la protection des droits de l'homme"},
    {"id": 2, "group": "Human Rights", "title": "Veiller à ne pas se rendre complice de violations des droits de l'homme"},
    {"id": 3, "group": "Labour", "title": "Respecter la liberté d'association et le droit de négociation collective"},
    {"id": 4, "group": "Labour", "title": "Elimination de toute forme de travail forcé"},
    {"id": 5, "group": "Labour", "title": "Abolition effective du travail des enfants"},
    {"id": 6, "group": "Labour", "title": "Élimination de la discrimination en matière d'emploi"},
    {"id": 7, "group": "Environment", "title": "Appliquer une approche de précaution face aux défis environnementaux"},
    {"id": 8, "group": "Environment", "title": "Promouvoir une plus grande responsabilité environnementale"},
    {"id": 9, "group": "Environment", "title": "Favoriser la mise au point et la diffusion de technologies respectueuses"},
    {"id": 10, "group": "Anti-corruption", "title": "Lutter contre la corruption sous toutes ses formes"},
]


# ── Tools ────────────────────────────────────────────────────────────────────

def fetch_company_profile(company_name: str, k: int = 3) -> dict[str, Any]:
    """RAG search the Fiches Sociétés corpus for one company."""
    hits = query("company_profiles", company_name, k=k)
    return {
        "company": company_name,
        "matches": [
            {
                "source": h.get("source"),
                "relevance": round(1 - (h.get("distance") or 0), 3),
                "excerpt": h.get("text", "")[:700],
            }
            for h in hits if "error" not in h
        ],
    }


# Map Cadre Récap (the fund's framing label) to a sector proxy + ESG pillar tags.
# This is the reliable signal: Portfolio Data classifies every company by cadre,
# and the cadre carries real ESG information (e.g. "Dév. Régional" → labour-rights
# upside via under-served regions, "Restructuration" → governance flag).
CADRE_TO_SECTOR: dict[str, dict[str, Any]] = {
    "Dév. Régional": {
        "sector_proxy": "Développement régional",
        "labour_bonus": 0.08,
        "human_rights_bonus": 0.06,
        "anti_corruption_bonus": 0.0,
        "environment_bonus": 0.0,
    },
    "Restructuration": {
        "sector_proxy": "Restructuration / redressement",
        "labour_bonus": 0.0,
        "human_rights_bonus": -0.04,
        "anti_corruption_bonus": -0.05,  # governance flag
        "environment_bonus": 0.0,
    },
    "Industriel": {
        "sector_proxy": "Industriel",
        "labour_bonus": 0.05,
        "human_rights_bonus": 0.0,
        "anti_corruption_bonus": 0.02,
        "environment_bonus": -0.05,
    },
    "Agro-industriel": {
        "sector_proxy": "Agro-industriel",
        "labour_bonus": 0.04,
        "human_rights_bonus": 0.02,
        "anti_corruption_bonus": 0.02,
        "environment_bonus": -0.03,
    },
    "Services": {
        "sector_proxy": "Services",
        "labour_bonus": 0.0,
        "human_rights_bonus": 0.04,
        "anti_corruption_bonus": 0.06,
        "environment_bonus": 0.08,  # low physical-impact sector
    },
    "Cleantech": {
        "sector_proxy": "Cleantech",
        "labour_bonus": 0.04,
        "human_rights_bonus": 0.04,
        "anti_corruption_bonus": 0.02,
        "environment_bonus": 0.18,
    },
    "Santé": {
        "sector_proxy": "Santé",
        "labour_bonus": 0.06,
        "human_rights_bonus": 0.10,
        "anti_corruption_bonus": 0.04,
        "environment_bonus": 0.02,
    },
}


def _sector_bumps_from_cadre(cadre: str | None) -> dict[str, Any]:
    """Lookup the cadre → sector bumps map; tolerate missing/unknown cadres."""
    if not cadre:
        return {"sector_proxy": "Non renseigné",
                "labour_bonus": 0.0, "human_rights_bonus": 0.0,
                "anti_corruption_bonus": 0.0, "environment_bonus": 0.0}
    # Tolerate accents and casing
    key = next((k for k in CADRE_TO_SECTOR if k.lower() == cadre.lower()), None)
    if key:
        return {"sector_proxy": cadre, **{
            kk: vv for kk, vv in CADRE_TO_SECTOR[key].items() if kk != "sector_proxy"
        }}
    return {"sector_proxy": cadre,
            "labour_bonus": 0.0, "human_rights_bonus": 0.0,
            "anti_corruption_bonus": 0.0, "environment_bonus": 0.0}


def extract_esg_signals(company_name: str) -> dict[str, Any]:
    """
    Extract structured ESG signals.

    Strategy:
      1. Pull deterministic fields from the Portfolio Data row (cadre, promoteur,
         APII, analyst rating) — these are always present and clean.
      2. For active demo companies (e.g. VNTR), enrich from the dedicated
         esg_signals.json fixture (clean, hand-curated signals).
      3. Best-effort enrichment from Fiches Sociétés via RAG (legal form,
         employee count, certifications). The Fiches table format is noisy:
         cross-company contamination is common, so we treat RAG-derived fields
         as low-confidence hints, never as primary signals.
    """
    fin = get_company_financials(company_name)
    if "error" in fin:
        fin = {}

    raw = (fin.get("raw") or {})
    cadre = raw.get("Cadre Récap") or raw.get("cadre")
    promoter = raw.get("Promoteur")
    apii_status = fin.get("apii_status") or raw.get("Situation APII")
    analyst_rating = fin.get("activity_status") or "Non évaluée"
    duree = raw.get("Durée D'investis.")

    # Demo-fixture path: bypass noisy RAG when we have curated signals.
    demo_match = demo_companies.find_active_by_name(company_name)
    if demo_match:
        fixture = demo_companies.load_esg_signals(demo_match["id"]) or {}
        sector_meta = _sector_bumps_from_cadre(cadre)
        signals = {
            "sector": fixture.get("sector") or sector_meta["sector_proxy"],
            "cadre": cadre or "",
            "promoter": promoter or "",
            "employees": str(fixture.get("employees") or ""),
            "export_status": fixture.get("export_status") or "Non renseigné",
            "certifications": fixture.get("certifications") or [],
            "analyst_rating": analyst_rating,
            "apii_status": apii_status or "",
            "duree_investissement": duree or "",
            "_pillar_bonus": {
                "Human Rights": sector_meta["human_rights_bonus"],
                "Labour": sector_meta["labour_bonus"],
                "Environment": sector_meta["environment_bonus"],
                "Anti-corruption": sector_meta["anti_corruption_bonus"],
            },
        }
        return {
            "company": demo_match["name"],
            "signals": signals,
            "source_excerpts_count": 0,
        }

    # RAG enrichment — best-effort, never used as primary signal.
    profile = fetch_company_profile(company_name, k=3)
    text = "\n".join(m.get("excerpt") or "" for m in (profile.get("matches") or []))

    employees: str = ""
    m_emp = re.search(r"\b([0-9]{2,5})\s+employ", text, flags=re.IGNORECASE)
    if m_emp:
        employees = m_emp.group(1)

    export_status = (
        "Totalement exportatrice" if "totalement export" in text.lower()
        else "Partiellement exportatrice" if "partiellement export" in text.lower()
        else "Non renseigné"
    )

    certifications: list[str] = []
    for cert in ["EnPlus A1", "ISO 9001", "ISO 14001", "ISO 45001", "B-Corp", "FSC", "Fair Trade"]:
        if cert.lower() in text.lower():
            certifications.append(cert)

    sector_meta = _sector_bumps_from_cadre(cadre)

    signals = {
        "sector": sector_meta["sector_proxy"],
        "cadre": cadre or "",
        "promoter": promoter or "",
        "employees": employees,
        "export_status": export_status,
        "certifications": certifications,
        "analyst_rating": analyst_rating,
        "apii_status": apii_status or "",
        "duree_investissement": duree or "",
        # Pillar bonuses derived from cadre; consumed by score_un_gc_principles.
        "_pillar_bonus": {
            "Human Rights": sector_meta["human_rights_bonus"],
            "Labour": sector_meta["labour_bonus"],
            "Environment": sector_meta["environment_bonus"],
            "Anti-corruption": sector_meta["anti_corruption_bonus"],
        },
    }

    return {
        "company": company_name,
        "signals": signals,
        "source_excerpts_count": len(profile.get("matches") or []),
    }


def retrieve_un_gc_evidence(principle_id: int, company_name: str, k: int = 2) -> dict[str, Any]:
    """RAG for evidence supporting/contradicting one principle for one company."""
    if not 1 <= principle_id <= 10:
        return {"error": "principle_id must be 1-10"}
    principle = UN_GC_PRINCIPLES[principle_id - 1]
    q = f"{company_name} {principle['group']} {principle['title']}"
    hits = query("company_profiles", q, k=k)
    return {
        "principle": principle,
        "company": company_name,
        "evidence": [
            {
                "source": h.get("source"),
                "relevance": round(1 - (h.get("distance") or 0), 3),
                "excerpt": h.get("text", "")[:400],
            }
            for h in hits if "error" not in h
        ],
    }


# Per-principle baselines reflecting how each UN GC principle typically plays
# out in Tunisian / North-African PE. These are reference floors before any
# company-specific signal is applied. They MUST sum to ~6.0 (avg ~0.60) so a
# completely uninformative company lands near the same composite as before,
# but with a differentiated profile instead of 10 identical bars.
PRINCIPLE_BASELINE: dict[int, float] = {
    1: 0.66,  # Soutenir et respecter les droits de l'homme — broad, mid-high
    2: 0.62,  # Ne pas se rendre complice — slightly stricter
    3: 0.58,  # Liberté d'association — uneven in TN private sector
    4: 0.74,  # Élimination du travail forcé — strong legal framework in TN
    5: 0.80,  # Abolition du travail des enfants — strong floor in TN
    6: 0.55,  # Non-discrimination emploi — known gap, especially gender
    7: 0.50,  # Approche de précaution environnement — typically weak
    8: 0.52,  # Responsabilité environnementale — typically weak
    9: 0.46,  # Diffusion de technologies propres — typically weakest pillar
    10: 0.58, # Lutte contre la corruption — uneven
}

# Modifier applied to all principles based on the fund's analyst rating.
# A "Rassurante" company starts everyone higher; "Alarmante" drags everyone down.
RATING_MULTIPLIER: dict[str, float] = {
    "Rassurante": 0.12,
    "Encourageante": 0.06,
    "Préoccupante": -0.04,
    "Inquiétante": -0.10,
    "Alarmante": -0.18,
    "Non évaluée": 0.0,
}

# Per-principle bumps for specific certifications.
CERT_BUMPS: dict[str, dict[int, float]] = {
    "ISO 14001": {7: 0.14, 8: 0.16, 9: 0.08},   # environmental management
    "EnPlus A1": {7: 0.10, 8: 0.12, 9: 0.06},   # biomass certification
    "ISO 45001": {3: 0.06, 6: 0.08},            # OH&S; supports labour
    "ISO 9001": {10: 0.06},                     # process discipline → anti-corruption hygiene
    "B-Corp": {1: 0.10, 6: 0.10, 8: 0.08, 10: 0.08},
    "Fair Trade": {1: 0.08, 3: 0.08, 4: 0.06},
    "FSC": {7: 0.08, 8: 0.08},
}


def score_un_gc_principles(company_name: str, signal_data: dict | None = None) -> dict[str, Any]:
    """
    Score 1-10 across the UN GC principles.

    Approach:
      - Each principle starts from its own baseline (PRINCIPLE_BASELINE) so the
        10 principles vary even when no company-specific signal lands.
      - Apply a uniform rating modifier (Rassurante → +0.12, Alarmante → -0.18).
      - Apply per-pillar bonuses derived from the fund's `Cadre Récap`
        classification (reliable Portfolio-Data signal, never missing).
      - Apply per-principle bonuses for specific certifications.
      - Apply scale/export bonuses where appropriate.

    The agent can refine specific principles further by calling
    retrieve_un_gc_evidence; this function just produces a defensible baseline
    so the dashboard radar is never flat.
    """
    if signal_data is None:
        signal_data = extract_esg_signals(company_name)
    s = signal_data.get("signals", {})

    rating = s.get("analyst_rating", "Non évaluée")
    rating_mod = RATING_MULTIPLIER.get(rating, 0.0)

    pillar_bonus = s.get("_pillar_bonus") or {}
    certs = s.get("certifications") or []
    try:
        employees = int(s.get("employees") or 0)
    except (TypeError, ValueError):
        employees = 0
    is_full_exporter = s.get("export_status") == "Totalement exportatrice"

    scores: dict[str, dict[str, Any]] = {}
    for p in UN_GC_PRINCIPLES:
        pid = p["id"]
        score = PRINCIPLE_BASELINE.get(pid, 0.60)

        # Uniform rating shift
        score += rating_mod

        # Pillar bonus from Cadre Récap
        score += float(pillar_bonus.get(p["group"]) or 0.0)

        # Cert bumps
        for cert in certs:
            bump = (CERT_BUMPS.get(cert) or {}).get(pid)
            if bump:
                score += bump

        # Scale-aware bumps for Labour (larger workforces → more visible HR practices)
        if p["group"] == "Labour" and employees >= 100:
            score += 0.05
        if p["group"] == "Labour" and employees >= 500:
            score += 0.05

        # Full exporters face external scrutiny → mild anti-corruption / human rights uplift
        if is_full_exporter:
            if p["group"] == "Anti-corruption":
                score += 0.06
            if p["group"] == "Human Rights":
                score += 0.03

        # Floor / ceiling
        score = max(0.10, min(0.98, score))
        scores[f"P{pid}"] = {
            "principle": p["title"],
            "group": p["group"],
            "score": round(score, 2),
        }

    composite = round(sum(v["score"] for v in scores.values()) / 10, 2)
    return {
        "company": company_name,
        "composite_score": composite,
        "principles": scores,
        "rating_used": rating,
        "dfi_ready": composite >= 0.70,
    }


def emit_dashboard(
    company_name: str,
    headline: str,
    verdict: str,
    composite_score: float,
    findings_ranked: list[dict[str, Any]],
    recommendations: list[dict[str, Any]],
) -> dict[str, Any]:
    """
    Final structured payload the frontend renders as the Tahir ESG result.

    The agent supplies the qualitative fields (headline, verdict band,
    severity-ranked findings — typically ESG strengths and risks expressed
    as findings — and urgency-grouped recommendations). The handler
    hydrates the deterministic data: 10-principle radar series, the four
    pillar aggregates (Human Rights / Labour / Environment / Anti-corruption),
    ESG signals (sector, employees, export status, certifications,
    analyst rating), and the DFI-ready verdict.
    """
    signals_payload = extract_esg_signals(company_name)
    if isinstance(signals_payload, dict) and "error" in signals_payload:
        return signals_payload

    score_payload = score_un_gc_principles(company_name, signals_payload)
    if isinstance(score_payload, dict) and "error" in score_payload:
        return score_payload

    principles = score_payload.get("principles") or {}

    # ── Radar data: ordered list of 10 points, principle id → score ──────────
    radar = []
    for p in UN_GC_PRINCIPLES:
        key = f"P{p['id']}"
        entry = principles.get(key) or {}
        radar.append({
            "id": p["id"],
            "key": key,
            "label": f"P{p['id']}",
            "title": p["title"],
            "group": p["group"],
            "score": float(entry.get("score") or 0.0),
        })

    # ── Pillar aggregates (avg per group) ────────────────────────────────────
    groups = ["Human Rights", "Labour", "Environment", "Anti-corruption"]
    pillars = []
    for g in groups:
        members = [r for r in radar if r["group"] == g]
        avg = sum(r["score"] for r in members) / len(members) if members else 0.0
        pillars.append({
            "group": g,
            "score": round(avg, 3),
            "count": len(members),
            "weakest_key": min(members, key=lambda r: r["score"])["key"] if members else None,
        })

    # ── Signals + certs as chip rows ─────────────────────────────────────────
    signals = signals_payload.get("signals") or {}
    certifications = signals.get("certifications") or []

    return {
        "ok": True,
        "company": company_name,
        "headline": headline,
        "verdict": verdict,
        "composite_score": round(float(composite_score), 3),
        "dfi_ready": bool(score_payload.get("dfi_ready")),
        "rating_used": score_payload.get("rating_used"),
        "radar": radar,
        "pillars": pillars,
        "signals": {
            "sector": signals.get("sector") or "",
            "cadre": signals.get("cadre") or "",
            "promoter": signals.get("promoter") or "",
            "employees": signals.get("employees") or "",
            "export_status": signals.get("export_status") or "",
            "analyst_rating": signals.get("analyst_rating") or "",
            "apii_status": signals.get("apii_status") or "",
            "duree_investissement": signals.get("duree_investissement") or "",
        },
        "certifications": certifications,
        "findings": findings_ranked,
        "recommendations": recommendations,
    }


def draft_esg_narrative(
    company_name: str,
    composite_score: float,
    principles_breakdown: dict,
    strengths: list[str],
    risks: list[str],
    citations: list[str],
) -> dict[str, Any]:
    """ESG narrative .docx, DFI-ready."""
    doc = Document()

    h = doc.add_paragraph()
    h.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = h.add_run("ZITOUNA CAPITAL")
    run.bold = True
    run.font.size = Pt(14)
    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    sub_run = sub.add_run(f"Tunis · {datetime.now().strftime('%d %B %Y')}")
    sub_run.font.size = Pt(9)
    sub_run.font.color.rgb = RGBColor(0x5C, 0x5A, 0x4A)

    doc.add_paragraph()
    title = doc.add_paragraph()
    title_run = title.add_run(f"PROFIL ESG — {company_name.upper()}")
    title_run.bold = True
    title_run.font.size = Pt(13)

    p = doc.add_paragraph()
    p.add_run("Référentiel : ").bold = True
    p.add_run("Pacte Mondial des Nations Unies (UN Global Compact) — 10 principes")

    p = doc.add_paragraph()
    p.add_run("Score composite : ").bold = True
    score_run = p.add_run(f"{composite_score:.2f} / 1.00")
    score_run.bold = True
    if composite_score >= 0.75:
        score_run.font.color.rgb = RGBColor(0x2F, 0x7D, 0x32)
    elif composite_score >= 0.55:
        score_run.font.color.rgb = RGBColor(0xB8, 0x89, 0x3B)
    else:
        score_run.font.color.rgb = RGBColor(0xB3, 0x26, 0x1E)

    p = doc.add_paragraph()
    p.add_run("Éligibilité DFI : ").bold = True
    p.add_run("OUI — qualifie pour les standards EIB / Proparco / FMO" if composite_score >= 0.70
             else "PARTIELLE — plan d'engagement requis")

    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("DÉTAIL PAR PRINCIPE").bold = True
    for key in sorted(principles_breakdown.keys()):
        v = principles_breakdown[key]
        p = doc.add_paragraph(style="List Bullet")
        p.add_run(f"{key} ({v['group']}) — ").bold = True
        p.add_run(f"{v['principle']} : {v['score']:.2f}")

    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("POINTS FORTS").bold = True
    for s_ in strengths:
        doc.add_paragraph(s_, style="List Bullet")

    h = doc.add_paragraph()
    h.add_run("RISQUES ET ZONES DE PROGRÈS").bold = True
    for r in risks:
        doc.add_paragraph(r, style="List Bullet")

    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("Sources et citations").bold = True
    for c in citations:
        cp = doc.add_paragraph()
        cit_run = cp.add_run(f"↳ {c}")
        cit_run.font.size = Pt(9)
        cit_run.font.color.rgb = RGBColor(0xB8, 0x89, 0x3B)

    doc.add_paragraph()
    foot = doc.add_paragraph()
    foot_run = foot.add_run(
        f"Document généré par Wakil · agent Tahir · {datetime.now().isoformat(timespec='seconds')} · "
        f"Format DFI-ready (EIB / Proparco / FMO)."
    )
    foot_run.font.size = Pt(8)
    foot_run.font.color.rgb = RGBColor(0x5C, 0x5A, 0x4A)
    foot_run.italic = True

    safe_name = company_name.replace(" ", "_").replace("/", "-")
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    filename = f"esg_{safe_name}_{stamp}.docx"
    out_path = OUTPUTS_DIR / filename
    doc.save(out_path)

    return {
        "ok": True,
        "filename": filename,
        "path": str(out_path),
        "url": f"/api/files/{filename}",
        "size_bytes": out_path.stat().st_size,
        "company": company_name,
        "composite_score": composite_score,
    }


# ── Tool schemas ─────────────────────────────────────────────────────────────

TOOLS = [
    {
        "name": "fetch_company_profile",
        "description": (
            "RAG search the Fiches Sociétés corpus for one company. Returns "
            "narrative excerpts about sector, activity, founders, employees."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "company_name": {"type": "string"},
                "k": {"type": "integer", "default": 3},
            },
            "required": ["company_name"],
        },
    },
    {
        "name": "extract_esg_signals",
        "description": (
            "Extract structured ESG signals for a company: sector, employees, "
            "export status, certifications (EnPlus A1, ISO, B-Corp...), location, "
            "analyst rating. Use this before scoring."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"company_name": {"type": "string"}},
            "required": ["company_name"],
        },
    },
    {
        "name": "retrieve_un_gc_evidence",
        "description": (
            "Retrieve evidence supporting/contradicting one specific UN Global "
            "Compact principle (1-10) for a company. Use this to dive deep on "
            "a principle that requires nuance."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "principle_id": {"type": "integer", "minimum": 1, "maximum": 10},
                "company_name": {"type": "string"},
                "k": {"type": "integer", "default": 2},
            },
            "required": ["principle_id", "company_name"],
        },
    },
    {
        "name": "score_un_gc_principles",
        "description": (
            "Score the company across the 10 UN Global Compact principles. "
            "Returns composite + per-principle breakdown + DFI eligibility flag."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"company_name": {"type": "string"}},
            "required": ["company_name"],
        },
    },
    {
        "name": "draft_esg_narrative",
        "description": (
            "Generate the DFI-ready ESG narrative .docx. Call after scoring. "
            "Strengths, risks, and citations must be specific and grounded."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "company_name": {"type": "string"},
                "composite_score": {"type": "number"},
                "principles_breakdown": {"type": "object"},
                "strengths": {"type": "array", "items": {"type": "string"}},
                "risks": {"type": "array", "items": {"type": "string"}},
                "citations": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["company_name", "composite_score", "principles_breakdown", "strengths", "risks", "citations"],
        },
    },
    {
        "name": "emit_dashboard",
        "description": (
            "Emit the FINAL structured ESG dashboard the frontend renders. "
            "Call this LAST, after draft_esg_narrative, exactly once.\n\n"
            "The agent supplies:\n"
            "  - headline: ONE French sentence summarising the ESG case for the LP/DFI.\n"
            "  - verdict: DFI-READY / ENGAGE / SOUS SURVEILLANCE / EXCLUSION.\n"
            "  - composite_score: the [0,1] composite returned by score_un_gc_principles.\n"
            "  - findings_ranked: ESG strengths AND risks expressed as findings, each "
            "tagged with severity (critical / high / medium / low) and an optional "
            "metric category ('human_rights' / 'labour' / 'environment' / 'anti_corruption' / "
            "'certification' / 'governance' / 'other'). Order most-severe-first.\n"
            "  - recommendations: concrete next steps each tagged with urgency "
            "(immediate / 30_days / quarterly / next_ic). Examples: 'Obtenir certification "
            "ISO 14001 d'ici fin 2026', 'Documenter la politique anti-corruption au CA', "
            "'Inclure le profil dans la prochaine soumission Proparco'.\n\n"
            "The 10-principle radar series, the four pillar aggregates, the DFI-ready "
            "flag, the ESG signals and certifications are hydrated automatically. "
            "Write in French."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "company_name": {"type": "string"},
                "headline": {
                    "type": "string",
                    "description": "ONE French sentence (max 160 chars) for the LP/DFI reviewer.",
                },
                "verdict": {
                    "type": "string",
                    "enum": ["DFI-READY", "ENGAGE", "SOUS SURVEILLANCE", "EXCLUSION"],
                },
                "composite_score": {
                    "type": "number",
                    "description": "Composite [0,1] from score_un_gc_principles.",
                },
                "findings_ranked": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "severity": {
                                "type": "string",
                                "enum": ["critical", "high", "medium", "low"],
                            },
                            "title": {"type": "string"},
                            "detail": {"type": "string"},
                            "metric": {
                                "type": "string",
                                "description": "Optional category tag.",
                            },
                        },
                        "required": ["severity", "title", "detail"],
                    },
                },
                "recommendations": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "urgency": {
                                "type": "string",
                                "enum": ["immediate", "30_days", "quarterly", "next_ic"],
                            },
                            "title": {"type": "string"},
                            "rationale": {"type": "string"},
                        },
                        "required": ["urgency", "title"],
                    },
                },
            },
            "required": [
                "company_name", "headline", "verdict", "composite_score",
                "findings_ranked", "recommendations",
            ],
        },
    },
]


HANDLERS = {
    "fetch_company_profile": lambda **kw: fetch_company_profile(kw["company_name"], kw.get("k", 3)),
    "extract_esg_signals": lambda **kw: extract_esg_signals(kw["company_name"]),
    "retrieve_un_gc_evidence": lambda **kw: retrieve_un_gc_evidence(kw["principle_id"], kw["company_name"], kw.get("k", 2)),
    "score_un_gc_principles": lambda **kw: score_un_gc_principles(kw["company_name"]),
    "draft_esg_narrative": lambda **kw: draft_esg_narrative(
        kw["company_name"], kw["composite_score"], kw["principles_breakdown"],
        kw["strengths"], kw["risks"], kw["citations"],
    ),
    "emit_dashboard": lambda **kw: emit_dashboard(
        kw["company_name"],
        kw["headline"],
        kw["verdict"],
        kw["composite_score"],
        kw.get("findings_ranked") or [],
        kw.get("recommendations") or [],
    ),
}
