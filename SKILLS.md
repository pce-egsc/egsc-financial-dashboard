# Project Skills (Conceptual + Tooling)

This repo uses “skills” as a shorthand for repeatable workflows (both data/analysis and UI iteration).

## Data pipeline skills

- **DataCleaner**: Normalize messy inputs (currency/ranges/approx strings), standardize departments, and flag outliers.
- **StatMaster**: Compute descriptive stats, derived metrics (rent burden, discretionary income), and correlations.
- **Segmenter**: Slice cohorts (department, residency, program, dependents) and quantify gaps.
- **ReportWriter**: Turn stats into executive narrative + visualization specs + policy asks.

## UI iteration skills

- **VibeNavigator**: Use the Vibe Kanban Web Companion to jump from UI elements to their source while the app is running (see `src/main.tsx` and `vite.config.ts`).
