import * as React from "react"
import {
  Bar,
  BarChart,
  Cell,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { Circle, MapContainer, TileLayer, Tooltip as LeafletTooltip, ZoomControl, useMap } from "react-leaflet"
import { AlertTriangle, BadgeDollarSign, Brain, ChevronDown, Home, Loader2, MapPin, Percent, Plus, SlidersHorizontal } from "lucide-react"

import type { CleanRow, Residency } from "@/utils/cleanData"
import { type SurveySource, loadSurvey } from "@/utils/loadSurvey"
import { hasSupabaseEnv } from "@/utils/supabaseClient"
import {
  mean,
  median,
  pearsonCorrelation,
  groupByZip,
  groupByMultiCategory,
  histogramIntegers,
  histogramRanges
} from "@/utils/stats"
import { zipToLatLon } from "@/utils/zipGeo"

import { MultiSelect } from "@/components/MultiSelect"
import { Receipts, type ReceiptItem } from "@/components/Receipts"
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

function haversineMeters(aLat: number, aLon: number, bLat: number, bLon: number) {
  const R = 6_371_000
  const dLat = ((bLat - aLat) * Math.PI) / 180
  const dLon = ((bLon - aLon) * Math.PI) / 180
  const lat1 = (aLat * Math.PI) / 180
  const lat2 = (bLat * Math.PI) / 180
  const s1 = Math.sin(dLat / 2)
  const s2 = Math.sin(dLon / 2)
  const a = s1 * s1 + Math.cos(lat1) * Math.cos(lat2) * s2 * s2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)))
}

function formatSignedCurrency(n: number) {
  const abs = Math.abs(n)
  const prefix = n > 0 ? "+" : n < 0 ? "−" : ""
  const amount = formatCurrency(abs)
  return `${prefix}${amount}`
}

function FitBounds({ bounds }: { bounds: [[number, number], [number, number]] | null }) {
  const map = useMap()
  React.useEffect(() => {
    if (!bounds) return
    map.fitBounds(bounds, { padding: [32, 32], maxZoom: 13 })
  }, [map, bounds])
  return null
}

function stableHue(label: string): number {
  let h = 2166136261
  for (let i = 0; i < label.length; i++) {
    h ^= label.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h) % 360
}

function deptColor(department: string): string {
  const hue = stableHue(department)
  return `hsl(${hue} 80% 55%)`
}

function formatCategoryLabel(label: string): string {
  const s = label.trim()
  if (!s) return "—"
  if (/\bgship\b/i.test(s)) return "GSHIP"
  if (/graduate student (health )?insurance( program)?/i.test(s)) return "GSHIP"
  return s
}

function buildDepartmentSeries<T extends { department?: string }>(
  points: T[]
): Array<{ name: string; data: T[]; color: string }> {
  const byDept = new Map<string, T[]>()
  for (const p of points) {
    const dept = p.department || "Unknown"
    const list = byDept.get(dept) ?? []
    list.push(p)
    byDept.set(dept, list)
  }

  const entries = [...byDept.entries()].sort((a, b) => b[1].length - a[1].length)
  return entries.map(([name, data]) => ({ name, data, color: deptColor(name) }))
}

type ResidencyFilter = Residency | "All"

	function computeCoverage(list: CleanRow[]) {
	  const withSalary = list.filter((r) => r.salaryYearly != null).length
	  const withRent = list.filter((r) => r.rentMonthly != null).length
	  const withBoth = list.filter((r) => r.salaryYearly != null && r.rentMonthly != null).length
	  const withStress = list.filter((r) => r.stress != null).length
	  const withZip = list.filter((r) => r.zip != null).length
	  const withUtilities = list.filter((r) => r.utilitiesMonthly != null).length
	  const withExpensesAny = list.filter((r) => {
	    const e = r.expensesMonthly
	    return (
	      e.groceriesDining != null ||
	      e.transportation != null ||
	      e.education != null ||
	      e.healthcare != null ||
	      e.debtPayments != null ||
	      e.discretionary != null
	    )
	  }).length
	  const withNdi = list.filter((r) => r.ndiMonthly != null).length
	  const withRentBurden = list.filter((r) => r.rentBurdenPct != null).length
	  const withOop = list.filter((r) => r.healthcareOutOfPocketYearly != null).length
	  const withInsuranceSentiment = list.filter((r) => r.healthcarePlanSentiment != null).length
	  return {
	    total: list.length,
	    withSalary,
	    withRent,
	    withBoth,
	    withStress,
	    withZip,
	    withUtilities,
	    withExpensesAny,
	    withNdi,
	    withRentBurden,
	    withOop,
	    withInsuranceSentiment
	  }
	}

function percentOf(values: Array<number | null | undefined>, test: (n: number) => boolean): number | null {
  const xs = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v))
  if (!xs.length) return null
  const hits = xs.filter(test).length
  return (hits / xs.length) * 100
}

function extent(values: Array<number | null | undefined>): { min: number; max: number } | null {
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  for (const v of values) {
    if (typeof v !== "number" || !Number.isFinite(v)) continue
    min = Math.min(min, v)
    max = Math.max(max, v)
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null
  if (min === max) return { min, max }
  return { min, max }
}

type TooltipPayload<T> = Array<{ payload?: T } | undefined>

function ScatterTooltip({
  active,
  payload
}: {
  active?: boolean
  payload?: TooltipPayload<{ rentBurdenPct?: number; stress?: number; department?: string }>
}) {
  if (!active || !payload?.length) return null
  const point = payload?.[0]?.payload
  if (!point) return null

  return (
    <div className="rounded-xl border border-border/60 bg-card/95 p-3 text-sm text-card-foreground shadow-md backdrop-blur">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Department</div>
          <div className="font-medium">{point.department ?? "—"}</div>
        </div>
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

function NdiScatterTooltip({
  active,
  payload
}: {
  active?: boolean
  payload?: TooltipPayload<{ ndi?: number; stress?: number; department?: string }>
}) {
  if (!active || !payload?.length) return null
  const point = payload?.[0]?.payload
  if (!point) return null

  return (
    <div className="rounded-xl border border-border/60 bg-card/95 p-3 text-sm text-card-foreground shadow-md backdrop-blur">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Department</div>
          <div className="font-medium">{point.department ?? "—"}</div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Monthly NDI</div>
          <div className="font-medium">{typeof point.ndi === "number" ? formatSignedCurrency(point.ndi) : "—"}</div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Stress</div>
          <div className="font-medium">{typeof point.stress === "number" ? point.stress : "—"}</div>
        </div>
      </div>
    </div>
  )
}

function DistributionTooltip({
  active,
  payload,
  metric
}: {
  active?: boolean
  payload?: TooltipPayload<{ start?: number; end?: number; label?: string; count?: number }>
  metric: "rentBurden" | "stress" | "ndi" | "insuranceSentiment"
}) {
  if (!active || !payload?.length) return null
  const bin = payload?.[0]?.payload
  if (!bin) return null

  const count = typeof bin.count === "number" ? bin.count : 0

  const range =
    metric === "stress"
      ? `Score ${bin.label ?? "—"}`
      : metric === "rentBurden"
        ? `${bin.label ?? "—"} rent burden`
        : metric === "insuranceSentiment"
          ? `Sentiment ${bin.label ?? "—"}`
          : `${bin.label ?? "—"} NDI`

  return (
    <div className="rounded-xl border border-border/60 bg-card/95 p-3 text-sm text-card-foreground shadow-md backdrop-blur">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">{range}</div>
          <div className="font-medium">{count}</div>
        </div>
      </div>
    </div>
  )
}

function GroupTooltip({
  active,
  payload,
  metric
}: {
  active?: boolean
  payload?: TooltipPayload<{ key?: string; count?: number; coverage?: number; value?: number | null }>
  metric: "rentBurden" | "ndi" | "stress" | "rent" | "salary" | "oopYearly" | "insuranceSentiment" | "semestersTa"
}) {
  if (!active || !payload?.length) return null
  const p = payload?.[0]?.payload
  if (!p) return null
  const label = p.key ?? "—"
  const count = typeof p.count === "number" ? p.count : 0
  const coverage = typeof p.coverage === "number" ? p.coverage : null

  const valueText =
    typeof p.value !== "number" || !Number.isFinite(p.value)
      ? "—"
      : metric === "rentBurden"
        ? formatPct(p.value)
        : metric === "stress" || metric === "insuranceSentiment" || metric === "semestersTa"
          ? p.value.toFixed(1)
          : formatCurrency(p.value)

  return (
    <div className="rounded-xl border border-border/60 bg-card/95 p-3 text-sm text-card-foreground shadow-md backdrop-blur">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">{label}</div>
          <div className="font-medium">{valueText}</div>
        </div>
        <div className="text-xs text-muted-foreground">
          group n={count}
          {coverage == null ? "" : ` • coverage n=${coverage}`}
        </div>
      </div>
    </div>
  )
}

function HealthcareScatterTooltip({
  active,
  payload
}: {
  active?: boolean
  payload?: TooltipPayload<{ oopYearly?: number; stress?: number; sentiment?: number; department?: string }>
}) {
  if (!active || !payload?.length) return null
  const point = payload?.[0]?.payload
  if (!point) return null

  return (
    <div className="rounded-xl border border-border/60 bg-card/95 p-3 text-sm text-card-foreground shadow-md backdrop-blur">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Department</div>
          <div className="font-medium">{point.department ?? "—"}</div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Yearly out-of-pocket</div>
          <div className="font-medium">
            {typeof point.oopYearly === "number" ? formatCurrency(point.oopYearly) : "—"}
          </div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Stress</div>
          <div className="font-medium">{typeof point.stress === "number" ? point.stress : "—"}</div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Sentiment</div>
          <div className="font-medium">{typeof point.sentiment === "number" ? point.sentiment.toFixed(1) : "—"}</div>
        </div>
      </div>
    </div>
  )
}

function HealthcareOopSentimentTooltip({
  active,
  payload
}: {
  active?: boolean
  payload?: TooltipPayload<{ oopYearly?: number; sentiment?: number; stress?: number; department?: string }>
}) {
  if (!active || !payload?.length) return null
  const point = payload?.[0]?.payload
  if (!point) return null
  return (
    <div className="rounded-xl border border-border/60 bg-card/95 p-3 text-sm text-card-foreground shadow-md backdrop-blur">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Department</div>
          <div className="font-medium">{point.department ?? "—"}</div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Yearly out-of-pocket</div>
          <div className="font-medium">{typeof point.oopYearly === "number" ? formatCurrency(point.oopYearly) : "—"}</div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Sentiment</div>
          <div className="font-medium">
            {typeof point.sentiment === "number" ? point.sentiment.toFixed(1) : "—"}
          </div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Stress</div>
          <div className="font-medium">{typeof point.stress === "number" ? point.stress : "—"}</div>
        </div>
      </div>
    </div>
  )
}

function SentimentStressTooltip({
  active,
  payload
}: {
  active?: boolean
  payload?: TooltipPayload<{ sentiment?: number; stress?: number; oopYearly?: number; department?: string }>
}) {
  if (!active || !payload?.length) return null
  const point = payload?.[0]?.payload
  if (!point) return null
  return (
    <div className="rounded-xl border border-border/60 bg-card/95 p-3 text-sm text-card-foreground shadow-md backdrop-blur">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Department</div>
          <div className="font-medium">{point.department ?? "—"}</div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Sentiment</div>
          <div className="font-medium">{typeof point.sentiment === "number" ? point.sentiment.toFixed(1) : "—"}</div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Stress</div>
          <div className="font-medium">{typeof point.stress === "number" ? point.stress : "—"}</div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">Yearly OOP</div>
          <div className="font-medium">{typeof point.oopYearly === "number" ? formatCurrency(point.oopYearly) : "—"}</div>
        </div>
      </div>
    </div>
  )
}

function ExpenseTooltip({
  active,
  payload
}: {
  active?: boolean
  payload?: TooltipPayload<{ name?: string; value?: number; coverageCount?: number; coveragePct?: number }>
}) {
  if (!active || !payload?.length) return null
  const p = payload?.[0]?.payload
  if (!p) return null

  const value = typeof p.value === "number" && Number.isFinite(p.value) ? formatCurrency(p.value) : "—"
  const n = typeof p.coverageCount === "number" ? p.coverageCount : 0
  const pct = typeof p.coveragePct === "number" && Number.isFinite(p.coveragePct) ? `${p.coveragePct.toFixed(0)}%` : "—"

  return (
    <div className="rounded-xl border border-border/60 bg-card/95 p-3 text-sm text-card-foreground shadow-md backdrop-blur">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">{p.name ?? "—"}</div>
          <div className="font-medium">{value}</div>
        </div>
        <div className="text-xs text-muted-foreground">coverage: n={n} ({pct})</div>
      </div>
    </div>
  )
}

function ExpenseCoverageTooltip({
  active,
  payload
}: {
  active?: boolean
  payload?: TooltipPayload<{ name?: string; count?: number; pct?: number }>
}) {
  if (!active || !payload?.length) return null
  const p = payload?.[0]?.payload
  if (!p) return null

  const count = typeof p.count === "number" && Number.isFinite(p.count) ? p.count : 0
  const pct = typeof p.pct === "number" && Number.isFinite(p.pct) ? `${p.pct.toFixed(0)}%` : "—"

  return (
    <div className="rounded-xl border border-border/60 bg-card/95 p-3 text-sm text-card-foreground shadow-md backdrop-blur">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <div className="text-muted-foreground">{p.name ?? "—"}</div>
          <div className="font-medium">{count}</div>
        </div>
        <div className="text-xs text-muted-foreground">coverage: {pct}</div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [rows, setRows] = React.useState<CleanRow[] | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [dataSource, setDataSource] = React.useState<SurveySource | null>(null)

  const [filtersOpen, setFiltersOpen] = React.useState(true)
  const [departmentFilter, setDepartmentFilter] = React.useState<string[]>([])
  const [residencyFilter, setResidencyFilter] = React.useState<ResidencyFilter>("All")
  const [stressRange, setStressRange] = React.useState<[number, number]>([1, 10])
  const [zipSizeMetric, setZipSizeMetric] = React.useState<
    "avgRent" | "avgRentBurdenPct" | "avgNdi" | "avgHealthcareOutOfPocketYearly"
  >("avgRent")
  const [zipColorMetric, setZipColorMetric] = React.useState<
    "avgStress" | "avgRentBurdenPct" | "avgNdi" | "avgHealthcareOutOfPocketYearly" | "avgHealthcarePlanSentiment"
  >("avgStress")
  const [distributionMetric, setDistributionMetric] = React.useState<"rentBurden" | "stress" | "ndi">("rentBurden")
  const [relationshipView, setRelationshipView] = React.useState<
    "rentBurdenStress" | "ndiStress" | "oopStress" | "oopSentiment" | "sentimentStress"
  >("rentBurdenStress")
  const [relationshipColorBy, setRelationshipColorBy] = React.useState<"none" | "department">("department")
  const [groupByField, setGroupByField] = React.useState<
    "roommates" | "residency" | "dependents" | "externalSupport" | "parkingPermit"
  >("roommates")
  const [groupMetric, setGroupMetric] = React.useState<
    "rentBurden" | "ndi" | "stress" | "rent" | "oopYearly" | "insuranceSentiment"
  >("rentBurden")
  const [receiptCategory, setReceiptCategory] = React.useState<"all" | "raises" | "funding" | "general">("all")
  const [multiBreakdownField, setMultiBreakdownField] = React.useState<"fundingSources" | "insuranceTypes">("fundingSources")
  const [multiBreakdownMetric, setMultiBreakdownMetric] = React.useState<
    "count" | "rentBurden" | "ndi" | "stress" | "rent" | "oopYearly" | "insuranceSentiment"
  >("rentBurden")
  const [multiBreakdownSort, setMultiBreakdownSort] = React.useState<"value" | "n" | "coverage" | "alpha">("value")
  const [roommatesMetric, setRoommatesMetric] = React.useState<"rentBurden" | "rent" | "ndi">("rentBurden")
  const [departmentMetric, setDepartmentMetric] = React.useState<
    "rentBurden" | "ndi" | "stress" | "rent" | "salary" | "oopYearly" | "insuranceSentiment" | "semestersTa"
  >("rentBurden")
  const [departmentSort, setDepartmentSort] = React.useState<"value" | "n" | "coverage" | "alpha">("value")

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

  const pctDiscussSalary = React.useMemo(
    () => percentOf(filtered.map((r) => (r.discussSalaryWithPeers ? 1 : r.discussSalaryWithPeers === false ? 0 : null)), (v) => v === 1),
    [filtered]
  )
  const pctAskedRaise = React.useMemo(
    () => percentOf(filtered.map((r) => (r.askedForRaise ? 1 : r.askedForRaise === false ? 0 : null)), (v) => v === 1),
    [filtered]
  )
  const pctReceivedRaise = React.useMemo(
    () => percentOf(filtered.map((r) => (r.receivedRaise ? 1 : r.receivedRaise === false ? 0 : null)), (v) => v === 1),
    [filtered]
  )
  const raiseAskCoverage = React.useMemo(() => filtered.filter((r) => r.askedForRaise != null).length, [filtered])
  const raiseReceiveCoverage = React.useMemo(() => filtered.filter((r) => r.receivedRaise != null).length, [filtered])
  const raiseDiscussCoverage = React.useMemo(() => filtered.filter((r) => r.discussSalaryWithPeers != null).length, [filtered])
  const raiseSuccessRateAmongAskers = React.useMemo(() => {
    const askers = filtered.filter((r) => r.askedForRaise === true)
    if (!askers.length) return null
    const got = askers.filter((r) => r.receivedRaise === true).length
    return (got / askers.length) * 100
  }, [filtered])

  const pctRentBurdened = React.useMemo(
    () => percentOf(filtered.map((r) => r.rentBurdenPct), (v) => v > 30),
    [filtered]
  )
  const pctSevereRentBurdened = React.useMemo(
    () => percentOf(filtered.map((r) => r.rentBurdenPct), (v) => v > 50),
    [filtered]
  )
  const pctNegativeNdi = React.useMemo(
    () => percentOf(filtered.map((r) => r.ndiMonthly), (v) => v < 0),
    [filtered]
  )
  const pctHighStress = React.useMemo(() => percentOf(filtered.map((r) => r.stress), (v) => v >= 8), [filtered])

  const rentBurdenCoverage = React.useMemo(() => filtered.filter((r) => r.rentBurdenPct != null).length, [filtered])
  const ndiCoverage = React.useMemo(() => filtered.filter((r) => r.ndiMonthly != null).length, [filtered])
  const stressCoverage = React.useMemo(() => filtered.filter((r) => r.stress != null).length, [filtered])
  const oopCoverage = React.useMemo(
    () => filtered.filter((r) => r.healthcareOutOfPocketYearly != null).length,
    [filtered]
  )
  const sentimentCoverage = React.useMemo(
    () => filtered.filter((r) => r.healthcarePlanSentiment != null).length,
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
    const cov = {
      rent: filtered.filter((r) => r.rentMonthly != null).length,
      utilities: filtered.filter((r) => r.utilitiesMonthly != null).length,
      groceries: filtered.filter((r) => r.expensesMonthly.groceriesDining != null).length,
      transportation: filtered.filter((r) => r.expensesMonthly.transportation != null).length,
      education: filtered.filter((r) => r.expensesMonthly.education != null).length,
      healthcare: filtered.filter((r) => r.expensesMonthly.healthcare != null).length,
      debt: filtered.filter((r) => r.expensesMonthly.debtPayments != null).length,
      discretionary: filtered.filter((r) => r.expensesMonthly.discretionary != null).length
    }

    const denom = filtered.length || 1
    return [
      { name: "Rent", value: avg.rent ?? 0, coverageCount: cov.rent, coveragePct: (cov.rent / denom) * 100 },
      { name: "Utilities", value: avg.utilities ?? 0, coverageCount: cov.utilities, coveragePct: (cov.utilities / denom) * 100 },
      { name: "Groceries", value: avg.groceries ?? 0, coverageCount: cov.groceries, coveragePct: (cov.groceries / denom) * 100 },
      { name: "Transport", value: avg.transportation ?? 0, coverageCount: cov.transportation, coveragePct: (cov.transportation / denom) * 100 },
      { name: "Education", value: avg.education ?? 0, coverageCount: cov.education, coveragePct: (cov.education / denom) * 100 },
      { name: "Health", value: avg.healthcare ?? 0, coverageCount: cov.healthcare, coveragePct: (cov.healthcare / denom) * 100 },
      { name: "Debt", value: avg.debt ?? 0, coverageCount: cov.debt, coveragePct: (cov.debt / denom) * 100 },
      { name: "Discretionary", value: avg.discretionary ?? 0, coverageCount: cov.discretionary, coveragePct: (cov.discretionary / denom) * 100 }
    ]
  }, [filtered])

  const expenseCoverage = React.useMemo(() => {
    const cats = [
      { key: "Rent", values: filtered.map((r) => r.rentMonthly) },
      { key: "Utilities", values: filtered.map((r) => r.utilitiesMonthly) },
      { key: "Groceries", values: filtered.map((r) => r.expensesMonthly.groceriesDining) },
      { key: "Transport", values: filtered.map((r) => r.expensesMonthly.transportation) },
      { key: "Education", values: filtered.map((r) => r.expensesMonthly.education) },
      { key: "Health", values: filtered.map((r) => r.expensesMonthly.healthcare) },
      { key: "Debt", values: filtered.map((r) => r.expensesMonthly.debtPayments) },
      { key: "Discretionary", values: filtered.map((r) => r.expensesMonthly.discretionary) }
    ]

    const denom = filtered.length || 1
    return cats.map((c) => {
      const count = c.values.filter((v): v is number => typeof v === "number" && Number.isFinite(v)).length
      return { name: c.key, count, pct: (count / denom) * 100 }
    })
  }, [filtered])

  const transportParkingAgg = React.useMemo(() => {
    const yes = filtered.filter((r) => r.paysParkingPermit === true)
    const no = filtered.filter((r) => r.paysParkingPermit === false)
    const value = (rs: CleanRow[]) => mean(rs.map((r) => r.expensesMonthly.transportation))
    const coverage = (rs: CleanRow[]) =>
      rs.filter((r) => typeof r.expensesMonthly.transportation === "number" && Number.isFinite(r.expensesMonthly.transportation)).length

    const yesVal = value(yes)
    const noVal = value(no)
    const delta = typeof yesVal === "number" && typeof noVal === "number" ? yesVal - noVal : null

    return {
      rows: [
        { key: "Pays parking", count: yes.length, coverage: coverage(yes), value: yesVal },
        { key: "No parking", count: no.length, coverage: coverage(no), value: noVal }
      ],
      delta
    }
  }, [filtered])

  const ndiStressData = React.useMemo(
    () =>
      filtered
        .filter((r) => r.ndiMonthly != null && r.stress != null)
        .map((r) => ({
          id: r.id,
          ndi: r.ndiMonthly!,
          stress: r.stress!,
          department: r.department
        })),
    [filtered]
  )

  const ndiStressCorr = React.useMemo(
    () => pearsonCorrelation(ndiStressData.map((d) => d.ndi), ndiStressData.map((d) => d.stress)),
    [ndiStressData]
  )

  const ndiAxisDomain = React.useMemo(() => {
    const ex = extent(ndiStressData.map((d) => d.ndi))
    if (!ex) return [-1000, 1000] as [number, number]
    const pad = Math.max(200, (ex.max - ex.min) * 0.06)
    const min = ex.min - pad
    const max = ex.max + pad
    return [min, max] as [number, number]
  }, [ndiStressData])

  const sentimentStressData = React.useMemo(
    () =>
      filtered
        .filter((r) => r.healthcarePlanSentiment != null && r.stress != null)
        .map((r) => ({
          id: r.id,
          sentiment: r.healthcarePlanSentiment!,
          stress: r.stress!,
          oopYearly: r.healthcareOutOfPocketYearly ?? null,
          department: r.department
        })),
    [filtered]
  )

  const sentimentStressCorr = React.useMemo(
    () =>
      pearsonCorrelation(
        sentimentStressData.map((d) => d.sentiment),
        sentimentStressData.map((d) => d.stress)
      ),
    [sentimentStressData]
  )

	  const departmentAgg = React.useMemo(() => {
	    const grouped = new Map<string, CleanRow[]>()
	    for (const row of filtered) {
	      const key = row.department || "Unknown"
      const list = grouped.get(key) ?? []
      list.push(row)
      grouped.set(key, list)
    }

	    const metricValues = (rs: CleanRow[]) => {
	      if (departmentMetric === "rentBurden") return rs.map((r) => r.rentBurdenPct)
	      if (departmentMetric === "ndi") return rs.map((r) => r.ndiMonthly)
	      if (departmentMetric === "stress") return rs.map((r) => r.stress)
	      if (departmentMetric === "salary") return rs.map((r) => r.salaryYearly)
	      if (departmentMetric === "semestersTa") return rs.map((r) => r.semestersTa)
	      if (departmentMetric === "oopYearly") return rs.map((r) => r.healthcareOutOfPocketYearly)
	      if (departmentMetric === "insuranceSentiment") return rs.map((r) => r.healthcarePlanSentiment)
	      return rs.map((r) => r.rentMonthly)
	    }

    const value = (rs: CleanRow[]) => mean(metricValues(rs))
    const coverage = (rs: CleanRow[]) => metricValues(rs).filter((v): v is number => typeof v === "number" && Number.isFinite(v)).length

    const rows = [...grouped.entries()].map(([key, rs]) => ({
      key,
      count: rs.length,
      coverage: coverage(rs),
      value: value(rs)
    }))

    const sorted = rows.sort((a, b) => {
      if (departmentSort === "n") return b.count - a.count
      if (departmentSort === "coverage") return (b.coverage ?? 0) - (a.coverage ?? 0)
      if (departmentSort === "alpha") return a.key.localeCompare(b.key)
      return (b.value ?? Number.NEGATIVE_INFINITY) - (a.value ?? Number.NEGATIVE_INFINITY)
    })

	    return sorted.filter((r) => r.count >= 2)
	  }, [filtered, departmentMetric, departmentSort])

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

  const mapBounds = React.useMemo(() => {
    if (!mapPoints.length) return null
    let minLat = Number.POSITIVE_INFINITY
    let maxLat = Number.NEGATIVE_INFINITY
    let minLon = Number.POSITIVE_INFINITY
    let maxLon = Number.NEGATIVE_INFINITY
    for (const p of mapPoints) {
      minLat = Math.min(minLat, p.lat)
      maxLat = Math.max(maxLat, p.lat)
      minLon = Math.min(minLon, p.lon)
      maxLon = Math.max(maxLon, p.lon)
    }
    if (![minLat, maxLat, minLon, maxLon].every((n) => Number.isFinite(n))) return null
    return [
      [minLat, minLon],
      [maxLat, maxLon]
    ] as [[number, number], [number, number]]
  }, [mapPoints])

  const mapBaseRadiusM = React.useMemo(() => {
    if (mapPoints.length < 2) return 2_400
    const nearest = mapPoints
      .map((p) => {
        let best = Number.POSITIVE_INFINITY
        for (const q of mapPoints) {
          if (q.zip === p.zip) continue
          best = Math.min(best, haversineMeters(p.lat, p.lon, q.lat, q.lon))
        }
        return best
      })
      .filter((d) => Number.isFinite(d) && d !== Number.POSITIVE_INFINITY)
    const spacing = median(nearest) ?? mean(nearest)
    if (spacing == null) return 2_400
    return clamp(spacing * 0.55, 1_200, 5_200)
  }, [mapPoints])

  const zipSizeLabel =
    zipSizeMetric === "avgRent"
      ? "Avg rent"
      : zipSizeMetric === "avgRentBurdenPct"
        ? "Avg rent burden"
        : zipSizeMetric === "avgHealthcareOutOfPocketYearly"
          ? "Avg yearly out-of-pocket"
          : "Avg monthly NDI"
  const zipColorLabel =
    zipColorMetric === "avgStress"
      ? "Avg stress"
      : zipColorMetric === "avgRentBurdenPct"
        ? "Avg rent burden"
        : zipColorMetric === "avgHealthcareOutOfPocketYearly"
          ? "Avg yearly out-of-pocket"
          : zipColorMetric === "avgHealthcarePlanSentiment"
            ? "Avg insurance sentiment"
            : "Avg monthly NDI"

  const mapSizeExtent = React.useMemo(() => {
    const values = mapPoints.map((p) =>
      zipSizeMetric === "avgRent"
        ? p.avgRent
        : zipSizeMetric === "avgRentBurdenPct"
          ? p.avgRentBurdenPct
          : zipSizeMetric === "avgHealthcareOutOfPocketYearly"
            ? p.avgHealthcareOutOfPocketYearly
            : p.avgNdi
    )
    return extent(values)
  }, [mapPoints, zipSizeMetric])

  const mapColorExtent = React.useMemo(() => {
    const values = mapPoints.map((p) =>
      zipColorMetric === "avgStress"
        ? p.avgStress
        : zipColorMetric === "avgRentBurdenPct"
          ? p.avgRentBurdenPct
          : zipColorMetric === "avgHealthcareOutOfPocketYearly"
            ? p.avgHealthcareOutOfPocketYearly
            : zipColorMetric === "avgHealthcarePlanSentiment"
              ? p.avgHealthcarePlanSentiment
              : p.avgNdi
    )
    return extent(values)
  }, [mapPoints, zipColorMetric])

  const formatMapMetric = React.useCallback(
    (metric:
      | "avgRent"
      | "avgRentBurdenPct"
      | "avgNdi"
      | "avgStress"
      | "avgHealthcareOutOfPocketYearly"
      | "avgHealthcarePlanSentiment",
    v: number | null | undefined) => {
      if (typeof v !== "number" || !Number.isFinite(v)) return "—"
      if (metric === "avgRent" || metric === "avgNdi" || metric === "avgHealthcareOutOfPocketYearly") return formatCurrency(v, { compact: true })
      if (metric === "avgRentBurdenPct") return formatPct(v)
      if (metric === "avgStress") return v.toFixed(1)
      return v.toFixed(1)
    },
    []
  )

  const zipRowsCount = React.useMemo(() => filtered.filter((r) => r.zip != null).length, [filtered])
  const zipUniqueCount = zipAgg.length
  const zipMappedCount = mapPoints.length

  const stressHistogram = React.useMemo(() => histogramIntegers(filtered.map((r) => r.stress), { min: 1, max: 10 }), [filtered])
  const rentBurdenHistogramMax = React.useMemo(() => Math.max(60, rentBurdenAxisMax + 10), [rentBurdenAxisMax])
  const rentBurdenHistogram = React.useMemo(() => {
    return histogramRanges(filtered.map((r) => r.rentBurdenPct), {
      min: 0,
      max: rentBurdenHistogramMax,
      step: 10,
      clamp: true,
      formatLabel: (start, end, index, binCount) => {
        const s = Math.round(start)
        const e = Math.round(end)
        return index === binCount - 1 ? `${s}%+` : `${s}–${e}%`
      }
    })
  }, [filtered, rentBurdenHistogramMax])

  const ndiHistogram = React.useMemo(() => {
    const ex = extent(filtered.map((r) => r.ndiMonthly))
    if (!ex) return []
    const span = Math.max(0, ex.max - ex.min)
    let step = 250
    while (span / step > 18) step *= 2
    const min = Math.floor(ex.min / step) * step
    const max = Math.ceil(ex.max / step) * step + step
    return histogramRanges(filtered.map((r) => r.ndiMonthly), {
      min,
      max,
      step,
      clamp: true,
      formatLabel: (start, end, index, binCount) => {
        const s = formatCurrency(start, { compact: true })
        const e = formatCurrency(end, { compact: true })
        if (index === 0) return `${s}–${e}`
        if (index === binCount - 1) return `${s}+`
        return `${s}–${e}`
      }
    })
  }, [filtered])

  const oopStressData = React.useMemo(
    () =>
      filtered
        .filter((r) => r.healthcareOutOfPocketYearly != null && r.stress != null)
        .map((r) => ({
          id: r.id,
          oopYearly: r.healthcareOutOfPocketYearly!,
          stress: r.stress!,
          sentiment: r.healthcarePlanSentiment ?? null,
          department: r.department
        })),
    [filtered]
  )

  const oopSentimentData = React.useMemo(
    () =>
      filtered
        .filter((r) => r.healthcareOutOfPocketYearly != null && r.healthcarePlanSentiment != null)
        .map((r) => ({
          id: r.id,
          oopYearly: r.healthcareOutOfPocketYearly!,
          sentiment: r.healthcarePlanSentiment!,
          stress: r.stress ?? null,
          department: r.department
        })),
    [filtered]
  )

  type RelationshipPoint = { department?: string } & Record<string, unknown>

  const relationshipPoints = React.useMemo<RelationshipPoint[]>(() => {
    if (relationshipView === "rentBurdenStress") return scatterData as RelationshipPoint[]
    if (relationshipView === "ndiStress") return ndiStressData as RelationshipPoint[]
    if (relationshipView === "oopStress") return oopStressData as RelationshipPoint[]
    if (relationshipView === "oopSentiment") return oopSentimentData as RelationshipPoint[]
    return sentimentStressData as RelationshipPoint[]
  }, [relationshipView, scatterData, ndiStressData, oopStressData, oopSentimentData, sentimentStressData])

	  const relationshipDeptSeries = React.useMemo(() => {
	    if (relationshipColorBy !== "department") return null
	    return buildDepartmentSeries(relationshipPoints)
	  }, [relationshipColorBy, relationshipPoints])

  const oopAxisMax = React.useMemo(() => {
    const max = oopStressData.reduce((acc, d) => Math.max(acc, d.oopYearly), 0)
    if (!Number.isFinite(max) || max <= 0) return 5_000
    const step = max <= 5_000 ? 500 : max <= 10_000 ? 1_000 : 2_000
    return Math.max(5_000, Math.ceil(max / step) * step)
  }, [oopStressData])

  const medianOopYearly = React.useMemo(() => median(filtered.map((r) => r.healthcareOutOfPocketYearly)), [filtered])
  const avgInsuranceSentiment = React.useMemo(() => mean(filtered.map((r) => r.healthcarePlanSentiment)), [filtered])
  const pctOopOver1000 = React.useMemo(
    () => percentOf(filtered.map((r) => r.healthcareOutOfPocketYearly), (v) => v > 1000),
    [filtered]
  )

  const insuranceSentimentHistogram = React.useMemo(
    () => histogramIntegers(filtered.map((r) => r.healthcarePlanSentiment), { min: 1, max: 5 }),
    [filtered]
  )

  const oopSentimentCorr = React.useMemo(
    () => pearsonCorrelation(oopSentimentData.map((d) => d.oopYearly), oopSentimentData.map((d) => d.sentiment)),
    [oopSentimentData]
  )

  const oopStressCorr = React.useMemo(
    () => pearsonCorrelation(oopStressData.map((d) => d.oopYearly), oopStressData.map((d) => d.stress)),
    [oopStressData]
  )

	  const distribution = React.useMemo(() => {
	    if (distributionMetric === "stress") {
	      return {
	        title: "Stress Distribution",
	        description: "Counts by 1–10 self-reported stress score (higher = worse).",
	        bins: stressHistogram,
	        coverage: stressCoverage
	      }
	    }
	    if (distributionMetric === "ndi") {
	      return {
	        title: "NDI Distribution",
	        description: "Monthly net disposable income (Salary/12 − Rent − Utilities − Expenses).",
	        bins: ndiHistogram,
	        coverage: ndiCoverage
	      }
	    }
	    return {
	      title: "Rent Burden Distribution",
	      description: "Rent burden % bins (HUD “burdened” >30%, “severely” >50%).",
	      bins: rentBurdenHistogram,
	      coverage: rentBurdenCoverage
	    }
	  }, [
	    distributionMetric,
	    stressHistogram,
	    rentBurdenHistogram,
	    ndiHistogram,
	    stressCoverage,
	    rentBurdenCoverage,
	    ndiCoverage
	  ])

	  const distributionCountMax = React.useMemo(() => {
	    const max = distribution.bins.reduce((acc, b) => Math.max(acc, b.count ?? 0), 0)
	    if (!Number.isFinite(max) || max <= 0) return 0
	    return max
	  }, [distribution.bins])

	  const rentBurdenDistributionAxisMax = React.useMemo(() => {
	    if (distributionMetric !== "rentBurden") return null
	    return Math.max(10, Math.ceil(distributionCountMax / 10) * 10)
	  }, [distributionMetric, distributionCountMax])

	  const rentBurdenDistributionTicks = React.useMemo(() => {
	    if (distributionMetric !== "rentBurden") return null
	    const max = rentBurdenDistributionAxisMax ?? 10
	    const ticks: number[] = []
	    for (let t = 0; t <= max; t += 10) ticks.push(t)
	    return ticks
	  }, [distributionMetric, rentBurdenDistributionAxisMax])

  const localCount = React.useMemo(() => (rows ?? []).filter((r) => r.id.startsWith("local-")).length, [rows])

  const receiptItemsFiltered = React.useMemo(() => {
    const items: ReceiptItem[] = []
    for (const row of filtered) {
      const texts =
        receiptCategory === "raises"
          ? row.receipts.raises
          : receiptCategory === "funding"
            ? row.receipts.funding
            : receiptCategory === "general"
              ? row.receipts.general
              : row.comments

      for (const text of texts) {
        items.push({
          text,
          meta: {
            department: row.department,
            residency: row.residency,
            roommates: row.roommates
          }
        })
      }
    }
    return items
  }, [filtered, receiptCategory])

  const receiptItemsGlobal = React.useMemo(() => {
    const items: ReceiptItem[] = []
    for (const row of rows ?? []) {
      const texts =
        receiptCategory === "raises"
          ? row.receipts.raises
          : receiptCategory === "funding"
            ? row.receipts.funding
            : receiptCategory === "general"
              ? row.receipts.general
              : row.comments

      for (const text of texts) {
        items.push({
          text,
          meta: {
            department: row.department,
            residency: row.residency,
            roommates: row.roommates
          }
        })
      }
    }
    return items
  }, [rows, receiptCategory])

  const groupAgg = React.useMemo(() => {
    const getKey = (r: CleanRow) => {
      if (groupByField === "residency") return r.residency
      if (groupByField === "dependents") {
        if (r.dependentsCount == null) return null
        return r.dependentsCount >= 3 ? "3+" : String(r.dependentsCount)
      }
      if (groupByField === "externalSupport") {
        if (r.hasExternalSupport == null) return null
        return r.hasExternalSupport ? "Has external support" : "No external support"
      }
      if (groupByField === "parkingPermit") {
        if (r.paysParkingPermit == null) return null
        return r.paysParkingPermit ? "Pays parking" : "No parking"
      }
      return r.roommates ?? null
    }

    const grouped = new Map<string, CleanRow[]>()
    for (const row of filtered) {
      const key = getKey(row)
      if (!key) continue
      const list = grouped.get(key) ?? []
      list.push(row)
      grouped.set(key, list)
    }

    const computeValue = (rs: CleanRow[]) => {
      if (groupMetric === "rentBurden") return mean(rs.map((r) => r.rentBurdenPct))
      if (groupMetric === "ndi") return mean(rs.map((r) => r.ndiMonthly))
      if (groupMetric === "stress") return mean(rs.map((r) => r.stress))
      if (groupMetric === "oopYearly") return mean(rs.map((r) => r.healthcareOutOfPocketYearly))
      if (groupMetric === "insuranceSentiment") return mean(rs.map((r) => r.healthcarePlanSentiment))
      return mean(rs.map((r) => r.rentMonthly))
    }

    const computeCoverage = (rs: CleanRow[]) => {
      const metricValues =
        groupMetric === "rentBurden"
          ? rs.map((r) => r.rentBurdenPct)
          : groupMetric === "ndi"
            ? rs.map((r) => r.ndiMonthly)
            : groupMetric === "stress"
              ? rs.map((r) => r.stress)
              : groupMetric === "oopYearly"
                ? rs.map((r) => r.healthcareOutOfPocketYearly)
                : groupMetric === "insuranceSentiment"
                  ? rs.map((r) => r.healthcarePlanSentiment)
                  : rs.map((r) => r.rentMonthly)
      return metricValues.filter((v): v is number => typeof v === "number" && Number.isFinite(v)).length
    }

    const rows = [...grouped.entries()].map(([key, rs]) => ({
      key: groupByField === "dependents" ? `${key} dependents` : key,
      count: rs.length,
      coverage: computeCoverage(rs),
      value: computeValue(rs)
    }))

    return rows.sort((a, b) => (b.value ?? Number.NEGATIVE_INFINITY) - (a.value ?? Number.NEGATIVE_INFINITY))
  }, [filtered, groupByField, groupMetric])

  const multiAgg = React.useMemo(() => {
    const agg =
      multiBreakdownField === "fundingSources"
        ? groupByMultiCategory(filtered, (r) => r.fundingSources)
        : groupByMultiCategory(filtered, (r) => r.insuranceTypes)

    const toValue = (a: (typeof agg)[number]) => {
      if (multiBreakdownMetric === "count") return a.count
      if (multiBreakdownMetric === "rentBurden") return a.avgRentBurdenPct
      if (multiBreakdownMetric === "ndi") return a.avgNdi
      if (multiBreakdownMetric === "stress") return a.avgStress
      if (multiBreakdownMetric === "oopYearly") return a.avgHealthcareOutOfPocketYearly
      if (multiBreakdownMetric === "insuranceSentiment") return a.avgHealthcarePlanSentiment
      return a.avgRent
    }

    const toCoverage = (a: (typeof agg)[number]) => {
      if (multiBreakdownMetric === "count") return a.count
      if (multiBreakdownMetric === "rentBurden") return a.coverageRentBurden
      if (multiBreakdownMetric === "ndi") return a.coverageNdi
      if (multiBreakdownMetric === "stress") return a.coverageStress
      if (multiBreakdownMetric === "oopYearly") return a.coverageOopYearly
      if (multiBreakdownMetric === "insuranceSentiment") return a.coverageInsuranceSentiment
      return a.coverageRent
    }

	    const rows = agg
	      .map((a) => ({
	        key: a.key,
	        count: a.count,
	        coverage: toCoverage(a),
	        value: toValue(a)
	      }))
	      .filter((a) => a.count >= 2)
      .sort((a, b) => {
        if (multiBreakdownSort === "n") return (b.count ?? 0) - (a.count ?? 0)
        if (multiBreakdownSort === "coverage") return (b.coverage ?? 0) - (a.coverage ?? 0)
        if (multiBreakdownSort === "alpha") return a.key.localeCompare(b.key)
        return (b.value ?? Number.NEGATIVE_INFINITY) - (a.value ?? Number.NEGATIVE_INFINITY)
      })
	
	    return rows
	  }, [filtered, multiBreakdownField, multiBreakdownMetric, multiBreakdownSort])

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

  const roommatesStory = React.useMemo(() => {
    const ordered = [
      "No roommates",
      "1 roommate",
      "2+ roommates",
      "Partner/family",
      "Parents",
      "Other",
      "Unknown"
    ] as const

    const grouped = new Map<string, CleanRow[]>()
    for (const row of filtered) {
      const key = row.roommates ?? "Unknown"
      const list = grouped.get(key) ?? []
      list.push(row)
      grouped.set(key, list)
    }

    const metricValue = (rs: CleanRow[]) => {
      if (roommatesMetric === "rentBurden") return mean(rs.map((r) => r.rentBurdenPct))
      if (roommatesMetric === "ndi") return mean(rs.map((r) => r.ndiMonthly))
      return mean(rs.map((r) => r.rentMonthly))
    }
    const coverage = (rs: CleanRow[]) => {
      const xs =
        roommatesMetric === "rentBurden"
          ? rs.map((r) => r.rentBurdenPct)
          : roommatesMetric === "ndi"
            ? rs.map((r) => r.ndiMonthly)
            : rs.map((r) => r.rentMonthly)
      return xs.filter((v): v is number => typeof v === "number" && Number.isFinite(v)).length
    }

    const rows = ordered
      .map((key) => {
        const rs = grouped.get(key) ?? []
        return {
          key,
          count: rs.length,
          coverage: coverage(rs),
          value: metricValue(rs)
        }
      })
      .filter((r) => r.count > 0)

    const noRm = rows.find((r) => r.key === "No roommates")?.value
    const oneRm = rows.find((r) => r.key === "1 roommate")?.value
    const delta = typeof noRm === "number" && typeof oneRm === "number" ? noRm - oneRm : null

    return { rows, delta }
  }, [filtered, roommatesMetric])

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
              <Button asChild variant="outline" size="sm">
                <a href="#/submit">
                  <Plus className="h-4 w-4" />
                  Add your data
                </a>
              </Button>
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
                Supabase not configured — loading local submissions…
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
              Data source: <span className="ml-1 font-mono text-[11px]">{dataSource ?? "—"}</span>
            </Badge>
            {localCount ? (
              <Badge className="bg-muted/30">
                Local submissions: <span className="ml-1 font-mono text-[11px]">{localCount}</span>
              </Badge>
            ) : null}
          </div>

          {!hasSupabaseEnv() && rows.length === 0 ? (
            <Card>
              <CardContent className="py-6 text-sm text-muted-foreground">
                Configure <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to load shared dashboard data from
                Supabase.
              </CardContent>
            </Card>
          ) : null}

	          <section
	            className={cn(
	              "grid w-full grid-cols-1 items-stretch gap-4",
	              "lg:grid-cols-[minmax(0,1fr)_minmax(760px,980px)] lg:h-[calc(100vh-240px)] lg:overflow-hidden"
	            )}
	          >
	            <main className="order-1 lg:h-full">
              <Card className="h-full flex flex-col animate-in fade-in-0">
                <CardHeader className="flex-row items-start justify-between space-y-0">
                  <div className="space-y-1">
	                    <CardTitle>Zip-Level Map</CardTitle>
                    <CardDescription>
                      Filtered view. Size = {zipSizeLabel}; color = {zipColorLabel}. Mapped {zipMappedCount}/{zipUniqueCount} ZIPs
                      ({zipRowsCount} rows with ZIP).
                    </CardDescription>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <Select value={zipSizeMetric} onValueChange={(v) => setZipSizeMetric(v as typeof zipSizeMetric)}>
                        <SelectTrigger className="h-8 w-[160px]">
                          <SelectValue placeholder="Bubble size" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="avgRent">Size: Avg rent</SelectItem>
                          <SelectItem value="avgRentBurdenPct">Size: Avg rent burden</SelectItem>
                          <SelectItem value="avgNdi">Size: Avg NDI</SelectItem>
                          <SelectItem value="avgHealthcareOutOfPocketYearly">Size: Avg OOP</SelectItem>
                        </SelectContent>
                      </Select>
                      <Select value={zipColorMetric} onValueChange={(v) => setZipColorMetric(v as typeof zipColorMetric)}>
                        <SelectTrigger className="h-8 w-[170px]">
                          <SelectValue placeholder="Bubble color" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="avgStress">Color: Avg stress</SelectItem>
                          <SelectItem value="avgRentBurdenPct">Color: Avg rent burden</SelectItem>
                          <SelectItem value="avgNdi">Color: Avg NDI</SelectItem>
                          <SelectItem value="avgHealthcareOutOfPocketYearly">Color: Avg OOP</SelectItem>
                          <SelectItem value="avgHealthcarePlanSentiment">Color: Insurance sentiment</SelectItem>
                        </SelectContent>
                      </Select>
                      <Badge className="bg-muted/30">{filtered.length} responses</Badge>
                    </div>
                  </div>
	                </CardHeader>
	                <CardContent className="flex-1 pt-0">
	                  <div className="relative h-full min-h-[440px] overflow-hidden rounded-xl border border-border/60">
		                    <div className="absolute left-3 top-3 z-[900] w-[300px] max-w-[calc(100%-1.5rem)]">
		                      <div className="rounded-xl border border-border/60 bg-background/70 p-3 text-xs text-foreground shadow-sm backdrop-blur">
	                        <div className="flex items-start justify-between gap-2">
	                          <div className="flex items-center gap-2 font-medium">
	                            <SlidersHorizontal className="h-3.5 w-3.5 opacity-80" />
	                            Filters
	                          </div>
	                          <Button
	                            type="button"
	                            variant="ghost"
	                            size="icon"
	                            className="h-7 w-7"
	                            onClick={() => setFiltersOpen((v) => !v)}
	                            aria-label={filtersOpen ? "Collapse filters" : "Expand filters"}
	                            title={filtersOpen ? "Collapse filters" : "Expand filters"}
	                          >
	                            <ChevronDown className={cn("h-4 w-4 transition-transform", filtersOpen ? "rotate-180" : "")} />
	                          </Button>
	                        </div>

	                        {filtersOpen ? (
	                          <div className="mt-3 grid gap-3">
	                            <MultiSelect
	                              label="Department"
	                              options={departments}
	                              value={departmentFilter}
	                              onChange={setDepartmentFilter}
	                            />

	                            <div className="flex w-full flex-col gap-2">
	                              <div className="text-xs font-medium text-muted-foreground">Residency</div>
	                              <Select value={residencyFilter} onValueChange={(v) => setResidencyFilter(v as ResidencyFilter)}>
	                                <SelectTrigger className="h-9">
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
	                            </div>
	                          </div>
	                        ) : (
	                          <div className="mt-2 text-xs text-muted-foreground">
	                            {departmentFilter.length ? `Departments: ${departmentFilter.length}` : "Departments: All"} ·{" "}
	                            {residencyFilter === "All" ? "Residency: All" : `Residency: ${residencyFilter}`} ·{" "}
	                            {isFullStressRange ? "Stress: 1–10" : `Stress: ${stressRange[0]}–${stressRange[1]}`}
	                          </div>
	                        )}
	                      </div>
	                    </div>

	                    <div className="pointer-events-none absolute right-3 top-3 z-[400] w-[240px] rounded-xl border border-border/60 bg-background/70 p-3 text-xs text-foreground shadow-sm backdrop-blur">
	                      <div className="font-medium">Legend</div>
	                      <div className="mt-2 space-y-2">
	                        <div>
                          <div className="text-muted-foreground">Size: {zipSizeLabel}</div>
                          <div className="mt-1 flex items-center justify-between">
                            <span>
                              {mapSizeExtent
                                ? formatMapMetric(
                                    zipSizeMetric === "avgRent"
                                      ? "avgRent"
                                      : zipSizeMetric === "avgRentBurdenPct"
                                        ? "avgRentBurdenPct"
                                        : zipSizeMetric === "avgHealthcareOutOfPocketYearly"
                                          ? "avgHealthcareOutOfPocketYearly"
                                          : "avgNdi",
                                    mapSizeExtent.min
                                  )
                                : "—"}
                            </span>
                            <span>
                              {mapSizeExtent
                                ? formatMapMetric(
                                    zipSizeMetric === "avgRent"
                                      ? "avgRent"
                                      : zipSizeMetric === "avgRentBurdenPct"
                                        ? "avgRentBurdenPct"
                                        : zipSizeMetric === "avgHealthcareOutOfPocketYearly"
                                          ? "avgHealthcareOutOfPocketYearly"
                                          : "avgNdi",
                                    mapSizeExtent.max
                                  )
                                : "—"}
                            </span>
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Color: {zipColorLabel}</div>
                          <div className="mt-1 h-2 w-full rounded-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-500 opacity-80" />
                          <div className="mt-1 flex items-center justify-between">
                            <span>
                              {mapColorExtent
                                ? formatMapMetric(
                                    zipColorMetric === "avgStress"
                                      ? "avgStress"
                                      : zipColorMetric === "avgRentBurdenPct"
                                        ? "avgRentBurdenPct"
                                        : zipColorMetric === "avgHealthcareOutOfPocketYearly"
                                          ? "avgHealthcareOutOfPocketYearly"
                                          : zipColorMetric === "avgHealthcarePlanSentiment"
                                            ? "avgHealthcarePlanSentiment"
                                            : "avgNdi",
                                    mapColorExtent.min
                                  )
                                : "—"}
                            </span>
                            <span>
                              {mapColorExtent
                                ? formatMapMetric(
                                    zipColorMetric === "avgStress"
                                      ? "avgStress"
                                      : zipColorMetric === "avgRentBurdenPct"
                                        ? "avgRentBurdenPct"
                                        : zipColorMetric === "avgHealthcareOutOfPocketYearly"
                                          ? "avgHealthcareOutOfPocketYearly"
                                          : zipColorMetric === "avgHealthcarePlanSentiment"
                                            ? "avgHealthcarePlanSentiment"
                                            : "avgNdi",
                                    mapColorExtent.max
                                  )
                                : "—"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
	                    <MapContainer center={[40.7608, -111.891]} zoom={12} zoomControl={false} className="h-full w-full">
	                      <TileLayer
	                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
	                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
	                      />
	                      <ZoomControl position="topright" />
	                      <FitBounds bounds={mapBounds} />
	                      {mapPoints.map((p) => {
	                        const sizeValue =
	                          zipSizeMetric === "avgRent"
	                            ? p.avgRent
                            : zipSizeMetric === "avgRentBurdenPct"
                              ? p.avgRentBurdenPct
                              : zipSizeMetric === "avgHealthcareOutOfPocketYearly"
                                ? p.avgHealthcareOutOfPocketYearly
                                : p.avgNdi
                        const colorValue =
                          zipColorMetric === "avgStress"
                            ? p.avgStress
                            : zipColorMetric === "avgRentBurdenPct"
                              ? p.avgRentBurdenPct
                              : zipColorMetric === "avgHealthcareOutOfPocketYearly"
                                ? p.avgHealthcareOutOfPocketYearly
                                : zipColorMetric === "avgHealthcarePlanSentiment"
                                  ? p.avgHealthcarePlanSentiment
                                  : p.avgNdi
	
	                        const radiusM = (() => {
	                          const base = mapBaseRadiusM
	                          if (sizeValue == null || !mapSizeExtent) return clamp(base, 900, 8_000)
	                          const denom = mapSizeExtent.max - mapSizeExtent.min
	                          const t = denom === 0 ? 0.5 : (sizeValue - mapSizeExtent.min) / denom
	                          const mult = 0.75 + clamp(t, 0, 1) * 0.85
	                          return clamp(base * mult, 900, 8_000)
	                        })()

                        const hue = (() => {
                          if (colorValue == null) return 200
                          if (zipColorMetric === "avgStress") {
                            const t = clamp((colorValue - 1) / 9, 0, 1)
                            return 120 - t * 120
                          }
                          if (zipColorMetric === "avgRentBurdenPct") {
                            const t = clamp(colorValue / 60, 0, 1)
                            return 120 - t * 120
                          }
                          if (zipColorMetric === "avgHealthcareOutOfPocketYearly") {
                            const t = clamp(colorValue / 5_000, 0, 1)
                            return 120 - t * 120
                          }
                          if (zipColorMetric === "avgHealthcarePlanSentiment") {
                            const t = clamp((colorValue - 1) / 4, 0, 1)
                            return t * 120
                          }
                          const t = clamp((colorValue + 250) / 1000, 0, 1)
                          return t * 120
                        })()

	                        const color = `hsl(${hue} 85% 55%)`
	                        return (
	                          <Circle
	                            key={p.zip}
	                            center={[p.lat, p.lon]}
	                            radius={radiusM}
	                            pathOptions={{ color, fillColor: color, fillOpacity: 0.28, opacity: 0.9, weight: 1 }}
	                          >
	                            <LeafletTooltip direction="top">
	                              <div className="text-xs">
	                                <div className="font-medium">ZIP {p.zip}</div>
                                <div>n={p.count}</div>
                                <div>Avg rent: {p.avgRent == null ? "—" : formatCurrency(p.avgRent)}</div>
                                <div>Avg rent burden: {p.avgRentBurdenPct == null ? "—" : formatPct(p.avgRentBurdenPct)}</div>
                                <div>Avg NDI: {p.avgNdi == null ? "—" : formatCurrency(p.avgNdi)}</div>
                                <div>
                                  Avg OOP:{" "}
                                  {p.avgHealthcareOutOfPocketYearly == null ? "—" : formatCurrency(p.avgHealthcareOutOfPocketYearly)}
                                </div>
                                <div>
                                  Insurance sentiment:{" "}
                                  {p.avgHealthcarePlanSentiment == null ? "—" : p.avgHealthcarePlanSentiment.toFixed(1)}
                                </div>
	                                <div>Avg stress: {p.avgStress == null ? "—" : p.avgStress.toFixed(1)}</div>
	                              </div>
	                            </LeafletTooltip>
	                          </Circle>
	                        )
	                      })}
	                    </MapContainer>
                  </div>
                </CardContent>
              </Card>
            </main>

	            <aside className="order-2 lg:h-full lg:overflow-auto pretty-scrollbar">
	              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:content-start">
	                <Card className="animate-in fade-in-0 lg:col-span-2">
	                  <CardHeader>
	                    <CardTitle>Filtered Summaries</CardTitle>
	                    <CardDescription>
	                      Updates with the filters. Charts show distribution and relationships in the filtered slice.
	                    </CardDescription>
	                  </CardHeader>
	                </Card>

	                <div className="space-y-4">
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

	                  <Card className="animate-in fade-in-0">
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

	                <div className="space-y-4">

		                <Card className="animate-in fade-in-0">
		                  <CardHeader>
		                    <CardTitle>Advocacy KPIs</CardTitle>
	                    <CardDescription>Shareable “how many are above the line” metrics in the filtered slice.</CardDescription>
	                  </CardHeader>
                  <CardContent className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-xs text-muted-foreground">Rent-burdened ({">"}30%)</div>
                      <div className="mt-1 text-xl font-semibold">{pctRentBurdened == null ? "—" : formatPct(pctRentBurdened)}</div>
                      <div className="mt-1 text-xs text-muted-foreground">n={rentBurdenCoverage}</div>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-xs text-muted-foreground">Severely burdened ({">"}50%)</div>
                      <div className="mt-1 text-xl font-semibold">
                        {pctSevereRentBurdened == null ? "—" : formatPct(pctSevereRentBurdened)}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">n={rentBurdenCoverage}</div>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-xs text-muted-foreground">Negative NDI ({ "<" }$0)</div>
                      <div className="mt-1 text-xl font-semibold">{pctNegativeNdi == null ? "—" : formatPct(pctNegativeNdi)}</div>
                      <div className="mt-1 text-xs text-muted-foreground">n={ndiCoverage}</div>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div className="text-xs text-muted-foreground">High stress (≥8)</div>
                      <div className="mt-1 text-xl font-semibold">{pctHighStress == null ? "—" : formatPct(pctHighStress)}</div>
                      <div className="mt-1 text-xs text-muted-foreground">n={stressCoverage}</div>
                    </div>
		                  </CardContent>
		                </Card>

		                <Card className="animate-in fade-in-0">
		                  <CardHeader>
		                    <CardTitle>Raise Pipeline</CardTitle>
		                    <CardDescription>How often students discuss salary, ask, and receive raises (filtered slice).</CardDescription>
		                  </CardHeader>
		                  <CardContent className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Discuss salary with peers</div>
	                      <div className="mt-1 text-xl font-semibold">
	                        {pctDiscussSalary == null ? "—" : formatPct(pctDiscussSalary)}
	                      </div>
	                      <div className="mt-1 text-xs text-muted-foreground">n={raiseDiscussCoverage}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Asked for a raise</div>
	                      <div className="mt-1 text-xl font-semibold">{pctAskedRaise == null ? "—" : formatPct(pctAskedRaise)}</div>
	                      <div className="mt-1 text-xs text-muted-foreground">n={raiseAskCoverage}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Received a raise</div>
	                      <div className="mt-1 text-xl font-semibold">
	                        {pctReceivedRaise == null ? "—" : formatPct(pctReceivedRaise)}
	                      </div>
	                      <div className="mt-1 text-xs text-muted-foreground">n={raiseReceiveCoverage}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Success rate among askers</div>
	                      <div className="mt-1 text-xl font-semibold">
	                        {raiseSuccessRateAmongAskers == null ? "—" : formatPct(raiseSuccessRateAmongAskers)}
	                      </div>
	                      <div className="mt-1 text-xs text-muted-foreground">
	                        Based on rows where <span className="text-foreground/80">asked</span> = Yes
	                      </div>
	                    </div>
		                  </CardContent>
		                </Card>
		                </div>
		                
		                <Card className="animate-in fade-in-0 lg:col-span-2">
		                  <CardHeader>
		                    <CardTitle>Healthcare Costs</CardTitle>
		                    <CardDescription>
		                      Out-of-pocket summary + insurance sentiment distribution (filtered slice). Use “Relationships” for scatter views.
	                    </CardDescription>
	                  </CardHeader>
                  <CardContent className="grid grid-cols-1 gap-4 pt-0">
                    <div className="grid grid-cols-1 gap-3 pt-4 text-sm sm:grid-cols-3">
                      <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                        <div className="text-xs text-muted-foreground">Median yearly OOP</div>
                        <div className="mt-1 text-xl font-semibold">
                          {medianOopYearly == null ? "—" : formatCurrency(medianOopYearly)}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">n={oopCoverage}</div>
                      </div>
                      <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                        <div className="text-xs text-muted-foreground">% OOP &gt; $1000</div>
                        <div className="mt-1 text-xl font-semibold">{pctOopOver1000 == null ? "—" : formatPct(pctOopOver1000)}</div>
                        <div className="mt-1 text-xs text-muted-foreground">n={oopCoverage}</div>
                      </div>
                      <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                        <div className="text-xs text-muted-foreground">Avg sentiment (1–5)</div>
                        <div className="mt-1 text-xl font-semibold">
                          {avgInsuranceSentiment == null ? "—" : avgInsuranceSentiment.toFixed(1)}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">n={sentimentCoverage}</div>
                      </div>
                    </div>

	                    <div className="rounded-xl border border-border/60 bg-muted/10 p-3 pb-0 flex flex-col">
	                      <div className="mb-2">
	                        <div className="text-sm font-medium">Insurance Sentiment Distribution</div>
	                        <div className="text-xs text-muted-foreground">1 = worst, 5 = best (n={sentimentCoverage})</div>
	                      </div>
	                      <div className="mt-auto h-[330px]">
	                        <ResponsiveContainer width="100%" height="100%">
	                          <BarChart data={insuranceSentimentHistogram} margin={{ top: 10, right: 10, bottom: 55, left: 10 }}>
                            <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
	                            <XAxis dataKey="label" tickMargin={6} />
	                            <YAxis allowDecimals={false} width={34} />
                            <Tooltip wrapperStyle={{ outline: "none" }} content={<DistributionTooltip metric="insuranceSentiment" />} />
                            <Bar dataKey="count" radius={[10, 10, 0, 0]}>
                              {insuranceSentimentHistogram.map((b, i) => {
                                const fill =
                                  b.start <= 2
                                    ? "hsl(var(--destructive))"
                                    : b.start === 3
                                      ? "hsl(38 92% 50%)"
                                      : "hsl(142 70% 45%)"
                                return <Cell key={`${i}-${b.label}`} fill={fill} />
                              })}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </CardContent>
                </Card>

	                <Card className="animate-in fade-in-0">
	                  <CardHeader className="flex-row items-start justify-between space-y-0">
	                    <div className="space-y-1">
		                      <CardTitle>Multi-Select Breakdown</CardTitle>
		                      <CardDescription>
		                        Groups overlap (a respondent can appear in multiple bars). Bars with n&lt;2 are hidden.
		                      </CardDescription>
	                    </div>
	                    <div className="flex flex-wrap items-center justify-end gap-2">
	                      <Select
	                        value={multiBreakdownField}
	                        onValueChange={(v) => setMultiBreakdownField(v as typeof multiBreakdownField)}
	                      >
	                        <SelectTrigger className="h-8 w-[170px]">
	                          <SelectValue placeholder="Field" />
	                        </SelectTrigger>
		                        <SelectContent>
		                          <SelectItem value="fundingSources">Funding</SelectItem>
		                          <SelectItem value="insuranceTypes">Insurance</SelectItem>
		                        </SelectContent>
		                      </Select>
	                      <Select
	                        value={multiBreakdownMetric}
	                        onValueChange={(v) => setMultiBreakdownMetric(v as typeof multiBreakdownMetric)}
	                      >
		                        <SelectTrigger className="h-8 w-[170px]">
		                          <SelectValue placeholder="Metric" />
		                        </SelectTrigger>
		                        <SelectContent>
		                          <SelectItem value="count">Count</SelectItem>
		                          <SelectItem value="rentBurden">Rent Burden</SelectItem>
		                          <SelectItem value="ndi">NDI</SelectItem>
		                          <SelectItem value="stress">Stress</SelectItem>
		                          <SelectItem value="rent">Rent</SelectItem>
		                          <SelectItem value="oopYearly">Yearly OOP</SelectItem>
		                          <SelectItem value="insuranceSentiment">Insurance Sentiment</SelectItem>
		                        </SelectContent>
		                      </Select>
		                      <Select
		                        value={multiBreakdownSort}
		                        onValueChange={(v) => setMultiBreakdownSort(v as typeof multiBreakdownSort)}
		                      >
		                      <SelectTrigger className="h-8 w-[145px]">
		                        <SelectValue placeholder="Sort" />
		                      </SelectTrigger>
		                      <SelectContent>
		                        <SelectItem value="value">Value</SelectItem>
		                          <SelectItem value="n">n</SelectItem>
		                        <SelectItem value="coverage">Coverage</SelectItem>
		                        <SelectItem value="alpha">A–Z</SelectItem>
			                      </SelectContent>
			                    </Select>
		                    </div>
		                  </CardHeader>
		                  <CardContent className="h-[360px] pt-0 pb-0">
		                    {!multiAgg.length ? (
		                      <div className="pt-6 text-sm text-muted-foreground">
		                        No multi-select groups with enough data in the current filters.
		                      </div>
		                    ) : (
		                      <ResponsiveContainer width="100%" height="100%">
		                        <BarChart data={multiAgg} margin={{ top: 10, right: 10, bottom: 55, left: 10 }}>
		                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
		                          <XAxis
		                            dataKey="key"
		                            interval={0}
		                            angle={-30}
		                            textAnchor="end"
		                            height={70}
		                            tickFormatter={(v) => formatCategoryLabel(String(v))}
		                            tick={{ fontSize: 11 }}
		                          />
	                          <YAxis
	                            allowDecimals={multiBreakdownMetric === "insuranceSentiment"}
	                            tickFormatter={(v) => {
	                              const n = Number(v)
	                              if (!Number.isFinite(n)) return ""
	                              if (multiBreakdownMetric === "count") return String(Math.round(n))
	                              if (multiBreakdownMetric === "rentBurden") return `${Math.round(n)}%`
	                              if (multiBreakdownMetric === "stress") return n.toFixed(0)
	                              if (multiBreakdownMetric === "insuranceSentiment") return n.toFixed(1)
	                              return formatCurrency(n, { compact: true })
	                            }}
	                            width={multiBreakdownMetric === "insuranceSentiment" ? 34 : multiBreakdownMetric === "count" ? 34 : 58}
	                          />
	                          <Tooltip
	                            wrapperStyle={{ outline: "none" }}
	                            content={({ active, payload }) => {
	                              if (!active || !payload?.length) return null
	                              const p = payload?.[0]?.payload as
	                                | { key?: string; count?: number; coverage?: number; value?: number | null }
	                                | undefined
	                              if (!p) return null
	                              const valueText =
	                                typeof p.value !== "number" || !Number.isFinite(p.value)
	                                  ? "—"
	                                  : multiBreakdownMetric === "count"
	                                    ? String(Math.round(p.value))
	                                    : multiBreakdownMetric === "rentBurden"
	                                    ? formatPct(p.value)
	                                    : multiBreakdownMetric === "stress" || multiBreakdownMetric === "insuranceSentiment"
	                                      ? p.value.toFixed(1)
	                                      : formatCurrency(p.value)
	                              return (
	                                <div className="rounded-xl border border-border/60 bg-card/95 p-3 text-sm text-card-foreground shadow-md backdrop-blur">
	                                  <div className="flex items-center justify-between gap-4">
		                                    <div className="text-muted-foreground">{formatCategoryLabel(p.key ?? "—")}</div>
	                                    <div className="font-medium">{valueText}</div>
	                                  </div>
	                                  <div className="mt-1 text-xs text-muted-foreground">
	                                    group rows n={p.count ?? 0} • metric coverage n={p.coverage ?? 0}
	                                  </div>
	                                </div>
	                              )
	                            }}
	                          />
	                          <Bar dataKey="value" radius={[10, 10, 0, 0]}>
	                            {multiAgg.map((d, i) => {
	                              const v = d.value
	                              const fill =
	                                typeof v !== "number" || !Number.isFinite(v)
	                                  ? "hsl(var(--muted-foreground))"
	                                  : multiBreakdownMetric === "count"
	                                    ? "hsl(var(--primary))"
	                                    : multiBreakdownMetric === "rentBurden"
	                                    ? v >= 50
	                                      ? "hsl(var(--destructive))"
	                                      : v >= 30
	                                        ? "hsl(38 92% 50%)"
	                                        : "hsl(142 70% 45%)"
	                                    : multiBreakdownMetric === "stress"
	                                      ? v >= 8
	                                        ? "hsl(var(--destructive))"
	                                        : v >= 6
	                                          ? "hsl(38 92% 50%)"
	                                          : "hsl(142 70% 45%)"
	                                      : multiBreakdownMetric === "insuranceSentiment"
	                                        ? v <= 2
	                                          ? "hsl(var(--destructive))"
	                                          : v < 4
	                                            ? "hsl(38 92% 50%)"
	                                            : "hsl(142 70% 45%)"
	                                        : multiBreakdownMetric === "oopYearly"
	                                          ? v >= 3_000
	                                            ? "hsl(var(--destructive))"
	                                            : v >= 1_000
	                                              ? "hsl(38 92% 50%)"
	                                              : "hsl(142 70% 45%)"
	                                          : multiBreakdownMetric === "ndi"
	                                            ? v < 0
	                                              ? "hsl(var(--destructive))"
	                                              : v >= 500
	                                                ? "hsl(142 70% 45%)"
	                                                : "hsl(var(--primary))"
	                                            : "hsl(var(--primary))"
	                              return <Cell key={`${i}-${d.key}`} fill={fill} />
	                            })}
	                          </Bar>
	                        </BarChart>
	                      </ResponsiveContainer>
	                    )}
	                  </CardContent>
	                </Card>

		                <Card className="animate-in fade-in-0">
		                  <CardHeader className="flex-row items-start justify-between space-y-0">
		                    <div className="space-y-1">
		                      <CardTitle>Roommates Story</CardTitle>
		                      <CardDescription>
		                        Fixed categories for housing setup. {roommatesStory.delta == null ? "" : `No-roommates vs 1-roommate Δ: ${
		                          roommatesMetric === "rentBurden"
	                            ? `${roommatesStory.delta.toFixed(1)}%`
	                            : formatSignedCurrency(roommatesStory.delta)
	                        }`}
	                      </CardDescription>
	                    </div>
		                    <Select
		                      value={roommatesMetric}
		                      onValueChange={(v) => setRoommatesMetric(v as typeof roommatesMetric)}
		                    >
		                      <SelectTrigger className="h-8 w-[170px] whitespace-nowrap">
		                        <SelectValue placeholder="Metric" />
		                      </SelectTrigger>
		                      <SelectContent>
		                        <SelectItem value="rentBurden">Rent Burden</SelectItem>
		                        <SelectItem value="rent">Rent</SelectItem>
		                        <SelectItem value="ndi">NDI</SelectItem>
		                      </SelectContent>
		                    </Select>
	                  </CardHeader>
	                  <CardContent className="h-[360px] pt-0 pb-0">
	                    {!roommatesStory.rows.length ? (
	                      <div className="pt-6 text-sm text-muted-foreground">No roommate-category data in the current filters.</div>
	                    ) : (
	                      <ResponsiveContainer width="100%" height="100%">
	                        <BarChart data={roommatesStory.rows} margin={{ top: 10, right: 10, bottom: 55, left: 10 }}>
	                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
	                          <XAxis
	                            dataKey="key"
	                            interval={0}
	                            angle={-30}
	                            textAnchor="end"
	                            height={70}
	                            tick={{ fontSize: 11 }}
	                          />
	                          <YAxis
	                            allowDecimals={false}
	                            tickFormatter={(v) => {
	                              const n = Number(v)
	                              if (!Number.isFinite(n)) return ""
	                              if (roommatesMetric === "rentBurden") return `${Math.round(n)}%`
	                              return formatCurrency(n, { compact: true })
	                            }}
	                            width={58}
	                          />
	                          <Tooltip wrapperStyle={{ outline: "none" }} content={<GroupTooltip metric={roommatesMetric === "rent" ? "rent" : roommatesMetric === "ndi" ? "ndi" : "rentBurden"} />} />
	                          <Bar dataKey="value" radius={[10, 10, 0, 0]}>
	                            {roommatesStory.rows.map((d, i) => {
	                              const v = d.value
	                              const fill =
	                                typeof v !== "number" || !Number.isFinite(v)
	                                  ? "hsl(var(--muted-foreground))"
	                                  : roommatesMetric === "rentBurden"
	                                    ? v >= 50
	                                      ? "hsl(var(--destructive))"
	                                      : v >= 30
	                                        ? "hsl(38 92% 50%)"
	                                        : "hsl(142 70% 45%)"
	                                    : roommatesMetric === "ndi"
	                                      ? v < 0
	                                        ? "hsl(var(--destructive))"
	                                        : v >= 500
	                                          ? "hsl(142 70% 45%)"
	                                          : "hsl(var(--primary))"
	                                      : "hsl(var(--primary))"
	                              return <Cell key={`${i}-${d.key}`} fill={fill} />
	                            })}
	                          </Bar>
	                        </BarChart>
	                      </ResponsiveContainer>
	                    )}
	                  </CardContent>
	                </Card>

		                <Card className="animate-in fade-in-0">
		                  <CardHeader className="flex-row items-start justify-between space-y-0">
		                    <div className="space-y-1">
		                      <CardTitle>Group Comparison</CardTitle>
		                      <CardDescription>Compare averages across categories (small n is expected).</CardDescription>
	                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
	                      <Select value={groupByField} onValueChange={(v) => setGroupByField(v as typeof groupByField)}>
	                        <SelectTrigger className="h-8 w-[170px] whitespace-nowrap">
	                          <SelectValue placeholder="Group by" />
	                        </SelectTrigger>
	                      <SelectContent>
	                        <SelectItem value="roommates">Roommates</SelectItem>
	                        <SelectItem value="residency">Residency</SelectItem>
	                        <SelectItem value="dependents">Dependents</SelectItem>
	                        <SelectItem value="externalSupport">External Support</SelectItem>
	                        <SelectItem value="parkingPermit">Parking</SelectItem>
	                      </SelectContent>
	                    </Select>
	                      <Select value={groupMetric} onValueChange={(v) => setGroupMetric(v as typeof groupMetric)}>
	                        <SelectTrigger className="h-8 w-[170px] whitespace-nowrap">
	                          <SelectValue placeholder="Metric" />
	                        </SelectTrigger>
	                        <SelectContent>
	                          <SelectItem value="rentBurden">Rent Burden</SelectItem>
	                          <SelectItem value="ndi">NDI</SelectItem>
	                          <SelectItem value="stress">Stress</SelectItem>
	                          <SelectItem value="rent">Rent</SelectItem>
	                          <SelectItem value="oopYearly">Yearly OOP</SelectItem>
	                          <SelectItem value="insuranceSentiment">Insurance Sentiment</SelectItem>
	                        </SelectContent>
	                      </Select>
                    </div>
                  </CardHeader>
                  <CardContent className="h-[360px] pt-0 pb-0">
                    {!groupAgg.length ? (
                      <div className="pt-6 text-sm text-muted-foreground">No rows with this grouping field in the current filters.</div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={groupAgg} margin={{ top: 10, right: 10, bottom: 55, left: 10 }}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis
                            dataKey="key"
                            interval={0}
                            angle={-30}
                            textAnchor="end"
                            height={70}
                            tick={{ fontSize: 11 }}
                          />
                          <YAxis
                            allowDecimals={groupMetric === "stress" || groupMetric === "insuranceSentiment"}
                            tickFormatter={(v) => {
                              const n = Number(v)
                              if (!Number.isFinite(n)) return ""
                              if (groupMetric === "rentBurden") return `${Math.round(n)}%`
                              if (groupMetric === "stress") return n.toFixed(0)
                              if (groupMetric === "insuranceSentiment") return n.toFixed(1)
                              return formatCurrency(n, { compact: true })
                            }}
                            width={groupMetric === "insuranceSentiment" ? 34 : 58}
                          />
                          <Tooltip wrapperStyle={{ outline: "none" }} content={<GroupTooltip metric={groupMetric} />} />
                          <Bar dataKey="value" radius={[10, 10, 0, 0]}>
                            {groupAgg.map((d, i) => {
                              const v = d.value
                              const fill =
                                typeof v !== "number" || !Number.isFinite(v)
                                  ? "hsl(var(--muted-foreground))"
                                  : groupMetric === "rentBurden"
                                    ? v >= 50
                                      ? "hsl(var(--destructive))"
                                      : v >= 30
                                        ? "hsl(38 92% 50%)"
                                        : "hsl(142 70% 45%)"
                                    : groupMetric === "stress"
                                      ? v >= 8
                                        ? "hsl(var(--destructive))"
                                        : v >= 6
                                          ? "hsl(38 92% 50%)"
                                          : "hsl(142 70% 45%)"
                                      : groupMetric === "insuranceSentiment"
                                        ? v <= 2
                                          ? "hsl(var(--destructive))"
                                          : v < 4
                                            ? "hsl(38 92% 50%)"
                                            : "hsl(142 70% 45%)"
                                        : groupMetric === "oopYearly"
                                          ? v >= 3_000
                                            ? "hsl(var(--destructive))"
                                            : v >= 1_000
                                              ? "hsl(38 92% 50%)"
                                              : "hsl(142 70% 45%)"
                                      : groupMetric === "ndi"
                                        ? v < 0
                                          ? "hsl(var(--destructive))"
                                          : v >= 500
                                            ? "hsl(142 70% 45%)"
                                            : "hsl(var(--primary))"
                                        : "hsl(var(--primary))"
                              return <Cell key={`${i}-${d.key}`} fill={fill} />
                            })}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>

	                <Card className="animate-in fade-in-0 lg:col-span-2">
	                  <CardHeader className="flex-row items-start justify-between space-y-0">
	                    <div className="space-y-1">
	                      <CardTitle>{distribution.title}</CardTitle>
                      <CardDescription>
                        {distribution.description} {distribution.coverage ? `(n=${distribution.coverage})` : ""}
                      </CardDescription>
                    </div>
                    <Select
                      value={distributionMetric}
                      onValueChange={(v) => setDistributionMetric(v as typeof distributionMetric)}
                    >
                      <SelectTrigger className="h-8 w-[180px]">
                        <SelectValue placeholder="Distribution" />
                      </SelectTrigger>
	                      <SelectContent>
	                        <SelectItem value="rentBurden">Rent Burden</SelectItem>
	                        <SelectItem value="stress">Stress</SelectItem>
	                        <SelectItem value="ndi">NDI</SelectItem>
	                      </SelectContent>
	                    </Select>
	                  </CardHeader>
	                  <CardContent className="h-[360px] pt-0 pb-0">
	                    <ResponsiveContainer width="100%" height="100%">
	                      <BarChart data={distribution.bins} margin={{ top: 10, right: 10, bottom: 55, left: 10 }}>
	                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
	                        <XAxis
	                          dataKey="label"
	                          interval={0}
	                          angle={-30}
	                          textAnchor="end"
	                          height={70}
	                          tick={{ fontSize: 11 }}
	                        />
	                        <YAxis
	                          allowDecimals={false}
	                          width={34}
	                          domain={distributionMetric === "rentBurden" ? [0, rentBurdenDistributionAxisMax ?? 10] : undefined}
	                          ticks={distributionMetric === "rentBurden" ? rentBurdenDistributionTicks ?? undefined : undefined}
	                          interval={distributionMetric === "rentBurden" ? 0 : undefined}
	                        />
                        <Tooltip
                          wrapperStyle={{ outline: "none" }}
                          content={<DistributionTooltip metric={distributionMetric} />}
                        />
                        <Bar dataKey="count" radius={[10, 10, 0, 0]}>
                          {distribution.bins.map((b, i) => {
                            const fill =
                              distributionMetric === "stress"
                                ? b.start >= 8
                                  ? "hsl(var(--destructive))"
                                  : b.start >= 6
                                    ? "hsl(38 92% 50%)"
                                    : "hsl(142 70% 45%)"
                                : distributionMetric === "ndi"
                                  ? b.end <= 0
                                    ? "hsl(var(--destructive))"
                                    : b.start >= 500
                                      ? "hsl(142 70% 45%)"
                                      : "hsl(var(--primary))"
                                  : b.start >= 50
                                    ? "hsl(var(--destructive))"
                                    : b.start >= 30
                                      ? "hsl(38 92% 50%)"
                                      : "hsl(142 70% 45%)"
                            return <Cell key={`${i}-${b.label}`} fill={fill} />
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

	                <Card className="animate-in fade-in-0 lg:col-span-2">
	                  <CardHeader className="flex-row items-start justify-between space-y-0">
	                    <div className="space-y-1">
	                      <CardTitle>Relationships</CardTitle>
                      <CardDescription>
                        {relationshipView === "rentBurdenStress"
                          ? `x = rent burden %, y = stress (1–10). r=${corr == null ? "—" : corr.toFixed(2)} (n=${scatterData.length})`
                          : relationshipView === "ndiStress"
                            ? `x = monthly NDI, y = stress (1–10). r=${ndiStressCorr == null ? "—" : ndiStressCorr.toFixed(2)} (n=${ndiStressData.length})`
                            : relationshipView === "oopStress"
                              ? `x = yearly out-of-pocket, y = stress (1–10). r=${oopStressCorr == null ? "—" : oopStressCorr.toFixed(2)} (n=${oopStressData.length})`
                              : relationshipView === "oopSentiment"
                                ? `x = yearly out-of-pocket, y = sentiment (1–5). r=${oopSentimentCorr == null ? "—" : oopSentimentCorr.toFixed(2)} (n=${oopSentimentData.length})`
                                : `x = sentiment (1–5), y = stress (1–10). r=${sentimentStressCorr == null ? "—" : sentimentStressCorr.toFixed(2)} (n=${sentimentStressData.length})`}
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <Select value={relationshipView} onValueChange={(v) => setRelationshipView(v as typeof relationshipView)}>
                        <SelectTrigger className="h-8 w-[200px]">
                          <SelectValue placeholder="Relationship" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="rentBurdenStress">Rent burden vs stress</SelectItem>
                          <SelectItem value="ndiStress">NDI vs stress</SelectItem>
                          <SelectItem value="oopStress">OOP vs stress</SelectItem>
                          <SelectItem value="oopSentiment">OOP vs sentiment</SelectItem>
                          <SelectItem value="sentimentStress">Sentiment vs stress</SelectItem>
                        </SelectContent>
                      </Select>
                      <Select value={relationshipColorBy} onValueChange={(v) => setRelationshipColorBy(v as typeof relationshipColorBy)}>
                        <SelectTrigger className="h-8 w-[170px]">
                          <SelectValue placeholder="Color" />
                        </SelectTrigger>
                        <SelectContent>
	                          <SelectItem value="none">None</SelectItem>
	                          <SelectItem value="department">Department</SelectItem>
	                        </SelectContent>
	                      </Select>
	                    </div>
	                  </CardHeader>
                  <CardContent className="h-[390px] pt-0 pb-0">
                    <ResponsiveContainer width="100%" height="100%">
                      {relationshipView === "rentBurdenStress" ? (
                        <ScatterChart margin={{ top: 18, right: 10, bottom: 18, left: 10 }}>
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
                          {relationshipColorBy === "department" && (
                            <Legend verticalAlign="top" height={24} wrapperStyle={{ fontSize: 11, opacity: 0.9 }} />
                          )}
                          <Tooltip
                            cursor={{ strokeDasharray: "3 3" }}
                            wrapperStyle={{ outline: "none" }}
                            content={<ScatterTooltip />}
                          />
                          {relationshipColorBy === "department" ? (
                            (relationshipDeptSeries ?? []).map((s) => <Scatter key={s.name} name={s.name} data={s.data} fill={s.color} />)
                          ) : (
                            <Scatter name="Responses" data={scatterData} fill="hsl(var(--primary))" />
                          )}
                        </ScatterChart>
                      ) : relationshipView === "ndiStress" ? (
                        <ScatterChart margin={{ top: 18, right: 10, bottom: 18, left: 10 }}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis
                            type="number"
                            dataKey="ndi"
                            domain={ndiAxisDomain}
                            tickFormatter={(v) => formatCurrency(Number(v), { compact: true })}
                            tickMargin={6}
                          />
                          <YAxis
                            type="number"
                            dataKey="stress"
                            domain={[1, 10]}
                            tickFormatter={(v) => String(Math.round(Number(v)))}
                            allowDecimals={false}
                            width={28}
                            tickMargin={6}
                          />
                          <Tooltip
                            cursor={{ strokeDasharray: "3 3" }}
                            wrapperStyle={{ outline: "none" }}
                            content={<NdiScatterTooltip />}
                          />
                          {relationshipColorBy === "department" ? (
                            <>
                              <Legend verticalAlign="top" height={24} wrapperStyle={{ fontSize: 11, opacity: 0.9 }} />
                              {(relationshipDeptSeries ?? []).map((s) => (
                                <Scatter key={s.name} name={s.name} data={s.data} fill={s.color} />
                              ))}
                            </>
                          ) : (
                            <Scatter name="Responses" data={ndiStressData} fill="hsl(var(--primary))" />
                          )}
                        </ScatterChart>
                      ) : relationshipView === "oopStress" ? (
                        <ScatterChart margin={{ top: 18, right: 10, bottom: 18, left: 10 }}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis
                            type="number"
                            dataKey="oopYearly"
                            domain={[0, oopAxisMax]}
                            tickFormatter={(v) => formatCurrency(Number(v), { compact: true })}
                            tickMargin={6}
                          />
                          <YAxis
                            type="number"
                            dataKey="stress"
                            domain={[1, 10]}
                            tickFormatter={(v) => String(Math.round(Number(v)))}
                            allowDecimals={false}
                            width={28}
                            tickMargin={6}
                          />
                          <Tooltip
                            cursor={{ strokeDasharray: "3 3" }}
                            wrapperStyle={{ outline: "none" }}
                            content={<HealthcareScatterTooltip />}
                          />
                          {relationshipColorBy === "department" ? (
                            <>
                              <Legend verticalAlign="top" height={24} wrapperStyle={{ fontSize: 11, opacity: 0.9 }} />
                              {(relationshipDeptSeries ?? []).map((s) => (
                                <Scatter key={s.name} name={s.name} data={s.data} fill={s.color} />
                              ))}
                            </>
                          ) : (
                            <Scatter name="Responses" data={oopStressData} fill="hsl(var(--primary))" />
                          )}
                        </ScatterChart>
                      ) : relationshipView === "oopSentiment" ? (
                        <ScatterChart margin={{ top: 18, right: 10, bottom: 18, left: 10 }}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis
                            type="number"
                            dataKey="oopYearly"
                            domain={[0, oopAxisMax]}
                            tickFormatter={(v) => formatCurrency(Number(v), { compact: true })}
                            tickMargin={6}
                          />
                          <YAxis
                            type="number"
                            dataKey="sentiment"
                            domain={[1, 5]}
                            tickFormatter={(v) => String(Math.round(Number(v)))}
                            allowDecimals={false}
                            width={28}
                            tickMargin={6}
                          />
                          <Tooltip
                            cursor={{ strokeDasharray: "3 3" }}
                            wrapperStyle={{ outline: "none" }}
                            content={<HealthcareOopSentimentTooltip />}
                          />
                          {relationshipColorBy === "department" ? (
                            <>
                              <Legend verticalAlign="top" height={24} wrapperStyle={{ fontSize: 11, opacity: 0.9 }} />
                              {(relationshipDeptSeries ?? []).map((s) => (
                                <Scatter key={s.name} name={s.name} data={s.data} fill={s.color} />
                              ))}
                            </>
                          ) : (
                            <Scatter name="Responses" data={oopSentimentData} fill="hsl(var(--primary))" />
                          )}
                        </ScatterChart>
                      ) : (
                        <ScatterChart margin={{ top: 18, right: 10, bottom: 18, left: 10 }}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis
                            type="number"
                            dataKey="sentiment"
                            domain={[1, 5]}
                            tickFormatter={(v) => String(Math.round(Number(v)))}
                            allowDecimals={false}
                            tickMargin={6}
                          />
                          <YAxis
                            type="number"
                            dataKey="stress"
                            domain={[1, 10]}
                            tickFormatter={(v) => String(Math.round(Number(v)))}
                            allowDecimals={false}
                            width={28}
                            tickMargin={6}
                          />
                          <Tooltip
                            cursor={{ strokeDasharray: "3 3" }}
                            wrapperStyle={{ outline: "none" }}
                            content={<SentimentStressTooltip />}
                          />
                          {relationshipColorBy === "department" ? (
                            <>
                              <Legend verticalAlign="top" height={24} wrapperStyle={{ fontSize: 11, opacity: 0.9 }} />
                              {(relationshipDeptSeries ?? []).map((s) => (
                                <Scatter key={s.name} name={s.name} data={s.data} fill={s.color} />
                              ))}
                            </>
                          ) : (
                            <Scatter name="Responses" data={sentimentStressData} fill="hsl(var(--primary))" />
                          )}
                        </ScatterChart>
                      )}
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

	                <Card className="animate-in fade-in-0 lg:col-span-2">
	                  <CardHeader className="flex-row items-start justify-between space-y-0">
	                    <div className="space-y-1">
		                      <CardTitle>Department Comparison</CardTitle>
	                      <CardDescription>All departments by the selected metric (hides n&lt;2).</CardDescription>
	                    </div>
	                    <div className="flex flex-wrap items-center justify-end gap-2">
		                      <Select value={departmentMetric} onValueChange={(v) => setDepartmentMetric(v as typeof departmentMetric)}>
		                        <SelectTrigger className="h-8 w-[170px] whitespace-nowrap">
		                          <SelectValue placeholder="Metric" />
		                        </SelectTrigger>
		                        <SelectContent>
		                          <SelectItem value="rentBurden">Rent Burden</SelectItem>
		                          <SelectItem value="salary">Salary</SelectItem>
		                          <SelectItem value="semestersTa">TAships</SelectItem>
		                          <SelectItem value="ndi">NDI</SelectItem>
		                          <SelectItem value="stress">Stress</SelectItem>
		                          <SelectItem value="rent">Rent</SelectItem>
		                          <SelectItem value="oopYearly">Yearly OOP</SelectItem>
		                          <SelectItem value="insuranceSentiment">Insurance Sentiment</SelectItem>
		                        </SelectContent>
		                      </Select>
		                      <Select value={departmentSort} onValueChange={(v) => setDepartmentSort(v as typeof departmentSort)}>
		                        <SelectTrigger className="h-8 w-[135px]">
		                          <SelectValue placeholder="Sort" />
		                        </SelectTrigger>
		                        <SelectContent>
		                          <SelectItem value="value">Value</SelectItem>
		                          <SelectItem value="n">n</SelectItem>
		                          <SelectItem value="coverage">Coverage</SelectItem>
		                          <SelectItem value="alpha">A–Z</SelectItem>
		                        </SelectContent>
		                      </Select>
	                    </div>
	                  </CardHeader>
	                  <CardContent className="h-[390px] pt-0 pb-0">
                    {!departmentAgg.length ? (
                      <div className="pt-6 text-sm text-muted-foreground">No departments with enough rows in the current filters.</div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={departmentAgg} margin={{ top: 10, right: 10, bottom: 70, left: 10 }}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis
                            dataKey="key"
                            interval={0}
                            angle={-35}
                            textAnchor="end"
                            height={80}
                            tick={{ fontSize: 11 }}
                          />
	                          <YAxis
	                            allowDecimals={departmentMetric === "insuranceSentiment" || departmentMetric === "semestersTa"}
	                            tickFormatter={(v) => {
	                              const n = Number(v)
	                              if (!Number.isFinite(n)) return ""
	                              if (departmentMetric === "rentBurden") return `${Math.round(n)}%`
	                              if (departmentMetric === "stress") return n.toFixed(0)
	                              if (departmentMetric === "semestersTa") return n.toFixed(1)
	                              if (departmentMetric === "insuranceSentiment") return n.toFixed(1)
	                              return formatCurrency(n, { compact: true })
	                            }}
	                            width={departmentMetric === "insuranceSentiment" ? 34 : departmentMetric === "semestersTa" ? 46 : 58}
	                          />
                          <Tooltip wrapperStyle={{ outline: "none" }} content={<GroupTooltip metric={departmentMetric} />} />
                          <Bar dataKey="value" radius={[10, 10, 0, 0]}>
                            {departmentAgg.map((d, i) => (
                              <Cell key={`${i}-${d.key}`} fill={deptColor(d.key)} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </CardContent>
                </Card>

                <Card className="animate-in fade-in-0">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Home className="h-4 w-4 opacity-80" />
	                      Avg Expenses Breakdown
                    </CardTitle>
                    <CardDescription>Monthly averages across filtered respondents (coverage varies by category).</CardDescription>
                  </CardHeader>
	                  <CardContent className="h-[360px] pt-0 pb-0">
	                    <ResponsiveContainer width="100%" height="100%">
	                      <BarChart data={expenseAverages} margin={{ top: 10, right: 10, bottom: 55, left: 10 }}>
	                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
	                        <XAxis
	                          dataKey="name"
	                          interval={0}
	                          angle={-30}
	                          textAnchor="end"
	                          height={70}
	                          tick={{ fontSize: 11 }}
	                        />
                        <YAxis tickFormatter={(v) => `$${v}`} width={52} />
                        <Tooltip wrapperStyle={{ outline: "none" }} content={<ExpenseTooltip />} />
                        <Bar dataKey="value" fill="hsl(var(--primary))" radius={[10, 10, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card className="animate-in fade-in-0">
                  <CardHeader>
	                  <CardTitle>Expense Coverage</CardTitle>
                    <CardDescription>How many filtered rows have each expense field parsed.</CardDescription>
                  </CardHeader>
		                  <CardContent className="h-[360px] pt-0 pb-0">
	                    <ResponsiveContainer width="100%" height="100%">
	                      <BarChart data={expenseCoverage} margin={{ top: 10, right: 10, bottom: 55, left: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis
                          dataKey="name"
                          interval={0}
                          angle={-30}
                          textAnchor="end"
                          height={70}
                          tick={{ fontSize: 11 }}
                        />
                        <YAxis allowDecimals={false} width={34} />
                        <Tooltip wrapperStyle={{ outline: "none" }} content={<ExpenseCoverageTooltip />} />
                        <Bar dataKey="count" fill="hsl(var(--primary))" radius={[10, 10, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card className="animate-in fade-in-0">
                  <CardHeader>
	                  <CardTitle>Parking vs Transportation</CardTitle>
                    <CardDescription>
                      Avg monthly transportation cost by parking permit. {transportParkingAgg.delta == null ? "" : `Δ: ${formatSignedCurrency(transportParkingAgg.delta)}`} (metric coverage shown in tooltip)
                    </CardDescription>
                  </CardHeader>
		                  <CardContent className="h-[360px] pt-0 pb-0">
	                    <ResponsiveContainer width="100%" height="100%">
	                      <BarChart data={transportParkingAgg.rows} margin={{ top: 10, right: 10, bottom: 55, left: 10 }}>
	                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
	                        <XAxis dataKey="key" tickMargin={6} interval={0} angle={-30} textAnchor="end" height={70} tick={{ fontSize: 11 }} />
	                        <YAxis tickFormatter={(v) => formatCurrency(Number(v), { compact: true })} width={58} />
	                        <Tooltip wrapperStyle={{ outline: "none" }} content={<GroupTooltip metric="rent" />} />
	                        <Bar dataKey="value" radius={[10, 10, 0, 0]}>
                          {transportParkingAgg.rows.map((d, i) => (
                            <Cell key={`${i}-${d.key}`} fill={d.key.includes("Pays") ? "hsl(38 92% 50%)" : "hsl(var(--primary))"} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

	                <Card className="animate-in fade-in-0 lg:col-span-2">
	                  <CardHeader className="flex-row items-center justify-between space-y-0">
		                  <CardTitle>Filtered Data Coverage</CardTitle>
	                    <Badge className="bg-muted/30">{coverageFiltered.total} responses</Badge>
	                  </CardHeader>
	                  <CardContent className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 xl:grid-cols-5">
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Salary parsed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withSalary}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Rent parsed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withRent}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">ZIP parsed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withZip}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Utilities parsed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withUtilities}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Any expenses parsed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withExpensesAny}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Rent + salary</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withBoth}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">NDI computed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withNdi}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Rent burden computed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withRentBurden}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Stress parsed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withStress}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Yearly OOP parsed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withOop}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Insurance sentiment</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageFiltered.withInsuranceSentiment}</div>
	                    </div>
	                  </CardContent>
	                </Card>
              </div>
            </aside>
          </section>

          <section className="w-full">
            <Card className="animate-in fade-in-0">
	                  <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
	                <div className="space-y-1">
	                  <CardTitle>General Summary (Global)</CardTitle>
	                  <CardDescription>Full dataset summaries, plus filtered vs global receipts.</CardDescription>
	                </div>
                <Select value={receiptCategory} onValueChange={(v) => setReceiptCategory(v as typeof receiptCategory)}>
                  <SelectTrigger className="h-8 w-[190px]">
                    <SelectValue placeholder="Receipts" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Receipts: All</SelectItem>
                    <SelectItem value="raises">Receipts: Raises</SelectItem>
                    <SelectItem value="funding">Receipts: Funding</SelectItem>
                    <SelectItem value="general">Receipts: General</SelectItem>
                  </SelectContent>
                </Select>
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
	                    <CardTitle>Global Data Coverage</CardTitle>
	                    <Badge className="bg-muted/30">{coverageGlobal.total} responses</Badge>
	                  </CardHeader>
	                  <CardContent className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-5">
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Salary parsed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withSalary}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Rent parsed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withRent}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">ZIP parsed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withZip}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Utilities parsed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withUtilities}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Any expenses parsed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withExpensesAny}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Rent + salary</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withBoth}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">NDI computed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withNdi}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Rent burden computed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withRentBurden}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Stress parsed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withStress}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Yearly OOP parsed</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withOop}</div>
	                    </div>
	                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
	                      <div className="text-xs text-muted-foreground">Insurance sentiment</div>
	                      <div className="mt-1 text-xl font-semibold">{coverageGlobal.withInsuranceSentiment}</div>
	                    </div>
	                  </CardContent>
	                </Card>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <Receipts
                    items={receiptItemsFiltered}
                    title="Receipts (filtered)"
                    description="Only respondents matching the current filters (choose category above)."
                    maxHeight={420}
                  />
                  <Receipts
                    items={receiptItemsGlobal}
                    title="Receipts (global)"
                    description="All respondents (choose category above)."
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
