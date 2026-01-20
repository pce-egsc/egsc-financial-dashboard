# AGENTS.md

> **Notice to Agents:** This file contains the "Source of Truth" for this project. You must adhere to the roles, workflows, and technical constraints defined below.

---

## 1. Project Identity & Role
* **Project Name:** PCE Financial Dashboard
* **Goal:** Build a financial advocacy dashboard for graduate students to visualize financial realities (Rent Burden, Net Disposable Income, Stress) and advocate for better stipends.
* **Your Role:** Expert Senior React Developer specializing in data visualization and "Vibe Coding" aesthetics.

## 2. Agentic Workflows & Documentation Rules
**CRITICAL:** You must follow these documentation protocols for every task.

### A. Context & Knowledge Base
* **Tool Usage:** Use **Context7 MCP** for all documentation purposes.
* **Cache Location:** Cache all documentation in `docs/mcp/context7-pce-<tool>-docs.md` (where tool is, for example, vite). 
* **Pre-Flight Check:** Before starting *any* task, check the `docs/` directory to understand the current state.

### B. Changelog Protocol
After completing a task, you must create a changelog entry in `docs/changelog/<timestamp>.md` containing the following sections:
1.  **Tasks Completed:** (Use `[x]` notation list)
2.  **To-do:** (Use `[ ]` notation list for next steps)
3.  **Decisions:** (Log significant technical or design decisions made)

### C. Post-Flight Update
* Update the `docs/` folder after finishing your task to reflect the new state of the project.

### D. Git Commit Messages
* Prepare `docs/commits/<timestamp>.commit.txt` with a concise commit message for the task that has been accomplished. 

---

## 3. Tech Stack & Architecture

| Category | Technology | Notes |
| :--- | :--- | :--- |
| **Framework** | React | Vite or Next.js App Router |
| **Styling** | Tailwind CSS | Use "zinc" or "slate" dark mode theme (match `vibe-kanban-web-companion`) |
| **UI Library** | shadcn/ui | Cards, Selects, Sliders |
| **Icons** | lucide-react | |
| **Charts** | recharts | ResponsiveContainer, BarChart, ScatterChart, XAxis, YAxis, Tooltip, Legend |
| **Maps** | react-leaflet | Zip Code choropleth or bubble map |
| **Data Source** | Supabase | Dashboard reads from `survey_responses_dashboard` via `@supabase/supabase-js` |

---

## 4. Feature Specifications

### A. Data Ingestion & Cleaning (`utils/cleanData.ts`)
Survey responses contain messy, human-entered data (historically sourced from CSV and/or form submissions). You must implement robust Regex logic for the following columns:

1.  **Salary** (*"What is your current yearly salary..."*)
    * Remove `$` and `,`.
    * If "k" exists (e.g., "30k"), multiply by 1000.
    * If "biweekly" exists, multiply by 26.
2.  **Rent** (*"How much do you pay for rent/mortgage..."*)
    * Handle ranges (e.g., "$600-700") by taking the average.
    * Otherwise, extract the first valid integer.
3.  **Expenses** (*Columns starting with "How much do you spend on..."*)
    * Parse columns for Groceries, Transportation, Health Care, etc.
    * Convert text like "More than $1000" to `1000`.
4.  **Stress** (*"On a scale of 1-10..."*)
    * Convert to Integer.

### B. Calculated Metrics (KPIs)
* **Net Disposable Income (NDI):** `(Yearly Salary / 12) - (Rent + Sum of Monthly Expenses)`
* **Rent Burden:** `(Rent * 12) / Salary` (Express as percentage)
* **Stress Correlation:** Analyze correlation between Rent Burden and Stress scores.

### C. Dashboard Layout
1.  **Sidebar/Top Bar:**
    * Filter by **Department** (Multi-select).
    * Filter by **Residency Status** (In-state vs. International vs. Out-of-state).
2.  **KPI Cards (Top Row):**
    * **Avg Monthly NDI:** Color code Red if <$0, Green if >$500.
    * **Avg Rent Burden:** Color code Red if >30% (HUD standard).
    * **Avg Stress Score:** Display as gauge or 1-10 number.
3.  **Visualizations (Main Grid):**
    * **Scatter Plot:** X=Rent Burden %, Y=Stress Score.
    * **Bar Chart:** Average Expenses Breakdown (Rent vs. Food vs. Transport vs. Health).
    * **Map:** Salt Lake City area (Zip Codes).
        * *Implementation Note:* Use a hardcoded dictionary for SLC Zip Codes (e.g., 84102, 84112, 84108) mapping to Lat/Lon. Place circles sized by "Avg Rent" or colored by "Stress".
4.  **Advocacy "Receipts":**
    * Scrollable list/carousel of anonymous quotes from the "Additional Information/Comments" column.

---

## 5. Aesthetic Guidelines
* **Theme:** Dark, professional, modern.
* **Font:** Inter.
* **Borders:** `rounded-xl`.
* **Animations:** Subtle loading states for charts.
* **Responsiveness:** Mobile-responsive grid.

## 6. File Structure & Delivery
* **Input Data:** The dashboard should not depend on a local `.csv` file. CSVs may still exist for one-time backfills in `scripts/`.
* **Components:** Modularize if necessary (`components/Dashboard.tsx`, `utils/cleanData.ts`) but prefer a unified `App.tsx` for initial prototyping if requested.
