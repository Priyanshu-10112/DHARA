# DHARA offline analytics

Seven local modeling tasks support the land acquisition monitoring and decision-support requirements in SIH 26016. Each task reads CSV files. Training saves a fitted estimator and evaluation report together in a local artifact. Prediction writes one JSON record per input row, in input order. Each command runs independently of the portal.

## Model catalogue

| Task | Question | Estimator | Output |
|---|---|---|---|
| `stage_delay` | Will an open stage finish after its supplied deadline? | Random forest classifier | Estimated probability from 0 to 1 for a snapshot before the deadline |
| `stage_eta` | How much longer will this stage take? | Random forest regressor | Remaining calendar days, including for overdue stages |
| `payment_progress` | How much of today's outstanding compensation balance will be paid over the next 30 days? | Random forest regressor | Share from 0 to 1. Multiply by the snapshot balance for an amount in lakh rupees |
| `rr_progress` | What share of families currently awaiting R&R will be served in the next 30 days? | Random forest regressor | Share of the pending cohort |
| `grievance_route` | Which topic should a reviewer assign to an incoming grievance? | Character TF-IDF and logistic regression | Survey, compensation, rehabilitation or notices |
| `document_type` | What kind of document was submitted? | Character TF-IDF and logistic regression | Proposal, survey report, notice, award or R&R plan |
| `record_anomaly` | Which project snapshots look unusual relative to a reference cohort? | Isolation Forest | Review score and a flag. A higher score indicates a more unusual record |

## Run locally

Use Python 3.10 or later with compatible wheels for the packages in `requirements.txt`. From the repository root, run in PowerShell.

```powershell
cd ML
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m dhara_ml make-examples --out example_data
.\.venv\Scripts\python -m dhara_ml train stage_delay --data example_data/stage_delay.csv --out artifacts/stage_delay.joblib
.\.venv\Scripts\python -m dhara_ml predict --model artifacts/stage_delay.joblib --data example_data/stage_delay_input.csv
.\.venv\Scripts\python -m unittest discover -s tests -v
```

To train all seven, use the generated files or provide identically named historical datasets in the input directory.

```powershell
Get-ChildItem example_data -Filter *.csv | Where-Object { $_.BaseName -notlike '*_input' } | ForEach-Object {
    .\.venv\Scripts\python -m dhara_ml train $_.BaseName --data $_.FullName --out "artifacts/$($_.BaseName).joblib"
    if ($LASTEXITCODE -ne 0) { throw "Training failed for $($_.BaseName)" }
}
```

## Data and evaluation

The repository contains no historical training corpus. `make-examples` creates artificial records, including English and Hindi text, with one unseen input file per task. These fixtures exercise the software. Their scores cannot establish accuracy on acquisitions or grievances. The small text fixtures reuse phrases across projects.

Prepare real inputs using [the CSV specification](DATA.md). Training reserves the latest fifth of distinct snapshot dates for evaluation. It excludes older rows from projects in that holdout and excludes training labels that became known on or after the cutoff. The command prints the cutoff, row counts, baseline and model metrics. The saved model uses the reported training split. Keep the same scikit-learn version for prediction and load only trusted local joblib files.

Classification reports accuracy, majority-class accuracy, macro F1 and holdout label counts. Delay forecasting also reports Brier score. Regression reports mean absolute error against a training-median baseline in days or fractional share. Anomaly evaluation reports review volume and median score. Measuring anomaly precision requires independently reviewed flags. The 5% review threshold is fitted on the training cohort. The proportion flagged can change in a different cohort.

Routing and document tagging accept already extracted text. A text with no matching character features returns a null suggestion. Other suggestions still require review. Use project-level forecasts for workload planning. Award amounts, family entitlements and case approvals remain separate workflow decisions.
