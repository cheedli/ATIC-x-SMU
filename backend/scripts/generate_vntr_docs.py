"""
Generate the human-viewable VNTR documents.

All data is defined in this file as Python literals (single source of truth)
and rendered into the office files the demo ships. There are no JSON / markdown
sidecars in the vntr/ folder — only the .xlsx and .docx that an investment
manager could open in Excel or Word.

Outputs (all under backend/app/data/companies/vntr/):
  - Portfolio_VNTR.xlsx           — financial extract (CA / EBITDA / Résultat net 2022-2025)
  - ESG_Signals_VNTR.xlsx         — structured ESG signals + certifications + boolean attestations
  - Fiche_societe_VNTR.docx       — company profile, sector, team, certifications
  - UBO_VNTR.docx                 — ownership chain + nationalities + ESOP
  - APII_declaration_VNTR.docx    — APII fields for the export regime declaration

Run from the backend dir:
    .venv/bin/python scripts/generate_vntr_docs.py

The script is idempotent — re-running rewrites the files from the literals
below.
"""
from __future__ import annotations
from pathlib import Path
from datetime import datetime

from docx import Document
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
from openpyxl.utils import get_column_letter


VNTR_DIR = Path(__file__).resolve().parent.parent / "app" / "data" / "companies" / "vntr"


# ──────────────────────────────────────────────────────────────────────────────
# VNTR — single source of truth
# ──────────────────────────────────────────────────────────────────────────────

PORTFOLIO_ROW: dict = {
    "Index": 100,
    "Société": "VNTR",
    "Promoteur": "Promoteur VNTR",
    "Cadre Récap": "Tech",
    "Fonds Récap": "Fonds 1",
    "DATE MEP": "2023-09-15T00:00:00.000",
    "Durée D'investis.": "2 A et 8 M",
    "Equity": 4500000.0,
    "OCA ": 1500000.0,
    "TOTAL": 6000000.0,
    "#_OCA": 1500,
    "Nbr_Actions de ZC": 450000.0,
    "Capital": 18000000,
    "#_Actions_Total": 1800000,
    "Dét. K": 0.25,
    "VN": 10,
    "Valeur d'entrée": 10.0,
    "Situation APII": "Validité prorogée au 15/09/2027",
    "CA 2022": 812.4,
    "CA 2023": 2104.6,
    "Taux de croissance CA 22/23": 1.591,
    "CA 2024": 4798.2,
    "Taux de Croissance CA 23/24": 1.280,
    "CA 2025": 8240.5,
    "Taux de Croissance CA 24/25": 0.717,
    "EBITDA 2022": -184.6,
    "EBITDA 2023": -42.1,
    "Taux de croissance EBITDA 22/23": None,
    "EBITDA 2024": 318.9,
    "Taux de croissance EBITDA 23/24": None,
    "EBITDA 2025": 1242.7,
    "Taux de croissance EBITDA 24/25": 2.897,
    "Résultat Net 2022": -298.4,
    "Résultat Net 2023": -154.2,
    "Résultat Net 2024": 87.5,
    "Résultat Net 2025": 612.8,
    "Taux de croissance Rt 24/25": 6.0,
    "LES FAITS MARQUANTS": (
        "VNTR a clôturé 2025 avec un EBITDA fortement positif (1,24 MTND) après "
        "deux exercices d'investissement. Croissance du portefeuille clients "
        "européens (Allemagne, France, Pays-Bas). Obtention de la certification "
        "ISO 27001 et renouvellement ISO 9001. Recrutement de 18 ingénieurs sur "
        "l'année."
    ),
    "LES POINTS D'ATTENTION": (
        "Concentration géographique de la clientèle (4 clients représentent 62% "
        "du CA). Dépendance technologique à un fournisseur cloud unique. Plan "
        "de levée Série A à structurer pour 2026 (objectif EUR 8M)."
    ),
    "Situation de \nl'ACTIVITÉ": "Rassurante",
    "Situation de \nl'INVESTISSEMENT": "Encourageante",
    "Situation de la\nLIQUIDITÉ": "Rassurante",
}


UBO_DATA: dict = {
    "company": "VNTR",
    "ubos": [
        {
            "name": "Promoteur VNTR",
            "type": "natural",
            "ownership_pct": 32.0,
            "layer": 1,
            "role": "Co-fondateur & CEO",
            "nationality": "Tunisienne",
        },
        {
            "name": "Co-fondateur VNTR",
            "type": "natural",
            "ownership_pct": 26.0,
            "layer": 1,
            "role": "Co-fondateur & CTO",
            "nationality": "Tunisienne",
        },
        {
            "name": "Zitouna Capital (FCPR ALPHA)",
            "type": "fund",
            "ownership_pct": 25.0,
            "layer": 1,
            "role": "Investisseur de référence — entrée Q3 2023",
            "jurisdiction": "Tunisie",
        },
        {
            "name": "Atlas Ventures II",
            "type": "fund",
            "ownership_pct": 15.0,
            "layer": 1,
            "role": "Co-investisseur — entrée Q4 2024",
            "jurisdiction": "France",
        },
        {
            "name": "ESOP — Plan d'intéressement employés",
            "type": "legal",
            "ownership_pct": 2.0,
            "layer": 1,
            "role": "Stock options vested — 12 collaborateurs",
            "jurisdiction": "Tunisie",
        },
    ],
    "holdings_chain": [],
    "notes": (
        "Chaîne de détention directe. Aucune holding intermédiaire, aucune "
        "juridiction offshore. Atlas Ventures II est un FCPR français régulé "
        "par l'AMF, fonds N°2 d'une équipe basée à Paris."
    ),
}


APII_DATA: dict = {
    "source": "Suivi API/DECLARATION_APII_VNTR.pdf",
    "fields": {
        "date_projet": "12/04/2022",
        "regime": "Totalement Exportateur",
        "secteur": "Services informatiques · Édition de logiciels",
        "forme_juridique": "SAS",
        "delegation": "Tunis-Bardo",
        "gouvernorat": "Tunis",
        "emplois_prevus": "60",
        "investissement_total_dt": "18000000",
        "taux_non_resident_pct": "40",
        "nationalite_non_resident": "France",
    },
    "flags": [],
}


ESG_DATA: dict = {
    "sector": "Technologies de l'information et de la communication",
    "activity": "Plateforme d'IA d'orchestration et de coordination d'équipes",
    "location": "Cité de la Culture, Tunis",
    "legal_form": "SAS",
    "employees": 45,
    "employees_female_pct": 42,
    "management_female_pct": 44,
    "export_status": "Totalement exportatrice",
    "certifications": ["ISO 27001", "ISO 9001", "B-Corp"],
    "un_global_compact_signatory": True,
    "un_global_compact_since": "2024-10",
    "whistleblowing_channel": True,
    "anti_corruption_policy": True,
    "anti_corruption_training": "annuelle, obligatoire",
    "notes": (
        "Profil ESG aligné DFI : certification B-Corp, signataire UN Global "
        "Compact, ISO 9001 + 27001, parité femmes/hommes solide (42% effectif, "
        "44% management), politique anti-corruption formalisée, canal d'alerte "
        "externe activé."
    ),
}


FICHE_TEXT: str = """# VNTR — Fiche société

## Identité

Raison Sociale | VNTR SAS
Forme juridique | SAS de droit tunisien (Société par Actions Simplifiée)
Date de constitution | 12 avril 2022
Implantation | Cité de la Culture, Tunis · siège social
Capital social | 18 000 000 TND
Actionnariat | 4 actionnaires de référence

## Secteur & Activité

Secteur | Technologies de l'information et de la communication
Activité | Plateforme d'orchestration et de coordination d'équipes pilotée par intelligence artificielle (« company-brain »)
Modèle | SaaS multi-tenant, abonnement annuel par siège
Marchés cibles | Europe de l'Ouest (DE, FR, NL, BE) — Tunisie marché secondaire
Statut export | Totalement exportatrice — 88% du chiffre d'affaires réalisé hors Tunisie

## Description du produit

VNTR développe un système d'IA d'entreprise qui agit comme une couche de coordination entre tous les employés et services d'une organisation. Le système :

- Observe les flux de travail et les communications (intégrations Slack, Teams, e-mail, Notion, Jira)
- Identifie les blocages, doublons et opportunités de coordination inter-services
- Suggère les bons interlocuteurs, accélère la circulation de l'information
- Préserve la mémoire institutionnelle (décisions, contextes, dépendances)
- Produit des bilans hebdomadaires automatiques pour les managers et la direction

Le positionnement est celui d'un « cerveau d'entreprise » : non pas un assistant individuel, mais une intelligence partagée qui suit chaque collaborateur et coordonne entre les départements.

## Équipe

Effectif au 30/06/2025 | 45 employés
- 28 ingénieurs (R&D, ML, infrastructure)
- 7 commerciaux
- 5 product / design
- 5 fonctions support

Répartition femmes/hommes | 19 femmes (42%) — 26 hommes (58%)
Taux d'encadrement féminin | 4 sur 9 postes de management (44%)

## Gouvernance

Comité de direction | 4 membres — 2 co-fondateurs + DAF + CTO
Conseil d'administration | 5 membres — 2 fondateurs, 1 représentant Zitouna Capital, 1 représentant Atlas Ventures, 1 administrateur indépendant
Politique anti-corruption | Charte signée par tous les collaborateurs, formation annuelle obligatoire
Whistleblowing | Canal anonyme externe activé depuis Q1 2024

## Certifications & engagements

- ISO 27001 (sécurité de l'information) — obtenue en mai 2025
- ISO 9001 (management de la qualité) — renouvelée en mars 2025
- B-Corp — certification obtenue en janvier 2025
- Signataire du Pacte Mondial des Nations Unies (UN Global Compact) depuis octobre 2024

## Indicateurs financiers historiques

CA 2022 | 812 KTND
CA 2023 | 2 105 KTND (+159%)
CA 2024 | 4 798 KTND (+128%)
CA 2025 | 8 241 KTND (+72%)
EBITDA 2025 | 1 243 KTND (marge 15%)
Résultat net 2025 | 613 KTND

## Co-fondateurs

**Promoteur VNTR — Co-fondateur & CEO**
Ingénieur diplômé de l'INSAT (2014). Ancien Product Lead chez Instabug (Le Caire, 2017–2020). Master en Machine Learning à l'INRIA-Grenoble (2020–2022). Co-fondateur de VNTR en avril 2022.

**Co-fondateur VNTR — CTO**
Ingénieure logiciel diplômée de l'École Polytechnique de Tunisie (2013). Ancienne architecte distribuée chez Datadog (Paris, 2018–2022). Co-fondatrice de VNTR en avril 2022.

## Points d'attention

- Concentration de la clientèle européenne (top 4 clients = 62% du CA 2025) — diversification commerciale à prioriser
- Dépendance à un fournisseur cloud unique (AWS Francfort) — plan de redondance Q2 2026
- Levée Série A à structurer pour 2026 — objectif EUR 8M pour accélérer la croissance commerciale et le R&D
- Régime APII totalement exportateur prorogé jusqu'au 15/09/2027
"""


# ──────────────────────────────────────────────────────────────────────────────
# Helpers
# ──────────────────────────────────────────────────────────────────────────────


def _doc_header(doc: Document, subtitle: str) -> None:
    h = doc.add_paragraph()
    h.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = h.add_run("ZITOUNA CAPITAL")
    run.bold = True
    run.font.size = Pt(14)
    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    sub_run = sub.add_run(f"{subtitle} · Tunis · {datetime.now().strftime('%d %B %Y')}")
    sub_run.font.size = Pt(9)
    sub_run.font.color.rgb = RGBColor(0x5C, 0x5A, 0x4A)


def _doc_title(doc: Document, text: str) -> None:
    doc.add_paragraph()
    p = doc.add_paragraph()
    run = p.add_run(text)
    run.bold = True
    run.font.size = Pt(14)


def _doc_section(doc: Document, label: str) -> None:
    doc.add_paragraph()
    p = doc.add_paragraph()
    run = p.add_run(label)
    run.bold = True
    run.font.size = Pt(11)


def _doc_footer(doc: Document, note: str) -> None:
    doc.add_paragraph()
    foot = doc.add_paragraph()
    foot_run = foot.add_run(note)
    foot_run.font.size = Pt(8)
    foot_run.italic = True
    foot_run.font.color.rgb = RGBColor(0x5C, 0x5A, 0x4A)


# ──────────────────────────────────────────────────────────────────────────────
# 1 · Portfolio_VNTR.xlsx
# ──────────────────────────────────────────────────────────────────────────────

def build_portfolio_xlsx() -> Path:
    row = PORTFOLIO_ROW

    wb = Workbook()
    ws = wb.active
    ws.title = "VNTR · Portfolio extract"

    title_font = Font(name="Calibri", size=14, bold=True)
    header_font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
    header_fill = PatternFill("solid", fgColor="1F2937")
    cell_font = Font(name="Calibri", size=10)
    metric_font = Font(name="Calibri", size=11, bold=True)
    thin = Side(border_style="thin", color="999999")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    money_fmt = "#,##0.0"
    pct_fmt = "0.0%"

    # Title block
    ws["A1"] = "Portfolio Data — VNTR"
    ws["A1"].font = title_font
    ws.merge_cells("A1:G1")
    ws["A2"] = f"Extrait portefeuille · Zitouna Capital · {datetime.now().strftime('%d/%m/%Y')}"
    ws["A2"].font = Font(name="Calibri", size=9, italic=True, color="666666")
    ws.merge_cells("A2:G2")

    # Identification block
    ident_pairs = [
        ("Société", row.get("Société")),
        ("Promoteur", row.get("Promoteur")),
        ("Cadre Récap", row.get("Cadre Récap")),
        ("Fonds Récap", row.get("Fonds Récap")),
        ("Date MEP", str(row.get("DATE MEP") or "").split("T")[0]),
        ("Durée d'investissement", row.get("Durée D'investis.")),
        ("Capital (TND)", row.get("Capital")),
        ("Détention K", row.get("Dét. K")),
        ("Situation APII", row.get("Situation APII")),
        ("Situation activité", row.get("Situation de \nl'ACTIVITÉ")),
        ("Situation liquidité", row.get("Situation de la\nLIQUIDITÉ")),
    ]
    r = 4
    ws.cell(row=r, column=1, value="IDENTIFICATION").font = metric_font
    r += 1
    for label, val in ident_pairs:
        c1 = ws.cell(row=r, column=1, value=label)
        c1.font = Font(name="Calibri", size=10, bold=True, color="444444")
        c2 = ws.cell(row=r, column=2, value=val if val is not None else "")
        c2.font = cell_font
        if isinstance(val, (int, float)):
            c2.number_format = money_fmt if label != "Détention K" else pct_fmt
        ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=4)
        r += 1

    # Financials table
    r += 1
    ws.cell(row=r, column=1, value="INDICATEURS FINANCIERS HISTORIQUES (KTND)").font = metric_font
    r += 1
    headers = ["Indicateur", "2022", "2023", "2024", "2025"]
    for col, h in enumerate(headers, start=1):
        c = ws.cell(row=r, column=col, value=h)
        c.font = header_font
        c.fill = header_fill
        c.alignment = Alignment(horizontal="center")
        c.border = border

    metrics = [
        ("Chiffre d'affaires", "CA"),
        ("EBITDA", "EBITDA"),
        ("Résultat net", "Résultat Net"),
    ]
    for label, prefix in metrics:
        r += 1
        ws.cell(row=r, column=1, value=label).font = Font(name="Calibri", size=10, bold=True)
        for col_idx, year in enumerate((2022, 2023, 2024, 2025), start=2):
            val = row.get(f"{prefix} {year}")
            c = ws.cell(row=r, column=col_idx, value=val)
            c.font = cell_font
            c.number_format = money_fmt
            c.alignment = Alignment(horizontal="right")
            c.border = border

    # Growth rates
    r += 2
    ws.cell(row=r, column=1, value="TAUX DE CROISSANCE").font = metric_font
    r += 1
    growth_headers = ["Indicateur", "22 → 23", "23 → 24", "24 → 25"]
    for col, h in enumerate(growth_headers, start=1):
        c = ws.cell(row=r, column=col, value=h)
        c.font = header_font
        c.fill = header_fill
        c.alignment = Alignment(horizontal="center")
        c.border = border

    growth_rows = [
        ("Chiffre d'affaires", [
            row.get("Taux de croissance CA 22/23"),
            row.get("Taux de Croissance CA 23/24"),
            row.get("Taux de Croissance CA 24/25"),
        ]),
        ("EBITDA", [
            row.get("Taux de croissance EBITDA 22/23"),
            row.get("Taux de croissance EBITDA 23/24"),
            row.get("Taux de croissance EBITDA 24/25"),
        ]),
    ]
    for label, vals in growth_rows:
        r += 1
        ws.cell(row=r, column=1, value=label).font = Font(name="Calibri", size=10, bold=True)
        for col_idx, v in enumerate(vals, start=2):
            c = ws.cell(row=r, column=col_idx, value=v)
            c.font = cell_font
            c.number_format = pct_fmt
            c.alignment = Alignment(horizontal="right")
            c.border = border

    # Faits marquants / points d'attention
    r += 2
    ws.cell(row=r, column=1, value="FAITS MARQUANTS").font = metric_font
    r += 1
    ws.cell(row=r, column=1, value=row.get("LES FAITS MARQUANTS") or "").font = cell_font
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=5)
    ws.cell(row=r, column=1).alignment = Alignment(wrap_text=True, vertical="top")
    ws.row_dimensions[r].height = 60

    r += 2
    ws.cell(row=r, column=1, value="POINTS D'ATTENTION").font = metric_font
    r += 1
    ws.cell(row=r, column=1, value=row.get("LES POINTS D'ATTENTION") or "").font = cell_font
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=5)
    ws.cell(row=r, column=1).alignment = Alignment(wrap_text=True, vertical="top")
    ws.row_dimensions[r].height = 60

    # Column widths
    ws.column_dimensions[get_column_letter(1)].width = 32
    for c in range(2, 7):
        ws.column_dimensions[get_column_letter(c)].width = 14

    out = VNTR_DIR / "Portfolio_VNTR.xlsx"
    wb.save(out)
    return out


# ──────────────────────────────────────────────────────────────────────────────
# 2 · Fiche_societe_VNTR.docx
# ──────────────────────────────────────────────────────────────────────────────

def build_fiche_docx() -> Path:
    md_text = FICHE_TEXT
    doc = Document()
    _doc_header(doc, "Fiche société")
    _doc_title(doc, "VNTR — Fiche société")

    # Render the markdown by mapping its structure onto Word paragraphs.
    for raw_line in md_text.splitlines():
        line = raw_line.rstrip()
        if not line:
            doc.add_paragraph()
            continue
        if line.startswith("# "):
            continue  # already rendered as title
        if line.startswith("## "):
            _doc_section(doc, line[3:].strip())
            continue
        if line.startswith("- "):
            doc.add_paragraph(line[2:], style="List Bullet")
            continue
        # Two-column "Label | Value" rows
        if " | " in line:
            label, _, value = line.partition(" | ")
            p = doc.add_paragraph()
            run = p.add_run(f"{label.strip()} : ")
            run.bold = True
            run.font.size = Pt(10)
            v = p.add_run(value.strip())
            v.font.size = Pt(10)
            continue
        # Default paragraph
        p = doc.add_paragraph(line)
        for run in p.runs:
            run.font.size = Pt(10)

    _doc_footer(
        doc,
        "Document généré par Wakil · onboarding VNTR · données fournies par la société · "
        f"horodatage {datetime.now().isoformat(timespec='seconds')}",
    )

    out = VNTR_DIR / "Fiche_societe_VNTR.docx"
    doc.save(out)
    return out


# ──────────────────────────────────────────────────────────────────────────────
# 3 · UBO_VNTR.docx
# ──────────────────────────────────────────────────────────────────────────────

def build_ubo_docx() -> Path:
    ubo = UBO_DATA
    doc = Document()
    _doc_header(doc, "Registre des bénéficiaires effectifs")
    _doc_title(doc, "VNTR — Chaîne de détention & UBO")

    p = doc.add_paragraph()
    run = p.add_run(
        "Document récapitulatif des bénéficiaires effectifs identifiés à la "
        "date d'extraction. Conforme aux exigences du CMF (circulaire AML/CTF/CFP "
        "de janvier 2026) et de la loi 2003-75 modifiée."
    )
    run.font.size = Pt(10)

    _doc_section(doc, "BÉNÉFICIAIRES EFFECTIFS DIRECTS")

    table = doc.add_table(rows=1, cols=4)
    table.style = "Light Grid Accent 1"
    hdr = table.rows[0].cells
    hdr[0].text = "Nom"
    hdr[1].text = "Type"
    hdr[2].text = "Détention"
    hdr[3].text = "Rôle / nationalité / juridiction"
    for c in hdr:
        for paragraph in c.paragraphs:
            for run in paragraph.runs:
                run.bold = True
                run.font.size = Pt(10)

    for u in ubo.get("ubos", []):
        row = table.add_row().cells
        row[0].text = str(u.get("name") or "")
        row[1].text = {
            "natural": "Personne physique",
            "legal": "Personne morale",
            "fund": "Fonds",
            "holding": "Holding",
        }.get(u.get("type") or "", u.get("type") or "")
        pct = u.get("ownership_pct")
        row[2].text = f"{pct:.1f}%" if isinstance(pct, (int, float)) else ""
        meta_bits = []
        if u.get("role"):
            meta_bits.append(u["role"])
        if u.get("nationality"):
            meta_bits.append(u["nationality"])
        if u.get("jurisdiction"):
            meta_bits.append(u["jurisdiction"])
        row[3].text = " · ".join(meta_bits)
        for c in row:
            for paragraph in c.paragraphs:
                for run in paragraph.runs:
                    run.font.size = Pt(10)

    _doc_section(doc, "CHAÎNE INDIRECTE")
    holdings = ubo.get("holdings_chain") or []
    if not holdings:
        p = doc.add_paragraph(
            "Aucune holding intermédiaire identifiée. Chaîne de détention "
            "directe — pas de juridiction offshore dans la structure."
        )
        for run in p.runs:
            run.font.size = Pt(10)
    else:
        for h in holdings:
            p = doc.add_paragraph(
                f"{h.get('name')} → {h.get('parent')} · "
                f"{h.get('ownership_pct')}% · {h.get('jurisdiction')}",
                style="List Bullet",
            )
            for run in p.runs:
                run.font.size = Pt(10)

    _doc_section(doc, "NOTES")
    notes = ubo.get("notes") or ""
    if notes:
        p = doc.add_paragraph(notes)
        for run in p.runs:
            run.font.size = Pt(10)

    _doc_footer(
        doc,
        "Document généré par Wakil · KYC VNTR · "
        f"horodatage {datetime.now().isoformat(timespec='seconds')}. "
        "À conserver dans le dossier compliance permanent.",
    )

    out = VNTR_DIR / "UBO_VNTR.docx"
    doc.save(out)
    return out


# ──────────────────────────────────────────────────────────────────────────────
# 4 · ESG_Signals_VNTR.xlsx — three sheets, all reverse-parseable at runtime
# ──────────────────────────────────────────────────────────────────────────────

ESG_LABELS: dict[str, str] = {
    "sector": "Secteur",
    "activity": "Activité",
    "location": "Implantation",
    "legal_form": "Forme juridique",
    "employees": "Effectif",
    "employees_female_pct": "Effectif féminin (%)",
    "management_female_pct": "Management féminin (%)",
    "export_status": "Statut export",
    "un_global_compact_signatory": "UN Global Compact (signataire)",
    "un_global_compact_since": "UN GC depuis",
    "whistleblowing_channel": "Canal d'alerte",
    "anti_corruption_policy": "Politique anti-corruption",
    "anti_corruption_training": "Formation anti-corruption",
}


def _bool_yes_no(v: bool | None) -> str:
    if v is True:
        return "OUI"
    if v is False:
        return "NON"
    return ""


def build_esg_xlsx() -> Path:
    wb = Workbook()
    wb.remove(wb.active)

    title_font = Font(name="Calibri", size=14, bold=True)
    header_font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
    header_fill = PatternFill("solid", fgColor="1F2937")
    cell_font = Font(name="Calibri", size=10)
    label_font = Font(name="Calibri", size=10, bold=True, color="444444")
    thin = Side(border_style="thin", color="999999")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)

    # Sheet 1 — structured signals
    ws = wb.create_sheet("Signaux")
    ws["A1"] = "Signaux ESG — VNTR"
    ws["A1"].font = title_font
    ws.merge_cells("A1:C1")
    ws["A2"] = (
        f"Extrait pour analyse Tahir · Référentiel UN Global Compact · "
        f"{datetime.now().strftime('%d/%m/%Y')}"
    )
    ws["A2"].font = Font(name="Calibri", size=9, italic=True, color="666666")
    ws.merge_cells("A2:C2")

    headers = ["Indicateur", "Valeur", "Notes"]
    r = 4
    for col, h in enumerate(headers, start=1):
        c = ws.cell(row=r, column=col, value=h)
        c.font = header_font
        c.fill = header_fill
        c.alignment = Alignment(horizontal="center")
        c.border = border

    for key, label in ESG_LABELS.items():
        r += 1
        v = ESG_DATA.get(key)
        if isinstance(v, bool):
            display = _bool_yes_no(v)
        elif v is None:
            display = ""
        else:
            display = v
        c1 = ws.cell(row=r, column=1, value=label)
        c1.font = label_font
        c1.border = border
        c2 = ws.cell(row=r, column=2, value=display)
        c2.font = cell_font
        c2.border = border
        if isinstance(v, int) and not isinstance(v, bool):
            c2.number_format = "0"
        c3 = ws.cell(row=r, column=3, value=key)
        c3.font = Font(name="Calibri", size=9, italic=True, color="888888")
        c3.border = border

    ws.column_dimensions["A"].width = 36
    ws.column_dimensions["B"].width = 30
    ws.column_dimensions["C"].width = 28

    # Sheet 2 — certifications
    ws2 = wb.create_sheet("Certifications")
    ws2["A1"] = "Certifications & engagements"
    ws2["A1"].font = title_font
    ws2.merge_cells("A1:B1")

    for col, h in enumerate(["Certification", "Statut"], start=1):
        c = ws2.cell(row=3, column=col, value=h)
        c.font = header_font
        c.fill = header_fill
        c.border = border
        c.alignment = Alignment(horizontal="center")

    for i, cert in enumerate(ESG_DATA.get("certifications") or [], start=4):
        c1 = ws2.cell(row=i, column=1, value=cert)
        c1.font = cell_font
        c1.border = border
        c2 = ws2.cell(row=i, column=2, value="actif")
        c2.font = cell_font
        c2.border = border

    ws2.column_dimensions["A"].width = 28
    ws2.column_dimensions["B"].width = 14

    # Sheet 3 — narrative
    ws3 = wb.create_sheet("Notes")
    ws3["A1"] = "Notes analyste"
    ws3["A1"].font = title_font
    ws3["A2"] = ESG_DATA.get("notes") or ""
    ws3["A2"].font = cell_font
    ws3["A2"].alignment = Alignment(wrap_text=True, vertical="top")
    ws3.column_dimensions["A"].width = 110
    ws3.row_dimensions[2].height = 120

    out = VNTR_DIR / "ESG_Signals_VNTR.xlsx"
    wb.save(out)
    return out


# ──────────────────────────────────────────────────────────────────────────────
# 5 · APII_declaration_VNTR.docx
# ──────────────────────────────────────────────────────────────────────────────

APII_FIELD_LABEL = {
    "date_projet": "Date du projet",
    "regime": "Régime",
    "secteur": "Secteur",
    "forme_juridique": "Forme juridique",
    "delegation": "Délégation",
    "gouvernorat": "Gouvernorat",
    "emplois_prevus": "Emplois prévus",
    "investissement_total_dt": "Investissement total (DT)",
    "taux_non_resident_pct": "Taux de détention non-résidente",
    "nationalite_non_resident": "Nationalité non-résident",
}


def build_apii_docx() -> Path:
    apii = APII_DATA
    fields = apii.get("fields", {}) or {}

    doc = Document()
    _doc_header(doc, "République Tunisienne · APII")

    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = title.add_run(
        "AGENCE DE PROMOTION DE L'INDUSTRIE ET DE L'INNOVATION (APII)"
    )
    run.bold = True
    run.font.size = Pt(11)

    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sub_run = sub.add_run("DÉCLARATION D'INVESTISSEMENT")
    sub_run.bold = True
    sub_run.font.size = Pt(13)

    doc.add_paragraph()
    p = doc.add_paragraph()
    p.add_run("Société : ").bold = True
    p.add_run("VNTR SAS")

    p = doc.add_paragraph()
    p.add_run("Cadre légal : ").bold = True
    p.add_run("Loi sur l'investissement n° 2016-71 du 30 septembre 2016 et textes d'application")

    _doc_section(doc, "INFORMATIONS DÉCLARÉES")

    table = doc.add_table(rows=0, cols=2)
    table.style = "Light Grid Accent 1"
    for key, label in APII_FIELD_LABEL.items():
        if not fields.get(key):
            continue
        row = table.add_row().cells
        row[0].text = label
        row[1].text = str(fields[key])
        for paragraph in row[0].paragraphs:
            for run in paragraph.runs:
                run.bold = True
                run.font.size = Pt(10)
        for paragraph in row[1].paragraphs:
            for run in paragraph.runs:
                run.font.size = Pt(10)

    _doc_section(doc, "ENGAGEMENT DU DÉCLARANT")
    p = doc.add_paragraph(
        "Le déclarant atteste de la véracité et de l'exactitude des informations "
        "ci-dessus et s'engage à informer l'APII de toute modification dans un "
        "délai de 30 jours conformément à la réglementation en vigueur. La "
        "présente déclaration emporte les droits et obligations attachés au "
        "régime d'investissement renseigné."
    )
    for run in p.runs:
        run.font.size = Pt(10)

    doc.add_paragraph()
    doc.add_paragraph()
    sig = doc.add_paragraph()
    sig.add_run("_" * 30 + "      " + "_" * 30).font.size = Pt(9)
    sig2 = doc.add_paragraph()
    sig2_run = sig2.add_run("Représentant légal      Cachet APII")
    sig2_run.font.size = Pt(9)

    _doc_footer(
        doc,
        f"Document généré par Wakil · reconstitution APII VNTR · "
        f"horodatage {datetime.now().isoformat(timespec='seconds')}. "
        "Pour usage démonstration uniquement.",
    )

    out = VNTR_DIR / "APII_declaration_VNTR.docx"
    doc.save(out)
    return out


# ──────────────────────────────────────────────────────────────────────────────
# Entrypoint
# ──────────────────────────────────────────────────────────────────────────────

def main() -> None:
    if not VNTR_DIR.exists():
        raise SystemExit(f"VNTR fixture dir not found: {VNTR_DIR}")
    paths = [
        build_portfolio_xlsx(),
        build_esg_xlsx(),
        build_fiche_docx(),
        build_ubo_docx(),
        build_apii_docx(),
    ]
    print("Generated VNTR documents:")
    for p in paths:
        size = p.stat().st_size / 1024
        print(f"  {p.relative_to(VNTR_DIR.parent.parent.parent)}  ({size:,.1f} KB)")


if __name__ == "__main__":
    main()
