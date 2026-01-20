# Supabase Migration Guidelines

This app currently loads `public/financial_survey_raw_data.csv` in the browser and normalizes it in `src/utils/cleanData.ts`.
If you migrate to Supabase, keep that “cleaning + KPI derivation” logic as the single source of truth, and decide whether it runs:

- **Client-side** (fastest migration, but raw rows must be readable by the browser), or
- **Server-side** (preferred for privacy; the dashboard reads pre-cleaned rows or aggregates).

## Recommended migration path (lowest risk)

1. **Mirror today’s CSV** in Supabase as an internal/raw dataset.
2. **Expose only anonymized/aggregate data** to the dashboard (via a view or RPC), not the raw survey rows.
3. Once stable, optionally add:
   - Auth (staff-only access to raw rows / comments)
   - A submission form that writes directly to Supabase
   - Scheduled refresh jobs / pipelines

## Schema recommendations

### Avoid hyphens in SQL column names

The new CSV uses kebab-case headers (for example `yearly-salary-pretax`). In Postgres, `-` requires quoting everywhere.
Prefer one of these:

- Store the raw row in a `jsonb` column, or
- Convert headers to `snake_case` during import (`yearly_salary_pretax`)

### Option A (privacy-first): raw JSON + cleaned table/view

- `survey_responses_raw`
  - `id uuid primary key`
  - `ingested_at timestamptz not null default now()`
  - `source text not null` (for example `csv_2025_v2`)
  - `raw jsonb not null` (the original row as key/value pairs)

- `survey_responses_clean` (table or view)
  - `id uuid primary key references survey_responses_raw(id)`
  - `department text`
  - `residency text`
  - `zip text`
  - `stress int`
  - `rent_contributors_raw text`
  - `roommates text`
  - `dependents_count int`
  - `funding_sources text[]`
  - `has_external_support boolean`
  - `external_support_monthly numeric`
  - `pays_parking_permit boolean`
  - `discuss_salary_with_peers boolean`
  - `asked_for_raise boolean`
  - `received_raise boolean`
  - `insurance_types text[]`
  - `healthcare_oop_yearly numeric`
  - `healthcare_plan_sentiment int` (1–5)
  - `receipts_raises text[]`
  - `receipts_funding text[]`
  - `receipts_general text[]`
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
  - `comments text[]` (consider staff-only access)

Implementation detail:
- Keep parsing rules consistent with `src/utils/cleanData.ts` (currency normalization, ranges, missing markers, outlier bounds).
- Consider doing the cleaning in an Edge Function / server job and writing cleaned values once (instead of recomputing on every dashboard load).

## Row-level security (RLS) guidance

For a public dashboard, do not allow `select` on raw rows by default.

- **Public access**: allow `select` only on a sanitized view (no comments, no fine-grained ZIP if you consider it sensitive).
- **Staff access**: require auth and restrict raw/comments via RLS policies.

## Frontend integration approach

When you’re ready to switch the data source:

1. Add Supabase client:
   - Install: `npm i @supabase/supabase-js`
   - Env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
2. Create `src/utils/supabaseClient.ts` and a new loader (for example `loadSurveyFromSupabase()`).
3. Keep the output shape the same (`CleanRow[]`) so `src/components/Dashboard.tsx` does not change.
4. Consider a dual-path loader:
   - Supabase (preferred) → fallback to CSV for local/offline development.

## CSV ingestion into Supabase

For one-time backfills:

- Normalize headers to `snake_case` first (small script or spreadsheet rename), or ingest into `raw jsonb`.
- Keep the original CSV version label in `source` so you can compare runs across survey revisions.

## Implemented in this repo

- Schema: see `docs/supabase-database.md`
- Frontend env: `.env.example` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`)
- Backfill script env: `scripts/.env.example` (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`)
- Backfill script:
  - `scripts/upload_survey_to_supabase.py` (sanitizes CSV + upserts into `survey_responses_raw` and `survey_responses_clean`)
- Frontend loader:
  - `src/utils/loadSurvey.ts` now prefers Supabase (`survey_responses_dashboard`) when env vars are present, otherwise falls back to the public CSV.
