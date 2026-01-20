# Future Work 1 — Consolidated Pending Tasks

This backlog is consolidated from the `docs/changelog/*` **To-do** sections and a quick comparison against the current app state (`src/components/Dashboard.tsx`, `src/components/SubmitPage.tsx`, `src/utils/loadSurvey.ts`).

## Sharing & advocacy outputs

- [ ] Add export/share affordances (PNG/PDF) for advocacy packets. (Sources: `docs/changelog/20260116-221448.md`, `docs/changelog/20260119-233412.md`, `docs/changelog/20260119-232715.md`)

## Theme & UI polish

- [ ] Add a dark/light toggle (currently hard-coded `class="dark"` in `index.html`). (Source: `docs/changelog/20260116-221448.md`)
- [ ] Add “reduced motion / prefers-reduced-motion” tweaks for tooltip/animation usage if needed. (Source: `docs/changelog/20260120-003329.md`)
- [ ] Add keyboard arrow-key navigation to segmented controls for accessibility polish. (Source: `docs/changelog/20260120-000050.md`)

## Filters & segmentation

- [ ] Extend dashboard filtering beyond department/residency/stress to include (at least) roommates, dependents, funding sources, and healthcare/insurance fields. (Source: `docs/changelog/20260116-210333.md`)

## Submission form (`#/submit`)

- [ ] Add an “NDI / rent burden preview” panel (computed from `src/utils/cleanData.ts`). (Source: `docs/changelog/20260119-234904.md`)
- [ ] Add a “manage local submissions” view (list/delete individual entries). (Source: `docs/changelog/20260119-234904.md`)

## Data quality, validation, interpretation

- [ ] Verify reported aggregate stats against `src/utils/cleanData.ts` outputs (source-of-truth parsing). (Source: `docs/changelog/20260116-210333.md`)
- [ ] Add clearer missingness messaging where it’s easy to misread averages (e.g., expense breakdown); consider “missing due to paragraph answers” hints when relevant. (Sources: `docs/changelog/20260119-224907.md`, `docs/changelog/20260119-225813.md`)
- [ ] Continue adding explicit “coverage n” / “coverage %” labeling to charts where missingness materially affects interpretation. (Source: `docs/changelog/20260119-212508.md`)

## Supabase & ingestion pipeline

- [ ] Create `scripts/.env` with `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` and run the upload end-to-end. (Source: `docs/changelog/20260119-225116.md`)
- [ ] Run/re-run the backfill script with a service role key and confirm row counts in Supabase. (Sources: `docs/changelog/20260119-224225.md`, `docs/changelog/20260119-225626.md`)
- [ ] Decide whether `comments` and/or fine-grained `zip` should be publicly queryable vs staff-only; adjust the view and RLS accordingly. (Sources: `docs/changelog/20260116-170530.md`, `docs/changelog/20260119-224225.md`)
- [ ] Add a Supabase migration for a first-class graduation field (and decide table placement). (Source: `docs/changelog/20260120-002910.md`)
- [ ] Generate and commit Supabase-generated TypeScript types (optional). (Source: `docs/changelog/20260119-224225.md`)

## Relationship/scatter ergonomics

- [ ] Consider adding a secondary “color by” option (e.g., residency) if department coloring becomes too dense. (Source: `docs/changelog/20260119-233412.md`)

## Vibe Kanban workflow

- [ ] Document the expected Vibe Kanban-side setup (iframe/embed settings) once confirmed. (Source: `docs/changelog/20260116-170722.md`)
- [ ] Confirm Vibe Kanban is receiving `open-in-editor` postMessages when running the dev server inside the Kanban-managed worktree. (Source: `docs/changelog/20260116-201858.md`)
- [ ] If Vibe Kanban still can’t detect the server, capture the expected dev URL and any Vibe Kanban console errors for follow-up. (Source: `docs/changelog/20260116-191747.md`)

## Documentation & project hygiene

- [ ] Reconcile missing env templates referenced in docs/changelogs (`.env.example`, `scripts/.env.example`) or update the docs to match current files. (Source: `docs/changelog/20260119-224225.md`)
- [ ] Update `README.md` to match the current dashboard panels (it currently under-describes what’s implemented). (Derived from doc↔app mismatch during this review.)
- [ ] Audit older changelog To-dos and explicitly mark which were completed by later work (to reduce “stale todo” confusion). (Derived from this review.)
- [ ] Clarify the follow-up request (“Can we add …”) and implement it. (Source: `docs/changelog/20260120-002109.md`)
- [ ] Decide whether any stash-related To-dos are still relevant. (Sources: `docs/changelog/20260116-204401.md`, `docs/changelog/20260116-204611.md`)
- [ ] Run through the dashboard in-browser to sanity-check tooltips/legends with real data. (Source: `docs/changelog/20260119-232715.md`)
