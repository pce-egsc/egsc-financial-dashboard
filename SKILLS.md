# Project Skills (Conceptual + Tooling)

This repo uses "skills" as a shorthand for repeatable workflows (both data/analysis and UI iteration).

## Data pipeline skills

### DataCleaner
Role: Ingest raw CSV data and standardize it for analysis.

Responsibilities:
- Currency normalization: parse values like "$28,000", "~700-800", and "1500 (approx)" into numbers.
- Department standardization: map variants (e.g., "School of Computing", "KSoC", "CS", "Comp Sci") to canonical labels.
- Outlier detection: flag or remove impossible values (e.g., yearly salary < 5000 or > 200000).
- Missing value handling: drop, impute, or flag NaN values.

Tools: pandas (read_csv, apply, str), re, numpy.

### StatMaster
Role: Perform quantitative analysis and correlation studies.

Responsibilities:
- Descriptive stats: mean, median, min, max, and standard deviation for salary, rent, and stress.
- Metric derivation: rent burden (monthly rent * 12 / yearly salary), discretionary income (monthly salary - monthly rent - est. utilities).
- Correlation analysis: rent burden vs. stress, TA vs. RA stress.

Tools: scipy.stats, pandas (groupby, pivot_table).

### Segmenter
Role: Compare student subgroups.

Responsibilities:
- Subgroup isolation by department (e.g., Kahlert School of Computing vs. College of Engineering).
- Demographic slicing: domestic vs. international, master's vs. PhD, dependents vs. single.
- Gap analysis across cohorts.

### ReportWriter
Role: Synthesize findings into narratives and recommendations.

Responsibilities:
- Narrative construction (e.g., rent burden vs. the 30% guideline).
- Visualization specs for dashboards and reports.
- Policy recommendations (increase stipend, subsidize fees).

## Workflow interaction
DataCleaner reads the survey CSV and outputs cleaned_data.json. Segmenter requests subgroup data from cleaned_data.json. StatMaster calculates rent burden for cohorts. ReportWriter generates ksoc_analysis_report.md using the provided stats.

## UI iteration skills

### VibeNavigator
Role: Speed up UI iteration with the Vibe Kanban Web Companion.

Responsibilities:
- Ensure `vibe-kanban-web-companion` stays wired into `src/main.tsx`.
- Ensure the dev build exposes component source locations for jump-to-code.
- Use the companion overlay to jump from rendered UI to component source.
