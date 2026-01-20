from __future__ import annotations

import argparse
import csv
import json
import os
import re
import sys
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Iterable

def _maybe_load_dotenv(path: Path) -> None:
    """
    Loads `scripts/.env` if python-dotenv is installed.
    If python-dotenv is missing, we continue and rely on existing environment vars.
    """
    try:
        from dotenv import load_dotenv  # type: ignore
    except ModuleNotFoundError:
        if path.exists():
            print(
                "Warning: `python-dotenv` not installed; ignoring scripts/.env and using existing environment variables.\n"
                "Install script deps:\n"
                "  python3 -m venv .venv && source .venv/bin/activate\n"
                "  python3 -m pip install -r scripts/requirements.txt\n",
                file=sys.stderr,
            )
        return

    if path.exists():
        load_dotenv(path)
    else:
        load_dotenv()


MISSING_MARKERS = {
    "",
    "na",
    "n/a",
    "none",
    "nil",
    "no",
    "not applicable",
    "prefer not to say",
}


def _as_clean_string(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        return value.strip()
    return str(value).strip()


def _is_missing(value: Any) -> bool:
    s = _as_clean_string(value).lower()
    return s in MISSING_MARKERS


def _normalize_header_key(key: str) -> str:
    return (
        key.replace("\ufeff", "")
        .strip()
        .lower()
        .replace("’", "'")
    )


def _to_number_candidates(raw: str) -> list[float]:
    cleaned = raw.replace(",", "")
    matches = re.findall(r"-?\d+(?:\.\d+)?", cleaned)
    out: list[float] = []
    for m in matches:
        try:
            out.append(float(m))
        except ValueError:
            pass
    return [n for n in out if n == n and abs(n) != float("inf")]


def _parse_range_average(raw: str) -> float | None:
    cleaned = raw.replace(",", "").lower()
    match = re.search(r"(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)", cleaned)
    if not match:
        return None
    try:
        a = float(match.group(1))
        b = float(match.group(2))
    except ValueError:
        return None
    if not (a == a and b == b):
        return None
    return (a + b) / 2.0


def _extract_first_plausible_number(raw: str, *, min_value: float, max_value: float) -> float | None:
    for n in _to_number_candidates(raw):
        if min_value <= n <= max_value:
            return n
    return None


def _extract_labeled_number(
    raw: str, *, label: re.Pattern[str], min_value: float, max_value: float
) -> float | None:
    s = raw.lower()
    after = re.search(label.pattern + r"[^\d]{0,24}(-?\d+(?:\.\d+)?)", s, flags=re.IGNORECASE)
    if after:
        try:
            n = float(after.group(1))
        except ValueError:
            n = None
        if n is not None and min_value <= n <= max_value:
            return n

    before = re.search(r"(-?\d+(?:\.\d+)?)[^\d]{0,16}" + label.pattern, s, flags=re.IGNORECASE)
    if before:
        try:
            n = float(before.group(1))
        except ValueError:
            n = None
        if n is not None and min_value <= n <= max_value:
            return n

    return None


def _parse_money_value(value: Any, *, min_value: float, max_value: float, allow_range: bool) -> float | None:
    if _is_missing(value):
        return None
    raw = _as_clean_string(value)
    if not raw:
        return None

    if allow_range:
        range_avg = _parse_range_average(raw)
        if range_avg is not None and min_value <= range_avg <= max_value:
            return range_avg

    return _extract_first_plausible_number(raw, min_value=min_value, max_value=max_value)


def standardize_department(value: Any) -> str:
    raw = _as_clean_string(value)
    if not raw:
        return "Unknown"
    s = raw.lower()

    if re.search(r"(kahlert|school of computing|comput|comp\s*sci|\bcs\b|ksoc)", s):
        return "KSoC"
    if re.search(r"(electrical|ece)", s):
        return "Electrical & Computer Engineering"
    if re.search(r"(mechanical)", s):
        return "Mechanical Engineering"
    if re.search(r"(civil)", s):
        return "Civil & Environmental Engineering"
    if re.search(r"(bioengineering|biomed)", s):
        return "Bioengineering"

    return re.sub(r"\s+", " ", raw).strip()


def standardize_residency(value: Any) -> str:
    raw = _as_clean_string(value)
    if not raw:
        return "Unknown"
    s = raw.lower()

    if "international" in s:
        return "International"
    if "non-resident" in s or "nonresident" in s or "out-of-state" in s:
        return "Out-of-state"
    if "in-state" in s or "utah" in s:
        return "In-state"
    if s == "resident":
        return "In-state"
    return "Unknown"


def parse_zip(value: Any) -> str | None:
    if _is_missing(value):
        return None
    raw = _as_clean_string(value)
    match = re.search(r"\b(\d{5})\b", raw)
    return match.group(1) if match else None


def parse_stress(value: Any) -> int | None:
    if _is_missing(value):
        return None
    raw = _as_clean_string(value)
    try:
        n = int(raw, 10)
    except ValueError:
        return None
    if n < 1 or n > 10:
        return None
    return n


def parse_salary_yearly(value: Any) -> float | None:
    if _is_missing(value):
        return None
    raw_original = _as_clean_string(value)
    if not raw_original:
        return None

    raw = raw_original.lower().replace(",", "")
    if "biweekly" in raw:
        multiplier = 26
    elif "weekly" in raw:
        multiplier = 52
    elif "monthly" in raw:
        multiplier = 12
    else:
        multiplier = 1

    range_avg = _parse_range_average(raw)
    candidates = _to_number_candidates(raw)
    if not candidates and range_avg is None:
        return None

    base = range_avg if range_avg is not None else candidates[0]
    if "k" in raw:
        k_match = re.search(r"(-?\d+(?:\.\d+)?)\s*k", raw)
        if k_match:
            try:
                n = float(k_match.group(1))
                base = n * 1000.0
            except ValueError:
                pass
        elif base < 1000:
            base = base * 1000.0

    yearly = base * multiplier
    if yearly != yearly or abs(yearly) == float("inf"):
        return None
    if yearly < 5_000 or yearly > 200_000:
        return None
    return yearly


def parse_expense_with_heuristics(
    value: Any,
    *,
    min_value: float,
    max_value: float,
    allow_range: bool,
    label: re.Pattern[str] | None = None,
) -> float | None:
    if _is_missing(value):
        return None
    raw = _as_clean_string(value)
    if not raw:
        return None

    if label is not None:
        labeled = _extract_labeled_number(raw, label=label, min_value=min_value, max_value=max_value)
        if labeled is not None:
            return labeled

    if allow_range:
        range_avg = _parse_range_average(raw)
        if range_avg is not None and min_value <= range_avg <= max_value:
            return range_avg

    return _extract_first_plausible_number(raw, min_value=min_value, max_value=max_value)


def _sum_numbers(values: Iterable[float | None]) -> float | None:
    nums = [v for v in values if isinstance(v, (int, float)) and v == v and abs(v) != float("inf")]
    if not nums:
        return None
    return float(sum(nums))


@dataclass(frozen=True)
class ColumnKeys:
    residency_key: str | None
    department_key: str | None
    zip_key: str | None
    stress_key: str | None
    salary_key: str | None
    rent_key: str | None
    utilities_key: str | None
    non_accommodation_total_key: str | None
    groceries_key: str | None
    transportation_key: str | None
    education_key: str | None
    healthcare_key: str | None
    debt_key: str | None
    discretionary_key: str | None
    comment_keys: list[str]


def _resolve_column_keys(rows: list[dict[str, Any]]) -> ColumnKeys:
    all_keys: set[str] = set()
    for row in rows:
        all_keys.update(row.keys())

    keys = list(all_keys)
    normalized = [(k, _normalize_header_key(k)) for k in keys]

    def pick(*candidates: str) -> str | None:
        for candidate in candidates:
            norm_candidate = _normalize_header_key(candidate)
            for k, norm in normalized:
                if norm == norm_candidate:
                    return k
            for k, norm in normalized:
                if norm_candidate and norm_candidate in norm:
                    return k
        return None

    def is_comment_key(k: str) -> bool:
        norm = _normalize_header_key(k)
        return "comment" in norm or "thought" in norm

    return ColumnKeys(
        residency_key=pick("residency-status", "residency status"),
        department_key=pick("student-department", "student department", "graduate degree program"),
        zip_key=pick("zip-code", "zip code"),
        stress_key=pick("financial-stress-score", "financial stress", "financially stressed"),
        salary_key=pick("yearly-salary-pretax", "current yearly salary", "yearly salary", "annual salary"),
        rent_key=pick("monthly-rent-cost", "monthly rent", "rent mortgage each month", "pay for rent/mortgage each month"),
        utilities_key=pick("monthly-utilities-cost", "utilities each month", "monthly utilities", "utilities"),
        non_accommodation_total_key=pick(
            "total-monthly-expenses-non-housing",
            "non accommodation monthly expenses",
            "non-accommodation monthly expenses",
            "non housing monthly expenses",
        ),
        groceries_key=pick("monthly-food-cost", "groceries and dining out monthly", "food monthly", "groceries"),
        transportation_key=pick(
            "monthly-transport-cost",
            "transportation monthly",
            "transportation costs monthly",
            "monthly transportation",
        ),
        education_key=pick("monthly-education-cost", "education expenses monthly", "monthly education", "education monthly"),
        healthcare_key=pick(
            "monthly-healthcare-cost",
            "health care expenses monthly",
            "healthcare monthly",
            "monthly healthcare",
        ),
        debt_key=pick("monthly-debt-payment", "debt payments monthly", "monthly debt", "debt monthly"),
        discretionary_key=pick("monthly-discretionary-cost", "discretionary spending monthly", "discretionary monthly"),
        comment_keys=[k for k in keys if is_comment_key(k)],
    )


def clean_rows(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    keys = _resolve_column_keys(rows)
    cleaned: list[dict[str, Any]] = []

    for row in rows:
        department = standardize_department(row.get(keys.department_key, "") if keys.department_key else "")
        residency = standardize_residency(row.get(keys.residency_key, "") if keys.residency_key else "")
        zip_code = parse_zip(row.get(keys.zip_key, "") if keys.zip_key else "")
        stress = parse_stress(row.get(keys.stress_key, "") if keys.stress_key else "")

        salary_yearly = parse_salary_yearly(row.get(keys.salary_key, "") if keys.salary_key else "")
        rent_monthly = _parse_money_value(
            row.get(keys.rent_key, "") if keys.rent_key else "",
            min_value=100,
            max_value=6_000,
            allow_range=True,
        )
        utilities_monthly = parse_expense_with_heuristics(
            row.get(keys.utilities_key, "") if keys.utilities_key else "",
            min_value=0,
            max_value=1_000,
            allow_range=True,
            label=re.compile(r"(utilit|electric|water|gas|internet)", re.IGNORECASE),
        )

        groceries_dining = parse_expense_with_heuristics(
            row.get(keys.groceries_key, "") if keys.groceries_key else "",
            min_value=0,
            max_value=2_000,
            allow_range=True,
            label=re.compile(r"(groc|food|dining|restaurant)", re.IGNORECASE),
        )
        transportation = parse_expense_with_heuristics(
            row.get(keys.transportation_key, "") if keys.transportation_key else "",
            min_value=0,
            max_value=2_000,
            allow_range=True,
            label=re.compile(r"(gas|car|transport|uber|bus|train)", re.IGNORECASE),
        )
        education = parse_expense_with_heuristics(
            row.get(keys.education_key, "") if keys.education_key else "",
            min_value=0,
            max_value=2_500,
            allow_range=True,
            label=re.compile(r"(tuition|fee|education|books|suppl)", re.IGNORECASE),
        )
        healthcare = parse_expense_with_heuristics(
            row.get(keys.healthcare_key, "") if keys.healthcare_key else "",
            min_value=0,
            max_value=2_500,
            allow_range=True,
            label=re.compile(r"(health|medical|doctor|therapy|prescription)", re.IGNORECASE),
        )
        debt_payments = parse_expense_with_heuristics(
            row.get(keys.debt_key, "") if keys.debt_key else "",
            min_value=0,
            max_value=5_000,
            allow_range=True,
            label=re.compile(r"(debt|loan|credit)", re.IGNORECASE),
        )
        discretionary = parse_expense_with_heuristics(
            row.get(keys.discretionary_key, "") if keys.discretionary_key else "",
            min_value=0,
            max_value=5_000,
            allow_range=True,
            label=re.compile(r"(discretion|ski|movie|vacation|fun)", re.IGNORECASE),
        )

        non_accommodation_total = _parse_money_value(
            row.get(keys.non_accommodation_total_key, "") if keys.non_accommodation_total_key else "",
            min_value=0,
            max_value=10_000,
            allow_range=True,
        )

        category_total = _sum_numbers(
            [groceries_dining, transportation, education, healthcare, debt_payments, discretionary]
        )
        expenses_monthly_total = category_total if category_total is not None else non_accommodation_total

        monthly_outflow_total = (
            None
            if rent_monthly is None
            else _sum_numbers([rent_monthly, (utilities_monthly or 0.0), (expenses_monthly_total or 0.0)])
        )

        salary_monthly = None if salary_yearly is None else salary_yearly / 12.0
        ndi_monthly = (
            None
            if salary_monthly is None or monthly_outflow_total is None
            else (salary_monthly - monthly_outflow_total)
        )

        rent_burden_pct = (
            None
            if salary_yearly is None or rent_monthly is None
            else (rent_monthly * 12.0 * 100.0) / salary_yearly
        )

        comments: list[str] = []
        for k in keys.comment_keys:
            s = re.sub(r"\s+", " ", _as_clean_string(row.get(k))).strip()
            if s and not _is_missing(s):
                comments.append(s)

        cleaned.append(
            {
                "department": department,
                "residency": residency,
                "zip": zip_code,
                "stress": stress,
                "salary_yearly": salary_yearly,
                "rent_monthly": rent_monthly,
                "utilities_monthly": utilities_monthly,
                "groceries_dining": groceries_dining,
                "transportation": transportation,
                "education": education,
                "healthcare": healthcare,
                "debt_payments": debt_payments,
                "discretionary": discretionary,
                "expenses_monthly_total": expenses_monthly_total,
                "monthly_outflow_total": monthly_outflow_total,
                "ndi_monthly": ndi_monthly,
                "rent_burden_pct": rent_burden_pct,
                "comments": comments,
            }
        )

    return cleaned


def _load_csv_rows(csv_path: Path) -> list[dict[str, Any]]:
    with csv_path.open(newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        return [dict(row) for row in reader]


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


def main() -> int:
    parser = argparse.ArgumentParser(description="Sanitize + upload the existing survey CSV into Supabase.")
    parser.add_argument(
        "--csv",
        default="public/financial_survey_raw_data.csv",
        help="Path to the raw CSV (default: public/financial_survey_raw_data.csv)",
    )
    parser.add_argument(
        "--source",
        default=os.getenv("SURVEY_SOURCE", "csv_2025_v2"),
        help="Ingestion batch label stored in survey_responses_raw.source",
    )
    parser.add_argument("--dry-run", action="store_true", help="Parse + clean only; do not write to Supabase.")
    parser.add_argument("--limit", type=int, default=0, help="Upload only N rows (0 = all).")
    parser.add_argument(
        "--out-clean-json",
        default="",
        help="Optional path to write cleaned rows JSON (no upload needed).",
    )
    parser.add_argument(
        "--out-clean-csv",
        default="",
        help="Optional path to write cleaned rows CSV (no upload needed).",
    )
    args = parser.parse_args()

    # Load scripts/.env if present (preferred), otherwise fall back to project .env.
    _maybe_load_dotenv(Path("scripts/.env"))

    csv_path = Path(args.csv)
    if not csv_path.exists():
        raise SystemExit(f"CSV not found: {csv_path}")

    raw_rows = _load_csv_rows(csv_path)
    if args.limit and args.limit > 0:
        raw_rows = raw_rows[: args.limit]

    cleaned_rows = clean_rows(raw_rows)

    if args.out_clean_json:
        out_path = Path(args.out_clean_json)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(cleaned_rows, indent=2, sort_keys=True), encoding="utf-8")

    if args.out_clean_csv:
        out_path = Path(args.out_clean_csv)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        fieldnames = [
            "department",
            "residency",
            "zip",
            "stress",
            "salary_yearly",
            "rent_monthly",
            "utilities_monthly",
            "groceries_dining",
            "transportation",
            "education",
            "healthcare",
            "debt_payments",
            "discretionary",
            "expenses_monthly_total",
            "monthly_outflow_total",
            "ndi_monthly",
            "rent_burden_pct",
            "comments",
        ]
        with out_path.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            writer.writeheader()
            for row in cleaned_rows:
                row = dict(row)
                row["comments"] = " | ".join(row.get("comments", []))
                writer.writerow(row)

    if args.dry_run:
        print(f"Parsed {len(raw_rows)} rows from {csv_path}")
        print(f"Cleaned {len(cleaned_rows)} rows (ready for survey_responses_clean)")
        return 0

    supabase = _get_supabase()

    raw_payload: list[dict[str, Any]] = []
    clean_payload: list[dict[str, Any]] = []

    for idx, (raw_row, clean_row) in enumerate(zip(raw_rows, cleaned_rows, strict=True), start=1):
        row_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"{args.source}:{idx}"))

        raw_payload.append(
            {
                "id": row_id,
                "source": args.source,
                "csv_row_number": idx,
                "raw": raw_row,
            }
        )

        clean_payload.append({"id": row_id, **clean_row})

    raw_res = (
        supabase.table("survey_responses_raw")
        .upsert(raw_payload, on_conflict="source,csv_row_number")
        .execute()
    )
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
