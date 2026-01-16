export type Residency = "In-state" | "Out-of-state" | "International" | "Unknown"

export type ExpensesMonthly = {
  groceriesDining: number | null
  transportation: number | null
  education: number | null
  healthcare: number | null
  debtPayments: number | null
  discretionary: number | null
}

export type CleanRow = {
  id: string
  department: string
  residency: Residency
  zip: string | null
  stress: number | null
  salaryYearly: number | null
  rentMonthly: number | null
  utilitiesMonthly: number | null
  expensesMonthly: ExpensesMonthly
  expensesMonthlyTotal: number | null
  monthlyOutflowTotal: number | null
  ndiMonthly: number | null
  rentBurdenPct: number | null
  comments: string[]
}

type RawRow = Record<string, unknown>

const MISSING_MARKERS = new Set([
  "",
  "na",
  "n/a",
  "none",
  "nil",
  "no",
  "not applicable",
  "prefer not to say"
])

function asCleanString(value: unknown): string {
  if (value == null) return ""
  if (typeof value === "string") return value.trim()
  return String(value).trim()
}

function isMissing(value: unknown): boolean {
  const s = asCleanString(value).toLowerCase()
  return MISSING_MARKERS.has(s)
}

function toNumberCandidates(raw: string): number[] {
  const cleaned = raw.replace(/,/g, "")
  const matches = cleaned.match(/-?\d+(?:\.\d+)?/g)
  if (!matches) return []
  return matches
    .map((m) => Number(m))
    .filter((n) => Number.isFinite(n))
}

function average(a: number, b: number): number {
  return (a + b) / 2
}

function parseRangeAverage(raw: string): number | null {
  const cleaned = raw.replace(/,/g, "").toLowerCase()
  const match = cleaned.match(/(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)/)
  if (!match) return null
  const a = Number(match[1])
  const b = Number(match[2])
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  return average(a, b)
}

function extractFirstPlausibleNumber(
  raw: string,
  opts: { min: number; max: number }
): number | null {
  const candidates = toNumberCandidates(raw)
  for (const n of candidates) {
    if (n >= opts.min && n <= opts.max) return n
  }
  return null
}

function extractLabeledNumber(
  raw: string,
  label: RegExp,
  opts: { min: number; max: number }
): number | null {
  const s = raw.toLowerCase()
  const after = new RegExp(`${label.source}[^\\d]{0,24}(-?\\d+(?:\\.\\d+)?)`, "i")
  const before = new RegExp(`(-?\\d+(?:\\.\\d+)?)[^\\d]{0,16}${label.source}`, "i")

  const afterMatch = s.match(after)
  if (afterMatch) {
    const n = Number(afterMatch[1])
    if (Number.isFinite(n) && n >= opts.min && n <= opts.max) return n
  }

  const beforeMatch = s.match(before)
  if (beforeMatch) {
    const n = Number(beforeMatch[1])
    if (Number.isFinite(n) && n >= opts.min && n <= opts.max) return n
  }

  return null
}

function parseMoneyValue(
  value: unknown,
  opts: { min: number; max: number; allowRange: boolean }
): number | null {
  if (isMissing(value)) return null
  const raw = asCleanString(value)
  if (!raw) return null

  const rangeAvg = opts.allowRange ? parseRangeAverage(raw) : null
  if (rangeAvg != null && rangeAvg >= opts.min && rangeAvg <= opts.max) return rangeAvg

  return extractFirstPlausibleNumber(raw, { min: opts.min, max: opts.max })
}

export function standardizeDepartment(value: unknown): string {
  const raw = asCleanString(value)
  if (!raw) return "Unknown"
  const s = raw.toLowerCase()

  if (/(kahlert|school of computing|comput|comp\s*sci|\bcs\b|ksoc)/i.test(s)) return "KSoC"
  if (/(electrical|ece)/i.test(s)) return "Electrical & Computer Engineering"
  if (/(mechanical)/i.test(s)) return "Mechanical Engineering"
  if (/(civil)/i.test(s)) return "Civil & Environmental Engineering"
  if (/(bioengineering|biomed)/i.test(s)) return "Bioengineering"

  return raw.replace(/\s+/g, " ").trim()
}

export function standardizeResidency(value: unknown): Residency {
  const raw = asCleanString(value)
  if (!raw) return "Unknown"
  const s = raw.toLowerCase()

  if (s.includes("international")) return "International"
  if (s.includes("utah") || s.includes("resident") || s.includes("in-state")) return "In-state"
  if (s.includes("non-resident") || s.includes("out-of-state")) return "Out-of-state"
  return "Unknown"
}

export function parseStress(value: unknown): number | null {
  if (isMissing(value)) return null
  const raw = asCleanString(value)
  const n = Number.parseInt(raw, 10)
  if (!Number.isFinite(n)) return null
  if (n < 1 || n > 10) return null
  return n
}

export function parseSalaryYearly(value: unknown): number | null {
  if (isMissing(value)) return null
  const rawOriginal = asCleanString(value)
  if (!rawOriginal) return null

  const raw = rawOriginal.toLowerCase().replace(/,/g, "")
  const multiplier =
    raw.includes("biweekly") ? 26 : raw.includes("weekly") ? 52 : raw.includes("monthly") ? 12 : 1

  const rangeAvg = parseRangeAverage(raw)
  const candidates = toNumberCandidates(raw)
  if (!candidates.length && rangeAvg == null) return null

  let base = rangeAvg ?? candidates[0]
  if (raw.includes("k")) {
    const kMatch = raw.match(/(-?\d+(?:\.\d+)?)\s*k/)
    if (kMatch) {
      const n = Number(kMatch[1])
      if (Number.isFinite(n)) base = n * 1000
    } else if (base < 1000) {
      base = base * 1000
    }
  }

  const yearly = base * multiplier
  if (!Number.isFinite(yearly)) return null

  if (yearly < 5_000 || yearly > 200_000) return null
  return yearly
}

export function parseZip(value: unknown): string | null {
  if (isMissing(value)) return null
  const raw = asCleanString(value)
  const match = raw.match(/\b(\d{5})\b/)
  return match ? match[1] : null
}

type ColumnKeys = {
  residencyKey: string | null
  departmentKey: string | null
  zipKey: string | null
  stressKey: string | null
  salaryKey: string | null
  rentKey: string | null
  utilitiesKey: string | null
  nonAccommodationTotalKey: string | null
  groceriesKey: string | null
  transportationKey: string | null
  educationKey: string | null
  healthcareKey: string | null
  debtKey: string | null
  discretionaryKey: string | null
  commentKeys: string[]
}

function resolveColumnKeys(rows: RawRow[]): ColumnKeys {
  const allKeys = new Set<string>()
  for (const row of rows) Object.keys(row).forEach((k) => allKeys.add(k))
  const keys = [...allKeys]
  const pick = (includes: string) => keys.find((k) => k.toLowerCase().includes(includes)) ?? null

  return {
    residencyKey: pick("residency status"),
    departmentKey: pick("graduate degree program"),
    zipKey: pick("zip code"),
    stressKey: pick("financially stressed"),
    salaryKey: pick("current yearly salary"),
    rentKey: pick("pay for rent/mortgage each month"),
    utilitiesKey: pick("utilities each month"),
    nonAccommodationTotalKey: pick("non-accommodation monthly expenses"),
    groceriesKey: pick("groceries and dining out monthly"),
    transportationKey: pick("transportation monthly"),
    educationKey: pick("education expenses monthly"),
    healthcareKey: pick("health care expenses monthly"),
    debtKey: pick("debt payments monthly"),
    discretionaryKey: pick("discretionary spending monthly"),
    commentKeys: keys.filter((k) => k.toLowerCase().includes("comment") || k.toLowerCase().includes("thought"))
  }
}

function parseExpenseWithHeuristics(
  value: unknown,
  opts: { min: number; max: number; allowRange: boolean; label?: RegExp }
): number | null {
  if (isMissing(value)) return null
  const raw = asCleanString(value)
  if (!raw) return null

  if (opts.label) {
    const labeled = extractLabeledNumber(raw, opts.label, { min: opts.min, max: opts.max })
    if (labeled != null) return labeled
  }

  const rangeAvg = opts.allowRange ? parseRangeAverage(raw) : null
  if (rangeAvg != null && rangeAvg >= opts.min && rangeAvg <= opts.max) return rangeAvg

  return extractFirstPlausibleNumber(raw, { min: opts.min, max: opts.max })
}

function sumNumbers(values: Array<number | null | undefined>): number | null {
  const nums = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v))
  if (!nums.length) return null
  return nums.reduce((a, b) => a + b, 0)
}

export function cleanData(rows: RawRow[]): CleanRow[] {
  const keys = resolveColumnKeys(rows)

  return rows.map((row, idx) => {
    const department = standardizeDepartment(keys.departmentKey ? row[keys.departmentKey] : "")
    const residency = standardizeResidency(keys.residencyKey ? row[keys.residencyKey] : "")
    const zip = parseZip(keys.zipKey ? row[keys.zipKey] : "")
    const stress = parseStress(keys.stressKey ? row[keys.stressKey] : "")

    const salaryYearly = parseSalaryYearly(keys.salaryKey ? row[keys.salaryKey] : "")
    const rentMonthly = parseMoneyValue(keys.rentKey ? row[keys.rentKey] : "", {
      min: 100,
      max: 6_000,
      allowRange: true
    })
    const utilitiesMonthly = parseExpenseWithHeuristics(keys.utilitiesKey ? row[keys.utilitiesKey] : "", {
      min: 0,
      max: 1_000,
      allowRange: true,
      label: /(utilit|electric|water|gas|internet)/i
    })

    const groceriesDining = parseExpenseWithHeuristics(keys.groceriesKey ? row[keys.groceriesKey] : "", {
      min: 0,
      max: 2_000,
      allowRange: true,
      label: /(groc|food|dining|restaurant)/i
    })
    const transportation = parseExpenseWithHeuristics(
      keys.transportationKey ? row[keys.transportationKey] : "",
      { min: 0, max: 2_000, allowRange: true, label: /(gas|car|transport|uber|bus|train)/i }
    )
    const education = parseExpenseWithHeuristics(keys.educationKey ? row[keys.educationKey] : "", {
      min: 0,
      max: 2_500,
      allowRange: true,
      label: /(tuition|fee|education|books|suppl)/i
    })
    const healthcare = parseExpenseWithHeuristics(keys.healthcareKey ? row[keys.healthcareKey] : "", {
      min: 0,
      max: 2_500,
      allowRange: true,
      label: /(health|medical|doctor|therapy|prescription)/i
    })
    const debtPayments = parseExpenseWithHeuristics(keys.debtKey ? row[keys.debtKey] : "", {
      min: 0,
      max: 5_000,
      allowRange: true,
      label: /(debt|loan|credit)/i
    })
    const discretionary = parseExpenseWithHeuristics(keys.discretionaryKey ? row[keys.discretionaryKey] : "", {
      min: 0,
      max: 5_000,
      allowRange: true,
      label: /(discretion|ski|movie|vacation|fun)/i
    })

    const nonAccommodationTotal = parseMoneyValue(
      keys.nonAccommodationTotalKey ? row[keys.nonAccommodationTotalKey] : "",
      { min: 0, max: 10_000, allowRange: true }
    )

    const categoryTotal = sumNumbers([
      groceriesDining,
      transportation,
      education,
      healthcare,
      debtPayments,
      discretionary
    ])

    const expensesMonthlyTotal = categoryTotal ?? nonAccommodationTotal

    const monthlyOutflowTotal =
      rentMonthly == null
        ? null
        : sumNumbers([rentMonthly, utilitiesMonthly ?? 0, expensesMonthlyTotal ?? 0])

    const salaryMonthly = salaryYearly == null ? null : salaryYearly / 12
    const ndiMonthly =
      salaryMonthly == null || monthlyOutflowTotal == null ? null : salaryMonthly - monthlyOutflowTotal

    const rentBurdenPct =
      salaryYearly == null || rentMonthly == null ? null : (rentMonthly * 12 * 100) / salaryYearly

    const comments = keys.commentKeys
      .map((k) => asCleanString(row[k]))
      .map((s) => s.replace(/\s+/g, " ").trim())
      .filter((s) => s && !isMissing(s))

    return {
      id: `row-${idx + 1}`,
      department,
      residency,
      zip,
      stress,
      salaryYearly,
      rentMonthly,
      utilitiesMonthly,
      expensesMonthly: {
        groceriesDining,
        transportation,
        education,
        healthcare,
        debtPayments,
        discretionary
      },
      expensesMonthlyTotal,
      monthlyOutflowTotal,
      ndiMonthly,
      rentBurdenPct,
      comments
    }
  })
}

