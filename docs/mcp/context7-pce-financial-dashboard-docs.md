# Context7 docs cache — PCE Financial Dashboard

This file is a lightweight cache of the Context7 snippets used while bootstrapping the dashboard.

## Recharts (`/recharts/recharts`)

- `ResponsiveContainer` wraps charts for responsive layout.
- `ScatterChart` + `Scatter` with `XAxis`, `YAxis`, `CartesianGrid`, `Tooltip`, and `Legend` is the standard composition.
- `BarChart` + `Bar` with `XAxis`, `YAxis`, `Tooltip`, `CartesianGrid` is a common baseline.

Reference snippets (Context7):

- Scatter chart composition and axes usage (includes `ScatterChart`, `Scatter`, `XAxis`, `YAxis`, `CartesianGrid`, `Tooltip`, `Legend`).
- Bar chart styling and `CartesianGrid` / `XAxis` / `YAxis` / `Tooltip` patterns.

## React-Leaflet (`/websites/react-leaflet_js`)

- `MapContainer` must have a non-zero height (`style={{ height: ... }}` or a CSS class).
- Leaflet CSS is required: `import "leaflet/dist/leaflet.css"`.
- Tooltips can be nested inside shapes like `Circle` / `CircleMarker`.

Reference snippets (Context7):

- Tooltips on shapes via `<CircleMarker> <Tooltip>…</Tooltip> </CircleMarker>`.
- Basic map composition with `MapContainer` + `TileLayer`.

## PapaParse (`/mholt/papaparse`)

- Browser parsing supports `Papa.parse(text, { header: true, skipEmptyLines: true })`.
- Parse results include `{ data, errors, meta }`; check `errors` for warnings/failures.

Reference snippets (Context7):

- Parsing CSV string to JSON with `header: true` and `skipEmptyLines: true`.
- Error handling by inspecting `results.errors`.

