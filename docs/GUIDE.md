# Agent Guide (PCE Financial Dashboard)

## Operating rules

- Check `docs/` before starting work.
- After any task, add a new file in `docs/changelog/` with the required headings and `[x]` / `[ ]` lists.
  - If Vibe Kanban reports “no dev server running”, confirm you started the dev server for the current task worktree.

## Project layout

- App entry: `src/App.tsx`
- Main UI: `src/components/Dashboard.tsx`
- Submission form: `src/components/SubmitPage.tsx` (hash route: `#/submit`)
- Filters: `src/components/MultiSelect.tsx`
- Quotes: `src/components/Receipts.tsx`
- Data ingest: `src/utils/loadSurvey.ts` (prefers Supabase when `VITE_SUPABASE_*` env vars exist; otherwise falls back to `public/financial_survey_raw_data.csv`)
- Local-only submissions: `src/utils/localSubmissions.ts` (export + merge into dashboard)
- Cleaning + KPIs: `src/utils/cleanData.ts`
- Stats helpers: `src/utils/stats.ts`
- Zip centroids: `src/utils/zipGeo.ts`
- shadcn/ui primitives: `src/components/ui/*`

## Cleaning expectations (CRITICAL)

The CSV has human-entered “messy” values. `src/utils/cleanData.ts` is the single source of truth for:

- **Salary parsing**: handles `$`, commas, `k`, ranges, and period qualifiers like `biweekly` → yearly.
- **Rent parsing**: handles ranges like `$600-700` (average) and extracts plausible monthly values.
- **Expenses parsing**: uses numeric extraction plus light keyword heuristics for “paragraph” answers.
- **Outliers**: salaries outside `$5,000–$200,000` become `null` and are excluded from KPI calculations.

If you change parsing rules, validate against `financial_survey_raw_data.csv` (the raw copy) and ensure the “Data coverage” block still looks sensible.

## Adding a new visualization

1. Derive the metric in `src/utils/cleanData.ts` (per-row) or `src/utils/stats.ts` (aggregate).
2. Add a new card to `src/components/Dashboard.tsx`.
3. Prefer shadcn/ui `Card`, `Select`, and `Slider` patterns for consistent “vibe-kanban” aesthetics.

## Recent additions (data visual overhaul)

- Zip map now supports selecting bubble **size** and **color** metrics from the map header controls.
- Filtered summaries now include “Advocacy KPIs” (threshold-based percentages) and a selectable **distribution histogram**.
- Filtered summaries now include “Raise pipeline” KPIs and a selectable “Group comparison” chart.
- Global receipts now support category switching (All / Raises / Funding / General).
- Added healthcare parsing and visuals (yearly out-of-pocket + insurance sentiment).
- Added multi-select breakdown (funding sources / insurance types) for advocacy-ready group comparisons.
- Added roommates-focused narrative view and improved group/small-n coverage labeling.
- Added department color legend for the rent-burden vs stress scatter.
- Added NDI/stress and sentiment/stress scatters, department comparison, expense coverage, and parking vs transport.
- Receipts now include optional metadata chips (department/residency/roommates).

## Vibe Kanban workflow

This repo includes the Vibe Kanban Web Companion for point-and-click navigation from the running app to source code:

- `src/main.tsx` renders `<VibeKanbanWebCompanion />` (dev-only behavior)
- `vite.config.ts` defines `process.env.NODE_ENV` so the companion can stay dev-only
- Use it: click the floating VK button to enter targeting mode (or hold `Alt`), then click an element to surface its component/source info in the Vibe Kanban parent frame.
- Dev server: `npm run dev` binds to `http://localhost:5173` (fixed) and `0.0.0.0` for embed/reachability.

## Map approach

No external GeoJSON is used. Instead, `src/utils/zipGeo.ts` contains a curated list of zip centroids and the map renders `CircleMarker` bubbles.

## Docs cache

Context7 documentation snapshots are stored at `docs/mcp/context7-pce-financial-dashboard-docs.md`.
