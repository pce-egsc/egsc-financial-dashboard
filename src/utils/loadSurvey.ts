import Papa from "papaparse"

import type { CleanRow } from "@/utils/cleanData"
import { cleanData, standardizeDepartment, standardizeResidency } from "@/utils/cleanData"
import { getLocalCleanRows } from "@/utils/localSubmissions"
import { getSupabaseClient, hasSupabaseEnv } from "@/utils/supabaseClient"

export async function loadSurveyFromPublicCsv(path = "/financial_survey_raw_data.csv"): Promise<CleanRow[]> {
  const res = await fetch(path)
  if (!res.ok) throw new Error(`Failed to fetch CSV: ${res.status} ${res.statusText}`)
  const text = await res.text()

  const parsed = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.replace(/^\uFEFF/, "").trim()
  })

  if (parsed.errors?.length) {
    const first = parsed.errors[0]
    throw new Error(`CSV parse error: ${first.message} (row ${first.row})`)
  }

  return cleanData(parsed.data)
}

type SupabaseDashboardRow = {
  id: string
  department: string | null
  residency: string | null
  zip: string | null
  stress: number | string | null
  salary_yearly: number | string | null
  rent_monthly: number | string | null
  utilities_monthly: number | string | null
  groceries_dining: number | string | null
  transportation: number | string | null
  education: number | string | null
  healthcare: number | string | null
  debt_payments: number | string | null
  discretionary: number | string | null
  expenses_monthly_total: number | string | null
  monthly_outflow_total: number | string | null
  ndi_monthly: number | string | null
  rent_burden_pct: number | string | null
  rent_contributors_raw: string | null
  roommates: string | null
  dependents_count: number | string | null
  funding_sources: string[] | null
  has_external_support: boolean | null
  external_support_monthly: number | string | null
  pays_parking_permit: boolean | null
  discuss_salary_with_peers: boolean | null
  asked_for_raise: boolean | null
  received_raise: boolean | null
  insurance_types: string[] | null
  healthcare_oop_yearly: number | string | null
  healthcare_plan_sentiment: number | string | null
  receipts_raises: string[] | null
  receipts_funding: string[] | null
  receipts_general: string[] | null
  comments: string[] | null
}

function toNullableNumber(value: number | string | null | undefined): number | null {
  if (value == null) return null
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function toNullableInt(value: number | string | null | undefined): number | null {
  const n = toNullableNumber(value)
  if (n == null) return null
  const i = Math.trunc(n)
  return Number.isFinite(i) ? i : null
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((v) => String(v).trim()).filter(Boolean)
}

export async function loadSurveyFromSupabaseDashboard(view = "survey_responses_dashboard"): Promise<CleanRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.from(view).select("*")
  if (error) throw new Error(`Supabase query failed: ${error.message}`)
  const rows = (data ?? []) as SupabaseDashboardRow[]

  return rows.map((r) => ({
    id: r.id,
    department: standardizeDepartment(r.department ?? ""),
    residency: standardizeResidency(r.residency ?? ""),
    zip: r.zip ?? null,
    stress: toNullableNumber(r.stress) as number | null,
    rentContributorsRaw: r.rent_contributors_raw ?? null,
    roommates: (r.roommates ?? "Unknown") as CleanRow["roommates"],
    dependentsCount: toNullableInt(r.dependents_count),
    fundingSources: toStringArray(r.funding_sources),
    hasExternalSupport: r.has_external_support ?? null,
    externalSupportMonthly: toNullableNumber(r.external_support_monthly),
    paysParkingPermit: r.pays_parking_permit ?? null,
    discussSalaryWithPeers: r.discuss_salary_with_peers ?? null,
    askedForRaise: r.asked_for_raise ?? null,
    receivedRaise: r.received_raise ?? null,
    insuranceTypes: toStringArray(r.insurance_types),
    healthcareOutOfPocketYearly: toNullableNumber(r.healthcare_oop_yearly),
    healthcarePlanSentiment: toNullableInt(r.healthcare_plan_sentiment),
    salaryYearly: toNullableNumber(r.salary_yearly),
    rentMonthly: toNullableNumber(r.rent_monthly),
    utilitiesMonthly: toNullableNumber(r.utilities_monthly),
    expensesMonthly: {
      groceriesDining: toNullableNumber(r.groceries_dining),
      transportation: toNullableNumber(r.transportation),
      education: toNullableNumber(r.education),
      healthcare: toNullableNumber(r.healthcare),
      debtPayments: toNullableNumber(r.debt_payments),
      discretionary: toNullableNumber(r.discretionary)
    },
    expensesMonthlyTotal: toNullableNumber(r.expenses_monthly_total),
    monthlyOutflowTotal: toNullableNumber(r.monthly_outflow_total),
    ndiMonthly: toNullableNumber(r.ndi_monthly),
    rentBurdenPct: toNullableNumber(r.rent_burden_pct),
    receipts: {
      raises: toStringArray(r.receipts_raises),
      funding: toStringArray(r.receipts_funding),
      general: toStringArray(r.receipts_general)
    },
    comments: toStringArray(r.comments)
  }))
}

export async function loadSurvey(): Promise<{ source: "supabase" | "csv"; rows: CleanRow[] }> {
  const localRows = getLocalCleanRows()

  if (hasSupabaseEnv()) {
    try {
      const rows = await loadSurveyFromSupabaseDashboard()
      return { source: "supabase", rows: [...rows, ...localRows] }
    } catch {
      // Fall through to CSV for local/offline dev if Supabase isn't reachable.
    }
  }

  const rows = await loadSurveyFromPublicCsv()
  return { source: "csv", rows: [...rows, ...localRows] }
}
