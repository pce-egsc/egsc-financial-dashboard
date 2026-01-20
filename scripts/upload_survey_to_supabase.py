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
        return "School of Computing"
    if re.search(r"(electrical|ece)", s):
        return "Electrical & Computer Engineering"
    if re.search(r"(mechanical)", s):
        return "Mechanical Engineering"
    if re.search(r"(civil)", s):
        return "Civil & Environmental Engineering"
    if re.search(r"(bioengineering|biomedical\s*eng(?:ineering)?|\bbiomed\b|\bbme\b)", s):
        return "Biomedical Engineering"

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

def parse_yes_no(value: Any) -> bool | None:
    if _is_missing(value):
        return None
    raw = _as_clean_string(value)
    if not raw:
        return None
    s = raw.lower()
    if "yes" in s:
        return True
    if "no" in s:
        return False
    return None


def split_multi_select(value: Any) -> list[str]:
    if _is_missing(value):
        return []
    raw = _as_clean_string(value)
    if not raw:
        return []
    parts = [re.sub(r"\s+", " ", s).strip() for s in raw.split(";")]
    parts = [s for s in parts if s and not _is_missing(s)]
    uniq: list[str] = []
    seen: set[str] = set()
    for s in parts:
        if s not in seen:
            seen.add(s)
            uniq.append(s)
    return uniq


def normalize_insurance_type_label(label: str) -> str:
    s = label.lower()
    if "gship" in s or "graduate student insurance" in s or "graduate student health insurance" in s:
        return "GSHIP"
    if "medicaid" in s:
        return "Medicaid"
    if "marketplace" in s or "aca" in s or "affordable care" in s:
        return "Marketplace/ACA"
    if "parent" in s:
        return "Parent insurance"
    if "spouse" in s or "partner" in s:
        return "Spouse/partner insurance"
    if "uninsured" in s or s == "none" or s == "no":
        return "Uninsured"
    return label


def normalize_funding_source_label(label: str) -> str:
    s = label.lower()
    if re.search(r"\bra\b", s) or "research assistant" in s:
        return "RA"
    if re.search(r"\bta\b", s) or "teaching assistant" in s:
        return "TA"
    if "fellow" in s:
        return "Fellowship"
    if "scholar" in s:
        return "Scholarship"
    if "self" in s or "self-funded" in s:
        return "Self-funded"
    if "loan" in s:
        return "Loans"
    if "savings" in s:
        return "Savings"
    if "grant" in s:
        return "Grant"
    return label


def parse_likert_int(value: Any, *, min_value: int, max_value: int) -> int | None:
    if _is_missing(value):
        return None
    raw = _as_clean_string(value)
    try:
        n = int(raw, 10)
    except ValueError:
        return None
    if n < min_value or n > max_value:
        return None
    return n


def parse_money_with_k_and_period(value: Any, *, min_value: float, max_value: float) -> float | None:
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
    elif "monthly" in raw or "per month" in raw:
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
                base = float(k_match.group(1)) * 1000.0
            except ValueError:
                pass
        elif base < 1000:
            base = base * 1000.0

    yearly = base * multiplier
    if yearly != yearly or abs(yearly) == float("inf"):
        return None
    if yearly < min_value or yearly > max_value:
        return None
    return yearly


def parse_dependents_count(value: Any) -> int | None:
    if _is_missing(value):
        return None
    raw = _as_clean_string(value)
    if not raw:
        return None
    s = raw.lower()
    if s == "no" or "no depend" in s:
        return 0
    m = re.search(r"yes\s*-\s*(\d+)", s)
    if m:
        try:
            n = int(m.group(1), 10)
        except ValueError:
            n = None
        if n is not None and n >= 0:
            return n
    if "3+" in s or "3 +" in s:
        return 3
    return None


def parse_semesters_ta(value: Any) -> float | None:
    raw = _as_clean_string(value)
    if not raw:
        return None
    s = raw.lower()

    if not re.search(r"\d", s):
        if re.search(r"\b(no|none|never)\b", s):
            return 0.0
        if _is_missing(value):
            return None

    range_avg = _parse_range_average(s)
    if range_avg is not None and 0.0 <= range_avg <= 40.0:
        return range_avg

    m = re.search(r"\b(\d+)\s*\+\b", s)
    if m:
        try:
            n = float(m.group(1))
        except ValueError:
            n = None
        if n is not None and 0.0 <= n <= 40.0:
            return n

    return _extract_first_plausible_number(s, min_value=0.0, max_value=40.0)


def parse_roommates(value: Any) -> tuple[str | None, str]:
    if _is_missing(value):
        return (None, "Unknown")
    raw = _as_clean_string(value)
    if not raw:
        return (None, "Unknown")
    s = raw.lower()

    if "no roommates" in s:
        return (raw, "No roommates")
    m = re.search(r"(\d+)\s*other", s)
    if m:
        try:
            n = int(m.group(1), 10)
        except ValueError:
            n = None
        if n == 1:
            return (raw, "1 roommate")
        if n is not None and n >= 2:
            return (raw, "2+ roommates")
    if "spouse" in s or "partner" in s or "family" in s:
        return (raw, "Partner/family")
    if "parent" in s:
        return (raw, "Parents")
    if "roommate" in s:
        return (raw, "Other")
    return (raw, "Other")


def normalize_receipt(value: Any) -> str | None:
    if _is_missing(value):
        return None
    raw = re.sub(r"\s+", " ", _as_clean_string(value)).strip()
    if not raw:
        return None
    return raw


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
    semesters_ta_key: str | None
    discuss_salary_key: str | None
    asked_for_raise_key: str | None
    received_raise_key: str | None
    raise_request_details_key: str | None
    raise_received_details_key: str | None
    rent_contributors_key: str | None
    dependents_key: str | None
    funding_sources_key: str | None
    has_external_support_key: str | None
    external_support_amount_key: str | None
    pays_parking_permit_key: str | None
    comments_salary_raises_key: str | None
    comments_funding_key: str | None
    comments_general_key: str | None
    insurance_type_key: str | None
    oop_yearly_key: str | None
    insurance_sentiment_key: str | None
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
        semesters_ta_key=pick(
            "semesters-ta",
            "semesters ta",
            "ta semesters",
            "ta-ships",
            "taships",
            "teaching assistant semesters",
        ),
        discuss_salary_key=pick("discuss-salary-peers", "discuss salary with peers"),
        asked_for_raise_key=pick("asked-for-raise", "asked for raise"),
        received_raise_key=pick("received-raise", "received raise"),
        raise_request_details_key=pick("raise-request-details", "raise request details"),
        raise_received_details_key=pick("raise-received-details", "raise received details"),
        rent_contributors_key=pick("rent-contributors", "rent contributors", "roommates"),
        dependents_key=pick("has-dependents", "dependents"),
        funding_sources_key=pick("funding-sources", "funding sources"),
        has_external_support_key=pick("has-external-support", "external support", "side job"),
        external_support_amount_key=pick("external-support-amount", "external support amount"),
        pays_parking_permit_key=pick("pays-parking-permit", "pay parking permit", "parking permit"),
        comments_salary_raises_key=pick("comments-salary-raises", "salary raises comments"),
        comments_funding_key=pick("comments-funding", "funding comments"),
        comments_general_key=pick("comments-general", "general comments", "additional comments"),
        insurance_type_key=pick("health-insurance-type", "health insurance type", "insurance type"),
        oop_yearly_key=pick("yearly-healthcare-out-of-pocket", "healthcare out-of-pocket", "out of pocket"),
        insurance_sentiment_key=pick("healthcare-plan-sentiment", "healthcare plan sentiment", "insurance sentiment"),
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
        semesters_ta = parse_semesters_ta(row.get(keys.semesters_ta_key, "") if keys.semesters_ta_key else "")

        rent_contributors_raw, roommates = parse_roommates(
            row.get(keys.rent_contributors_key, "") if keys.rent_contributors_key else ""
        )
        dependents_count = parse_dependents_count(row.get(keys.dependents_key, "") if keys.dependents_key else "")
        funding_sources = [
            normalize_funding_source_label(s)
            for s in split_multi_select(row.get(keys.funding_sources_key, "") if keys.funding_sources_key else "")
        ]
        has_external_support = parse_yes_no(
            row.get(keys.has_external_support_key, "") if keys.has_external_support_key else ""
        )
        external_support_monthly = _parse_money_value(
            row.get(keys.external_support_amount_key, "") if keys.external_support_amount_key else "",
            min_value=0,
            max_value=10_000,
            allow_range=True,
        )
        pays_parking_permit = parse_yes_no(
            row.get(keys.pays_parking_permit_key, "") if keys.pays_parking_permit_key else ""
        )

        discuss_salary_with_peers = parse_yes_no(
            row.get(keys.discuss_salary_key, "") if keys.discuss_salary_key else ""
        )
        asked_for_raise = parse_yes_no(row.get(keys.asked_for_raise_key, "") if keys.asked_for_raise_key else "")
        received_raise = parse_yes_no(row.get(keys.received_raise_key, "") if keys.received_raise_key else "")

        insurance_types = [
            normalize_insurance_type_label(s)
            for s in split_multi_select(row.get(keys.insurance_type_key, "") if keys.insurance_type_key else "")
        ]
        healthcare_oop_yearly = parse_money_with_k_and_period(
            row.get(keys.oop_yearly_key, "") if keys.oop_yearly_key else "",
            min_value=0,
            max_value=50_000,
        )
        healthcare_plan_sentiment = parse_likert_int(
            row.get(keys.insurance_sentiment_key, "") if keys.insurance_sentiment_key else "",
            min_value=1,
            max_value=5,
        )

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

        receipts_raises = [
            normalize_receipt(row.get(keys.raise_request_details_key)) if keys.raise_request_details_key else None,
            normalize_receipt(row.get(keys.raise_received_details_key)) if keys.raise_received_details_key else None,
            normalize_receipt(row.get(keys.comments_salary_raises_key)) if keys.comments_salary_raises_key else None,
        ]
        receipts_raises = [s for s in receipts_raises if isinstance(s, str) and s]

        receipts_funding = [
            normalize_receipt(row.get(keys.comments_funding_key)) if keys.comments_funding_key else None
        ]
        receipts_funding = [s for s in receipts_funding if isinstance(s, str) and s]

        receipts_general = [
            normalize_receipt(row.get(keys.comments_general_key)) if keys.comments_general_key else None
        ]
        receipts_general = [s for s in receipts_general if isinstance(s, str) and s]

        comments: list[str] = []
        for k in keys.comment_keys:
            s = normalize_receipt(row.get(k))
            if s:
                comments.append(s)
        comments.extend(receipts_raises)
        comments.extend(receipts_funding)
        comments.extend(receipts_general)

        # De-dupe while preserving order.
        seen_comments: set[str] = set()
        comments = [c for c in comments if not (c in seen_comments or seen_comments.add(c))]

        cleaned.append(
            {
                "department": department,
                "residency": residency,
                "zip": zip_code,
                "stress": stress,
                "semesters_ta": semesters_ta,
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
                "rent_contributors_raw": rent_contributors_raw,
                "roommates": roommates,
                "dependents_count": dependents_count,
                "funding_sources": funding_sources,
                "has_external_support": has_external_support,
                "external_support_monthly": external_support_monthly,
                "pays_parking_permit": pays_parking_permit,
                "discuss_salary_with_peers": discuss_salary_with_peers,
                "asked_for_raise": asked_for_raise,
                "received_raise": received_raise,
                "insurance_types": insurance_types,
                "healthcare_oop_yearly": healthcare_oop_yearly,
                "healthcare_plan_sentiment": healthcare_plan_sentiment,
                "receipts_raises": receipts_raises,
                "receipts_funding": receipts_funding,
                "receipts_general": receipts_general,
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
            "semesters_ta",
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
            "rent_contributors_raw",
            "roommates",
            "dependents_count",
            "funding_sources",
            "has_external_support",
            "external_support_monthly",
            "pays_parking_permit",
            "discuss_salary_with_peers",
            "asked_for_raise",
            "received_raise",
            "insurance_types",
            "healthcare_oop_yearly",
            "healthcare_plan_sentiment",
            "receipts_raises",
            "receipts_funding",
            "receipts_general",
            "comments",
        ]
        with out_path.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            writer.writeheader()
            for row in cleaned_rows:
                row = dict(row)
                row["funding_sources"] = " | ".join(row.get("funding_sources", []))
                row["insurance_types"] = " | ".join(row.get("insurance_types", []))
                row["receipts_raises"] = " | ".join(row.get("receipts_raises", []))
                row["receipts_funding"] = " | ".join(row.get("receipts_funding", []))
                row["receipts_general"] = " | ".join(row.get("receipts_general", []))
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
