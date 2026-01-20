# New Data Integration — Dataset Study Notes (public/financial_survey_raw_data.csv)

This doc summarizes what’s in the CSV, how it varies across key filters (department, residency, stress range), what we are **not** yet surfacing in the app, and concrete ideas for new “advocacy-ready” visuals that fit the current stack (React + Vite, Tailwind, shadcn/ui, Recharts, React-Leaflet).

All counts/means below come from quick parsing of the raw CSV (52 rows). Treat numeric aggregates as **approximate** until verified against `src/utils/cleanData.ts` (the dashboard’s source of truth parsing rules).

## Summary of headers (grouped)

### Metadata
- `timestamp`: Response timestamp (spans 2025-11-03 → 2026-01-13 in current file).

### Identity / affiliation
- `residency-status`: Residency category (International / Utah resident / Non-resident US).
- `student-department`: Student’s department/program.
- `diff-dept-advisor`: Whether advisor is in a different department.
- `advisor-department`: Free-text advisor department (rarely filled; high variance).

### Location
- `zip-code`: Respondent ZIP code (mostly SLC-area, some outliers).

### Stress
- `financial-stress-score`: Self-reported stress on a 1–10 scale.

### Salary transparency + raises (advocacy leverage)
- `discuss-salary-peers`: Whether/ how often they discuss salary with peers.
- `asked-for-raise`: Whether they asked for a raise.
- `raise-request-details`: Free-text narrative about asking for a raise.
- `received-raise`: Whether they received a raise.
- `raise-received-details`: Free-text narrative about raises received.
- `comments-salary-raises`: Additional free-text (often empty).

### Compensation + funding structure
- `yearly-salary-pretax`: Salary amount (messy formats: `$`, commas, `k`, “biweekly”, “per month”, etc.).
- `funding-sources`: Funding type(s) (multi-select in a single cell; `;` separated).
- `semesters-ta`: How many semesters TA’ed (includes special string for 0).
- `has-external-support`: Whether they have external support/side job.
- `external-support-amount`: External support amount (bucket/range strings like `$200-$500`, `More than $1000`).
- `comments-funding`: Free-text funding commentary (mostly empty).

### Housing
- `pays-rent-mortgage`: Whether they pay rent/mortgage.
- `rent-contributors`: Household/roommate setup (single, roommates, live with spouse/parents, etc.).
- `monthly-rent-cost`: Monthly rent cost (messy formats + occasional narrative responses).
- `monthly-utilities-cost`: Monthly utilities (includes `0`, `$100`, `Included with rent`, narrative, etc.).

### Household constraints
- `has-dependents`: Dependents count bucket (No / Yes-1 / Yes-2 / Yes-3+).

### Monthly spending (non-housing + breakdown)
- `total-monthly-expenses-non-housing`: Bucket/range strings, sometimes multi-selected with `;`.
- `monthly-food-cost`: Food (sometimes contains paragraphs with multiple categories).
- `pays-parking-permit`: Whether they pay campus parking.
- `monthly-transport-cost`: Transportation.
- `monthly-education-cost`: Education (includes `per semester` responses).
- `monthly-healthcare-cost`: Healthcare (sometimes `None`).
- `monthly-debt-payment`: Debt payments (includes ranges like `50-100`).
- `monthly-discretionary-cost`: Discretionary spending (sometimes “about 50-70”, “$200 ish”, ranges).

### Debt + healthcare (not currently surfaced)
- `accrued-debt-grad-school`: Debt type(s) (often multi-select `;`, sometimes narrative).
- `health-insurance-type`: Insurance coverage type(s) (multi-select `;`, inconsistent casing).
- `yearly-healthcare-out-of-pocket`: Yearly OOP costs (numeric + narrative like “Nothing yet…”).
- `healthcare-plan-sentiment`: Likert-like 1–5 sentiment score.

### General free-text (advocacy “receipts”)
- `comments-general`: Additional comments (often empty).

## Useful insights from the data (examples to highlight)

### Coverage + urgency stats (excellent top-of-dashboard KPIs)
- Rent burden: ~65% of respondents with parseable rent+salary exceed **30%** (HUD rent-burden threshold); ~16% exceed **50%** (severely burdened).
- Net disposable income (NDI): ~18% of respondents with parseable NDI have **negative** NDI.
- Stress: average stress ~6.8/10; ~43% report stress **≥ 8**.

### Variation across existing filters (Department / Residency)
- Residency split (counts): International (24), In-state (21), Out-of-state (7).
- Out-of-state respondents show the **highest average rent** and **highest rent burden**, and the **lowest average NDI** (small n, but directionally strong).
- Department-level differences show meaningful spread in stress and rent burden (n is small per department; better represented as “small multiples” or with uncertainty bands).

### “Roommates vs living alone” is a strong story
- “Renter - No roommates” has markedly higher average rent and rent burden than “Renter - 1 other roommates”.
- This is a highly intuitive advocacy narrative: “Living alone on a grad stipend is structurally unaffordable.”

### Raises + salary transparency are underused advocacy gold
- Only ~21% report asking for a raise (11/52); among those who asked, ~45% report receiving one (5/11).
- This can become a “path to raise” funnel: discuss pay → ask → receive (with qualitative receipts from the details columns).

### Funding model differences are visible
- Funding sources are dominated by `RA` (most respondents), but `Fellowship` respondents show higher average salary and lower rent burden (small n).
- `semesters-ta` skews heavily toward “never TA” (30/52), which can be used to contextualize “most people are already RA-dependent”.

### External support is common and likely compensatory
- `has-external-support`: ~21 “Yes” vs 30 “No” (+ one “part time job” string).
- `external-support-amount` buckets cluster around `$200-$500`, `$500-$1000`, and `More than $1000` (suggests many need supplemental income).

### Dependents amplify risk
- Respondents with dependents (especially “Yes - 1” / “Yes - 2”) show notably lower NDI in quick parsing.

### Healthcare sentiment + out-of-pocket tells a clear story
- Insurance type is overwhelmingly “Covered by graduate student insurance (through your department)” (multi-select allows combos).
- Yearly out-of-pocket median is ~`$400` (parseable subset), with a long tail (up to several thousand).
- Higher sentiment (5) aligns with lower out-of-pocket and lower stress; low sentiment (1–2) aligns with higher out-of-pocket (small n but compelling).

### Geography is usable but has gaps
- ZIPs cluster in a handful of SLC-area codes (e.g., 84108, 84102, 84103…).
- There are a few out-of-area ZIPs (map currently drops ZIPs not in `src/utils/zipGeo.ts`).

## Suggestions for visual representation (Recharts + Leaflet-friendly)

### Add “Advocacy KPIs” row (small, scannable)
- `% Rent-burdened (>30%)` and `% Severely burdened (>50%)` (badge + threshold explanation).
- `% Negative NDI` (badge with “can’t break even” framing).
- “Raise pipeline”: `% discuss salary`, `% asked`, `% received`, plus “success rate among askers”.

### Distribution visuals (simple, high signal)
- Stress histogram (BarChart with bins 1–10).
- Rent burden histogram (bin by 10% increments; highlight >30 and >50 regions).
- NDI histogram (bin around negative/near-zero/positive, or a diverging bar).

### Group comparisons (filters + storytelling)
- Grouped/stacked bars: average rent, rent burden, and NDI by:
  - `residency-status`
  - `rent-contributors` (roommates)
  - `has-dependents`
  - funding source (split `funding-sources` by `;`)
- Dot plot or “lollipop” chart for department comparisons (mean + n label).

### New scatter plots (relationships beyond rent burden vs stress)
- `NDI vs Stress` (often more intuitive than rent burden for “can’t make ends meet”).
- `Yearly OOP vs Stress` and/or `OOP vs Sentiment`.
- `Transportation cost vs Parking permit` (two distributions or grouped bars).

### Map enhancements (keep the same SLC-centric approach)
- Toggle what bubbles represent:
  - size = avg rent vs avg out-of-pocket vs avg rent burden
  - color = avg stress vs avg NDI
- Add a small “ZIP coverage” panel: “X/Z ZIPs mapped” (to make missing zips explicit).

### Receipts upgrades (more targeted quotes)
- Split receipts into tabs/carousels by theme:
  - Raises (`raise-request-details`, `raise-received-details`, `comments-salary-raises`)
  - Funding (`comments-funding`)
  - General (`comments-general`)
- Add small metadata chips (department, residency, roommate status) for each quote (optional, but powerful).

## Implementation hints (fit the current codebase + framework)

### Where to plug in new fields
- Dashboard ingestion uses Supabase via `src/utils/loadSurvey.ts` (maps `survey_responses_dashboard` rows to `CleanRow`).
- Extend parsing + typed output in `src/utils/cleanData.ts`:
  - Add new properties to `CleanRow` (booleans/enums/arrays + new numeric fields like `oopYearly`, `insuranceSentiment`, etc.).
  - Add key resolution in `resolveColumnKeys()` for the new headers.
  - Add parsing helpers:
    - Yes/No → boolean
    - `;`-separated multi-select → `string[]`
    - bucket/range strings like `$200-$500`, `More than $1000` → numeric estimate (avg or lower-bound)
  - Consider adding per-field “coverage” counts (mirrors the existing `computeCoverage()` pattern in `Dashboard.tsx`).

### How to represent new visuals quickly
- Put new aggregate helpers in `src/utils/stats.ts`:
  - group-by helpers for categorical breakdowns (counts + means)
  - histogram/binning utilities for rent burden / NDI / stress
- Build UI in `src/components/Dashboard.tsx` with existing patterns:
  - shadcn `Card` for each new panel
  - Recharts `BarChart` (grouped/stacked) and `ScatterChart` for comparisons
  - Leaflet map can take a “metric selector” via a shadcn `Select`

### Practical data-cleaning notes (based on observed raw values)
- Several “numeric” fields include paragraphs with multiple categories (especially `monthly-food-cost`) → prefer labeled extraction when present, else plausibility-bounded first number.
- Many fields are bucketed strings (non-housing total, external support amount) → implement a consistent “bucket → representative value” mapping.
- Multi-select fields are `;`-separated but can include inconsistent casing/spaces → normalize via trim + casefold + canonical labels.
