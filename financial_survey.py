import pandas as pd
import numpy as np
import re
import matplotlib.pyplot as plt
from pathlib import Path

MISSING_MARKERS = {
    "",
    "na",
    "n/a",
    "none",
    "nil",
    "no",
    "not applicable",
    "prefer not to say",
}

def clean_currency(val):
    """
    Cleans currency strings (e.g., '$28,000', '700-800', '1500 (approx)') 
    into float values. Returns NaN if unparseable.
    """
    if pd.isna(val):
        return np.nan
    if isinstance(val, str) and val.strip().lower() in MISSING_MARKERS:
        return np.nan
    
    # Convert to string
    val_str = str(val).lower().strip()
    
    # Remove common text/symbols
    val_str = val_str.replace('$', '').replace(',', '').replace('approx', '')
    
    # Handle ranges (e.g., "700-800") by taking the average
    if '-' in val_str:
        try:
            parts = val_str.split('-')
            # Extract numbers from parts
            nums = [float(re.sub(r'[^\d.]', '', p)) for p in parts if re.sub(r'[^\d.]', '', p)]
            if len(nums) > 0:
                return np.mean(nums)
        except:
            pass
            
    # Extract the first valid number found
    match = re.search(r'(\d+\.?\d*)', val_str)
    if match:
        num = float(match.group(1))
        return num
    
    return np.nan

def clean_department(dept):
    if pd.isna(dept):
        return "Unknown"
    return str(dept).strip()

def is_ksoc(dept):
    """Returns True if department string matches School of Computing variants."""
    d = dept.lower()
    keywords = ['school of computing', 'computer science', 'ksoc', 'cs', 'computing']
    # Exclude "Electrical & Computer Engineering" unless it specifically mentions CS
    if 'electrical' in d and 'computer science' not in d:
        return False
    return any(k in d for k in keywords)

# --- Main Analysis Script --- 

# Load Data (prefer the app's public CSV, fallback to legacy filenames)
candidate_paths = [
    Path("public/financial_survey_raw_data.csv"),
    Path("financial_survey_raw_data.csv"),
    Path("V2 of Streamlined Student Financial Survey 2025.csv"),
]
csv_path = next((p for p in candidate_paths if p.exists()), None)
if csv_path is None:
    print("Error loading CSV: no known CSV file found.")
    print("Tried:", ", ".join(str(p) for p in candidate_paths))
    exit()

try:
    df = pd.read_csv(csv_path)
except Exception as e:
    print(f"Error loading CSV ({csv_path}): {e}")
    exit()

# Normalize columns strips whitespace
df.columns = df.columns.str.strip()

def pick_column(*candidates):
    for c in candidates:
        if not c:
            continue
        if c in df.columns:
            return c
    return None

# Column mapping (new headers, with fallbacks to legacy survey question text)
COL_DEPT = pick_column(
    "student-department",
    "What department is your graduate degree program in?",
)
COL_SALARY = pick_column(
    "yearly-salary-pretax",
    next((c for c in df.columns if c.startswith("What is your current yearly salary")), None),
)
COL_STRESS = pick_column(
    "financial-stress-score",
    "On a scale of 1-10, how financially stressed are you?",
)
COL_RENT = pick_column(
    "monthly-rent-cost",
    "How much do you pay for rent/mortgage each month (not including utilities)?",
)
COL_FUNDING = pick_column(
    "funding-sources",
    "Please select your current funding sources",
)

# Verify columns exist
required_columns = [COL_DEPT, COL_SALARY, COL_STRESS, COL_RENT, COL_FUNDING]
missing = [c for c in required_columns if not c or c not in df.columns]
if missing:
    print(f"Error: Missing columns in CSV: {missing}")
    # Fallback/Debug: Print available columns
    # print("Available columns:", df.columns.tolist())
    exit()

# Pre-processing
df['Cleaned_Salary'] = df[COL_SALARY].apply(clean_currency)
df['Cleaned_Rent'] = df[COL_RENT].apply(clean_currency)
df['Cleaned_Dept'] = df[COL_DEPT].apply(clean_department)

# Basic filtering for valid data (e.g., Salary > 1000 to avoid empty/zero, and reasonable rent)
# We assume Yearly salary < 10000 is likely an error or monthly input for this survey context, 
# but let's be lenient > 5000.
valid_data = df[
    (df['Cleaned_Salary'] > 5000) & 
    (df['Cleaned_Salary'].notna())
].copy()

# Calculate Rent Burden (Rent * 12 / Salary) * 100
valid_data['Rent_Burden'] = (valid_data['Cleaned_Rent'] * 12) / valid_data['Cleaned_Salary'] * 100

# Filter School of Computing vs non–School of Computing
ksoc_df = valid_data[valid_data['Cleaned_Dept'].apply(is_ksoc)]
non_ksoc_df = valid_data[~valid_data['Cleaned_Dept'].apply(is_ksoc)]

# --- Console Output ---

print("Analysis for School of Computing\n")
print(f"Total Valid Respondents: {len(valid_data)}")
print(f"  - School of Computing: {len(ksoc_df)}")
print(f"  - Non–School of Computing: {len(non_ksoc_df)}")

ksoc_median_salary = ksoc_df['Cleaned_Salary'].median()
non_ksoc_median_salary = non_ksoc_df['Cleaned_Salary'].median()

print("\n--- Salary Statistics (Yearly) ---")
print(f"School of Computing Median: ${ksoc_median_salary:,.2f}")
print(f"Non–School of Computing Median: ${non_ksoc_median_salary:,.2f}")
print(f"Difference: ${ksoc_median_salary - non_ksoc_median_salary:,.2f}")

ksoc_avg_stress = ksoc_df[COL_STRESS].mean()
non_ksoc_avg_stress = non_ksoc_df[COL_STRESS].mean()

print("\n--- Financial Stress (1-10 Scale) ---")
print(f"School of Computing Average: {ksoc_avg_stress:.2f}")
print(f"Non–School of Computing Average: {non_ksoc_avg_stress:.2f}")

ksoc_median_burden = ksoc_df['Rent_Burden'].median()
non_ksoc_median_burden = non_ksoc_df['Rent_Burden'].median()

print("\n--- Rent Burden (Rent / Income) ---")
print(f"School of Computing Median Burden: {ksoc_median_burden:.1f}%")
print(f"Non–School of Computing Median Burden: {non_ksoc_median_burden:.1f}%")


# --- Visualization ---
print("\nGenerating 'financial_analysis.png'...")

plt.style.use('ggplot') # Use a nice style
fig, axs = plt.subplots(2, 2, figsize=(14, 10))
fig.suptitle('Student Financial Survey Analysis 2025', fontsize=16)

# 1. Salary Comparison (Bar Chart)
labels = ['School of Computing', 'Non–School of Computing']
medians = [ksoc_median_salary, non_ksoc_median_salary]
bars = axs[0, 0].bar(labels, medians, color=['#1f77b4', '#ff7f0e'])
axs[0, 0].set_title('Median Yearly Salary')
axs[0, 0].set_ylabel('USD ($)')
axs[0, 0].bar_label(bars, fmt='${:,.0f}')

# 2. Financial Stress (Box Plot)
stress_data = [
    ksoc_df[COL_STRESS].dropna(),
    non_ksoc_df[COL_STRESS].dropna()
]
axs[0, 1].boxplot(stress_data, labels=['School of Computing', 'Non–School of Computing'], patch_artist=True)
axs[0, 1].set_title('Financial Stress Distribution (1-10)')
axs[0, 1].set_ylabel('Stress Level')

# 3. Rent Burden (Histogram)
axs[1, 0].hist(
    ksoc_df['Rent_Burden'].dropna(),
    bins=15,
    alpha=0.7,
    label='School of Computing',
    color='#1f77b4',
)
axs[1, 0].hist(
    non_ksoc_df['Rent_Burden'].dropna(),
    bins=15,
    alpha=0.5,
    label='Non–School of Computing',
    color='#ff7f0e',
)
axs[1, 0].set_title('Rent Burden (% of Income spent on Rent)')
axs[1, 0].set_xlabel('Percentage (%)')
axs[1, 0].legend()

# 4. Funding Sources (Pie Chart - Top 5)
# Split multiple sources if separated by semicolons (common in surveys)
all_funding = valid_data[COL_FUNDING].dropna().astype(str).str.split(';').explode().str.strip()
funding_counts = all_funding.value_counts().head(5)

axs[1, 1].pie(funding_counts, labels=funding_counts.index, autopct='%1.1f%%', startangle=140)
axs[1, 1].set_title('Top 5 Funding Sources (All Students)')

plt.tight_layout(rect=[0, 0.03, 1, 0.95])
plt.savefig('financial_analysis.png')
print("Plots saved to financial_analysis.png")
