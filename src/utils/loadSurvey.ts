import Papa from "papaparse"

import type { CleanRow } from "@/utils/cleanData"
import { cleanData } from "@/utils/cleanData"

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

