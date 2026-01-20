# Supabase Database — PCE Financial Dashboard

This project now supports loading survey data from Supabase (preferred) instead of the browser-fetching CSV.

## Environment variables

- Frontend (`.env.local`): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (see `.env.example`)
- Scripts (`scripts/.env`): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, optional `SURVEY_SOURCE` (see `scripts/.env.example`)

## Public API surface (what the dashboard queries)

The dashboard reads from the view:

- `public.survey_responses_dashboard`

Columns:

- `id uuid`
- `department text`
- `residency text` (`In-state` | `Out-of-state` | `International` | `Unknown`)
- `zip text`
- `stress smallint` (1–10)
- `semesters_ta numeric`
- `salary_yearly numeric`
- `rent_monthly numeric`
- `utilities_monthly numeric`
- `groceries_dining numeric`
- `transportation numeric`
- `education numeric`
- `healthcare numeric`
- `debt_payments numeric`
- `discretionary numeric`
- `expenses_monthly_total numeric`
- `monthly_outflow_total numeric`
- `ndi_monthly numeric`
- `rent_burden_pct numeric`
- `rent_contributors_raw text`
- `roommates text`
- `dependents_count smallint`
- `funding_sources text[]`
- `has_external_support boolean`
- `external_support_monthly numeric`
- `pays_parking_permit boolean`
- `discuss_salary_with_peers boolean`
- `asked_for_raise boolean`
- `received_raise boolean`
- `insurance_types text[]`
- `healthcare_oop_yearly numeric`
- `healthcare_plan_sentiment smallint` (1–5)
- `receipts_raises text[]`
- `receipts_funding text[]`
- `receipts_general text[]`
- `comments text[]`

Frontend mapping lives in `src/utils/loadSurvey.ts`.

## Ingestion / backfill tables

### `public.survey_responses_raw`

Purpose: keep a copy of the original CSV row (as `jsonb`) for debugging and future re-cleaning.

Columns:

- `id uuid primary key`
- `ingested_at timestamptz default now()`
- `source text` (ingestion batch label, e.g. `csv_2025_v2`)
- `csv_row_number int` (1-based CSV row number, excluding header)
- `raw jsonb` (original row as key/value strings)

Uniqueness:

- UNIQUE(`source`, `csv_row_number`)

### `public.survey_responses_clean`

Purpose: cleaned numeric fields + KPIs used by the dashboard.

Columns:

- `id uuid primary key references public.survey_responses_raw(id) on delete cascade`
- remaining columns match `survey_responses_dashboard` exactly

Cleaning rules:

- Intended to match `src/utils/cleanData.ts` (currency normalization, ranges, missing markers, bounds, KPI derivations).

## Security notes

- RLS is enabled on both tables.
- Client roles (`anon`, `authenticated`) are granted `SELECT` only on `public.survey_responses_dashboard`.
- `public.survey_responses_raw` is intentionally not exposed.

## Uploading the existing CSV

1. Install script deps:
   - `python3 -m venv .venv && source .venv/bin/activate`
   - `pip install -r scripts/requirements.txt`
   - Alternative (not recommended): `python3 -m pip install -r scripts/requirements.txt`
2. Create `scripts/.env` from `scripts/.env.example` and fill in keys.
3. (Optional) Produce a cleaned artifact for review:
   - `python3 scripts/upload_survey_to_supabase.py --dry-run --out-clean-csv data/financial_survey_clean.csv`
4. Upload:
   - `python3 scripts/upload_survey_to_supabase.py`

Implementation detail:

- The script uses deterministic UUIDs (`uuid5(source:row_number)`) so reruns are idempotent.
- The upload requires the `service_role` key; `anon`/`authenticated` are intentionally blocked from writing to the ingestion tables.
