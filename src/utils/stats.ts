import type { CleanRow } from "@/utils/cleanData"

export function mean(values: Array<number | null | undefined>): number | null {
  const xs = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v))
  if (!xs.length) return null
  return xs.reduce((a, b) => a + b, 0) / xs.length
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
      avgStress: mean(rs.map((r) => r.stress))
    }))
    .sort((a, b) => (b.avgRent ?? 0) - (a.avgRent ?? 0))
}

