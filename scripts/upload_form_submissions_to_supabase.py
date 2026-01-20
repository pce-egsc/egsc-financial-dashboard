from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any


def _maybe_load_dotenv(path: Path) -> None:
    try:
        from dotenv import load_dotenv  # type: ignore
    except ModuleNotFoundError:
        return

    if path.exists():
        load_dotenv(path)
    else:
        load_dotenv()


def _get_supabase() -> Any:
    try:
        from supabase import create_client  # type: ignore
    except ModuleNotFoundError as e:
        raise RuntimeError(
            "Missing Python dependency `supabase`.\n"
            "Install script deps:\n"
            "  python3 -m venv .venv && source .venv/bin/activate\n"
            "  python3 -m pip install -r scripts/requirements.txt\n"
        ) from e

    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        raise RuntimeError("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.")
    return create_client(url, key)


def _load_json(path: Path) -> list[dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError("Expected a JSON array (exported from the app).")
    out: list[dict[str, Any]] = []
    for item in data:
        if isinstance(item, dict):
            out.append(item)
    return out


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Upsert exported local form submissions into Supabase (manual, service-role only)."
    )
    parser.add_argument("--json", required=True, help="Path to exported JSON (from the app's Export JSON button).")
    parser.add_argument("--dry-run", action="store_true", help="Parse/validate only; do not write to Supabase.")
    parser.add_argument(
        "--allow-write",
        action="store_true",
        help="Required to actually write to Supabase (safety interlock).",
    )
    parser.add_argument(
        "--source",
        default="form_import",
        help="Override survey_responses_raw.source (default: form_import).",
    )
    parser.add_argument("--limit", type=int, default=0, help="Upload only N submissions (0 = all).")
    args = parser.parse_args()

    if not args.dry_run and not args.allow_write:
        raise SystemExit("Refusing to write without --allow-write (run --dry-run first).")

    _maybe_load_dotenv(Path("scripts/.env"))

    json_path = Path(args.json)
    if not json_path.exists():
        raise SystemExit(f"JSON not found: {json_path}")

    subs = _load_json(json_path)
    if args.limit and args.limit > 0:
        subs = subs[: args.limit]

    raw_payload: list[dict[str, Any]] = []
    clean_payload: list[dict[str, Any]] = []

    for s in subs:
        if s.get("v") != 1:
            continue
        raw = s.get("survey_responses_raw")
        clean = s.get("survey_responses_clean")
        if not isinstance(raw, dict) or not isinstance(clean, dict):
            continue

        row_id = raw.get("id") or clean.get("id")
        if not isinstance(row_id, str) or not row_id:
            continue

        raw_payload.append(
            {
                "id": row_id,
                "source": str(args.source),
                "csv_row_number": None,
                "raw": raw.get("raw") if isinstance(raw.get("raw"), dict) else {},
            }
        )
        clean_payload.append({"id": row_id, **clean})

    print(f"Parsed {len(raw_payload)} submissions from {json_path}")
    if args.dry_run:
        print("Dry run only; not writing to Supabase.")
        return 0

    supabase = _get_supabase()

    raw_res = supabase.table("survey_responses_raw").upsert(raw_payload).execute()
    if getattr(raw_res, "error", None):
        raise RuntimeError(f"Failed to upsert survey_responses_raw: {raw_res.error}")

    clean_res = supabase.table("survey_responses_clean").upsert(clean_payload).execute()
    if getattr(clean_res, "error", None):
        raise RuntimeError(f"Failed to upsert survey_responses_clean: {clean_res.error}")

    print(f"Upserted {len(raw_payload)} raw rows and {len(clean_payload)} cleaned rows into Supabase.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except RuntimeError as e:
        print(str(e), file=sys.stderr)
        raise SystemExit(1)
    except KeyboardInterrupt:
        raise SystemExit(130)

