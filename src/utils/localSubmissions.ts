import type { CleanRow } from "@/utils/cleanData"
import { cleanData } from "@/utils/cleanData"

export type SurveyResponsesRawInsert = {
  id: string
  source: string
  csv_row_number: number | null
  raw: Record<string, string>
}

export type SurveyResponsesCleanInsert = {
  id: string
  department: string
  residency: string
  zip: string | null
  stress: number | null
  semesters_ta: number | null
  salary_yearly: number | null
  rent_monthly: number | null
  utilities_monthly: number | null
  groceries_dining: number | null
  transportation: number | null
  education: number | null
  healthcare: number | null
  debt_payments: number | null
  discretionary: number | null
  expenses_monthly_total: number | null
  monthly_outflow_total: number | null
  ndi_monthly: number | null
  rent_burden_pct: number | null
  rent_contributors_raw: string | null
  roommates: string
  dependents_count: number | null
  funding_sources: string[]
  has_external_support: boolean | null
  external_support_monthly: number | null
  pays_parking_permit: boolean | null
  discuss_salary_with_peers: boolean | null
  asked_for_raise: boolean | null
  received_raise: boolean | null
  insurance_types: string[]
  healthcare_oop_yearly: number | null
  healthcare_plan_sentiment: number | null
  receipts_raises: string[]
  receipts_funding: string[]
  receipts_general: string[]
  comments: string[]
}

export type LocalSubmissionV1 = {
  v: 1
  id: string
  created_at: string
  survey_responses_raw: SurveyResponsesRawInsert
  survey_responses_clean: SurveyResponsesCleanInsert
}

const STORAGE_KEY = "pce_form_submissions_v1"

function safeParseJson(value: string): unknown {
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

export function loadLocalSubmissions(): LocalSubmissionV1[] {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return []
  const parsed = safeParseJson(raw)
  if (!Array.isArray(parsed)) return []
  return parsed.filter((x): x is LocalSubmissionV1 => !!x && typeof x === "object" && (x as { v?: unknown }).v === 1)
}

export function saveLocalSubmission(submission: LocalSubmissionV1): void {
  const existing = loadLocalSubmissions()
  const next = [submission, ...existing].slice(0, 200)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
}

export function clearLocalSubmissions(): void {
  localStorage.removeItem(STORAGE_KEY)
}

export function getLocalCleanRows(): CleanRow[] {
  const subs = loadLocalSubmissions()
  return subs
    .map((s) => {
      const cleaned = cleanData([s.survey_responses_raw.raw])[0]
      if (!cleaned) return null
      return { ...cleaned, id: s.id }
    })
    .filter((r): r is CleanRow => !!r)
}

export function downloadLocalSubmissionsJson(filename = "pce-form-submissions.json"): void {
  const data = loadLocalSubmissions()
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
