import * as React from "react"
import {
  ArrowLeft,
  BadgeDollarSign,
  HeartPulse,
  Home,
  Info,
  Landmark,
  MapPin,
  MessageSquareText,
  Shield,
  UserRound
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { cleanData } from "@/utils/cleanData"
import {
  clearLocalSubmissions,
  downloadLocalSubmissionsJson,
  loadLocalSubmissions,
  saveLocalSubmission,
  type LocalSubmissionV1,
  type SurveyResponsesCleanInsert,
  type SurveyResponsesRawInsert
} from "@/utils/localSubmissions"

type SelectOption = { value: string; label: string }

const RESIDENCY_OPTIONS: SelectOption[] = [
  { value: "Utah resident", label: "Utah resident" },
  { value: "Non-resident (US students)", label: "Non-resident (US students)" },
  { value: "International Student", label: "International Student" }
]

const DEPARTMENT_OPTIONS: SelectOption[] = [
  { value: "Biomedical Engineering", label: "Biomedical Engineering" },
  { value: "Chemical Engineering", label: "Chemical Engineering" },
  { value: "Mechanical Engineering", label: "Mechanical Engineering" },
  { value: "Electrical & Computer Engineering", label: "Electrical & Computer Engineering" },
  { value: "Materials Science & Engineering", label: "Materials Science & Engineering" },
  { value: "Civil & Environmental Engineering", label: "Civil & Environmental Engineering" },
  { value: "School of Computing", label: "School of Computing" }
]

const DISCUSS_SALARY_OPTIONS: SelectOption[] = [
  { value: "Yes, regularly", label: "Yes, regularly" },
  { value: "Yes, once or twice", label: "Yes, once or twice" },
  { value: "No", label: "No" }
]

const SEMESTERS_TA_OPTIONS: SelectOption[] = [
  { value: "0 - I've never been a TA", label: "0 - I've never been a TA" },
  { value: "1", label: "1" },
  { value: "2", label: "2" },
  { value: "3", label: "3" },
  { value: "4", label: "4" },
  { value: "5 or more", label: "5 or more" }
]

const SUPPORT_AMOUNT_OPTIONS: SelectOption[] = [
  { value: "Less than $100", label: "Less than $100" },
  { value: "$100-$200", label: "$100-$200" },
  { value: "$200-$500", label: "$200-$500" },
  { value: "$500-$1000", label: "$500-$1000" },
  { value: "More than $1000", label: "More than $1000" }
]

const HOUSING_SITUATION_CARDS: Array<{ value: string; title: string; description: string }> = [
  { value: "Renter - No roommates", title: "Renting alone", description: "No roommates" },
  { value: "Renter - 1 other roommates", title: "Renting with roommates", description: "1 roommate" },
  { value: "Renter - 2 other roommates", title: "Renting with roommates", description: "2 roommates" },
  { value: "Renter - 3 other roommates", title: "Renting with roommates", description: "3 roommates" },
  {
    value: "Living with someone who doesn't ask you to pay rent (parents/spouse/etc)",
    title: "Living rent-free",
    description: "Parents/spouse/etc"
  },
  { value: "Own property (No roommates)", title: "Owning", description: "No roommates" },
  { value: "Own (1 other)", title: "Owning", description: "1 other" },
  { value: "Own (2+ others)", title: "Owning", description: "2+ others" },
  { value: "N/A", title: "N/A", description: "Prefer not to say" }
]

const DEPENDENTS_OPTIONS: SelectOption[] = [
  { value: "No", label: "No" },
  { value: "Yes - 1", label: "Yes - 1" },
  { value: "Yes - 2", label: "Yes - 2" },
  { value: "Yes - 3+", label: "Yes - 3+" },
  { value: "Other", label: "Other" }
]

const NON_HOUSING_TOTAL_OPTIONS: SelectOption[] = [
  { value: "Less than $500", label: "Less than $500" },
  { value: "$500-600", label: "$500-600" },
  { value: "$600-700", label: "$600-700" },
  { value: "$700-800", label: "$700-800" },
  { value: "$800-900", label: "$800-900" },
  { value: "$900-1000", label: "$900-1000" },
  { value: "More than $1000", label: "More than $1000" }
]

const FUNDING_SOURCES = ["TA", "RA", "GA", "Fellowship", "No funding"] as const
const DEBT_TYPES = ["Graduate Student loan debt", "Medical debt", "Credit card debt"] as const
const INSURANCE_TYPES = [
  "Covered by parent's insurance",
  "Covered by GSHIP (through your department)",
  "Covered by spouse's insurance",
  "Uninsured",
  "ACA Marketplace"
] as const

type FormState = {
  residencyStatus: string
  studentDepartment: string
  diffDeptAdvisor: "Yes" | "No"
  advisorDepartment: string
  zipCode: string
  expectedGraduationMmYyyy: string
  stressScore: number
  discussSalaryPeers: string
  askedForRaise: "Yes" | "No"
  raiseRequestDetails: string
  receivedRaise: "Yes" | "No"
  raiseReceivedDetails: string
  commentsSalaryRaises: string
  yearlySalaryPretax: string
  fundingSources: Set<string>
  fundingOtherText: string
  semestersTa: string
  hasExternalSupport: "Yes" | "No" | "Other"
  externalSupportOtherText: string
  externalSupportAmount: string
  commentsFunding: string
  paysRentMortgage: "Yes" | "No"
  rentContributors: string
  monthlyRentCost: string
  monthlyUtilitiesCost: string
  hasDependents: string
  dependentsOtherText: string
  totalMonthlyExpensesNonHousing: string
  monthlyFoodCost: string
  paysParkingPermit: "Yes" | "No"
  monthlyTransportCost: string
  monthlyEducationCost: string
  monthlyHealthcareCost: string
  monthlyDebtPayment: string
  monthlyDiscretionaryCost: string
  accruedDebt: Set<string>
  accruedDebtOtherText: string
  commentsGeneral: string
  healthInsuranceType: Set<string>
  healthInsuranceOtherText: string
  yearlyHealthcareOutOfPocket: string
  healthcarePlanSentiment: number
}

function formatMoneyInput(s: string): string {
  return s.replace(/[^\d$.,kK\s-]/g, "")
}

function formatMmYyyyInput(s: string): string {
  const digits = s.replace(/\D/g, "").slice(0, 6)
  if (digits.length <= 2) return digits
  return `${digits.slice(0, 2)}-${digits.slice(2)}`
}

function joinMulti(set: Set<string>, otherText?: string): string {
  const out = [...set]
  const cleanedOther = (otherText ?? "").trim()
  if (cleanedOther) out.push(`Other: ${cleanedOther}`)
  return out.join("; ")
}

function requiredError(label: string): string {
  return `${label} is required.`
}

function HelpTip({ text, className }: { text: string; className?: string }) {
  const [open, setOpen] = React.useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors",
            "hover:bg-muted/30 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className
          )}
          aria-label="Explain this question"
          onMouseEnter={() => setOpen(true)}
          onMouseLeave={() => setOpen(false)}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
        >
          <Info className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        className="w-80 text-sm leading-relaxed"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
      >
        {text}
      </PopoverContent>
    </Popover>
  )
}

function FieldLabel({
  htmlFor,
  label,
  help,
  labelClassName
}: {
  htmlFor?: string
  label: string
  help: string
  labelClassName?: string
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Label htmlFor={htmlFor} className={labelClassName}>
        {label}
      </Label>
      <HelpTip text={help} />
    </div>
  )
}

function SegmentedControl({
  value,
  onValueChange,
  options,
  columns = 2
}: {
  value: string
  onValueChange: (v: string) => void
  options: SelectOption[]
  columns?: 2 | 3 | 4 | 5
}) {
  return (
    <div className={cn("grid gap-2", columns === 3 ? "grid-cols-3" : columns === 4 ? "grid-cols-4" : columns === 5 ? "grid-cols-5" : "grid-cols-2")}>
      {options.map((o) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onValueChange(o.value)}
            className={cn(
              "rounded-xl border border-border/60 px-3 py-2 text-sm transition-colors",
              "bg-muted/20 hover:bg-muted/30",
              selected && "border-primary/50 bg-primary/10 text-foreground"
            )}
            aria-pressed={selected}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

function ChoiceCards({
  value,
  onValueChange,
  options
}: {
  value: string
  onValueChange: (v: string) => void
  options: Array<{ value: string; title: string; description: string }>
}) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {options.map((o) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onValueChange(o.value)}
            className={cn(
              "rounded-xl border border-border/60 bg-muted/20 px-3 py-3 text-left transition-colors hover:bg-muted/30",
              selected && "border-primary/50 bg-primary/10"
            )}
            aria-pressed={selected}
          >
            <div className="text-sm font-medium">{o.title}</div>
            <div className="mt-0.5 text-xs text-muted-foreground">{o.description}</div>
          </button>
        )
      })}
    </div>
  )
}

function newLocalId(): string {
  try {
    return `local-${crypto.randomUUID()}`
  } catch {
    return `local-${Math.random().toString(16).slice(2)}-${Date.now()}`
  }
}

export function SubmitPage() {
  const [submitted, setSubmitted] = React.useState(false)
  const [lastSaved, setLastSaved] = React.useState<LocalSubmissionV1 | null>(null)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [localCount, setLocalCount] = React.useState(() => loadLocalSubmissions().length)

  const [state, setState] = React.useState<FormState>(() => ({
    residencyStatus: "",
    studentDepartment: "",
    diffDeptAdvisor: "No",
    advisorDepartment: "",
    zipCode: "",
    expectedGraduationMmYyyy: "",
    stressScore: 6,
    discussSalaryPeers: "",
    askedForRaise: "No",
    raiseRequestDetails: "",
    receivedRaise: "No",
    raiseReceivedDetails: "",
    commentsSalaryRaises: "",
    yearlySalaryPretax: "",
    fundingSources: new Set<string>(),
    fundingOtherText: "",
    semestersTa: "",
    hasExternalSupport: "No",
    externalSupportOtherText: "",
    externalSupportAmount: "",
    commentsFunding: "",
    paysRentMortgage: "Yes",
    rentContributors: "",
    monthlyRentCost: "",
    monthlyUtilitiesCost: "",
    hasDependents: "No",
    dependentsOtherText: "",
    totalMonthlyExpensesNonHousing: "",
    monthlyFoodCost: "",
    paysParkingPermit: "No",
    monthlyTransportCost: "",
    monthlyEducationCost: "",
    monthlyHealthcareCost: "",
    monthlyDebtPayment: "",
    monthlyDiscretionaryCost: "",
    accruedDebt: new Set<string>(),
    accruedDebtOtherText: "",
    commentsGeneral: "",
    healthInsuranceType: new Set<string>(),
    healthInsuranceOtherText: "",
    yearlyHealthcareOutOfPocket: "",
    healthcarePlanSentiment: 3
  }))

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setState((prev) => ({ ...prev, [key]: value }))
  }

  function toggleSetValue(key: "fundingSources" | "accruedDebt" | "healthInsuranceType", value: string, checked: boolean) {
    setState((prev) => {
      const next = new Set(prev[key])
      if (checked) next.add(value)
      else next.delete(value)
      return { ...prev, [key]: next }
    })
  }

  function validate(): Record<string, string> {
    const next: Record<string, string> = {}

    if (!state.residencyStatus) next.residencyStatus = requiredError("Residency status")
    if (!state.studentDepartment) next.studentDepartment = requiredError("Department")
    if (!/\\b\\d{5}\\b/.test(state.zipCode)) next.zipCode = "ZIP code must be 5 digits."
    if (!/^(0[1-9]|1[0-2])-(?:19|20)\\d{2}$/.test(state.expectedGraduationMmYyyy)) {
      next.expectedGraduationMmYyyy = "Expected graduation must be in MM-YYYY format."
    }
    if (!state.discussSalaryPeers) next.discussSalaryPeers = requiredError("Salary discussion")
    if (!state.yearlySalaryPretax.trim()) next.yearlySalaryPretax = requiredError("Yearly salary")
    if (!state.fundingSources.size && !state.fundingOtherText.trim()) next.fundingSources = requiredError("Funding sources")
    if (!state.semestersTa) next.semestersTa = requiredError("Semesters as a TA")
    if (!state.rentContributors) next.rentContributors = requiredError("Rent/mortgage contributors")
    if (!state.monthlyRentCost.trim()) next.monthlyRentCost = requiredError("Monthly rent/mortgage cost")
    if (!state.monthlyUtilitiesCost.trim()) next.monthlyUtilitiesCost = requiredError("Monthly utilities cost")
    if (!state.totalMonthlyExpensesNonHousing) next.totalMonthlyExpensesNonHousing = requiredError("Total non-housing expenses")
    if (!state.healthInsuranceType.size && !state.healthInsuranceOtherText.trim()) next.healthInsuranceType = requiredError("Insurance type")

    if (state.diffDeptAdvisor === "Yes" && !state.advisorDepartment.trim()) next.advisorDepartment = requiredError("Advisor's department")
    if (state.askedForRaise === "Yes" && !state.raiseRequestDetails.trim()) next.raiseRequestDetails = requiredError("Raise request details")
    if (state.receivedRaise === "Yes" && !state.raiseReceivedDetails.trim()) next.raiseReceivedDetails = requiredError("Raise received details")

    if (state.hasExternalSupport === "Yes" && !state.externalSupportAmount) next.externalSupportAmount = requiredError("External support amount")
    if (state.hasExternalSupport === "Other" && !state.externalSupportOtherText.trim()) next.externalSupportOtherText = requiredError("External support details")

    if (state.hasDependents === "Other" && !state.dependentsOtherText.trim()) next.dependentsOtherText = requiredError("Dependents details")

    return next
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const nextErrors = validate()
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    const id = newLocalId()

    const rawRow: Record<string, string> = {
      timestamp: new Date().toISOString(),
      "residency-status": state.residencyStatus,
      "student-department": state.studentDepartment,
      "diff-dept-advisor": state.diffDeptAdvisor,
      "advisor-department": state.diffDeptAdvisor === "Yes" ? state.advisorDepartment : "",
      "zip-code": state.zipCode,
      "expected-graduation-mm-yyyy": state.expectedGraduationMmYyyy,
      "financial-stress-score": String(state.stressScore),
      "discuss-salary-peers": state.discussSalaryPeers,
      "asked-for-raise": state.askedForRaise,
      "raise-request-details": state.askedForRaise === "Yes" ? state.raiseRequestDetails : "",
      "raise-received-details": state.receivedRaise === "Yes" ? state.raiseReceivedDetails : "",
      "comments-salary-raises": state.commentsSalaryRaises,
      "yearly-salary-pretax": state.yearlySalaryPretax,
      "funding-sources": joinMulti(state.fundingSources, state.fundingOtherText),
      "semesters-ta": state.semestersTa,
      "has-external-support":
        state.hasExternalSupport === "Other" ? state.externalSupportOtherText : state.hasExternalSupport,
      "external-support-amount": state.hasExternalSupport === "Yes" ? state.externalSupportAmount : "",
      "received-raise": state.receivedRaise,
      "comments-funding": state.commentsFunding,
      "pays-rent-mortgage": state.paysRentMortgage,
      "rent-contributors": state.rentContributors,
      "monthly-rent-cost": state.monthlyRentCost,
      "monthly-utilities-cost": state.monthlyUtilitiesCost,
      "has-dependents":
        state.hasDependents === "Other" ? `Other: ${state.dependentsOtherText.trim()}` : state.hasDependents,
      "total-monthly-expenses-non-housing": state.totalMonthlyExpensesNonHousing,
      "monthly-food-cost": state.monthlyFoodCost,
      "pays-parking-permit": state.paysParkingPermit,
      "monthly-transport-cost": state.monthlyTransportCost,
      "monthly-education-cost": state.monthlyEducationCost,
      "monthly-healthcare-cost": state.monthlyHealthcareCost,
      "monthly-debt-payment": state.monthlyDebtPayment,
      "monthly-discretionary-cost": state.monthlyDiscretionaryCost,
      "accrued-debt-grad-school": joinMulti(state.accruedDebt, state.accruedDebtOtherText),
      "comments-general": state.commentsGeneral,
      "health-insurance-type": joinMulti(state.healthInsuranceType, state.healthInsuranceOtherText),
      "yearly-healthcare-out-of-pocket": state.yearlyHealthcareOutOfPocket,
      "healthcare-plan-sentiment": String(state.healthcarePlanSentiment)
    }

    const cleaned = cleanData([rawRow])[0]
    const cleanInsert: SurveyResponsesCleanInsert = {
      id,
      department: cleaned.department,
      residency: cleaned.residency,
      zip: cleaned.zip,
      stress: cleaned.stress,
      semesters_ta: cleaned.semestersTa,
      salary_yearly: cleaned.salaryYearly,
      rent_monthly: cleaned.rentMonthly,
      utilities_monthly: cleaned.utilitiesMonthly,
      groceries_dining: cleaned.expensesMonthly.groceriesDining,
      transportation: cleaned.expensesMonthly.transportation,
      education: cleaned.expensesMonthly.education,
      healthcare: cleaned.expensesMonthly.healthcare,
      debt_payments: cleaned.expensesMonthly.debtPayments,
      discretionary: cleaned.expensesMonthly.discretionary,
      expenses_monthly_total: cleaned.expensesMonthlyTotal,
      monthly_outflow_total: cleaned.monthlyOutflowTotal,
      ndi_monthly: cleaned.ndiMonthly,
      rent_burden_pct: cleaned.rentBurdenPct,
      rent_contributors_raw: cleaned.rentContributorsRaw,
      roommates: cleaned.roommates,
      dependents_count: cleaned.dependentsCount,
      funding_sources: cleaned.fundingSources,
      has_external_support: cleaned.hasExternalSupport,
      external_support_monthly: cleaned.externalSupportMonthly,
      pays_parking_permit: cleaned.paysParkingPermit,
      discuss_salary_with_peers: cleaned.discussSalaryWithPeers,
      asked_for_raise: cleaned.askedForRaise,
      received_raise: cleaned.receivedRaise,
      insurance_types: cleaned.insuranceTypes,
      healthcare_oop_yearly: cleaned.healthcareOutOfPocketYearly,
      healthcare_plan_sentiment: cleaned.healthcarePlanSentiment,
      receipts_raises: cleaned.receipts.raises,
      receipts_funding: cleaned.receipts.funding,
      receipts_general: cleaned.receipts.general,
      comments: cleaned.comments
    }

    const rawInsert: SurveyResponsesRawInsert = {
      id,
      source: "form_local",
      csv_row_number: null,
      raw: rawRow
    }

    const submission: LocalSubmissionV1 = {
      v: 1,
      id,
      created_at: new Date().toISOString(),
      survey_responses_raw: rawInsert,
      survey_responses_clean: cleanInsert
    }

    // NOTE: This page intentionally does NOT write to Supabase/production.
    // It stores responses locally and exports a Supabase-compatible payload.
    // See `docs/enabling-form.md` for ingestion instructions.
    saveLocalSubmission(submission)
    setLastSaved(submission)
    setLocalCount(loadLocalSubmissions().length)
    setSubmitted(true)
  }

  return (
    <div className="min-h-screen w-full">
      <header className="w-full border-b border-border/60 bg-background">
        <div className="flex flex-col gap-2 px-5 py-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="text-2xl font-semibold tracking-tight">Add Your Data</div>
              <div className="text-sm text-muted-foreground">
                Anonymous submission form. By default, responses stay on your device unless you export them.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button asChild variant="outline" size="sm">
                <a href="#/" aria-label="Back to dashboard">
                  <ArrowLeft className="h-4 w-4" />
                  Dashboard
                </a>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <a href="#/">
                  <Home className="h-4 w-4" />
                  Home
                </a>
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-xl border border-border/60 bg-muted/30 px-3 py-1 text-xs text-muted-foreground">
              <Shield className="h-3.5 w-3.5" />
              No names, emails, or student IDs collected.
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-4xl space-y-6 px-5 py-6">
        {submitted ? (
          <Card>
            <CardHeader>
              <CardTitle>Saved Locally</CardTitle>
              <CardDescription>
                This submission is validated, but not sent anywhere by default. Next: export or enable ingestion in{" "}
                <code>docs/enabling-form.md</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
              <Button type="button" asChild>
                <a href="#/">Return to Dashboard</a>
              </Button>
              <Button type="button" variant="outline" onClick={() => downloadLocalSubmissionsJson()}>
                Export JSON
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  clearLocalSubmissions()
                  setLocalCount(0)
                  setLastSaved(null)
                }}
              >
                Clear Local Data
              </Button>
              <Button type="button" variant="outline" onClick={() => setSubmitted(false)}>
                Submit Another
              </Button>
              <div className="ml-auto text-xs text-muted-foreground">
                Local submissions on this device: <span className="font-mono">{localCount}</span>
                {lastSaved ? (
                  <>
                    {" "}
                    • Last ID: <span className="font-mono">{lastSaved.id}</span>
                  </>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ) : null}

        <form className="space-y-6" onSubmit={onSubmit}>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserRound className="h-4 w-4 opacity-80" />
                Demographics
              </CardTitle>
              <CardDescription>Basic classification data used by dashboard filters.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel
                  htmlFor="residencyStatus"
                  label="Residency Status"
                  help="Used for grouping and comparisons (In-state vs Out-of-state vs International)."
                />
                <Select
                  value={state.residencyStatus}
                  onValueChange={(v) => setField("residencyStatus", v)}
                >
                  <SelectTrigger id="residencyStatus">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    {RESIDENCY_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.residencyStatus ? <div className="text-xs text-red-400">{errors.residencyStatus}</div> : null}
              </div>

              <div className="space-y-2">
                <FieldLabel
                  htmlFor="studentDepartment"
                  label="Department"
                  help="Used for the department filter and department-level summaries."
                />
                <Select value={state.studentDepartment} onValueChange={(v) => setField("studentDepartment", v)}>
                  <SelectTrigger id="studentDepartment">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    {DEPARTMENT_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.studentDepartment ? <div className="text-xs text-red-400">{errors.studentDepartment}</div> : null}
              </div>

              <div className="space-y-2">
                <FieldLabel
                  htmlFor="diffDeptAdvisor"
                  label="Dept Affiliation Different Than Advisor’s?"
                  help="If your advisor is in a different department than your student affiliation, select “Yes” and specify the advisor department."
                />
                <Select value={state.diffDeptAdvisor} onValueChange={(v) => setField("diffDeptAdvisor", v as "Yes" | "No")}>
                  <SelectTrigger id="diffDeptAdvisor">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="No">No</SelectItem>
                    <SelectItem value="Yes">Yes</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <FieldLabel
                  htmlFor="advisorDepartment"
                  label="Advisor’s Department (If Different)"
                  help="Only required if you indicated your advisor’s department differs from your affiliation."
                  labelClassName={cn(state.diffDeptAdvisor !== "Yes" && "text-muted-foreground")}
                />
                <Input
                  id="advisorDepartment"
                  value={state.advisorDepartment}
                  onChange={(e) => setField("advisorDepartment", e.target.value)}
                  placeholder="Optional unless you said 'Yes' above"
                  disabled={state.diffDeptAdvisor !== "Yes"}
                />
                {errors.advisorDepartment ? <div className="text-xs text-red-400">{errors.advisorDepartment}</div> : null}
              </div>

              <div className="space-y-2">
                <FieldLabel
                  htmlFor="zipCode"
                  label="ZIP Code"
                  help="Used to place an anonymous point on the ZIP-level map. Only a 5-digit ZIP is stored (no street address)."
                />
                <Input
                  id="zipCode"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  value={state.zipCode}
                  onChange={(e) => setField("zipCode", e.target.value)}
                  placeholder="e.g. 84112"
                />
                {errors.zipCode ? <div className="text-xs text-red-400">{errors.zipCode}</div> : null}
              </div>

              <div className="space-y-2">
                <FieldLabel
                  htmlFor="expectedGraduationMmYyyy"
                  label="Expected Month of Graduation"
                  help="Future feature: allows the dashboard to expire entries after graduation. Format: MM-YYYY."
                />
                <Input
                  id="expectedGraduationMmYyyy"
                  inputMode="numeric"
                  value={state.expectedGraduationMmYyyy}
                  onChange={(e) => setField("expectedGraduationMmYyyy", formatMmYyyyInput(e.target.value))}
                  placeholder="MM-YYYY (e.g. 05-2027)"
                />
                {errors.expectedGraduationMmYyyy ? (
                  <div className="text-xs text-red-400">{errors.expectedGraduationMmYyyy}</div>
                ) : (
                  <div className="text-xs text-muted-foreground">
                    Stored for future “expire after graduation” logic (not in Supabase schema yet).
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Landmark className="h-4 w-4 opacity-80" />
                Financial Stress & Salary Discussions
              </CardTitle>
              <CardDescription>How stressed are you, and what’s the raise/visibility story?</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <FieldLabel
                    label="Financial Stress Level (1–10)"
                    help="A self-rating where 1 = not stressed and 10 = very stressed. Used in charts and correlations."
                  />
                  <div className="text-sm tabular-nums text-muted-foreground">{state.stressScore}/10</div>
                </div>
                <Slider
                  min={1}
                  max={10}
                  step={1}
                  value={[state.stressScore]}
                  onValueChange={(v) => setField("stressScore", v[0] ?? 6)}
                />
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="discussSalaryPeers"
                    label="Discuss Salary With Lab Mates?"
                    help="Helps measure pay transparency and whether people feel comfortable discussing compensation."
                  />
                  <Select value={state.discussSalaryPeers} onValueChange={(v) => setField("discussSalaryPeers", v)}>
                    <SelectTrigger id="discussSalaryPeers">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      {DISCUSS_SALARY_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.discussSalaryPeers ? <div className="text-xs text-red-400">{errors.discussSalaryPeers}</div> : null}
                </div>

                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="askedForRaise"
                    label="Have You Ever Asked for a Raise?"
                    help="Tracks whether people advocate for themselves and whether systems respond."
                  />
                  <Select value={state.askedForRaise} onValueChange={(v) => setField("askedForRaise", v as "Yes" | "No")}>
                    <SelectTrigger id="askedForRaise">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="No">No</SelectItem>
                      <SelectItem value="Yes">Yes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {state.askedForRaise === "Yes" ? (
                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="raiseRequestDetails"
                    label="Experience Asking for a Raise"
                    help="Optional narrative about frequency, how you asked, and outcomes. Avoid names or identifying details."
                  />
                  <Textarea
                    id="raiseRequestDetails"
                    value={state.raiseRequestDetails}
                    onChange={(e) => setField("raiseRequestDetails", e.target.value)}
                    placeholder="How often, how you asked, and what happened..."
                  />
                  {errors.raiseRequestDetails ? <div className="text-xs text-red-400">{errors.raiseRequestDetails}</div> : null}
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="receivedRaise"
                    label="Have You Ever Received a Raise?"
                    help="Separate from “asked for a raise” — captures whether raises happen at all (merit, inflation, milestone, etc.)."
                  />
                  <Select value={state.receivedRaise} onValueChange={(v) => setField("receivedRaise", v as "Yes" | "No")}>
                    <SelectTrigger id="receivedRaise">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="No">No</SelectItem>
                      <SelectItem value="Yes">Yes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {state.receivedRaise === "Yes" ? (
                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="raiseReceivedDetails"
                    label="Experience Receiving a Raise"
                    help="Optional narrative about amount, timing/milestone, and whether it was a surprise. Avoid names or identifying details."
                  />
                  <Textarea
                    id="raiseReceivedDetails"
                    value={state.raiseReceivedDetails}
                    onChange={(e) => setField("raiseReceivedDetails", e.target.value)}
                    placeholder="Amount, timing/milestone, and whether it was a surprise..."
                  />
                  {errors.raiseReceivedDetails ? <div className="text-xs text-red-400">{errors.raiseReceivedDetails}</div> : null}
                </div>
              ) : null}

              <div className="space-y-2">
                <FieldLabel
                  htmlFor="commentsSalaryRaises"
                  label="Additional Info / Comments (Optional)"
                  help="General notes about salary stress/raises. Keep it anonymous; comments may be used as advocacy receipts."
                />
                <Textarea
                  id="commentsSalaryRaises"
                  value={state.commentsSalaryRaises}
                  onChange={(e) => setField("commentsSalaryRaises", e.target.value)}
                  placeholder="Anything else you want to share..."
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BadgeDollarSign className="h-4 w-4 opacity-80" />
                Income & Funding
              </CardTitle>
              <CardDescription>Capture salary and funding structure (helps explain variations).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="yearlySalaryPretax"
                    label="Current Yearly Salary (Pre-Tax)"
                    help="Used to compute monthly income, net disposable income, and rent burden. You can enter formats like “30k” or “1499 biweekly”."
                  />
                  <Input
                    id="yearlySalaryPretax"
                    value={state.yearlySalaryPretax}
                    onChange={(e) => setField("yearlySalaryPretax", formatMoneyInput(e.target.value))}
                    placeholder="e.g. 37000"
                  />
                  <div className="text-xs text-muted-foreground">You can enter formats like “30k” or “1499 biweekly”.</div>
                  {errors.yearlySalaryPretax ? <div className="text-xs text-red-400">{errors.yearlySalaryPretax}</div> : null}
                </div>

                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="semestersTa"
                    label="Semesters as a TA"
                    help="Helps contextualize funding source and workload. Use “0” if you’ve never been a TA."
                  />
                  <Select value={state.semestersTa} onValueChange={(v) => setField("semestersTa", v)}>
                    <SelectTrigger id="semestersTa">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      {SEMESTERS_TA_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.semestersTa ? <div className="text-xs text-red-400">{errors.semestersTa}</div> : null}
                </div>
              </div>

              <div className="space-y-3">
                <FieldLabel
                  label="Current Funding Sources"
                  help="Select all that apply. If you have another funding source, put it in the “Other” text box."
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {FUNDING_SOURCES.map((label) => {
                    const checked = state.fundingSources.has(label)
                    return (
                      <label
                        key={label}
                        className="flex cursor-pointer items-center gap-2 rounded-xl border border-border/60 bg-muted/20 px-3 py-2 text-sm"
                      >
                        <Checkbox checked={checked} onCheckedChange={(v) => toggleSetValue("fundingSources", label, Boolean(v))} />
                        <span>{label}</span>
                      </label>
                    )
                  })}
                </div>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_1.2fr] md:items-center">
                  <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                    <span>Other Funding Source (Optional)</span>
                    <HelpTip text="If you selected (or want to report) an “Other” funding source, describe it briefly." className="-my-1" />
                  </div>
                  <Input
                    id="fundingOtherText"
                    value={state.fundingOtherText}
                    onChange={(e) => setField("fundingOtherText", e.target.value)}
                    placeholder="Other Funding Source"
                  />
                </div>
                {errors.fundingSources ? <div className="text-xs text-red-400">{errors.fundingSources}</div> : null}
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="hasExternalSupport"
                    label="Other Significant Household Income?"
                    help="Includes spouse/partner support, parental support, side job, etc. If “Yes”, pick an estimate bucket."
                  />
                  <Select
                    value={state.hasExternalSupport}
                    onValueChange={(v) => setField("hasExternalSupport", v as "Yes" | "No" | "Other")}
                  >
                    <SelectTrigger id="hasExternalSupport">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="No">No</SelectItem>
                      <SelectItem value="Yes">Yes</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {state.hasExternalSupport === "Yes" ? (
                  <div className="space-y-2">
                    <FieldLabel
                      htmlFor="externalSupportAmount"
                      label="Monthly Support Amount"
                      help="Choose the best estimate bucket for non-stipend monthly support/income."
                    />
                    <Select value={state.externalSupportAmount} onValueChange={(v) => setField("externalSupportAmount", v)}>
                      <SelectTrigger id="externalSupportAmount">
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        {SUPPORT_AMOUNT_OPTIONS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.externalSupportAmount ? <div className="text-xs text-red-400">{errors.externalSupportAmount}</div> : null}
                  </div>
                ) : null}

                {state.hasExternalSupport === "Other" ? (
                  <div className="space-y-2 md:col-span-2">
                    <FieldLabel
                      htmlFor="externalSupportOtherText"
                      label="External Support Details"
                      help="Briefly describe external support (e.g., part-time job, parental support). Avoid names/employers."
                    />
                    <Input
                      id="externalSupportOtherText"
                      value={state.externalSupportOtherText}
                      onChange={(e) => setField("externalSupportOtherText", e.target.value)}
                      placeholder="e.g., part-time job, parental support, spouse support..."
                    />
                    {errors.externalSupportOtherText ? (
                      <div className="text-xs text-red-400">{errors.externalSupportOtherText}</div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="space-y-2">
                <FieldLabel
                  htmlFor="commentsFunding"
                  label="Additional Info / Comments (Optional)"
                  help="Optional context about your funding situation. Keep it anonymous; comments may be used as advocacy receipts."
                />
                <Textarea
                  id="commentsFunding"
                  value={state.commentsFunding}
                  onChange={(e) => setField("commentsFunding", e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Home className="h-4 w-4 opacity-80" />
                Housing & Utilities
              </CardTitle>
              <CardDescription>Fixed monthly costs used for rent burden and NDI (quick pick, no long dropdowns).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <Label>Pay monthly rent or mortgage?</Label>
                    <HelpTip text="If you personally pay monthly rent/mortgage, select “Yes”. If you live rent-free (parents/spouse/etc), select “No” (you can still enter $0)." />
                  </div>
                  <SegmentedControl
                    value={state.paysRentMortgage}
                    onValueChange={(v) => setField("paysRentMortgage", v as "Yes" | "No")}
                    options={[
                      { value: "Yes", label: "Yes" },
                      { value: "No", label: "No" }
                    ]}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <Label>Housing situation</Label>
                  <HelpTip text="Used for roommate/household comparisons. Pick the closest match; it maps to the existing dataset’s categories." />
                </div>
                <ChoiceCards
                  value={state.rentContributors}
                  onValueChange={(v) => {
                    setField("rentContributors", v)
                    if (v === "N/A") return
                    if (v.includes("doesn't ask you to pay rent")) setField("paysRentMortgage", "No")
                    else setField("paysRentMortgage", "Yes")
                  }}
                  options={HOUSING_SITUATION_CARDS}
                />
                {errors.rentContributors ? <div className="text-xs text-red-400">{errors.rentContributors}</div> : null}

                <div className="text-xs text-muted-foreground">
                  Internally this maps to the original dataset’s <code>rent-contributors</code> value for compatibility.
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="monthlyRentCost"
                    label="Monthly Rent/Mortgage Cost"
                    help="Enter what you personally pay monthly. Ranges like “$600-700” are OK. If you do not pay rent, enter 0."
                  />
                  <Input
                    id="monthlyRentCost"
                    value={state.monthlyRentCost}
                    onChange={(e) => setField("monthlyRentCost", formatMoneyInput(e.target.value))}
                    placeholder="e.g. 1195 or $600-700 (enter 0 if not paying)"
                  />
                  {errors.monthlyRentCost ? <div className="text-xs text-red-400">{errors.monthlyRentCost}</div> : null}
                </div>

                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="monthlyUtilitiesCost"
                    label="Monthly Utilities Cost"
                    help="Monthly utilities you pay out-of-pocket (electric, water, gas, internet). If included with rent, enter 0."
                  />
                  <Input
                    id="monthlyUtilitiesCost"
                    value={state.monthlyUtilitiesCost}
                    onChange={(e) => setField("monthlyUtilitiesCost", formatMoneyInput(e.target.value))}
                    placeholder="e.g. 100 (or 0 if included)"
                  />
                  {errors.monthlyUtilitiesCost ? <div className="text-xs text-red-400">{errors.monthlyUtilitiesCost}</div> : null}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <Label>Dependents living with you</Label>
                  <HelpTip text="Used to understand household constraints. Pick the closest option; choose “Other” if you need to explain." />
                </div>
                <SegmentedControl value={state.hasDependents} onValueChange={(v) => setField("hasDependents", v)} options={DEPENDENTS_OPTIONS} columns={3} />
              </div>

              {state.hasDependents === "Other" ? (
                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="dependentsOtherText"
                    label="Dependents Details"
                    help="Briefly describe dependents living with you (no names)."
                  />
                  <Input
                    id="dependentsOtherText"
                    value={state.dependentsOtherText}
                    onChange={(e) => setField("dependentsOtherText", e.target.value)}
                    placeholder="Describe your situation"
                  />
                  {errors.dependentsOtherText ? <div className="text-xs text-red-400">{errors.dependentsOtherText}</div> : null}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-4 w-4 opacity-80" />
                Monthly Expenses (Non-Accommodation)
              </CardTitle>
              <CardDescription>Provide an overall estimate and (optionally) category breakdown.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <FieldLabel
                  htmlFor="totalMonthlyExpensesNonHousing"
                  label="Total Non-Accommodation Expenses"
                  help="An overall monthly estimate excluding rent/mortgage and utilities (food, transportation, recreation, health, etc.)."
                />
                <Select
                  value={state.totalMonthlyExpensesNonHousing}
                  onValueChange={(v) => setField("totalMonthlyExpensesNonHousing", v)}
                >
                  <SelectTrigger id="totalMonthlyExpensesNonHousing">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    {NON_HOUSING_TOTAL_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.totalMonthlyExpensesNonHousing ? (
                  <div className="text-xs text-red-400">{errors.totalMonthlyExpensesNonHousing}</div>
                ) : null}
              </div>

              <Separator />

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="monthlyFoodCost"
                    label="Groceries & Dining Out"
                    help="Optional breakdown. Enter your best estimate for monthly groceries + eating out."
                  />
                  <Input
                    id="monthlyFoodCost"
                    value={state.monthlyFoodCost}
                    onChange={(e) => setField("monthlyFoodCost", formatMoneyInput(e.target.value))}
                    placeholder="Optional"
                  />
                </div>

                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="paysParkingPermit"
                    label="On-Campus Parking Permit?"
                    help="Used to contextualize transportation costs and campus commuting burden."
                  />
                  <Select value={state.paysParkingPermit} onValueChange={(v) => setField("paysParkingPermit", v as "Yes" | "No")}>
                    <SelectTrigger id="paysParkingPermit">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="No">No</SelectItem>
                      <SelectItem value="Yes">Yes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="monthlyTransportCost"
                    label="Transportation Costs"
                    help="Optional breakdown excluding parking permit cost (gas, transit, car maintenance, rideshare, etc.)."
                  />
                  <Input
                    id="monthlyTransportCost"
                    value={state.monthlyTransportCost}
                    onChange={(e) => setField("monthlyTransportCost", formatMoneyInput(e.target.value))}
                    placeholder="Optional"
                  />
                </div>

                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="monthlyEducationCost"
                    label="Education Expenses"
                    help="Optional breakdown (fees, supplies, books). If you think in per-semester terms, estimate monthly."
                  />
                  <Input
                    id="monthlyEducationCost"
                    value={state.monthlyEducationCost}
                    onChange={(e) => setField("monthlyEducationCost", formatMoneyInput(e.target.value))}
                    placeholder="Optional"
                  />
                </div>

                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="monthlyHealthcareCost"
                    label="Health Care Expenses (Monthly)"
                    help="Optional out-of-pocket monthly health costs (copays, prescriptions, therapy, etc.)."
                  />
                  <Input
                    id="monthlyHealthcareCost"
                    value={state.monthlyHealthcareCost}
                    onChange={(e) => setField("monthlyHealthcareCost", formatMoneyInput(e.target.value))}
                    placeholder="Optional"
                  />
                </div>

                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="monthlyDebtPayment"
                    label="Debt Payments"
                    help="Optional monthly debt payments (student loans, credit card, medical, etc.)."
                  />
                  <Input
                    id="monthlyDebtPayment"
                    value={state.monthlyDebtPayment}
                    onChange={(e) => setField("monthlyDebtPayment", formatMoneyInput(e.target.value))}
                    placeholder="Optional"
                  />
                </div>

                <div className="space-y-2 md:col-span-2">
                  <FieldLabel
                    htmlFor="monthlyDiscretionaryCost"
                    label="Discretionary Spending"
                    help="Optional monthly discretionary spending (travel, hobbies, movies, etc.)."
                  />
                  <Input
                    id="monthlyDiscretionaryCost"
                    value={state.monthlyDiscretionaryCost}
                    onChange={(e) => setField("monthlyDiscretionaryCost", formatMoneyInput(e.target.value))}
                    placeholder="Optional"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquareText className="h-4 w-4 opacity-80" />
                Debt & Closing Thoughts
              </CardTitle>
              <CardDescription>Optional long-form feedback (used for advocacy “receipts”).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <Label>Accrued debt in grad school</Label>
                  <HelpTip text="Select any debt types you’ve taken on during grad school. This helps contextualize financial stress." />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {DEBT_TYPES.map((label) => {
                    const checked = state.accruedDebt.has(label)
                    return (
                      <label
                        key={label}
                        className="flex cursor-pointer items-center gap-2 rounded-xl border border-border/60 bg-muted/20 px-3 py-2 text-sm"
                      >
                        <Checkbox checked={checked} onCheckedChange={(v) => toggleSetValue("accruedDebt", label, Boolean(v))} />
                        <span>{label}</span>
                      </label>
                    )
                  })}
                </div>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_1.2fr] md:items-center">
                  <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                    <span>Other debt type (optional)</span>
                    <HelpTip text="If you selected “Other” debt type, describe it briefly." className="-my-1" />
                  </div>
                  <Input
                    id="accruedDebtOtherText"
                    value={state.accruedDebtOtherText}
                    onChange={(e) => setField("accruedDebtOtherText", e.target.value)}
                    placeholder="Other debt type"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <FieldLabel
                  htmlFor="commentsGeneral"
                  label="Further Thoughts (Optional)"
                  help="Optional closing thoughts. Keep it anonymous; this may be used as an advocacy receipt."
                />
                <Textarea
                  id="commentsGeneral"
                  value={state.commentsGeneral}
                  onChange={(e) => setField("commentsGeneral", e.target.value)}
                  placeholder="What should decision makers understand from your lived reality?"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HeartPulse className="h-4 w-4 opacity-80" />
                Health Insurance
              </CardTitle>
              <CardDescription>Coverage type + satisfaction (anonymous).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <Label>Insurance type (choose all that apply)</Label>
                  <HelpTip text="Select all coverage types that apply. This is used for aggregate, anonymous summaries only." />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {INSURANCE_TYPES.map((label) => {
                    const checked = state.healthInsuranceType.has(label)
                    return (
                      <label
                        key={label}
                        className="flex cursor-pointer items-center gap-2 rounded-xl border border-border/60 bg-muted/20 px-3 py-2 text-sm"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(v) => toggleSetValue("healthInsuranceType", label, Boolean(v))}
                        />
                        <span>{label}</span>
                      </label>
                    )
                  })}
                </div>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_1.2fr] md:items-center">
                  <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                    <span>Other insurance type (optional)</span>
                    <HelpTip text="If your insurance type isn’t listed, describe it briefly." className="-my-1" />
                  </div>
                  <Input
                    id="healthInsuranceOtherText"
                    value={state.healthInsuranceOtherText}
                    onChange={(e) => setField("healthInsuranceOtherText", e.target.value)}
                    placeholder="Other insurance type"
                  />
                </div>
                {errors.healthInsuranceType ? <div className="text-xs text-red-400">{errors.healthInsuranceType}</div> : null}
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel
                    htmlFor="yearlyHealthcareOutOfPocket"
                    label="Yearly After-Insurance Costs"
                    help="Optional annual out-of-pocket health costs after insurance (copays, prescriptions, procedures, etc.)."
                  />
                  <Input
                    id="yearlyHealthcareOutOfPocket"
                    value={state.yearlyHealthcareOutOfPocket}
                    onChange={(e) => setField("yearlyHealthcareOutOfPocket", formatMoneyInput(e.target.value))}
                    placeholder="Optional"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Label>Plan satisfaction (1–5)</Label>
                      <HelpTip text="A self-rating where 1 = unsatisfied and 5 = satisfied with your insurance plan." className="-my-1" />
                    </div>
                    <div className="text-sm tabular-nums text-muted-foreground">{state.healthcarePlanSentiment}/5</div>
                  </div>
                  <Slider
                    min={1}
                    max={5}
                    step={1}
                    value={[state.healthcarePlanSentiment]}
                    onValueChange={(v) => setField("healthcarePlanSentiment", v[0] ?? 3)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Submit</CardTitle>
              <CardDescription>
                Submissions are anonymous and stored locally by default. Nothing is sent to Supabase/production unless you explicitly set up ingestion.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
              <Button type="submit">Save Locally</Button>
              <Button type="button" variant="outline" onClick={() => setErrors({})}>
                Clear errors
              </Button>
              <div className="ml-auto text-xs text-muted-foreground">Fields marked required validate on submit.</div>
            </CardContent>
          </Card>
        </form>
      </div>
    </div>
  )
}
