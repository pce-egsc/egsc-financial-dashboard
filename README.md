# PCE Financial Dashboard

A dark-mode financial advocacy dashboard for graduate students. It ingests an anonymous, messy, human-entered CSV and visualizes rent burden, net disposable income, and stress to support stipend advocacy.

## What’s inside

- **Filters**: Department (multi-select), Residency, Stress range
- **KPIs**: Avg Monthly Net Disposable Income (NDI), Avg Rent Burden (%), Avg Stress (1–10) + correlation hint
- **Charts**: Rent Burden vs Stress scatter plot, average monthly expenses bar chart
- **Map**: Salt Lake City zip-level bubble map (hardcoded zip centers; no external GeoJSON required)
- **Advocacy receipts**: Scrollable anonymous quotes from comments fields

## Run locally

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
npm run preview
```

## Data file

- Expected location: `public/financial_survey_raw_data.csv`
- This repo also keeps a copy at `financial_survey_raw_data.csv` for reference.

## Cleaning & KPIs

Cleaning happens client-side in `src/utils/cleanData.ts` and is designed to tolerate entries like:

- Salary: `"30k-ish"`, `"$1499 biweekly"` (handles `$`, commas, `k`, and biweekly→yearly)
- Rent: ranges like `"$600-700"` (uses average)
- Expenses: numeric-ish strings like `"More than $1000"` and messy notes (keyword heuristics when possible)
- Stress: coerces to an integer 1–10

KPIs:

- **NDI**: `(Yearly Salary / 12) - (Rent + Utilities + Sum of Monthly Expenses)`
- **Rent Burden**: `(Rent * 12) / Salary` (percent)
- **Stress correlation**: Pearson `r` between Rent Burden and Stress for rows where both parse

## Customizing the map

Zip → lat/lon mapping lives in `src/utils/zipGeo.ts`. Add more zip centroids there to cover more respondents.

## Notes

- This is self-reported survey data; some fields will be missing or inconsistent.
- The dashboard surfaces “coverage” counts so you can see how many responses contributed to each view.

