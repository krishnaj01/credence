# Roadmap

Plan for building the credit risk project, from data audit through to a final model comparison. All work lives in a single notebook, `credit_risk_modeling.ipynb`, with one section per phase.

## Initial data findings

From a first pass over `credit_risk_dataset.csv` (32,581 rows):

| Finding | Decision |
|---|---|
| `person_emp_length` missing in 895 rows; these default at **31.5%** vs 21.8% overall | Missingness is informative: impute and add an `emp_length_missing` flag. Don't drop these rows (a filter like `emp_length < age` drops them silently, because comparisons with NaN are False). |
| `loan_int_rate` missing in 3,116 rows (9.6%); default rate 20.7%, so likely random | Impute with the median interest rate of the row's `loan_grade`, fitted on training data only (inside the pipeline). |
| 165 exact duplicate rows | Drop before the train/test split so no row appears in both. |
| `person_age` = 144 (5 rows > 100), `person_emp_length` = 123 (2 rows > 60) | Data-entry errors: drop. |
| `person_income` up to 6M (median 55k) | Extreme but plausible: keep, log-transform. |
| `loan_percent_income` is a rounded amount ÷ income; 375 rows disagree by > 0.01 | Recompute the exact ratio as a feature. The top fifth by this ratio defaults at 51.6%. |
| Default rate by grade: A 10%, B 16%, C 21%, **D 59%**, E 64%, F 71%, G 98% | Grade is ordered: encode it ordinally. Grade and interest rate are set by the lender, so they sit close to leakage; we'll note this. |
| Target is 78% non-default / 22% default | Accuracy is misleading. Use ROC-AUC, PR-AUC, Brier score and KS, plus class weights. |

## Phases

### 1. Data audit and cleaning
- Apply and document every decision in the table above, with the reason for each.
- Record row counts before and after each step.

### 2. Targeted EDA
- **Split off the stratified test set first**, so analyses that use the target (binned default rates, WoE/IV) never see test rows.
- Default rate by binned feature, for every feature.
- Correlation matrix and VIF (multicollinearity matters for logistic regression).
- Weight of Evidence (WoE) and Information Value (IV), the standard credit-scoring measures of how predictive each feature is.
- **PCA (exploratory):** 2-D projection of the scaled numeric features, coloured by target, plus explained variance by component.

### 3. Cross-validation strategy
- The stratified hold-out test set (created at the start of phase 2) stays untouched until phase 9.
- Stratified 5-fold cross-validation on the training data for all model selection.
- Two feature sets compared throughout: **full**, and **applicant-only** (without the lender-assigned `loan_grade` and `loan_int_rate`).

### 4. Feature engineering
Written as custom scikit-learn transformers, so everything runs inside the pipeline:
- log income
- exact loan-to-income ratio
- missing-value flags
- ordinal loan grade
- credit history length ÷ age
- WoE binning (for the logistic regression variant)

### 5. Models, simple to complex
- Dummy baseline
- Logistic regression: plain, L1/L2-regularized, WoE-based
- **Logistic regression + PCA:** an experiment to see whether decorrelated components help. Kept only if it beats plain logistic regression in cross-validation.
- Decision tree
- Random Forest, ExtraTrees
- Gradient boosting: HistGradientBoosting, XGBoost, LightGBM, CatBoost

### 6. Uniform evaluation
- One shared evaluation function: the same CV folds and metrics for every model.
- **Ranking metrics (threshold-free), used to compare and select models:** ROC-AUC, PR-AUC, KS statistic.
- **Probability-quality metrics:** log loss (cross-entropy) and Brier score. In credit, the predicted probability of default is used directly (pricing, expected loss = PD × LGD × EAD), so probabilities must be accurate, not just correctly ordered.
- **Decision metrics (at the chosen threshold):** precision, recall, F1 / F-beta, confusion matrix. Missing a defaulter usually costs more than rejecting a good applicant, so recall on defaults gets extra weight.
- A single results table comparing all models.

### 7. Tuning, threshold and calibration
- Randomized hyperparameter search inside cross-validation.
- Choose the decision threshold on validation data, never on the test set.
- Check calibration and fix it if needed (Platt / isotonic).

### 8. Interpretation
- Logistic regression coefficients
- Permutation importance
- SHAP: global feature importance and explanations for individual applicants

### 9. Final evaluation and packaging
- Score the test set once with the selected model.
- Error analysis: false positives vs false negatives.
- Save the full pipeline, including the chosen threshold.
- Update the README with results.

## Notes on PCA
PCA isn't expected to improve the final models:
- There are only 7 numeric features, so there's no real need to reduce dimensions.
- L1/L2 regularization handles correlated features without losing interpretability, which matters in credit decisions.
- Tree models gain nothing from PCA and usually do worse on rotated features.
- Much of the signal is categorical (grade, home ownership, prior default), which PCA doesn't suit.

It's included so the project measures this rather than assumes it.
