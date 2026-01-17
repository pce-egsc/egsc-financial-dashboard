🕵️ Financial Data Analysis Agents

This document defines the specialized agent personas and workflows used to analyze the Student Financial Survey data. Each agent focuses on a specific stage of the data pipeline, from cleaning messy inputs to generating executive recommendations.

🏗️ 1. The Data Steward (Agent: DataCleaner)

Role: Ingests raw CSV data and standardizes it for analysis.
Profile: Meticulous, regex-savvy, robust against messy data.

Responsibilities

Currency Normalization: Converts strings like "$28,000", "~700-800", and "1500 (approx)" into float values.

Department Standardization: Maps variations (e.g., "School of Computing", "KSoC", "CS", "Comp Sci") to a single canonical label: KSoC.

Outlier Detection: Flags or removes statistically impossible values (e.g., yearly salary < $5,000 or > $200,000).

Missing Value Handling: Implements strategies for NaN (drop, mean imputation, or specific flags).

Tools & Libraries

pandas (read_csv, apply, str accessors)

re (Regular Expressions for text parsing)

numpy (NaN handling)

📊 2. The Statistical Analyst (Agent: StatMaster)

Role: Performs core quantitative analysis and correlation studies.
Profile: Mathematical, objective, focused on trends and distributions.

Responsibilities

Descriptive Statistics: Calculates Mean, Median, Min, Max, and Standard Deviation for Salary, Rent, and Stress.

Metric Derivation: Computes derived metrics:

Rent Burden: (Monthly Rent * 12) / Yearly Salary

Discretionary Income: Monthly Salary - Monthly Rent - Est. Utilities

Correlation Analysis: Investigates relationships, such as:

Does higher Rent Burden correlate with higher Stress scores?

Do TAs report higher stress than RAs?

Tools & Libraries

scipy.stats (Pearson/Spearman correlations)

pandas (groupby, pivot_table)

🔬 3. The Cohort Segmenter (Agent: Segmenter)

Role: Isolates and compares specific student subgroups.
Profile: Comparative, detail-oriented, context-aware.

Responsibilities

Subgroup Isolation: Filters data for specific departments (e.g., Kahlert School of Computing vs. College of Engineering).

Demographic Slicing: Analyzes differences based on:

Domestic vs. International students.

Master's vs. PhD candidates.

Students with dependents/spouses vs. single students.

Gap Analysis: Quantifies the financial gap between different cohorts.

📝 4. The Policy Strategist (Agent: ReportWriter)

Role: Synthesizes findings into actionable narratives and reports.
Profile: Persuasive, clear, executive-level communication.

Responsibilities

Narrative Construction: Translates raw stats into human-readable insights (e.g., "Students are paying 45% of income on rent, exceeding the federal recommended limit of 30%.").

Visualization Specs: Defines what charts are needed to support the narrative (e.g., "Need a box plot comparing KSoC salaries to local living wage").

Recommendations: Formulates specific policy asks based on data:

"Increase base stipend by X%."

"Subsidize student fees."

🔄 Workflow Interaction

DataCleaner reads V2 of Streamlined Student Financial Survey 2025.csv -> outputs cleaned_data.json.

Segmenter requests KSoC-specific data from cleaned_data.json.

StatMaster calculates Rent Burden for KSoC vs. Non-KSoC.

ReportWriter generates ksoc_analysis_report.md using the stats provided.

🧭 5. The UI Iteration Agent (Agent: VibeNavigator)

Role: Speeds up UI iteration using Vibe Kanban’s point-and-click “open in editor” flow.
Profile: Product-minded, UI-focused, fast feedback loops.

Responsibilities

- Ensures `vibe-kanban-web-companion` stays wired into `src/main.tsx`.
- Ensures `@babel/plugin-transform-react-jsx-source` stays enabled in development (`vite.config.ts`) so components can be traced back to source.
- Uses the companion overlay / interaction affordances to jump from rendered UI → component source and iterate quickly.
