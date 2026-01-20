# Data Explainer — PCE Financial Dashboard

This document explains what each visualization shows, what the axes/encodings mean, how filters affect the view, and what inferences are appropriate.

## Global filters (apply to all “filtered” panels)

### Department (multi-select)
- **What it does:** Includes only respondents whose `department` matches one of the selected departments.
- **How to interpret:** When you select multiple departments, you’re looking at a combined slice; use “Group comparison” to compare categories explicitly.

### Residency (single select)
- **What it does:** Filters respondents by `residency` (`In-state`, `Out-of-state`, `International`, `Unknown`).
- **How to interpret:** Residency groups can have small sample sizes; treat differences as directional unless the group size is clearly non-trivial.

### Stress range (slider 1–10)
- **What it does:** Keeps only respondents with `stress` in the selected range.
- **Important:** When you narrow the range, any respondent with **missing stress** is excluded from the filtered view.
- **How to interpret:** This is a “conditioning” filter; it can change the distribution of rent/NDI by selecting a particular stress band.

## KPI definitions (used across multiple panels)

### Net Disposable Income (NDI)
- **Definition:** Monthly NDI = `(Salary / 12) − (Rent + Utilities + Expenses)`
- **Units:** USD per month.
- **Interpretation:** Negative NDI implies reported monthly outflows exceed the reported monthly salary equivalent.

### Rent burden
- **Definition:** Rent burden % = `(Rent × 12 / Salary) × 100`
- **Units:** Percent of annual salary.
- **Interpretation:** HUD “rent burdened” is often defined as >30%, and “severely burdened” as >50%.

## Visualizations (filtered slice)

### Zip-level map
- **What it shows:** ZIP-aggregated averages (from filtered respondents) plotted as circles over Salt Lake City area ZIP centroids.
- **Encodings:**
  - **Bubble size:** Selectable (Avg rent / Avg rent burden / Avg monthly NDI / Avg yearly out-of-pocket).
  - **Bubble color:** Selectable (Avg stress / Avg rent burden / Avg monthly NDI / Avg yearly out-of-pocket / Avg insurance sentiment).
- **Tooltip fields:** ZIP code, group `n`, avg rent, avg rent burden, avg NDI, avg stress.
- **Legend:** Overlay shows the min/max for the currently selected size and color metrics.
- **Interpretation:** This is a “where are respondents concentrated and what do their averages look like” view, not a cost-of-living map. ZIPs not in `src/utils/zipGeo.ts` are not plotted.
- **Appropriate inference:** Spatial clustering in this dataset indicates where respondents live (and who responded), not necessarily a geographic causal story.

### Filtered summaries (Avg Monthly NDI / Avg Rent Burden / Avg Stress)
- **What it shows:** Means of each metric across the filtered slice.
- **Interpretation:** These are sensitive to outliers and missingness; use the “Filtered data coverage” card to understand how many rows contributed.
- **Appropriate inference:** Useful for “typical” filtered conditions; avoid treating them as population estimates.

### Advocacy KPIs
- **What it shows:** Shareable threshold-based rates in the filtered slice:
  - % rent-burdened (>30%)
  - % severely rent-burdened (>50%)
  - % negative NDI (<$0)
  - % high stress (≥8)
- **What `n=` means:** Coverage count for the underlying metric (e.g., rent burden requires both rent + salary).
- **Appropriate inference:** These are “how many cross a policy-relevant line” metrics; they’re designed for advocacy summaries.

### Raise pipeline
- **What it shows:** Shareable rates based on raise-related survey fields:
  - % who discuss salary with peers
  - % who asked for a raise
  - % who received a raise
  - “Success rate among askers” = among rows where `asked-for-raise = Yes`, the % with `received-raise = Yes`
- **Important:** These are self-reported and do not encode timing (e.g., “asked” could be years ago).
- **Appropriate inference:** Good for “process bottleneck” storytelling (discussion → asks → outcomes), not for causal claims about why raises are/aren’t granted.

### Healthcare costs
- **What it shows:** Out-of-pocket (OOP) healthcare costs and insurance-plan sentiment for the filtered slice.
- **KPIs:**
  - **Median yearly OOP:** Median of `yearly-healthcare-out-of-pocket` (parsed as yearly; monthly/weekly values are annualized when detected).
  - **% OOP > $1000:** Share of respondents above a “high OOP” threshold.
  - **Avg sentiment (1–5):** Mean of `healthcare-plan-sentiment` (1 = worst, 5 = best).
- **Insurance sentiment distribution:**
  - **X-axis:** Sentiment score (1–5)
  - **Y-axis:** Count
  - **Interpretation:** Use as a “how many feel the plan is working” measure, separate from dollar costs.
- **Related scatters:** OOP and sentiment relationship views live in the “Relationships” panel so all scatterplots are in one place.

### Group comparison
- **What it shows:** Averages by category for a selected grouping field:
  - Group by: Roommates / Residency / Dependents / External support / Parking permit
  - Metric: Rent burden / NDI / Stress / Rent / Yearly OOP / Insurance sentiment
- **Axes:**
  - **X-axis:** Category label
  - **Y-axis:** Selected metric (units depend on metric)
- **Tooltip:** Category, metric value, group `n`, and metric coverage `n` for that category.
- **Appropriate inference:** Use this to compare categories explicitly (e.g., roommates vs no roommates). Treat any category with very small `n` as anecdotal.

### Multi-select breakdown (Funding / Insurance)
- **What it shows:** Averages by multi-select categories where a respondent can belong to multiple groups (e.g., multiple funding sources or multiple insurance types).
- **Controls:**
  - **Field:** Funding (from `funding-sources`) or Insurance (from `health-insurance-type`)
  - **Metric:** Count / Rent burden / NDI / Stress / Rent / Yearly OOP / Insurance sentiment
  - **Sort:** Value / n / Coverage / A–Z
  - **Top N:** Limits the number of categories displayed (helps if/when the dataset grows).
- **Axes:**
  - **X-axis:** Category label
  - **Y-axis:** Selected metric
- **Important:** Groups overlap, so bar counts do not sum to the dataset size; interpret each bar independently.
- **Tooltip:** Shows `group rows n` (respondents in the group) and `metric coverage n` (respondents contributing a numeric value to the selected metric).

### Roommates story
- **What it shows:** A fixed-order view of `rent-contributors` categories (e.g., No roommates vs 1 roommate) with a selectable metric.
- **Metric selector:** Rent burden / Rent / NDI.
- **Header delta:** Shows the difference between “No roommates” and “1 roommate” for the selected metric when both are present.
- **Appropriate inference:** This is intended for a clear, advocacy-ready “living alone vs roommates” story; still treat small `n` as directional.

### Distribution histogram (Rent burden / Stress / NDI)
- **What it shows:** Counts of respondents in bins for the selected metric.
- **Axes:**
  - **X-axis:** Bin label (e.g., rent burden 0–10%, 10–20%, …)
  - **Y-axis:** Count of respondents
- **Color meaning:**
  - **Rent burden:** green (<30%), amber (30–50%), red (≥50%)
  - **Stress:** green (1–5), amber (6–7), red (8–10)
  - **NDI:** red (≤$0), primary (near break-even), green (≥$500)
- **Appropriate inference:** This is the best view for “how common is X” claims; combine with filters to highlight subgroup distributions.

### Relationships (scatter)
- **What it shows:** A relationship selector that switches between multiple scatterplots (one dot per respondent with both metrics present).
- **Controls:**
  - **Relationship:** Chooses the axes.
  - **Color:** None vs Department coloring.
  - **Top-N departments:** When coloring by department, limits how many department series appear in the legend; remaining departments are grouped as “Other”.
- **Views + axes:**
  - **Rent burden vs stress:** x = rent burden (%), y = stress (1–10).
  - **NDI vs stress:** x = monthly NDI (USD/month), y = stress (1–10).
  - **OOP vs stress:** x = yearly out-of-pocket (USD/year), y = stress (1–10).
  - **OOP vs sentiment:** x = yearly out-of-pocket (USD/year), y = insurance sentiment (1–5).
  - **Sentiment vs stress:** x = insurance sentiment (1–5), y = stress (1–10).
- **Pearson r:** Displayed in the panel description; summarizes linear association for the currently selected view.
- **Appropriate inference:** Use as “these variables co-occur” evidence; do not interpret correlation as causation.

### Department comparison
- **What it shows:** A bar chart of department-level means for a selected metric (rent burden / NDI / stress / rent / yearly OOP / insurance sentiment).
- **Controls:** Metric, Sort (value/n/coverage/A–Z), and Top-N (to keep labels readable).
- **Interpretation:** Departments with `n<2` are hidden; use this as a directional comparison, not a definitive ranking.

### Avg expenses breakdown (bar chart)
- **What it shows:** Average monthly amounts per category across the filtered slice (rent, utilities, groceries, transport, education, health, debt, discretionary).
- **Axes:**
  - **X-axis:** Expense category
  - **Y-axis:** Average USD/month
- **Important:** Expense values come from messy text parsing and may have partial coverage; treat this as an approximate composition chart.
- **Tooltip coverage:** Hover shows `coverage n` and `coverage %` for each category’s parsed values.
- **Appropriate inference:** Useful for “where does the money go” framing; avoid over-interpreting small category deltas.

### Expense coverage
- **What it shows:** Count of filtered respondents with a parseable value for each expense category (hover tooltip shows count + percent).
- **Interpretation:** Use to sanity-check whether a category’s average is based on broad coverage or a smaller subset.

### Parking vs transportation
- **What it shows:** Average monthly transportation costs split by whether a respondent reports paying a parking permit.
- **Interpretation:** Use for commuting/fee advocacy; sample sizes and self-report ambiguity still apply.

### Filtered data coverage
- **What it shows:** How many filtered rows have parseable values for key fields (salary, rent, rent+salary, stress).
- **Appropriate inference:** Always reference this before drawing strong conclusions from KPI cards or charts.

## Visualizations (global section)

### Global KPIs and coverage
- **What it shows:** Same metric definitions as above but computed over the full dataset (ignores filters).
- **Appropriate inference:** Useful baseline for comparing a filtered slice against the overall responses.

### Receipts (filtered/global)
- **What it shows:** Anonymous text excerpts from survey comment fields.
- **Category selector:** All / Raises / Funding / General (applies to both filtered and global receipts cards).
- **Metadata chips:** Each quote can include light context (department, residency, roommates).
- **Appropriate inference:** Use to add qualitative context and representative anecdotes; do not treat receipts as statistically representative.

## Notes on data quality and missingness
- Many fields are human-entered text; parsing rules in `src/utils/cleanData.ts` may drop implausible values.
- Any chart’s effective sample size is the number of rows with parseable values for its metric (shown explicitly in coverage panels/tooltips where possible).
