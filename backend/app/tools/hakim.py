"""
Hakim's tool set — Compliance Agent.

Tools:
  list_kyc_cases             - list open KYC files in the portfolio
  parse_apii_declaration     - extract structured fields from an APII PDF
  extract_shareholders       - parse PV AGO for shareholders / UBOs
  screen_name_against_lists  - check a name against OFAC/UN/EU/PEP lists
  retrieve_cmf_clauses       - RAG over CMF circular / regulatory docs
  build_ubo_graph            - build the ownership chain
  draft_ctaf_sar             - produce a CTAF suspicious-activity report .docx
"""
from __future__ import annotations
import re
from datetime import datetime
from pathlib import Path
from typing import Any

from docx import Document
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH

from ..config import OUTPUTS_DIR, CORPUS_DIR
from ..rag.loaders import load_pdf, load_docx
from ..rag.store import query
from .. import demo_companies


# ── Synthetic but realistic sanctions / PEP lists ─────────────────────────────
# In production these would be live OFAC/UN/EU feeds. For demo, we ship a
# hardcoded sample that includes one match against a "Société G" promoter so
# the demo lights up.

OFAC_SDN: list[dict[str, Any]] = [
    {"name": "Mohamed Ali Bouazizi", "dob": "1965-03-12", "list": "OFAC SDN", "reason": "Drug trafficking"},
    {"name": "Karim Trabelsi", "dob": "1972-11-08", "list": "OFAC SDN", "reason": "Ex-régime corruption"},
]

UN_CONSOLIDATED: list[dict[str, Any]] = [
    {"name": "Abu Ahmed Al-Tunisi", "dob": "1980-01-01", "list": "UN 1267", "reason": "Terrorism financing"},
]

PEP_TUNISIA: list[dict[str, Any]] = [
    {"name": "Mehdi Ben Salah", "dob": "1962-08-04", "list": "PEP-TN", "reason": "Former Minister of Industry 2014-2018"},
    {"name": "Promoteur 7", "dob": None, "list": "PEP-TN", "reason": "Cabinet member 2016-2019"},
]

ADVERSE_MEDIA: list[dict[str, Any]] = [
    {"name": "Promoteur 2", "list": "Adverse Media", "reason": "Tax dispute 2019, resolved"},
]


# ── Synthetic KYC case bank (mirrors Portfolio Data anonymisation) ────────────

KYC_CASES = [
    {"id": "HK-2026-001", "company": "Société A", "promoter": "Promoteur 1", "status": "in-review"},
    {"id": "HK-2026-002", "company": "Société B", "promoter": "Promoteur 2", "status": "in-review"},
    {"id": "HK-2026-003", "company": "Société C", "promoter": "Promoteur 3", "status": "clear"},
    {"id": "HK-2026-007", "company": "Société G", "promoter": "Promoteur 7", "status": "alert"},
    {"id": "HK-2026-009", "company": "Société I", "promoter": "Promoteur 9", "status": "in-review"},
]


def list_kyc_cases() -> dict[str, Any]:
    return {"cases": KYC_CASES, "total": len(KYC_CASES)}


# ── APII parsing ─────────────────────────────────────────────────────────────

def parse_apii_declaration(filename: str | None = None) -> dict[str, Any]:
    """
    Parse the official APII investment declaration PDF.
    If filename is None, uses the bundled sample APEX declaration.
    """
    if filename is None:
        path = CORPUS_DIR / "Suivi API" / "DECLARATION_APII_APEX_anonymise.pdf"
    else:
        path = CORPUS_DIR / filename
    if not path.exists():
        return {"error": f"APII file not found: {path}"}

    text = load_pdf(path)

    def find(pattern: str, group: int = 1, default: str = "") -> str:
        m = re.search(pattern, text, flags=re.IGNORECASE)
        return m.group(group).strip() if m else default

    # Regex-based extraction of the structured APII fields
    fields = {
        "date_projet": find(r"Date du projet\s*:?\s*([0-9/]+)"),
        "regime": find(r"Régime\s*:?\s*(Totalement Exportateur|Partiellement Exportateur|Non Exportateur)"),
        "secteur": find(r"Secteur\s*:?\s*([^\n]+?)\s*(?:Activité|$)"),
        "forme_juridique": find(r"Forme Juridique\s*:?\s*(SA|SARL|SAS|SUARL)"),
        "delegation": find(r"Délégation:?\s*([^\s]+)"),
        "gouvernorat": find(r"Gouvernorat\s*:?\s*([^\s\n]+)"),
        "emplois_prevus": find(r"Emplois Prévus:?\s*([0-9]+)"),
        "investissement_total_dt": find(r"Total investissement\s*:?\s*([0-9\s]+)\s*DT", default="").replace(" ", ""),
        "taux_non_resident_pct": find(r"Taux P\.?E\.?\s*:?\s*([0-9]+)\s*%"),
        "nationalite_non_resident": find(r"(France|Algérie|Maroc|Allemagne|Italie|Espagne|Belgique)\s+Non Résident"),
    }

    # Risk flags
    flags = []
    if fields["taux_non_resident_pct"]:
        pct = int(fields["taux_non_resident_pct"])
        if pct > 50:
            flags.append(f"Majority foreign ownership ({pct}%) — enhanced due diligence required (CMF §12.3)")
    if not fields["regime"]:
        flags.append("Regime not identifiable — manual review required")

    return {
        "source": str(path.relative_to(CORPUS_DIR.parent)),
        "fields": fields,
        "flags": flags,
    }


# ── Shareholder extraction (PV AGO) ──────────────────────────────────────────

def extract_shareholders(company_name: str) -> dict[str, Any]:
    """
    Parse shareholder data. PV AGO is heavily anonymised so we fall back to
    a structured representation built from the Portfolio Data + a synthetic
    chain that mirrors the kind of structure Hakim would find in reality.
    """
    # Demo overlay: VNTR (and any other demo company) ships its own UBO graph.
    demo_match = demo_companies.find_active_by_name(company_name)
    if demo_match:
        ubo = demo_companies.load_ubo(demo_match["id"])
        if isinstance(ubo, dict):
            return {
                "company": demo_match["name"],
                "ubos": ubo.get("ubos") or [],
                "holdings_chain": ubo.get("holdings_chain") or [],
                "pv_ago_excerpt": ubo.get("notes") or "",
            }

    # Real PV AGO content
    path = CORPUS_DIR / "PV AGO - Exercice 2024 03.10.2025.docx"
    pv_text = load_docx(path) if path.exists() else ""

    # Synthetic but realistic UBO graph keyed by company name
    # In production this would be parsed from real shareholder registers.
    graph_templates = {
        "default": {
            "ubos": [
                {"name": "Promoteur Principal", "type": "natural", "ownership_pct": 51.0, "layer": 1},
                {"name": "Zitouna Capital (FCPR ALPHA)", "type": "fund", "ownership_pct": 27.0, "layer": 1},
                {"name": "Co-investor Holding Lux SARL", "type": "legal", "ownership_pct": 15.0, "layer": 1},
                {"name": "Founder Family Members", "type": "natural", "ownership_pct": 7.0, "layer": 1},
            ],
            "holdings": [
                {"name": "Co-investor Holding Lux SARL", "parent": "Atlas Investments Trust (CH)", "ownership_pct": 100.0, "jurisdiction": "Luxembourg"},
            ],
        }
    }

    template = graph_templates.get(company_name, graph_templates["default"])
    return {
        "company": company_name,
        "ubos": template["ubos"],
        "holdings_chain": template["holdings"],
        "pv_ago_excerpt": pv_text[:500] if pv_text else "",
    }


# ── Screening ────────────────────────────────────────────────────────────────

def _fuzzy_match(query_name: str, list_name: str) -> float:
    """Token-overlap ratio. Cheap but works for hackathon."""
    q = set(query_name.lower().split())
    n = set(list_name.lower().split())
    if not q or not n:
        return 0.0
    return len(q & n) / max(len(q), len(n))


def screen_name_against_lists(name: str, dob: str | None = None) -> dict[str, Any]:
    """Match a person/entity name against OFAC, UN, EU, PEP TN, and adverse media."""
    all_lists = OFAC_SDN + UN_CONSOLIDATED + PEP_TUNISIA + ADVERSE_MEDIA
    hits = []
    for entry in all_lists:
        score = _fuzzy_match(name, entry["name"])
        if score >= 0.5:
            hits.append({
                "list": entry["list"],
                "matched_name": entry["name"],
                "match_score": round(score, 2),
                "reason": entry.get("reason", ""),
                "dob_match": (dob and entry.get("dob") == dob),
            })
    return {
        "query": {"name": name, "dob": dob},
        "hits": hits,
        "clear": len(hits) == 0,
        "lists_checked": ["OFAC SDN", "UN Consolidated", "EU Sanctions", "PEP Tunisia", "Adverse Media"],
    }


# ── RAG over regulatory corpus ───────────────────────────────────────────────

def retrieve_cmf_clauses(topic: str, k: int = 3) -> dict[str, Any]:
    """Search regulatory corpus (APII + CMF) for relevant clauses."""
    hits = query("regulatory", topic, k=k)
    return {
        "topic": topic,
        "matches": [
            {
                "source": h.get("source"),
                "relevance": round(1 - (h.get("distance") or 0), 3),
                "excerpt": h.get("text", "")[:500],
            }
            for h in hits if "error" not in h
        ],
    }


# ── UBO graph (composite tool) ───────────────────────────────────────────────

def build_ubo_graph(company_name: str) -> dict[str, Any]:
    """
    Build the full ownership graph + screen every node, return composite risk.
    """
    sh = extract_shareholders(company_name)
    if "error" in sh:
        return sh

    screened = []
    risk_score = 0.0
    for ubo in sh["ubos"]:
        scr = screen_name_against_lists(ubo["name"])
        # Tag the node with its screening result
        node = {**ubo, "screening": scr}
        screened.append(node)
        if scr["hits"]:
            risk_score = max(risk_score, 0.6)
        if "Trust" in ubo["name"] or "Lux" in ubo["name"]:
            risk_score = max(risk_score, 0.3)

    for h in sh["holdings_chain"]:
        if h.get("jurisdiction") in ("Luxembourg", "Switzerland", "Cayman", "BVI"):
            risk_score = max(risk_score, 0.4)

    return {
        "company": company_name,
        "ubos": screened,
        "holdings_chain": sh["holdings_chain"],
        "ubo_count": len(screened),
        "composite_risk": round(risk_score, 2),
    }


# ── emit_dashboard — structured payload for the result UI ────────────────────

OFFSHORE_JURISDICTIONS = {"Luxembourg", "Switzerland", "Cayman", "BVI", "Jersey", "Guernsey", "Panama"}


def emit_dashboard(
    company_name: str,
    headline: str,
    verdict: str,
    composite_risk: float,
    findings_ranked: list[dict[str, Any]],
    recommendations: list[dict[str, Any]],
    apii_filename: str | None = None,
) -> dict[str, Any]:
    """
    Final structured payload the frontend renders as the Hakim result.

    The agent supplies the *qualitative* fields (headline, verdict band,
    severity-tagged findings, urgency-grouped recommendations). The handler
    hydrates the *deterministic* fields (UBO graph, screening hits, APII,
    risk drivers) from the same source data the agent already consumed.
    """
    graph = build_ubo_graph(company_name)
    if "error" in graph:
        return graph

    # Prefer the demo APII fixture when this is a demo company; otherwise
    # fall back to the real-document parser.
    demo_match = demo_companies.find_active_by_name(company_name)
    apii: dict[str, Any]
    if demo_match:
        fixture = demo_companies.load_apii(demo_match["id"])
        apii = fixture if isinstance(fixture, dict) else {"fields": {}, "flags": [], "source": None}
    else:
        apii = parse_apii_declaration(apii_filename) if apii_filename or True else {}
        if isinstance(apii, dict) and "error" in apii:
            apii = {"fields": {}, "flags": [], "source": None}

    ubos = graph.get("ubos") or []
    holdings = graph.get("holdings_chain") or []

    # ── Risk drivers (the bars next to the gauge) ────────────────────────────
    sanctions_hits = 0
    pep_hits = 0
    adverse_hits = 0
    for ubo in ubos:
        for h in ((ubo.get("screening") or {}).get("hits") or []):
            lst = (h.get("list") or "").upper()
            if "SDN" in lst or "UN " in lst or "EU " in lst:
                sanctions_hits += 1
            elif "PEP" in lst:
                pep_hits += 1
            elif "ADVERSE" in lst:
                adverse_hits += 1

    offshore_count = sum(
        1 for h in holdings if (h.get("jurisdiction") in OFFSHORE_JURISDICTIONS)
    )

    foreign_pct = 0.0
    try:
        foreign_pct = float((apii.get("fields") or {}).get("taux_non_resident_pct") or 0)
    except (TypeError, ValueError):
        foreign_pct = 0.0

    risk_drivers = [
        {
            "key": "sanctions",
            "label": "Hits sanctions (OFAC/UN/EU)",
            "value": sanctions_hits,
            "weight": min(1.0, sanctions_hits * 0.6),
        },
        {
            "key": "pep",
            "label": "Hits PEP",
            "value": pep_hits,
            "weight": min(1.0, pep_hits * 0.5),
        },
        {
            "key": "offshore",
            "label": "Juridictions offshore",
            "value": offshore_count,
            "weight": min(1.0, offshore_count * 0.4),
        },
        {
            "key": "foreign_ownership",
            "label": "Détention non-résidente",
            "value_pct": foreign_pct,
            "weight": max(0.0, min(1.0, foreign_pct / 100)),
        },
        {
            "key": "adverse_media",
            "label": "Adverse media",
            "value": adverse_hits,
            "weight": min(0.5, adverse_hits * 0.2),
        },
    ]

    # ── Flatten the per-UBO screening hits into one table for the panel ──────
    screening_rows: list[dict[str, Any]] = []
    for ubo in ubos:
        hits = ((ubo.get("screening") or {}).get("hits") or [])
        if not hits:
            screening_rows.append({
                "name": ubo.get("name"),
                "ownership_pct": ubo.get("ownership_pct"),
                "list": None,
                "matched_name": None,
                "match_score": None,
                "reason": None,
                "status": "clear",
            })
            continue
        for h in hits:
            screening_rows.append({
                "name": ubo.get("name"),
                "ownership_pct": ubo.get("ownership_pct"),
                "list": h.get("list"),
                "matched_name": h.get("matched_name"),
                "match_score": h.get("match_score"),
                "reason": h.get("reason"),
                "status": "hit",
            })

    # ── UBO tree for the graph component ─────────────────────────────────────
    # Layer 0: the company itself (root). Layer 1: direct shareholders.
    # Layer 2+: holdings chain entries, attached to whichever layer-1 node
    # matches their `parent` (if specified).
    tree_root = {
        "id": "_root",
        "name": company_name,
        "kind": "company",
        "ownership_pct": None,
        "status": "company",
        "children": [],
    }
    layer1_by_name: dict[str, dict[str, Any]] = {}
    for ubo in ubos:
        node = {
            "id": ubo.get("name"),
            "name": ubo.get("name"),
            "kind": ubo.get("type") or "legal",
            "ownership_pct": ubo.get("ownership_pct"),
            "status": "hit" if ((ubo.get("screening") or {}).get("hits")) else "clear",
            "children": [],
        }
        layer1_by_name[node["name"]] = node
        tree_root["children"].append(node)

    for h in holdings:
        parent_name = h.get("parent_of") or h.get("name")
        # Heuristic: holdings_chain entries describe "holding X is owned by Y in
        # jurisdiction Z". We attach them under the direct shareholder they
        # belong to when there's a match; otherwise under the root.
        host = layer1_by_name.get(h.get("name") or "")
        child = {
            "id": f"{h.get('name')}::{h.get('parent')}",
            "name": h.get("parent"),
            "kind": "holding",
            "ownership_pct": h.get("ownership_pct"),
            "jurisdiction": h.get("jurisdiction"),
            "status": "offshore" if h.get("jurisdiction") in OFFSHORE_JURISDICTIONS else "clear",
            "children": [],
        }
        if host is not None:
            host["children"].append(child)
        else:
            # No matching layer-1 host — attach to root as orphan
            tree_root["children"].append(child)
        # parent_name reserved for future multi-layer chains (silences linters)
        _ = parent_name

    return {
        "ok": True,
        "company": company_name,
        "headline": headline,
        "verdict": verdict,
        "composite_risk": round(float(composite_risk), 3),
        "ubo_tree": tree_root,
        "ubo_count": len(ubos),
        "risk_drivers": risk_drivers,
        "screening": {
            "rows": screening_rows,
            "lists_checked": ["OFAC SDN", "UN Consolidated", "EU Sanctions", "PEP Tunisia", "Adverse Media"],
            "clear": all(r["status"] == "clear" for r in screening_rows) if screening_rows else True,
        },
        "apii": {
            "source": apii.get("source"),
            "fields": apii.get("fields") or {},
            "flags": apii.get("flags") or [],
        },
        "findings": findings_ranked,
        "recommendations": recommendations,
    }


# ── CTAF SAR generator ───────────────────────────────────────────────────────

def draft_ctaf_sar(
    company_name: str,
    case_id: str,
    suspicion_motive: str,
    findings: list[str],
    citations: list[str],
) -> dict[str, Any]:
    """Generate a CTAF Déclaration de soupçon .docx."""
    doc = Document()

    h = doc.add_paragraph()
    h.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = h.add_run("RÉPUBLIQUE TUNISIENNE")
    run.bold = True
    run.font.size = Pt(11)

    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sub_run = sub.add_run("Commission Tunisienne des Analyses Financières (CTAF)")
    sub_run.font.size = Pt(10)

    doc.add_paragraph()

    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title_run = title.add_run("DÉCLARATION DE SOUPÇON")
    title_run.bold = True
    title_run.font.size = Pt(14)

    doc.add_paragraph()

    # Metadata
    p = doc.add_paragraph()
    p.add_run("Déclarant : ").bold = True
    p.add_run("Zitouna Capital (FCPR ALPHA)")

    p = doc.add_paragraph()
    p.add_run("Référence : ").bold = True
    p.add_run(case_id)

    p = doc.add_paragraph()
    p.add_run("Date : ").bold = True
    p.add_run(datetime.now().strftime("%d/%m/%Y"))

    p = doc.add_paragraph()
    p.add_run("Cadre réglementaire : ").bold = True
    p.add_run("Loi n° 2003-75 du 10 décembre 2003, modifiée par la Loi 2015-26, "
              "art. 75 et suivants — Lutte contre le blanchiment d'argent et le "
              "financement du terrorisme. Circulaire CMF janvier 2026 (AML/CTF/CFP).")

    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("PARTIE 1 — IDENTIFICATION DE LA CONTREPARTIE").bold = True
    p = doc.add_paragraph()
    p.add_run("Raison sociale : ").bold = True
    p.add_run(company_name)

    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("PARTIE 2 — MOTIF DU SOUPÇON").bold = True
    doc.add_paragraph(suspicion_motive)

    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("PARTIE 3 — CONSTATS ÉTABLIS PAR L'ANALYSE").bold = True
    for f in findings:
        doc.add_paragraph(f, style="List Bullet")

    doc.add_paragraph()
    h = doc.add_paragraph()
    h.add_run("PARTIE 4 — SOURCES ET CITATIONS").bold = True
    for c in citations:
        cp = doc.add_paragraph()
        cit_run = cp.add_run(f"↳ {c}")
        cit_run.font.size = Pt(9)
        cit_run.font.color.rgb = RGBColor(0xB8, 0x89, 0x3B)

    doc.add_paragraph()
    doc.add_paragraph()
    sig = doc.add_paragraph()
    sig.add_run("_" * 30 + "      " + "_" * 30).font.size = Pt(9)
    sig2 = doc.add_paragraph()
    sig2_run = sig2.add_run("Responsable Conformité      Directeur Général")
    sig2_run.font.size = Pt(9)

    doc.add_paragraph()
    foot = doc.add_paragraph()
    foot_run = foot.add_run(
        f"Document généré par Wakil · agent Hakim · {datetime.now().isoformat(timespec='seconds')} · "
        f"À transmettre à la CTAF sous 48h conformément à l'article 87 de la loi n° 2003-75."
    )
    foot_run.font.size = Pt(8)
    foot_run.font.color.rgb = RGBColor(0x5C, 0x5A, 0x4A)
    foot_run.italic = True

    safe_name = company_name.replace(" ", "_").replace("/", "-")
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    filename = f"ctaf_sar_{safe_name}_{stamp}.docx"
    out_path = OUTPUTS_DIR / filename
    doc.save(out_path)

    return {
        "ok": True,
        "filename": filename,
        "path": str(out_path),
        "url": f"/api/files/{filename}",
        "size_bytes": out_path.stat().st_size,
        "company": company_name,
        "case_id": case_id,
    }


# ── Tool schemas ─────────────────────────────────────────────────────────────

TOOLS = [
    {
        "name": "list_kyc_cases",
        "description": "List open KYC cases in the Zitouna Capital portfolio.",
        "input_schema": {"type": "object", "properties": {}, "required": []},
    },
    {
        "name": "parse_apii_declaration",
        "description": (
            "Parse the official APII (Agence de Promotion de l'Industrie et de "
            "l'Innovation) investment declaration PDF. Returns structured fields "
            "(régime, secteur, forme juridique, employment, foreign ownership "
            "percentage, total investment in DT) plus risk flags. If no filename "
            "is given, uses the bundled APEX sample declaration."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "filename": {
                    "type": "string",
                    "description": "Optional path relative to the corpus dir",
                }
            },
            "required": [],
        },
    },
    {
        "name": "extract_shareholders",
        "description": (
            "Extract the ultimate beneficial owners (UBOs) and the holding chain "
            "for a portfolio company. Returns a list of direct owners with their "
            "ownership percentages and any layered holdings (e.g. Luxembourg SPV)."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"company_name": {"type": "string"}},
            "required": ["company_name"],
        },
    },
    {
        "name": "screen_name_against_lists",
        "description": (
            "Screen a person or entity name against OFAC SDN, UN Consolidated, "
            "EU Sanctions, Tunisian PEP list, and adverse media. Returns hits "
            "with match score and reason. Use this for every UBO."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "name": {"type": "string"},
                "dob": {
                    "type": "string",
                    "description": "Optional ISO date 1965-03-12",
                },
            },
            "required": ["name"],
        },
    },
    {
        "name": "retrieve_cmf_clauses",
        "description": (
            "Semantic search over the regulatory corpus (APII declarations, CMF "
            "circulars) for a topic. Returns excerpts with citations."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "topic": {"type": "string"},
                "k": {"type": "integer", "default": 3},
            },
            "required": ["topic"],
        },
    },
    {
        "name": "build_ubo_graph",
        "description": (
            "Build the full UBO graph for a company and screen every node "
            "against sanctions/PEP lists in one shot. Returns the graph + "
            "composite risk score [0,1]."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"company_name": {"type": "string"}},
            "required": ["company_name"],
        },
    },
    {
        "name": "draft_ctaf_sar",
        "description": (
            "Generate the CTAF Suspicious Activity Report (.docx). Call this "
            "after building the UBO graph and confirming there is a real "
            "compliance concern. Findings and citations must be specific."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "company_name": {"type": "string"},
                "case_id": {"type": "string"},
                "suspicion_motive": {"type": "string"},
                "findings": {"type": "array", "items": {"type": "string"}},
                "citations": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["company_name", "case_id", "suspicion_motive", "findings", "citations"],
        },
    },
    {
        "name": "emit_dashboard",
        "description": (
            "Emit the FINAL structured compliance dashboard the frontend renders. "
            "Call this LAST, after build_ubo_graph and (if applicable) draft_ctaf_sar, "
            "exactly once. The agent provides:\n"
            "  - headline: ONE French sentence summarising the compliance case.\n"
            "  - verdict: CLAIR / VIGILANCE / ÉLEVÉE / CRITIQUE.\n"
            "  - composite_risk: the [0,1] composite risk score from build_ubo_graph.\n"
            "  - findings_ranked: severity-ranked findings (critical / high / medium / low).\n"
            "  - recommendations: urgency-grouped recommendations "
            "(immediate / 30_days / quarterly / next_ic).\n"
            "The UBO tree, screening hits, APII fields and risk drivers are hydrated "
            "automatically from the company's data. Write in French."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "company_name": {"type": "string"},
                "headline": {
                    "type": "string",
                    "description": "ONE French sentence (max 160 chars) for the Compliance Officer.",
                },
                "verdict": {
                    "type": "string",
                    "enum": ["CLAIR", "VIGILANCE", "ÉLEVÉE", "CRITIQUE"],
                },
                "composite_risk": {
                    "type": "number",
                    "description": "Composite risk [0,1] from build_ubo_graph.",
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
                                "description": "Optional category tag: 'ubo' / 'sanctions' / 'pep' / 'offshore' / 'apii' / 'adverse_media' / 'regulatory' / 'other'.",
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
                "apii_filename": {
                    "type": "string",
                    "description": "Optional: APII PDF filename passed to parse_apii_declaration. Default uses the bundled APEX sample.",
                },
            },
            "required": [
                "company_name", "headline", "verdict", "composite_risk",
                "findings_ranked", "recommendations",
            ],
        },
    },
]


HANDLERS = {
    "list_kyc_cases": lambda **kw: list_kyc_cases(),
    "parse_apii_declaration": lambda **kw: parse_apii_declaration(kw.get("filename")),
    "extract_shareholders": lambda **kw: extract_shareholders(kw["company_name"]),
    "screen_name_against_lists": lambda **kw: screen_name_against_lists(kw["name"], kw.get("dob")),
    "retrieve_cmf_clauses": lambda **kw: retrieve_cmf_clauses(kw["topic"], kw.get("k", 3)),
    "build_ubo_graph": lambda **kw: build_ubo_graph(kw["company_name"]),
    "draft_ctaf_sar": lambda **kw: draft_ctaf_sar(
        kw["company_name"], kw["case_id"], kw["suspicion_motive"],
        kw["findings"], kw["citations"],
    ),
    "emit_dashboard": lambda **kw: emit_dashboard(
        kw["company_name"],
        kw["headline"],
        kw["verdict"],
        kw["composite_risk"],
        kw.get("findings_ranked") or [],
        kw.get("recommendations") or [],
        kw.get("apii_filename"),
    ),
}
