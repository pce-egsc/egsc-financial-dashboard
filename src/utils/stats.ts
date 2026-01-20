import type { CleanRow } from "@/utils/cleanData"

export function mean(values: Array<number | null | undefined>): number | null {
  const xs = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v))
  if (!xs.length) return null
  return xs.reduce((a, b) => a + b, 0) / xs.length
}

export type CategoryAgg = {
  key: string
  count: number
  avgRent: number | null
  avgRentBurdenPct: number | null
  avgNdi: number | null
  avgStress: number | null
  avgHealthcareOutOfPocketYearly: number | null
  avgHealthcarePlanSentiment: number | null
}

export function groupByCategory(rows: CleanRow[], getKey: (row: CleanRow) => string | null | undefined): CategoryAgg[] {
  const map = new Map<string, CleanRow[]>()
  for (const row of rows) {
    const key = getKey(row)
    if (!key) continue
    const list = map.get(key) ?? []
    list.push(row)
    map.set(key, list)
  }

  return [...map.entries()].map(([key, rs]) => ({
    key,
    count: rs.length,
    avgRent: mean(rs.map((r) => r.rentMonthly)),
    avgRentBurdenPct: mean(rs.map((r) => r.rentBurdenPct)),
    avgNdi: mean(rs.map((r) => r.ndiMonthly)),
    avgStress: mean(rs.map((r) => r.stress)),
    avgHealthcareOutOfPocketYearly: mean(rs.map((r) => r.healthcareOutOfPocketYearly)),
    avgHealthcarePlanSentiment: mean(rs.map((r) => r.healthcarePlanSentiment))
  }))
}

export type MultiCategoryAgg = CategoryAgg & {
  coverageRent: number
  coverageRentBurden: number
  coverageNdi: number
  coverageStress: number
  coverageOopYearly: number
  coverageInsuranceSentiment: number
}

export function groupByMultiCategory(rows: CleanRow[], getKeys: (row: CleanRow) => string[]): MultiCategoryAgg[] {
  const map = new Map<string, CleanRow[]>()
  for (const row of rows) {
    const keys = (getKeys(row) ?? []).filter(Boolean)
    for (const key of keys) {
      const list = map.get(key) ?? []
      list.push(row)
      map.set(key, list)
    }
  }

  const coverage = (rs: CleanRow[], get: (r: CleanRow) => number | null | undefined) =>
    rs.filter((r) => {
      const v = get(r)
      return typeof v === "number" && Number.isFinite(v)
    }).length

  return [...map.entries()].map(([key, rs]) => ({
    key,
    count: rs.length,
    avgRent: mean(rs.map((r) => r.rentMonthly)),
    avgRentBurdenPct: mean(rs.map((r) => r.rentBurdenPct)),
    avgNdi: mean(rs.map((r) => r.ndiMonthly)),
    avgStress: mean(rs.map((r) => r.stress)),
    avgHealthcareOutOfPocketYearly: mean(rs.map((r) => r.healthcareOutOfPocketYearly)),
    avgHealthcarePlanSentiment: mean(rs.map((r) => r.healthcarePlanSentiment)),
    coverageRent: coverage(rs, (r) => r.rentMonthly),
    coverageRentBurden: coverage(rs, (r) => r.rentBurdenPct),
    coverageNdi: coverage(rs, (r) => r.ndiMonthly),
    coverageStress: coverage(rs, (r) => r.stress),
    coverageOopYearly: coverage(rs, (r) => r.healthcareOutOfPocketYearly),
    coverageInsuranceSentiment: coverage(rs, (r) => r.healthcarePlanSentiment)
  }))
}

export type HistogramBin = {
  start: number
  end: number
  label: string
  count: number
}

export function histogramIntegers(
  values: Array<number | null | undefined>,
  opts: { min: number; max: number }
): HistogramBin[] {
  const bins: HistogramBin[] = []
  for (let v = opts.min; v <= opts.max; v++) {
    bins.push({ start: v, end: v, label: String(v), count: 0 })
  }

  for (const raw of values) {
    if (typeof raw !== "number" || !Number.isFinite(raw)) continue
    const v = Math.round(raw)
    if (v < opts.min || v > opts.max) continue
    bins[v - opts.min]!.count++
  }

  return bins
}

export function histogramRanges(
  values: Array<number | null | undefined>,
  opts: {
    min: number
    max: number
    step: number
    clamp?: boolean
    formatLabel?: (start: number, end: number, index: number, binCount: number) => string
  }
): HistogramBin[] {
  const step = opts.step
  if (!Number.isFinite(step) || step <= 0) return []
  if (!Number.isFinite(opts.min) || !Number.isFinite(opts.max) || opts.max <= opts.min) return []

  const binCount = Math.max(1, Math.ceil((opts.max - opts.min) / step))
  const bins: HistogramBin[] = []
  for (let i = 0; i < binCount; i++) {
    const start = opts.min + i * step
    const end = start + step
    bins.push({
      start,
      end,
      label: opts.formatLabel ? opts.formatLabel(start, end, i, binCount) : `${start}–${end}`,
      count: 0
    })
  }

  const clamp = opts.clamp ?? true
  for (const raw of values) {
    if (typeof raw !== "number" || !Number.isFinite(raw)) continue

    let idx = Math.floor((raw - opts.min) / step)
    if (idx < 0) {
      if (!clamp) continue
      idx = 0
    }
    if (idx >= bins.length) {
      if (!clamp) continue
      idx = bins.length - 1
    }
    bins[idx]!.count++
  }

  return bins
}

export function median(values: Array<number | null | undefined>): number | null {
  const xs = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v)).sort((a, b) => a - b)
  if (!xs.length) return null
  const mid = Math.floor(xs.length / 2)
  return xs.length % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2
}

export function pearsonCorrelation(
  xs: Array<number | null | undefined>,
  ys: Array<number | null | undefined>
): number | null {
  const pairs: Array<[number, number]> = []
  for (let i = 0; i < Math.min(xs.length, ys.length); i++) {
    const x = xs[i]
    const y = ys[i]
    if (typeof x === "number" && Number.isFinite(x) && typeof y === "number" && Number.isFinite(y)) {
      pairs.push([x, y])
    }
  }
  if (pairs.length < 3) return null

  const xMean = pairs.reduce((a, [x]) => a + x, 0) / pairs.length
  const yMean = pairs.reduce((a, [, y]) => a + y, 0) / pairs.length

  let num = 0
  let xDen = 0
  let yDen = 0
  for (const [x, y] of pairs) {
    const dx = x - xMean
    const dy = y - yMean
    num += dx * dy
    xDen += dx * dx
    yDen += dy * dy
  }
  const den = Math.sqrt(xDen * yDen)
  if (!Number.isFinite(den) || den === 0) return null
  return num / den
}

export type ZipAgg = {
  zip: string
  count: number
  avgRent: number | null
  avgStress: number | null
  avgRentBurdenPct: number | null
  avgNdi: number | null
  avgHealthcareOutOfPocketYearly: number | null
  avgHealthcarePlanSentiment: number | null
}

export function groupByZip(rows: CleanRow[]): ZipAgg[] {
  const map = new Map<string, CleanRow[]>()
  for (const row of rows) {
    if (!row.zip) continue
    const list = map.get(row.zip) ?? []
    list.push(row)
    map.set(row.zip, list)
  }

  return [...map.entries()]
    .map(([zip, rs]) => ({
      zip,
      count: rs.length,
      avgRent: mean(rs.map((r) => r.rentMonthly)),
      avgStress: mean(rs.map((r) => r.stress)),
      avgRentBurdenPct: mean(rs.map((r) => r.rentBurdenPct)),
      avgNdi: mean(rs.map((r) => r.ndiMonthly)),
      avgHealthcareOutOfPocketYearly: mean(rs.map((r) => r.healthcareOutOfPocketYearly)),
      avgHealthcarePlanSentiment: mean(rs.map((r) => r.healthcarePlanSentiment))
    }))
    .sort((a, b) => (b.avgRent ?? 0) - (a.avgRent ?? 0))
}
