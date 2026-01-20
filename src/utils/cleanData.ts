export type Residency = "In-state" | "Out-of-state" | "International" | "Unknown"

export type ExpensesMonthly = {
  groceriesDining: number | null
  transportation: number | null
  education: number | null
  healthcare: number | null
  debtPayments: number | null
  discretionary: number | null
}

export type RoommateCategory = "No roommates" | "1 roommate" | "2+ roommates" | "Partner/family" | "Parents" | "Other" | "Unknown"

export type CleanRow = {
  id: string
  department: string
  residency: Residency
  zip: string | null
  stress: number | null
  semestersTa: number | null
  rentContributorsRaw: string | null
  roommates: RoommateCategory
  dependentsCount: number | null
  fundingSources: string[]
  hasExternalSupport: boolean | null
  externalSupportMonthly: number | null
  paysParkingPermit: boolean | null
  discussSalaryWithPeers: boolean | null
  askedForRaise: boolean | null
  receivedRaise: boolean | null
  insuranceTypes: string[]
  healthcareOutOfPocketYearly: number | null
  healthcarePlanSentiment: number | null
  salaryYearly: number | null
  rentMonthly: number | null
  utilitiesMonthly: number | null
  expensesMonthly: ExpensesMonthly
  expensesMonthlyTotal: number | null
  monthlyOutflowTotal: number | null
  ndiMonthly: number | null
  rentBurdenPct: number | null
  receipts: {
    raises: string[]
    funding: string[]
    general: string[]
  }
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

function normalizeHeaderKey(key: string): string {
  return key
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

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

  if (/(kahlert|school of computing|comput|comp\s*sci|\bcs\b|ksoc)/i.test(s))
    return "School of Computing"
  if (/(electrical|ece)/i.test(s)) return "Electrical & Computer Engineering"
  if (/(mechanical)/i.test(s)) return "Mechanical Engineering"
  if (/(civil)/i.test(s)) return "Civil & Environmental Engineering"
  if (/(bioengineering|biomedical\s*eng(?:ineering)?|\bbiomed\b|\bbme\b)/i.test(s))
    return "Biomedical Engineering"

  return raw.replace(/\s+/g, " ").trim()
}

export function standardizeResidency(value: unknown): Residency {
  const raw = asCleanString(value)
  if (!raw) return "Unknown"
  const s = raw.toLowerCase()

  if (s.includes("international")) return "International"
  if (s.includes("non-resident") || s.includes("nonresident") || s.includes("out-of-state")) return "Out-of-state"
  if (s.includes("in-state") || s.includes("utah")) return "In-state"
  if (s === "resident") return "In-state"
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

export function parseSemestersTa(value: unknown): number | null {
  const raw = asCleanString(value)
  if (!raw) return null
  const s = raw.toLowerCase()

  if (!/\d/.test(s)) {
    if (/\b(no|none|never)\b/i.test(s)) return 0
    if (isMissing(value)) return null
  }

  const rangeAvg = parseRangeAverage(s)
  if (rangeAvg != null && rangeAvg >= 0 && rangeAvg <= 40) return rangeAvg

  const plusMatch = s.match(/\b(\d+)\s*\+\b/)
  if (plusMatch) {
    const n = Number(plusMatch[1])
    if (Number.isFinite(n) && n >= 0 && n <= 40) return n
  }

  return extractFirstPlausibleNumber(raw, { min: 0, max: 40 })
}

type ColumnKeys = {
  residencyKey: string | null
  departmentKey: string | null
  zipKey: string | null
  stressKey: string | null
  semestersTaKey: string | null
  discussSalaryKey: string | null
  askedForRaiseKey: string | null
  receivedRaiseKey: string | null
  raiseRequestDetailsKey: string | null
  raiseReceivedDetailsKey: string | null
  rentContributorsKey: string | null
  dependentsKey: string | null
  fundingSourcesKey: string | null
  hasExternalSupportKey: string | null
  externalSupportAmountKey: string | null
  paysParkingPermitKey: string | null
  commentsSalaryRaisesKey: string | null
  commentsFundingKey: string | null
  commentsGeneralKey: string | null
  insuranceTypeKey: string | null
  oopYearlyKey: string | null
  insuranceSentimentKey: string | null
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
  const normalized = keys.map((key) => ({ key, norm: normalizeHeaderKey(key) }))
  const pick = (...candidates: string[]) => {
    for (const candidate of candidates) {
      const normCandidate = normalizeHeaderKey(candidate)
      const exact = normalized.find((k) => k.norm === normCandidate)
      if (exact) return exact.key
      const partial = normalized.find((k) => k.norm.includes(normCandidate))
      if (partial) return partial.key
    }
    return null
  }

  return {
    residencyKey: pick("residency-status", "residency status"),
    departmentKey: pick("student-department", "student department", "graduate degree program"),
    zipKey: pick("zip-code", "zip code"),
    stressKey: pick("financial-stress-score", "financial stress", "financially stressed"),
    semestersTaKey: pick(
      "semesters-ta",
      "semesters ta",
      "ta semesters",
      "ta-ships",
      "taships",
      "teaching assistant semesters"
    ),
    discussSalaryKey: pick("discuss-salary-peers", "discuss salary with peers"),
    askedForRaiseKey: pick("asked-for-raise", "asked for raise"),
    receivedRaiseKey: pick("received-raise", "received raise"),
    raiseRequestDetailsKey: pick("raise-request-details", "raise request details"),
    raiseReceivedDetailsKey: pick("raise-received-details", "raise received details"),
    rentContributorsKey: pick("rent-contributors", "rent contributors", "roommates"),
    dependentsKey: pick("has-dependents", "dependents"),
    fundingSourcesKey: pick("funding-sources", "funding sources"),
    hasExternalSupportKey: pick("has-external-support", "external support", "side job"),
    externalSupportAmountKey: pick("external-support-amount", "external support amount"),
    paysParkingPermitKey: pick("pays-parking-permit", "pay parking permit", "parking permit"),
    commentsSalaryRaisesKey: pick("comments-salary-raises", "salary raises comments"),
    commentsFundingKey: pick("comments-funding", "funding comments"),
    commentsGeneralKey: pick("comments-general", "general comments", "additional comments"),
    insuranceTypeKey: pick("health-insurance-type", "health insurance type", "insurance type"),
    oopYearlyKey: pick("yearly-healthcare-out-of-pocket", "healthcare out-of-pocket", "out of pocket"),
    insuranceSentimentKey: pick("healthcare-plan-sentiment", "healthcare plan sentiment", "insurance sentiment"),
    salaryKey: pick("yearly-salary-pretax", "current yearly salary", "yearly salary", "annual salary"),
    rentKey: pick("monthly-rent-cost", "monthly rent", "rent mortgage each month", "pay for rent/mortgage each month"),
    utilitiesKey: pick("monthly-utilities-cost", "utilities each month", "monthly utilities", "utilities"),
    nonAccommodationTotalKey: pick(
      "total-monthly-expenses-non-housing",
      "non accommodation monthly expenses",
      "non-accommodation monthly expenses",
      "non housing monthly expenses"
    ),
    groceriesKey: pick("monthly-food-cost", "groceries and dining out monthly", "food monthly", "groceries"),
    transportationKey: pick(
      "monthly-transport-cost",
      "transportation monthly",
      "transportation costs monthly",
      "monthly transportation"
    ),
    educationKey: pick("monthly-education-cost", "education expenses monthly", "monthly education", "education monthly"),
    healthcareKey: pick(
      "monthly-healthcare-cost",
      "health care expenses monthly",
      "healthcare monthly",
      "monthly healthcare"
    ),
    debtKey: pick("monthly-debt-payment", "debt payments monthly", "monthly debt", "debt monthly"),
    discretionaryKey: pick(
      "monthly-discretionary-cost",
      "discretionary spending monthly",
      "discretionary monthly"
    ),
    commentKeys: keys.filter((k) => normalizeHeaderKey(k).includes("comment") || normalizeHeaderKey(k).includes("thought"))
  }
}

function parseYesNo(value: unknown): boolean | null {
  if (isMissing(value)) return null
  const raw = asCleanString(value)
  if (!raw) return null
  const s = raw.toLowerCase()
  if (s.includes("yes")) return true
  if (s.includes("no")) return false
  return null
}

function splitMultiSelect(value: unknown): string[] {
  if (isMissing(value)) return []
  const raw = asCleanString(value)
  if (!raw) return []
  const parts = raw
    .split(";")
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s && !isMissing(s))
  const uniq = [...new Set(parts)]
  return uniq
}

function parseLikertInteger(value: unknown, opts: { min: number; max: number }): number | null {
  if (isMissing(value)) return null
  const raw = asCleanString(value)
  const n = Number.parseInt(raw, 10)
  if (!Number.isFinite(n)) return null
  if (n < opts.min || n > opts.max) return null
  return n
}

function normalizeInsuranceTypeLabel(label: string): string {
  const s = label.toLowerCase()
  if (s.includes("gship") || s.includes("graduate student insurance") || s.includes("graduate student health insurance"))
    return "GSHIP"
  if (s.includes("medicaid")) return "Medicaid"
  if (s.includes("marketplace") || s.includes("aca") || s.includes("affordable care")) return "Marketplace/ACA"
  if (s.includes("parent")) return "Parent insurance"
  if (s.includes("spouse") || s.includes("partner")) return "Spouse/partner insurance"
  if (s.includes("uninsured") || s === "none" || s === "no") return "Uninsured"
  return label
}

function normalizeFundingSourceLabel(label: string): string {
  const s = label.toLowerCase()
  if (/\bra\b/.test(s) || s.includes("research assistant")) return "RA"
  if (/\bta\b/.test(s) || s.includes("teaching assistant")) return "TA"
  if (s.includes("fellow")) return "Fellowship"
  if (s.includes("scholar")) return "Scholarship"
  if (s.includes("self") || s.includes("self-funded")) return "Self-funded"
  if (s.includes("loan")) return "Loans"
  if (s.includes("savings")) return "Savings"
  if (s.includes("grant")) return "Grant"
  return label
}

function parseMoneyWithKAndPeriod(value: unknown, opts: { min: number; max: number }): number | null {
  if (isMissing(value)) return null
  const rawOriginal = asCleanString(value)
  if (!rawOriginal) return null

  const raw = rawOriginal.toLowerCase().replace(/,/g, "")
  const multiplier =
    raw.includes("biweekly") ? 26 : raw.includes("weekly") ? 52 : raw.includes("monthly") || raw.includes("per month") ? 12 : 1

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
  if (yearly < opts.min || yearly > opts.max) return null
  return yearly
}

function parseDependentsCount(value: unknown): number | null {
  if (isMissing(value)) return null
  const raw = asCleanString(value)
  if (!raw) return null
  const s = raw.toLowerCase()
  if (s === "no" || s.includes("no depend")) return 0
  const m = s.match(/yes\s*-\s*(\d+)/)
  if (m) {
    const n = Number.parseInt(m[1], 10)
    if (Number.isFinite(n) && n >= 0) return n
  }
  if (s.includes("3+") || s.includes("3 +")) return 3
  return null
}

function parseRoommates(value: unknown): { raw: string | null; category: RoommateCategory } {
  if (isMissing(value)) return { raw: null, category: "Unknown" }
  const raw = asCleanString(value)
  if (!raw) return { raw: null, category: "Unknown" }
  const s = raw.toLowerCase()

  if (s.includes("no roommates")) return { raw, category: "No roommates" }
  const m = s.match(/(\d+)\s*other/)
  if (m) {
    const n = Number.parseInt(m[1], 10)
    if (Number.isFinite(n) && n === 1) return { raw, category: "1 roommate" }
    if (Number.isFinite(n) && n >= 2) return { raw, category: "2+ roommates" }
  }
  if (s.includes("spouse") || s.includes("partner") || s.includes("family")) return { raw, category: "Partner/family" }
  if (s.includes("parent")) return { raw, category: "Parents" }
  if (s.includes("roommate")) return { raw, category: "Other" }

  return { raw, category: "Other" }
}

function normalizeReceipt(value: unknown): string | null {
  if (isMissing(value)) return null
  const raw = asCleanString(value).replace(/\s+/g, " ").trim()
  if (!raw) return null
  return raw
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
    const semestersTa = parseSemestersTa(keys.semestersTaKey ? row[keys.semestersTaKey] : "")

    const roommates = parseRoommates(keys.rentContributorsKey ? row[keys.rentContributorsKey] : "")
    const dependentsCount = parseDependentsCount(keys.dependentsKey ? row[keys.dependentsKey] : "")
    const fundingSources = splitMultiSelect(keys.fundingSourcesKey ? row[keys.fundingSourcesKey] : "").map(normalizeFundingSourceLabel)
    const hasExternalSupport = parseYesNo(keys.hasExternalSupportKey ? row[keys.hasExternalSupportKey] : "")
    const externalSupportMonthly = parseMoneyValue(keys.externalSupportAmountKey ? row[keys.externalSupportAmountKey] : "", {
      min: 0,
      max: 10_000,
      allowRange: true
    })
    const paysParkingPermit = parseYesNo(keys.paysParkingPermitKey ? row[keys.paysParkingPermitKey] : "")

    const discussSalaryWithPeers = parseYesNo(keys.discussSalaryKey ? row[keys.discussSalaryKey] : "")
    const askedForRaise = parseYesNo(keys.askedForRaiseKey ? row[keys.askedForRaiseKey] : "")
    const receivedRaise = parseYesNo(keys.receivedRaiseKey ? row[keys.receivedRaiseKey] : "")

    const insuranceTypes = splitMultiSelect(keys.insuranceTypeKey ? row[keys.insuranceTypeKey] : "").map(normalizeInsuranceTypeLabel)
    const healthcareOutOfPocketYearly = parseMoneyWithKAndPeriod(keys.oopYearlyKey ? row[keys.oopYearlyKey] : "", {
      min: 0,
      max: 50_000
    })
    const healthcarePlanSentiment = parseLikertInteger(keys.insuranceSentimentKey ? row[keys.insuranceSentimentKey] : "", {
      min: 1,
      max: 5
    })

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

    const raisesReceipts = [
      keys.raiseRequestDetailsKey ? row[keys.raiseRequestDetailsKey] : null,
      keys.raiseReceivedDetailsKey ? row[keys.raiseReceivedDetailsKey] : null,
      keys.commentsSalaryRaisesKey ? row[keys.commentsSalaryRaisesKey] : null
    ]
      .map(normalizeReceipt)
      .filter((s): s is string => !!s)

    const fundingReceipts = [keys.commentsFundingKey ? row[keys.commentsFundingKey] : null]
      .map(normalizeReceipt)
      .filter((s): s is string => !!s)

    const generalReceipts = [keys.commentsGeneralKey ? row[keys.commentsGeneralKey] : null]
      .map(normalizeReceipt)
      .filter((s): s is string => !!s)

    const comments = [
      ...keys.commentKeys.map((k) => normalizeReceipt(row[k])).filter((s): s is string => !!s),
      ...raisesReceipts,
      ...fundingReceipts,
      ...generalReceipts
    ].filter((s, i, a) => a.indexOf(s) === i)

    return {
      id: `row-${idx + 1}`,
      department,
      residency,
      zip,
      stress,
      semestersTa,
      rentContributorsRaw: roommates.raw,
      roommates: roommates.category,
      dependentsCount,
      fundingSources,
      hasExternalSupport,
      externalSupportMonthly,
      paysParkingPermit,
      discussSalaryWithPeers,
      askedForRaise,
      receivedRaise,
      insuranceTypes,
      healthcareOutOfPocketYearly,
      healthcarePlanSentiment,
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
      receipts: {
        raises: raisesReceipts,
        funding: fundingReceipts,
        general: generalReceipts
      },
      comments
    }
  })
}
