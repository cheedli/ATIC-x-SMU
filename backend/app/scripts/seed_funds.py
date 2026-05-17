"""
One-shot seeder: materialize synthetic data files for non-default funds.

Run with:

    cd backend && .venv/bin/python -m app.scripts.seed_funds

Writes `backend/app/data/funds/<fund_id>.json` for every fund in the
registry except `zitouna` (the default uses the real .xlsx).

Idempotent: writes deterministic output keyed by `fund_id` as the random
seed, so re-running produces the same data.
"""
from __future__ import annotations
import json
import sys
from pathlib import Path

from .. import fund_registry
from ..rag import structured


def main() -> int:
    base = structured.load_portfolio("zitouna")
    if base.empty:
        print("zitouna portfolio is empty — nothing to seed", file=sys.stderr)
        return 1

    out_dir = Path(__file__).resolve().parents[1] / "data" / "funds"
    out_dir.mkdir(parents=True, exist_ok=True)

    written: list[str] = []
    for fund in fund_registry.KNOWN_FUNDS:
        fund_id = fund["id"]
        if fund_id == "zitouna":
            continue
        df = structured._load_synthetic_fund(fund_id, base)
        # Convert to JSON-safe records.
        records = json.loads(df.to_json(orient="records", date_format="iso"))
        out_path = out_dir / f"{fund_id}.json"
        with out_path.open("w", encoding="utf-8") as f:
            json.dump(records, f, ensure_ascii=False, indent=2)
        written.append(str(out_path))
        print(f"  seeded {fund_id}: {len(records)} companies → {out_path.name}")

    print(f"OK — wrote {len(written)} files to {out_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
