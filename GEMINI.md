# Financial Survey Analysis Project

## Project Overview
This project is a data analysis toolkit designed to process and analyze the **2025 Streamlined Student Financial Survey**. Its primary goal is to assess the financial health of graduate students, with a specific focus on comparing students from the **School of Computing** against other departments.

The analysis provides insights into:
- **Salary Distributions:** Annual stipend comparisons.
- **Financial Stress:** Self-reported stress levels (1-10 scale).
- **Cost of Living:** Rent burden and monthly expenses.
- **Funding Sources:** Breakdown of financial support (TA, RA, Fellowships, etc.).

## Prerequisites
The project requires **Python 3** and the following libraries:
- `pandas` (Data manipulation)
- `numpy` (Numerical operations)
- `matplotlib` (Plots)

To install dependencies:
```bash
pip install pandas numpy
```

## Quick Start

### Running the Analysis
The main analysis logic is contained in `scripts/financial_survey.py`. It expects a raw survey `.csv` to be present in the repo (it checks common filenames like `public/financial_survey_raw_data.csv`).

Run the script from the terminal:
```bash
python scripts/financial_survey.py
```

### Expected Output
The script will output a text-based report to the console containing:
- Median/Mean salaries for School of Computing vs. non–School of Computing students.
- Financial stress comparisons.
- Rent burden statistics (Rent as a percentage of income).
- Top funding sources.

## Key Files

| File | Description |
| :--- | :--- |
| `scripts/financial_survey.py` | **Analysis Script.** Contains data cleaning logic, statistical analysis functions, and report generation. |
| `V2 of Streamlined Student Financial Survey 2025.csv` | **Raw Data.** The input dataset containing survey responses. |
| `AGENTS.md` | **Conceptual Documentation.** Defines the "Agent" personas (Data Steward, Statistical Analyst, etc.) that represent the logical stages of the data pipeline. |

## Application Logic (Agent Personas)
The code structure mimics a multi-agent workflow as described in `AGENTS.md`:

1.  **DataCleaner:** Handles currency parsing (e.g., converting "$28,000" to floats) and department normalization.
2.  **Segmenter:** Splits data into School of Computing and non–School of Computing cohorts.
3.  **StatMaster:** Calculates medians, means, and identifying outliers (e.g., removing likely monthly values from yearly salary fields).
4.  **ReportWriter:** Outputs the final comparative metrics to the standard output.
