# Credit Risk Modeling (Classical ML)

Predicting loan default (`loan_status`: 1 = default, 0 = non-default) from applicant and loan attributes.

The aim is a clean, end-to-end classical ML workflow: data auditing, feature engineering, models from logistic regression through trees, random forests and gradient boosting, all compared uniformly through scikit-learn pipelines.

## Dataset

`credit_risk_dataset.csv` from the [Credit Risk Dataset on Kaggle](https://www.kaggle.com/datasets/laotse/credit-risk-dataset/): 32,581 rows, 12 columns (11 features + target).

| Column | Description |
|---|---|
| person_age | Applicant age |
| person_income | Annual income |
| person_home_ownership | RENT / OWN / MORTGAGE / OTHER |
| person_emp_length | Employment length (years) |
| loan_intent | Purpose of the loan |
| loan_grade | Loan grade (A–G) |
| loan_amnt | Loan amount |
| loan_int_rate | Interest rate |
| loan_status | **Target**: 1 = default, 0 = non-default |
| loan_percent_income | Loan amount / income |
| cb_person_default_on_file | Prior default on credit bureau file (Y/N) |
| cb_person_cred_hist_length | Credit history length (years) |

## Setup

```bash
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r requirements.txt
```

Then open `credit_risk_modeling.ipynb` and select the `.venv` kernel.

## Results

All model choices were made with 5-fold cross-validation on the training set (80%). The held-out test set (20%, 6,482 applicants) was scored once at the end.

| Model | Test ROC-AUC | PR-AUC | Brier | Recall @ threshold | Declined | Cost / applicant* |
|---|---|---|---|---|---|---|
| **XGBoost (tuned)**, threshold 0.17 | **0.952** (95% CI 0.945–0.958) | 0.910 | 0.051 | 85% | 27% | 0.24 |
| Logistic regression + affordability features, threshold 0.21 | 0.902 | 0.808 | 0.085 | 78% | 28% | 0.34 |

\* In units of one wrongly declined good applicant, assuming a missed default costs about 5× as much (60% loss given default vs about 11% interest).

Key findings:
- **Affordability drives risk:** loan-to-income and income matter most, followed by the lender's grade and interest rate, home ownership and loan intent.
- **The renter cliff:** renters borrowing more than 30% of their income default 94–100% of the time. XGBoost learns this on its own; the logistic regression needs a hand-made feature for it.
- **Boosting wins clearly:** on the test set XGBoost catches 103 more defaulters *and* wrongly declines 161 fewer good applicants than the benchmark.
- **Tuning and calibration changed little:** the default boosting settings were already near the top of the search, and the probabilities are well calibrated without help (test ECE 0.005).
- **The remaining misses look like safe applicants on every input.** Catching them would need new data (e.g. repayment history), not a different algorithm.

Limitations: the model uses the lender-assigned grade and interest rate, as well as applicant age. Age adds almost no accuracy but is a top-3 decline reason for about 8% of declines, so a real deployment should drop it. The threshold depends on the assumed costs.

## Using the saved model

Running the notebook end to end writes `models/credit_risk_xgb.pkl` (the fitted pipeline plus its threshold) and `models/model_card.json` (metrics, assumptions and library versions).

```python
import cloudpickle, pandas as pd

artifact = cloudpickle.load(open("models/credit_risk_xgb.pkl", "rb"))
applicants = pd.read_csv("credit_risk_dataset.csv").drop(columns="loan_status").head()
prob = artifact["pipeline"].predict_proba(applicants[artifact["features"]])[:, 1]
decline = prob >= artifact["threshold"]
```

Only load pickle files you trust.

## Web app

A React + FastAPI app (**Credence**) presents the whole project: an overview, the nine phases, the data analysis, the model comparison, live predictions with SHAP explanations, and documentation. Every number and chart comes from the notebook.

<p align="center">
  <img src="docs/images/web-app-overview.png" alt="Credence overview page: headline results and model comparison" width="49%" />
  <img src="docs/images/web-app-predict.png" alt="Credence predict page: applicant form, risk gauge and SHAP reasons for the decision" width="49%" />
</p>

Requirements: Python 3.12 and Node 20.19+ (or 22.12+). Run each part in its own terminal, from the repository root.

```bash
# Backend: FastAPI on http://localhost:8000 (API docs at /api/docs)
source .venv/bin/activate
pip install -r backend/requirements.txt
cd backend
uvicorn app.main:app --reload --port 8000
```

```bash
# Frontend: Vite on http://localhost:5173 (proxies /api to the backend)
cd frontend
npm install
npm run dev
```

After changing the notebook, refresh the app's data with `python backend/scripts/export_notebook_results.py` (add `--cache` to reuse the last run). This runs the notebook in memory without modifying it, writes the JSON bundles to `backend/app/data/`, and copies the saved model into `backend/artifacts/`. Tests: `cd backend && pytest`.

## Project structure

| Path | Contents |
|---|---|
| `credit_risk_modeling.ipynb` | The full workflow, one section per phase |
| `ROADMAP.md` | The plan and the initial data findings |
| `models/model_card.json` | Final metrics, threshold, assumptions and versions |
| `requirements.txt` | Pinned dependencies |
| `backend/` | FastAPI app, exported results (`app/data/`), served model (`artifacts/`), export script, tests |
| `frontend/` | React + TypeScript + Tailwind web app |
| `docs/images/` | Web app screenshots used in this README |
