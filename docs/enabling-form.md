# Enabling Form Ingestion (Opt-in, Not Production by Default)

The `#/submit` page is designed to be **anonymous** and **safe by default**:

- The frontend **does not write to Supabase** (and never will unless you change code).
- Submissions are stored in the browser’s `localStorage` and automatically included in the dashboard’s dataset on that device.
- You can export a JSON file containing **Supabase-compatible** payloads for:
  - `public.survey_responses_raw`
  - `public.survey_responses_clean`

This keeps public deployments from ever writing into your production dataset accidentally.

## What the app stores locally

Each saved entry includes:

- `survey_responses_raw`: `{ id, source, csv_row_number, raw }` where `raw` uses the same CSV headers as `public/financial_survey_raw_data.csv`
- `survey_responses_clean`: cleaned + derived fields (KPIs + advocacy + healthcare) matching `docs/supabase-database.md`

Additional field (future use):

- `raw["expected-graduation-mm-yyyy"]`: required `MM-YYYY` string for future “expire after graduation” logic.
  - This is intentionally **raw-only** (it is not part of `survey_responses_clean` / `survey_responses_dashboard` today).

See `src/utils/localSubmissions.ts` for the exact shapes.

## Exporting

1. Go to `#/submit`
2. Fill the form and click **Save locally**
3. Click **Export JSON**

## Uploading exports to Supabase (manual, opt-in)

This repo includes a script that can upsert exported submissions into Supabase using the **service role key**.

1. Set up script env:
   - Create `scripts/.env` (or export env vars) with:
     - `SUPABASE_URL`
     - `SUPABASE_SERVICE_ROLE_KEY`
   - Prefer pointing these to a **non-production** Supabase project first.
2. Install deps:
   - `python3 -m venv .venv && source .venv/bin/activate`
   - `python3 -m pip install -r scripts/requirements.txt`
3. Dry run:
   - `python3 scripts/upload_form_submissions_to_supabase.py --json /path/to/pce-form-submissions.json --dry-run`
4. Write (requires explicit flag):
   - `python3 scripts/upload_form_submissions_to_supabase.py --json /path/to/pce-form-submissions.json --allow-write`

Notes:

- The script writes to whatever `SUPABASE_URL` you provide; double-check it before running `--allow-write`.
- The frontend remains read-only; ingestion happens offline via script so you control where the data lands.
