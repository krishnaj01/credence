# Credit Risk Modeling (Classical ML)

Predicting loan default (`loan_status`: 1 = default, 0 = non-default) from applicant and loan attributes.

The aim is a clean, end-to-end classical ML workflow: data auditing, feature engineering, models from logistic regression through trees, random forests and gradient boosting, all compared uniformly through scikit-learn pipelines.

## Dataset

`credit_risk_dataset.csv`: 32,581 rows, 12 columns (11 features + target).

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

## Status

Work in progress. This README will grow as the project progresses. See [ROADMAP.md](ROADMAP.md) for the plan.
