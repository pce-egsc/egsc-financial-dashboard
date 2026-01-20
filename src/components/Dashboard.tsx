import * as React from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { MapContainer, TileLayer, CircleMarker, Tooltip as LeafletTooltip } from "react-leaflet"
import { AlertTriangle, BadgeDollarSign, Brain, ChevronLeft, ChevronRight, Home, Loader2, MapPin, Percent } from "lucide-react"

import type { CleanRow, Residency } from "@/utils/cleanData"
import { loadSurvey } from "@/utils/loadSurvey"
import { hasSupabaseEnv } from "@/utils/supabaseClient"
import { mean, pearsonCorrelation, groupByZip } from "@/utils/stats"
import { zipToLatLon } from "@/utils/zipGeo"

import { MultiSelect } from "@/components/MultiSelect"
import { Receipts } from "@/components/Receipts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"

function formatCurrency(n: number, opts?: { compact?: boolean }) {
  const compact = opts?.compact ?? false
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
    notation: compact ? "compact" : "standard"
  }).format(n)
}

function formatPct(n: number) {
  return `${n.toFixed(1)}%`
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

type ResidencyFilter = Residency | "All"

function computeCoverage(list: CleanRow[]) {
  const withSalary = list.filter((r) => r.salaryYearly != null).length
  const withRent = list.filter((r) => r.rentMonthly != null).length
  const withBoth = list.filter((r) => r.salaryYearly != null && r.rentMonthly != null).length
  const withStress = list.filter((r) => r.stress != null).length
  return { total: list.length, withSalary, withRent, withBoth, withStress }
}

type ScatterDatum = { rentBurdenPct?: number; stress?: number }
type ScatterTooltipProps = {
  active?: boolean
  payload?: Array<{ payload?: ScatterDatum } | undefined>
}

function ScatterTooltip({ active, payload }: ScatterTooltipProps) {
  if (!active || !payload?.length) return null
  const point = payload?.[0]?.payload
  if (!point) return null

  return (
    <div className="rounded-xl border border-border/60 bg-card/95 p-3 text-sm text-card-foreground shadow-md backdrop-blur">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Rent burden</div>
          <div className="font-medium">{typeof point.rentBurdenPct === "number" ? formatPct(point.rentBurdenPct) : "—"}</div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Stress</div>
          <div className="font-medium">{typeof point.stress === "number" ? point.stress : "—"}</div>
        </div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [rows, setRows] = React.useState<CleanRow[] | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [dataSource, setDataSource] = React.useState<"supabase" | "csv" | null>(null)

  const [filtersOpen, setFiltersOpen] = React.useState(true)
  const [departmentFilter, setDepartmentFilter] = React.useState<string[]>([])
  const [residencyFilter, setResidencyFilter] = React.useState<ResidencyFilter>("All")
  const [stressRange, setStressRange] = React.useState<[number, number]>([1, 10])

  React.useEffect(() => {
    let cancelled = false
    loadSurvey()
      .then(({ source, rows }) => {
        if (cancelled) return
        setRows(rows)
        setDataSource(source)
      })
      .catch((e) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      cancelled = true
    }
  }, [])

  const departments = React.useMemo(() => {
    if (!rows) return []
    const set = new Set(rows.map((r) => r.department).filter(Boolean))
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [rows])

  const isFullStressRange = stressRange[0] === 1 && stressRange[1] === 10

  const filtered = React.useMemo(() => {
    if (!rows) return []
    return rows.filter((r) => {
      if (departmentFilter.length && !departmentFilter.includes(r.department)) return false
      if (residencyFilter !== "All" && r.residency !== residencyFilter) return false
      if (!isFullStressRange) {
        if (r.stress == null) return false
        if (r.stress < stressRange[0] || r.stress > stressRange[1]) return false
      }
      return true
    })
  }, [rows, departmentFilter, residencyFilter, stressRange, isFullStressRange])

  const avgNdi = React.useMemo(() => mean(filtered.map((r) => r.ndiMonthly)), [filtered])
  const avgRentBurden = React.useMemo(() => mean(filtered.map((r) => r.rentBurdenPct)), [filtered])
  const avgStress = React.useMemo(() => mean(filtered.map((r) => r.stress)), [filtered])
  const corr = React.useMemo(
    () => pearsonCorrelation(filtered.map((r) => r.rentBurdenPct), filtered.map((r) => r.stress)),
    [filtered]
  )

  const globalAvgNdi = React.useMemo(() => mean((rows ?? []).map((r) => r.ndiMonthly)), [rows])
  const globalAvgRentBurden = React.useMemo(() => mean((rows ?? []).map((r) => r.rentBurdenPct)), [rows])
  const globalAvgStress = React.useMemo(() => mean((rows ?? []).map((r) => r.stress)), [rows])

  const expenseAverages = React.useMemo(() => {
    const avg = {
      rent: mean(filtered.map((r) => r.rentMonthly)),
      utilities: mean(filtered.map((r) => r.utilitiesMonthly)),
      groceries: mean(filtered.map((r) => r.expensesMonthly.groceriesDining)),
      transportation: mean(filtered.map((r) => r.expensesMonthly.transportation)),
      education: mean(filtered.map((r) => r.expensesMonthly.education)),
      healthcare: mean(filtered.map((r) => r.expensesMonthly.healthcare)),
      debt: mean(filtered.map((r) => r.expensesMonthly.debtPayments)),
      discretionary: mean(filtered.map((r) => r.expensesMonthly.discretionary))
    }
    return [
      { name: "Rent", value: avg.rent ?? 0 },
      { name: "Utilities", value: avg.utilities ?? 0 },
      { name: "Groceries", value: avg.groceries ?? 0 },
      { name: "Transport", value: avg.transportation ?? 0 },
      { name: "Education", value: avg.education ?? 0 },
      { name: "Health", value: avg.healthcare ?? 0 },
      { name: "Debt", value: avg.debt ?? 0 },
      { name: "Discretionary", value: avg.discretionary ?? 0 }
    ]
  }, [filtered])

  const scatterData = React.useMemo(
    () =>
      filtered
        .filter((r) => r.rentBurdenPct != null && r.stress != null)
        .map((r) => ({
          id: r.id,
          rentBurdenPct: r.rentBurdenPct!,
          stress: r.stress!,
          department: r.department
        })),
    [filtered]
  )

  const rentBurdenAxisMax = React.useMemo(() => {
    const max = scatterData.reduce((acc, d) => Math.max(acc, d.rentBurdenPct), 0)
    if (!Number.isFinite(max) || max <= 0) return 50
    return Math.max(50, Math.ceil(max / 10) * 10)
  }, [scatterData])

  const zipAgg = React.useMemo(() => groupByZip(filtered), [filtered])
  const mapPoints = React.useMemo(() => {
    return zipAgg
      .map((z) => {
        const loc = zipToLatLon(z.zip)
        if (!loc) return null
        return {
          ...z,
          ...loc
        }
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
  }, [zipAgg])

  const quotes = React.useMemo(() => filtered.flatMap((r) => r.comments), [filtered])
  const globalQuotes = React.useMemo(() => (rows ?? []).flatMap((r) => r.comments), [rows])

  const ndiTone =
    avgNdi == null ? "text-muted-foreground" : avgNdi < 0 ? "text-red-400" : avgNdi > 500 ? "text-emerald-400" : "text-foreground"
  const rentTone =
    avgRentBurden == null
      ? "text-muted-foreground"
      : avgRentBurden > 30
        ? "text-red-400"
        : "text-foreground"

  const stressTone = avgStress == null ? "text-muted-foreground" : avgStress >= 8 ? "text-red-400" : "text-foreground"

  const globalToneNdi =
    globalAvgNdi == null
      ? "text-muted-foreground"
      : globalAvgNdi < 0
        ? "text-red-400"
        : globalAvgNdi > 500
          ? "text-emerald-400"
          : "text-foreground"
  const globalToneRent =
    globalAvgRentBurden == null ? "text-muted-foreground" : globalAvgRentBurden > 30 ? "text-red-400" : "text-foreground"
  const globalToneStress =
    globalAvgStress == null ? "text-muted-foreground" : globalAvgStress >= 8 ? "text-red-400" : "text-foreground"

  const coverageFiltered = React.useMemo(() => computeCoverage(filtered), [filtered])
  const coverageGlobal = React.useMemo(() => computeCoverage(rows ?? []), [rows])

  return (
    <div className="min-h-screen w-full">
      <header className="w-full border-b border-border/60 bg-background">
        <div className="flex flex-col gap-2 px-5 py-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="text-2xl font-semibold tracking-tight">PCE Financial Dashboard</div>
              <div className="text-sm text-muted-foreground">
                Rent burden, net disposable income, and stress — built to advocate for better graduate stipends.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge className="bg-muted/30">
                <MapPin className="mr-1 h-3.5 w-3.5 opacity-70" />
                Salt Lake City area
              </Badge>
              <Badge className="bg-muted/30">
                <AlertTriangle className="mr-1 h-3.5 w-3.5 opacity-70" />
                Anonymous, self-reported
              </Badge>
            </div>
          </div>
        </div>
      </header>

      <div className="w-full space-y-6 px-5 py-6">

      {!rows && !error && (
        <Card>
          <CardContent className="flex items-center gap-3 py-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />{" "}
            {hasSupabaseEnv() ? (
              <>
                Loading from <code>Supabase</code>…
              </>
            ) : (
              <>
                Loading CSV from <code>/public</code>…
              </>
            )}
          </CardContent>
        </Card>
      )}

      {error && (
        <Card className="border-destructive/40">
          <CardContent className="py-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-destructive" />
              <div>
                <div className="font-medium">Failed to load survey data</div>
                <div className="mt-1 text-sm text-muted-foreground">{error}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {!!rows && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-muted/30">
              Data source: <span className="ml-1 font-mono text-[11px]">{dataSource ?? (hasSupabaseEnv() ? "supabase" : "csv")}</span>
            </Badge>
          </div>
          <section
            className={cn(
              "grid w-full grid-cols-1 items-stretch gap-4",
              filtersOpen ? "lg:grid-cols-[320px_1fr_460px]" : "lg:grid-cols-[64px_1fr_460px]"
            )}
          >
            <aside className="order-2 lg:order-1 lg:sticky lg:top-5 lg:h-[calc(100vh-2.5rem)] lg:overflow-auto">
              <Card className="animate-in fade-in-0">
                <CardHeader className={cn("flex-row items-start justify-between space-y-0", !filtersOpen && "p-3")}>
                  {filtersOpen ? (
                    <div className="space-y-1">
                      <CardTitle>Filters</CardTitle>
                      <CardDescription>
                        Adjust the left controls to update the map + the filtered summaries on the right.
                      </CardDescription>
                    </div>
                  ) : (
                    <div className="h-6" />
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setFiltersOpen((v) => !v)}
                    aria-label={filtersOpen ? "Collapse filters" : "Expand filters"}
                    title={filtersOpen ? "Collapse filters" : "Expand filters"}
                  >
                    {filtersOpen ? <ChevronLeft /> : <ChevronRight />}
                  </Button>
                </CardHeader>

                {filtersOpen && (
                  <CardContent className="grid grid-cols-1 gap-4">
                    <MultiSelect
                      label="Department"
                      options={departments}
                      value={departmentFilter}
                      onChange={setDepartmentFilter}
                    />

                    <div className="flex w-full flex-col gap-2">
                      <div className="text-xs font-medium text-muted-foreground">Residency</div>
                      <Select value={residencyFilter} onValueChange={(v) => setResidencyFilter(v as ResidencyFilter)}>
                        <SelectTrigger>
                          <SelectValue placeholder="All" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="All">All</SelectItem>
                          <SelectItem value="In-state">In-state</SelectItem>
                          <SelectItem value="Out-of-state">Out-of-state</SelectItem>
                          <SelectItem value="International">International</SelectItem>
                          <SelectItem value="Unknown">Unknown</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex w-full flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-medium text-muted-foreground">Stress range</div>
                        <div className="text-xs text-muted-foreground">
                          {stressRange[0]}–{stressRange[1]}
                        </div>
                      </div>
                      <Slider
                        value={stressRange}
                        min={1}
                        max={10}
                        step={1}
                        onValueChange={(v) => setStressRange([v[0] ?? 1, v[1] ?? 10])}
                      />
                      <div className="text-xs text-muted-foreground">
                        Filters by self-reported financial stress (1=low, 10=high). When narrowed, responses with
                        missing stress are excluded.
                      </div>
                    </div>
                  </CardContent>
                )}
              </Card>
            </aside>

            <main className="order-1 space-y-4 lg:order-2">
              <Card className="h-full flex flex-col animate-in fade-in-0">
                <CardHeader className="flex-row items-start justify-between space-y-0">
                  <div className="space-y-1">
                    <CardTitle>Zip-level map</CardTitle>
                    <CardDescription>
                      Filtered view. Bubble size = avg rent; bubble color = avg stress. (Uses hardcoded ZIP centers.)
                    </CardDescription>
                  </div>
                  <Badge className="bg-muted/30">{filtered.length} responses</Badge>
                </CardHeader>
                <CardContent className="flex-1 pt-0">
                  <div className="h-full min-h-[440px] overflow-hidden rounded-xl border border-border/60">
                    <MapContainer center={[40.7608, -111.891]} zoom={12} className="h-full w-full">
                      <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      />
                      {mapPoints.map((p) => {
                        const rent = p.avgRent ?? 0
                        const stress = p.avgStress ?? 0
                        const radius = clamp(6 + rent / 250, 6, 22)
                        const hue = clamp(120 - stress * 12, 0, 120)
                        const color = `hsl(${hue} 85% 55%)`
                        return (
                          <CircleMarker
                            key={p.zip}
                            center={[p.lat, p.lon]}
                            radius={radius}
                            pathOptions={{ color, fillColor: color, fillOpacity: 0.55 }}
                          >
                            <LeafletTooltip direction="top">
                              <div className="text-xs">
                                <div className="font-medium">ZIP {p.zip}</div>
                                <div>n={p.count}</div>
                                <div>Avg rent: {p.avgRent == null ? "—" : formatCurrency(p.avgRent)}</div>
                                <div>Avg stress: {p.avgStress == null ? "—" : p.avgStress.toFixed(1)}</div>
                              </div>
                            </LeafletTooltip>
                          </CircleMarker>
                        )
                      })}
                    </MapContainer>
                  </div>
                </CardContent>
              </Card>
            </main>

            <aside className="order-3 lg:sticky lg:top-5 lg:h-full">
              <div className="space-y-4">
                <Card className="animate-in fade-in-0">
                  <CardHeader>
                    <CardTitle>Filtered summaries</CardTitle>
                    <CardDescription>
                      Updates with the filters. Charts show distribution and relationships in the filtered slice.
                    </CardDescription>
                  </CardHeader>
                </Card>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Card className="animate-in fade-in-0">
                    <CardHeader className="flex-row items-center justify-between space-y-0">
                      <CardTitle className="flex items-center gap-2">
                        <BadgeDollarSign className="h-4 w-4 opacity-80" />
                        Avg Monthly NDI
                      </CardTitle>
                      <Badge className="bg-muted/30">{filtered.length}</Badge>
                    </CardHeader>
                    <CardContent>
                      <div className={`text-3xl font-semibold ${ndiTone}`}>
                        {avgNdi == null ? "—" : formatCurrency(avgNdi)}
                      </div>
                      <div className="mt-2 text-xs text-muted-foreground">
                        NDI = (Salary / 12) − (Rent + Utilities + Expenses)
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="animate-in fade-in-0">
                    <CardHeader className="flex-row items-center justify-between space-y-0">
                      <CardTitle className="flex items-center gap-2">
                        <Percent className="h-4 w-4 opacity-80" />
                        Avg Rent Burden
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className={`text-3xl font-semibold ${rentTone}`}>
                        {avgRentBurden == null ? "—" : formatPct(avgRentBurden)}
                      </div>
                      <div className="mt-2 text-xs text-muted-foreground">
                        Rent burden = (Rent × 12) / Salary. HUD “burdened” is {">"}30%.
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="animate-in fade-in-0 sm:col-span-2">
                    <CardHeader className="flex-row items-center justify-between space-y-0">
                      <CardTitle className="flex items-center gap-2">
                        <Brain className="h-4 w-4 opacity-80" />
                        Avg Stress
                      </CardTitle>
                      <div className="flex items-baseline gap-1">
                        <div className={`text-3xl font-semibold ${stressTone}`}>
                          {avgStress == null ? "—" : avgStress.toFixed(1)}
                        </div>
                        <div className="text-xs text-muted-foreground">/ 10</div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="mt-3">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full bg-primary"
                            style={{ width: `${avgStress == null ? 0 : clamp((avgStress / 10) * 100, 0, 100)}%` }}
                          />
                        </div>
                        <div className="mt-2 text-xs text-muted-foreground">
                          Pearson r (rent burden vs stress): {corr == null ? "—" : corr.toFixed(2)}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Card className="animate-in fade-in-0">
                  <CardHeader>
                    <CardTitle>Rent burden vs stress</CardTitle>
                    <CardDescription>
                      Each dot is a respondent: x = rent burden %, y = stress (1–10). (n={scatterData.length})
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="h-[230px] pt-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 10, right: 10, bottom: 18, left: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis
                          type="number"
                          dataKey="rentBurdenPct"
                          name="Rent burden"
                          domain={[0, rentBurdenAxisMax]}
                          tickFormatter={(v) => `${Math.round(Number(v))}%`}
                          allowDecimals={false}
                          tickMargin={6}
                        />
                        <YAxis
                          type="number"
                          dataKey="stress"
                          name="Stress"
                          domain={[1, 10]}
                          tickFormatter={(v) => String(Math.round(Number(v)))}
                          allowDecimals={false}
                          width={28}
                          tickMargin={6}
                        />
                        <Tooltip
                          cursor={{ strokeDasharray: "3 3" }}
                          wrapperStyle={{ outline: "none" }}
                          content={<ScatterTooltip />}
                        />
                        <Scatter name="Responses" data={scatterData} fill="hsl(var(--primary))" />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card className="animate-in fade-in-0">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Home className="h-4 w-4 opacity-80" />
                      Avg expenses breakdown
                    </CardTitle>
                    <CardDescription>Monthly averages across filtered respondents.</CardDescription>
                  </CardHeader>
                  <CardContent className="h-[240px] pt-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={expenseAverages} margin={{ top: 10, right: 10, bottom: 45, left: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis
                          dataKey="name"
                          interval={0}
                          angle={-35}
                          textAnchor="end"
                          height={55}
                          tick={{ fontSize: 11 }}
                        />
                        <YAxis tickFormatter={(v) => `$${v}`} width={52} />
                        <Tooltip
                          wrapperStyle={{ outline: "none" }}
                          contentStyle={{
                            background: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: 12,
                            color: "hsl(var(--card-foreground))"
                          }}
                          formatter={(v) => formatCurrency(Number(v))}
                        />
                        <Bar dataKey="value" fill="hsl(var(--primary))" radius={[10, 10, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card className="animate-in fade-in-0">
                  <CardHeader className="flex-row items-center justify-between space-y-0">
                    <CardTitle>Filtered data coverage</CardTitle>
                    <Badge className="bg-muted/30">{coverageFiltered.total} responses</Badge>
                  </CardHeader>
                  <CardContent className="grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-xs text-muted-foreground">Salary parsed</div>
                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withSalary}</div>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-xs text-muted-foreground">Rent parsed</div>
                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withRent}</div>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-xs text-muted-foreground">Rent + salary</div>
                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withBoth}</div>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-xs text-muted-foreground">Stress parsed</div>
                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withStress}</div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </aside>
          </section>

          <section className="w-full">
            <Card className="animate-in fade-in-0">
              <CardHeader>
                <CardTitle>General summary (global)</CardTitle>
                <CardDescription>Full dataset summaries, plus filtered vs global comments.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <Card>
                    <CardHeader className="flex-row items-center justify-between space-y-0">
                      <CardTitle className="flex items-center gap-2">
                        <BadgeDollarSign className="h-4 w-4 opacity-80" />
                        Global Monthly NDI
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className={`text-3xl font-semibold ${globalToneNdi}`}>
                        {globalAvgNdi == null ? "—" : formatCurrency(globalAvgNdi)}
                      </div>
                      <div className="mt-2 text-xs text-muted-foreground">
                        Across all respondents (ignores filters).
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="flex-row items-center justify-between space-y-0">
                      <CardTitle className="flex items-center gap-2">
                        <Percent className="h-4 w-4 opacity-80" />
                        Global Rent Burden
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className={`text-3xl font-semibold ${globalToneRent}`}>
                        {globalAvgRentBurden == null ? "—" : formatPct(globalAvgRentBurden)}
                      </div>
                      <div className="mt-2 text-xs text-muted-foreground">
                        HUD defines “rent burdened” as {">"}30%.
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="flex-row items-center justify-between space-y-0">
                      <CardTitle className="flex items-center gap-2">
                        <Brain className="h-4 w-4 opacity-80" />
                        Global Stress
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className={`text-3xl font-semibold ${globalToneStress}`}>
                        {globalAvgStress == null ? "—" : globalAvgStress.toFixed(1)}
                        <span className="ml-1 text-base font-medium text-muted-foreground">/ 10</span>
                      </div>
                      <div className="mt-2 text-xs text-muted-foreground">
                        Across all respondents (ignores filters).
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader className="flex-row items-center justify-between space-y-0">
                    <CardTitle>Global data coverage</CardTitle>
                    <Badge className="bg-muted/30">{coverageGlobal.total} responses</Badge>
                  </CardHeader>
                  <CardContent className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-xs text-muted-foreground">Salary parsed</div>
                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withSalary}</div>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-xs text-muted-foreground">Rent parsed</div>
                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withRent}</div>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-xs text-muted-foreground">Rent + salary</div>
                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withBoth}</div>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-xs text-muted-foreground">Stress parsed</div>
                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withStress}</div>
                    </div>
                  </CardContent>
                </Card>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <Receipts
                    quotes={quotes}
                    title="Comments (filtered)"
                    description="Only respondents matching the current filters."
                    maxHeight={420}
                  />
                  <Receipts
                    quotes={globalQuotes}
                    title="Comments (global)"
                    description="All respondents, regardless of filters."
                    maxHeight={420}
                  />
                </div>
              </CardContent>
            </Card>
          </section>
        </>
      )}
      </div>
    </div>
  )
}
