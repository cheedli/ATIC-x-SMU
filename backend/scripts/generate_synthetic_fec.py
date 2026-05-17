"""
Generate a realistic Tunisian FEC (Fichier des Ecritures Comptables) for a
fictional new portfolio company 'Société X'.

The FEC follows the Plan Comptable Général Tunisien (PCT 2014) account codes
and the standard FEC field layout. Twelve months of operations with a
deliberately negative trajectory so Rakib's distress score lights up.

Run: .venv/bin/python scripts/generate_synthetic_fec.py
Output: app/data/documents/societe_x_fec_2026.csv
"""
from __future__ import annotations
import csv
import random
from datetime import date, timedelta
from pathlib import Path

random.seed(42)  # Reproducible

OUT_DIR = Path(__file__).resolve().parent.parent / "app" / "data" / "documents"
OUT_DIR.mkdir(parents=True, exist_ok=True)
OUT_PATH = OUT_DIR / "societe_x_fec_2026.csv"

# Plan Comptable Général Tunisien — real account codes
ACCOUNTS = {
    # CLASSE 1 — Capitaux
    "101000": "Capital social",
    "112000": "Réserves légales",
    "121000": "Report à nouveau",
    "164000": "Emprunts bancaires",
    "168000": "Autres emprunts",
    # CLASSE 2 — Immobilisations
    "213000": "Constructions",
    "215000": "Matériel et outillage industriel",
    "218000": "Matériel de transport",
    "228000": "Immobilisations en cours",
    "281300": "Amortissements constructions",
    "281500": "Amortissements matériel industriel",
    # CLASSE 3 — Stocks
    "311000": "Stock matières premières",
    "355000": "Stock produits finis",
    # CLASSE 4 — Tiers
    "401000": "Fournisseurs",
    "411000": "Clients",
    "421000": "Personnel - Rémunérations dues",
    "431000": "Sécurité sociale (CNSS)",
    "445000": "Etat - TVA déductible",
    "445700": "Etat - TVA collectée",
    "447000": "Etat - Autres impôts (IS)",
    "455000": "Associés - Comptes courants",
    # CLASSE 5 — Trésorerie
    "512100": "Banque BIAT - compte courant",
    "512200": "Banque ATB - compte courant",
    "530000": "Caisse",
    # CLASSE 6 — Charges
    "601000": "Achats matières premières",
    "606100": "Fournitures non stockables (électricité)",
    "606200": "Fournitures (eau)",
    "606300": "Combustibles (gasoil)",
    "613000": "Locations",
    "615000": "Entretien et réparations",
    "616000": "Primes d'assurance",
    "621000": "Personnel extérieur",
    "623000": "Publicité et marketing",
    "624000": "Transport sur ventes",
    "625000": "Déplacements et missions",
    "626000": "Frais postaux et télécom",
    "627000": "Services bancaires",
    "631000": "Impôts directs",
    "641000": "Salaires et appointements",
    "645000": "Charges sociales (patronales CNSS)",
    "661000": "Charges d'intérêts",
    "681000": "Dotations aux amortissements",
    # CLASSE 7 — Produits
    "701000": "Ventes de produits finis",
    "706000": "Prestations de services",
    "707000": "Ventes de marchandises",
    "758000": "Produits divers",
    "768000": "Produits financiers",
}

JOURNAUX = {
    "AC": "Achats",
    "VE": "Ventes",
    "BQ": "Banque",
    "CA": "Caisse",
    "OD": "Opérations diverses",
    "PA": "Paie",
}


def quarterly_trend(q: int) -> float:
    """
    Realistic declining trajectory: Q1 strong, Q2 normal, Q3 weakening, Q4 stressed.
    Returns a multiplier applied to base revenue / costs.
    """
    return {1: 1.10, 2: 1.00, 3: 0.80, 4: 0.55}.get(q, 1.0)


def write_entry(rows, num, ed, je, ed_num, ac, lib, debit, credit, lettr=""):
    rows.append({
        "JournalCode": je,
        "JournalLib": JOURNAUX.get(je, je),
        "EcritureNum": ed_num,
        "EcritureDate": ed.strftime("%Y%m%d"),
        "CompteNum": ac,
        "CompteLib": ACCOUNTS.get(ac, ""),
        "CompAuxNum": "",
        "CompAuxLib": "",
        "PieceRef": f"P{num:05d}",
        "PieceDate": ed.strftime("%Y%m%d"),
        "EcritureLib": lib,
        "Debit": f"{debit:.3f}" if debit else "0.000",
        "Credit": f"{credit:.3f}" if credit else "0.000",
        "EcritureLet": lettr,
        "DateLet": "",
        "ValidDate": ed.strftime("%Y%m%d"),
        "Montantdevise": "",
        "Idevise": "TND",
    })


def main():
    rows: list[dict] = []
    ed_num = 1
    piece = 1

    # --- Opening balance (1 January 2026) — set the starting position
    open_date = date(2026, 1, 1)
    open_entries = [
        ("OD", "512100", "Solde d'ouverture banque BIAT", 480_000, 0),
        ("OD", "512200", "Solde d'ouverture banque ATB", 220_000, 0),
        ("OD", "530000", "Solde d'ouverture caisse", 8_500, 0),
        ("OD", "411000", "Solde d'ouverture clients", 1_240_000, 0),
        ("OD", "311000", "Solde d'ouverture stock MP", 380_000, 0),
        ("OD", "355000", "Solde d'ouverture stock PF", 210_000, 0),
        ("OD", "215000", "Matériel industriel net", 1_650_000, 0),
        ("OD", "213000", "Constructions nettes", 920_000, 0),
        ("OD", "401000", "Solde d'ouverture fournisseurs", 0, 890_000),
        ("OD", "164000", "Emprunts bancaires", 0, 1_400_000),
        ("OD", "421000", "Personnel à payer", 0, 145_000),
        ("OD", "431000", "CNSS à payer", 0, 78_000),
        ("OD", "445700", "TVA collectée à payer", 0, 95_500),
        ("OD", "101000", "Capital social", 0, 2_000_000),
        ("OD", "112000", "Réserves légales", 0, 200_000),
        ("OD", "121000", "Report à nouveau", 0, 300_000),
    ]
    for je, ac, lib, d, c in open_entries:
        write_entry(rows, piece, open_date, je, ed_num, ac, lib, d, c, lettr="A-NOUV")
        piece += 1
    ed_num += 1

    # --- Monthly cycle for 12 months
    monthly_base_revenue = 480_000  # TND
    monthly_base_purchases = 220_000
    monthly_base_payroll = 85_000

    for month in range(1, 13):
        # Pick a reasonable day in the month for each entry
        q = (month - 1) // 3 + 1
        tr = quarterly_trend(q)
        revenue_target = monthly_base_revenue * tr * random.uniform(0.92, 1.08)
        purchases_target = monthly_base_purchases * (1 + (1 - tr) * 0.4) * random.uniform(0.95, 1.05)
        payroll = monthly_base_payroll * random.uniform(0.98, 1.02)

        # ── Sales — 8 to 12 invoices per month
        n_sales = random.randint(8, 12)
        per_invoice = revenue_target / n_sales
        for i in range(n_sales):
            day_max = 27 if month == 2 else 27
            d = date(2026, month, random.randint(2, day_max))
            amount_ht = round(per_invoice * random.uniform(0.6, 1.6), 3)
            tva = round(amount_ht * 0.19, 3)
            ttc = round(amount_ht + tva, 3)
            client = f"Client {chr(65 + (i % 8))}"
            write_entry(rows, piece, d, "VE", ed_num, "411000",
                        f"Facture VEN-{month:02d}{i:02d} - {client}", ttc, 0)
            write_entry(rows, piece, d, "VE", ed_num, "701000",
                        f"Vente produit fini - {client}", 0, amount_ht)
            write_entry(rows, piece, d, "VE", ed_num, "445700",
                        f"TVA 19% sur vente - {client}", 0, tva)
            piece += 1
            ed_num += 1

        # ── Purchases (raw materials)
        n_purchases = random.randint(6, 10)
        per_p = purchases_target / n_purchases
        for i in range(n_purchases):
            d = date(2026, month, random.randint(2, 27))
            amount_ht = round(per_p * random.uniform(0.7, 1.4), 3)
            tva = round(amount_ht * 0.19, 3)
            ttc = round(amount_ht + tva, 3)
            fournisseur = f"Fournisseur {chr(65 + (i % 6))}"
            write_entry(rows, piece, d, "AC", ed_num, "601000",
                        f"Achat MP - {fournisseur}", amount_ht, 0)
            write_entry(rows, piece, d, "AC", ed_num, "445000",
                        f"TVA déductible 19% - {fournisseur}", tva, 0)
            write_entry(rows, piece, d, "AC", ed_num, "401000",
                        f"Facture FRN-{month:02d}{i:02d} - {fournisseur}", 0, ttc)
            piece += 1
            ed_num += 1

        # ── Salaries
        d = date(2026, month, 27)
        salary_charges = round(payroll * 0.215, 3)
        net_pay = round(payroll - salary_charges, 3)
        write_entry(rows, piece, d, "PA", ed_num, "641000",
                    f"Salaires bruts {month:02d}/2026", payroll, 0)
        write_entry(rows, piece, d, "PA", ed_num, "645000",
                    f"Charges patronales CNSS {month:02d}/2026", round(payroll * 0.165, 3), 0)
        write_entry(rows, piece, d, "PA", ed_num, "421000",
                    f"Net à payer personnel", 0, net_pay)
        write_entry(rows, piece, d, "PA", ed_num, "431000",
                    f"CNSS à payer", 0, round(payroll * 0.38, 3))
        piece += 1
        ed_num += 1

        # ── Operating expenses
        for ac, base, lib in [
            ("606100", 14_500, "Electricité STEG"),
            ("606200", 3_200, "Eau SONEDE"),
            ("606300", 22_000, "Gasoil flotte transport"),
            ("613000", 18_000, "Loyer locaux industriels"),
            ("616000", 6_500, "Assurances"),
            ("624000", 12_000, "Transport sur ventes"),
            ("626000", 2_800, "Télécom Tunisie Telecom"),
            ("627000", 1_900, "Frais bancaires"),
            ("623000", 8_500 * tr, "Marketing et publicité"),
            ("615000", 7_200, "Entretien matériel"),
        ]:
            d = date(2026, month, random.randint(10, 28))
            amount = round(base * random.uniform(0.9, 1.1), 3)
            write_entry(rows, piece, d, "AC", ed_num, ac, lib, amount, 0)
            write_entry(rows, piece, d, "AC", ed_num, "401000",
                        f"Facture services - {lib[:20]}", 0, amount)
            piece += 1
            ed_num += 1

        # ── Bank payments to suppliers (clears 60% of A/P monthly)
        d = date(2026, month, 27)
        suppliers_paid = round((purchases_target + 80_000) * 0.6, 3)
        write_entry(rows, piece, d, "BQ", ed_num, "401000",
                    f"Règlements fournisseurs {month:02d}/2026", suppliers_paid, 0)
        write_entry(rows, piece, d, "BQ", ed_num, "512100",
                    f"Sortie banque BIAT {month:02d}", 0, suppliers_paid)
        piece += 1
        ed_num += 1

        # ── Cash collections (clears ~50% in Q1, declining to 35% by Q4 — DSO worsens)
        collection_rate = {1: 0.55, 2: 0.50, 3: 0.40, 4: 0.32}[q]
        d = date(2026, month, 28 if month == 2 else 29)
        cash_in = round(revenue_target * 1.19 * collection_rate, 3)
        write_entry(rows, piece, d, "BQ", ed_num, "512100",
                    f"Encaissements clients {month:02d}/2026", cash_in, 0)
        write_entry(rows, piece, d, "BQ", ed_num, "411000",
                    f"Règlements clients", 0, cash_in)
        piece += 1
        ed_num += 1

        # ── Bank interest on the BIAT loan
        d = date(2026, month, 5)
        interest = round(1_400_000 * 0.0875 / 12, 3)
        write_entry(rows, piece, d, "BQ", ed_num, "661000",
                    f"Intérêts emprunt BIAT {month:02d}/2026", interest, 0)
        write_entry(rows, piece, d, "BQ", ed_num, "512100",
                    f"Prélèvement BIAT", 0, interest)
        piece += 1
        ed_num += 1

        # ── Quarterly: depreciation
        if month in (3, 6, 9, 12):
            d = date(2026, month, 28 if month == 2 else 30)
            dep_quarter = 92_500
            write_entry(rows, piece, d, "OD", ed_num, "681000",
                        f"Dotation amortissements Q{q} 2026", dep_quarter, 0)
            write_entry(rows, piece, d, "OD", ed_num, "281500",
                        f"Amortissement matériel industriel Q{q}", 0, round(dep_quarter * 0.65, 3))
            write_entry(rows, piece, d, "OD", ed_num, "281300",
                        f"Amortissement constructions Q{q}", 0, round(dep_quarter * 0.35, 3))
            piece += 1
            ed_num += 1

    # Write CSV
    fieldnames = list(rows[0].keys())
    with OUT_PATH.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames, delimiter="|")
        writer.writeheader()
        writer.writerows(rows)

    # Sanity totals
    debit_total = sum(float(r["Debit"]) for r in rows)
    credit_total = sum(float(r["Credit"]) for r in rows)
    print(f"Wrote {len(rows)} rows to {OUT_PATH}")
    print(f"  Total debit:  {debit_total:>15,.3f} TND")
    print(f"  Total credit: {credit_total:>15,.3f} TND")
    print(f"  Imbalance:    {abs(debit_total - credit_total):>15,.3f} TND")
    print(f"  Quarters: Q1 strong, Q2 normal, Q3 weakening, Q4 stressed")


if __name__ == "__main__":
    main()
