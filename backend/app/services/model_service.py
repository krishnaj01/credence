"""Loads the saved notebook pipeline and turns applications into explained predictions."""

from __future__ import annotations

import json
import logging
from pathlib import Path

import cloudpickle
import numpy as np
import pandas as pd

from app.schemas.prediction import Applicant, Contribution, Prediction, RangeWarning, Sensitivity, SensitivityPoint

logger = logging.getLogger(__name__)

# Plain-language names for the 13 inputs the XGBoost model sees after the notebook's preprocessing
FEATURE_LABELS = {
    "person_age": "Age",
    "person_emp_length": "Employment length",
    "loan_int_rate": "Interest rate",
    "cb_person_cred_hist_length": "Credit history length",
    "emp_length_missing": "Employment length unknown",
    "loan_to_income": "Loan-to-income ratio",
    "log_income": "Income",
    "log_loan_amnt": "Loan amount",
    "cred_hist_to_age": "Credit history relative to age",
    "grade_ordinal": "Loan grade",
    "person_home_ownership": "Home ownership",
    "loan_intent": "Loan purpose",
    "cb_person_default_on_file": "Prior default on file",
}


# Raw inputs (and the derived ratio) checked against the training range
RANGE_LABELS = {
    "person_age": "Age",
    "person_income": "Income",
    "person_emp_length": "Employment length",
    "loan_amnt": "Loan amount",
    "loan_int_rate": "Interest rate",
    "cb_person_cred_hist_length": "Credit history length",
    "loan_to_income": "Loan-to-income ratio",
}


def risk_band(probability: float, threshold: float) -> str:
    if probability < threshold / 2:
        return "low"
    if probability < threshold:
        return "moderate"
    if probability < 0.5:
        return "elevated"
    return "high"


class ModelService:
    def __init__(self, model_path: Path, model_card_path: Path, training_bounds: dict[str, dict] | None = None,
                 grade_profile: dict[str, dict] | None = None):
        import shap  # imported lazily: slow to import and only needed once the model loads

        with open(model_path, "rb") as f:
            artifact = cloudpickle.load(f)
        self.pipeline = artifact["pipeline"]
        self.threshold: float = float(artifact["threshold"])
        self.features: list[str] = list(artifact["features"])
        self.preprocessor, self.booster = self.pipeline[0], self.pipeline[-1]
        self.model_name: str = json.loads(model_card_path.read_text())["model"] if model_card_path.exists() else "model"

        encoder = self.preprocessor[-1].named_transformers_["cat"]
        self.categories = {col: list(cats) for col, cats in zip(encoder.feature_names_in_, encoder.categories_)}
        self.grade_order = ["A", "B", "C", "D", "E", "F", "G"]
        self.explainer = shap.TreeExplainer(self.booster)
        # {feature: {"min": .., "max": ..}} from the exported schema; empty means no range check
        self.training_bounds = {k: v for k, v in (training_bounds or {}).items() if k in RANGE_LABELS}
        # {grade: {"rate_min": .., "rate_max": ..}}: the interest rate is set almost entirely by the grade
        self.grade_profile = grade_profile or {}
        logger.info("Loaded %s (threshold %.2f) from %s", self.model_name, self.threshold, model_path)

    # ------------------------------------------------------------------ helpers
    def to_frame(self, applicants: list[Applicant] | Applicant) -> pd.DataFrame:
        rows = [a.model_dump() for a in (applicants if isinstance(applicants, list) else [applicants])]
        frame = pd.DataFrame(rows)
        frame["loan_percent_income"] = (frame["loan_amnt"] / frame["person_income"]).round(2)
        frame = frame.astype({"person_emp_length": float, "loan_int_rate": float})
        return frame[self.features]

    def probabilities(self, frame: pd.DataFrame) -> np.ndarray:
        return self.pipeline.predict_proba(frame[self.features])[:, 1]

    @staticmethod
    def _display_value(feature: str, applicant: Applicant, transformed: pd.Series) -> str:
        raw = {
            "person_age": f"{applicant.person_age} years",
            "person_emp_length": "unknown" if applicant.person_emp_length is None else f"{applicant.person_emp_length:g} years",
            "loan_int_rate": "unknown" if applicant.loan_int_rate is None else f"{applicant.loan_int_rate:.2f}%",
            "cb_person_cred_hist_length": f"{applicant.cb_person_cred_hist_length} years",
            "emp_length_missing": "yes" if applicant.person_emp_length is None else "no",
            "loan_to_income": f"{applicant.loan_amnt / applicant.person_income:.1%}",
            "log_income": f"{applicant.person_income:,.0f}",
            "log_loan_amnt": f"{applicant.loan_amnt:,.0f}",
            "cred_hist_to_age": f"{transformed['cred_hist_to_age']:.2f}",
            "grade_ordinal": applicant.loan_grade,
            "person_home_ownership": applicant.person_home_ownership,
            "loan_intent": applicant.loan_intent,
            "cb_person_default_on_file": "yes" if applicant.cb_person_default_on_file == "Y" else "no",
        }
        return raw.get(feature, str(transformed.get(feature)))

    def out_of_range(self, applicant: Applicant) -> list[RangeWarning]:
        values = applicant.model_dump() | {"loan_to_income": applicant.loan_amnt / applicant.person_income}
        warnings = []
        for feature, bounds in self.training_bounds.items():
            value = values.get(feature)
            if value is not None and not bounds["min"] <= value <= bounds["max"]:
                warnings.append(RangeWarning(feature=feature, label=RANGE_LABELS[feature], value=float(value),
                                             min=bounds["min"], max=bounds["max"]))
        # A rate can be normal overall yet never seen for this grade (e.g. 12% on a grade A loan)
        profile = self.grade_profile.get(applicant.loan_grade)
        rate_flagged = any(w.feature == "loan_int_rate" for w in warnings)
        if profile and applicant.loan_int_rate is not None and not rate_flagged \
                and not profile["rate_min"] <= applicant.loan_int_rate <= profile["rate_max"]:
            warnings.append(RangeWarning(feature="loan_int_rate_for_grade",
                                         label=f"Interest rate for grade {applicant.loan_grade}",
                                         value=applicant.loan_int_rate, min=profile["rate_min"], max=profile["rate_max"]))
        return warnings

    # ------------------------------------------------------------------ public API
    def predict(self, applicant: Applicant) -> Prediction:
        frame = self.to_frame(applicant)
        transformed = self.preprocessor.transform(frame)
        explanation = self.explainer(transformed)
        shap_row, base_value = explanation.values[0], float(explanation.base_values[0])
        probability = float(self.probabilities(frame)[0])

        contributions = sorted(
            (Contribution(feature=f, label=FEATURE_LABELS.get(f, f),
                          value=self._display_value(f, applicant, transformed.iloc[0]), shap=float(v))
             for f, v in zip(transformed.columns, shap_row)),
            key=lambda c: abs(c.shap), reverse=True)
        reasons = sorted((c for c in contributions if c.shap > 0), key=lambda c: c.shap, reverse=True)[:3]

        return Prediction(
            model=self.model_name, probability=probability,
            decision="decline" if probability >= self.threshold else "approve",
            threshold=self.threshold, risk_band=risk_band(probability, self.threshold),
            base_value=base_value, log_odds=base_value + float(shap_row.sum()),
            loan_to_income=applicant.loan_amnt / applicant.person_income,
            contributions=contributions, reasons=reasons,
            age_in_reasons=any(r.feature == "person_age" for r in reasons),
            out_of_range=self.out_of_range(applicant))

    def sensitivity(self, applicant: Applicant, feature: str, grid: np.ndarray) -> Sensitivity:
        frame = pd.concat([self.to_frame(applicant)] * len(grid), ignore_index=True)
        frame[feature] = grid
        frame["loan_percent_income"] = (frame["loan_amnt"] / frame["person_income"]).round(2)
        probs = self.probabilities(frame)
        current = getattr(applicant, feature)
        return Sensitivity(feature=feature, current_value=None if current is None else float(current),
                           threshold=self.threshold,
                           points=[SensitivityPoint(value=float(v), probability=float(p)) for v, p in zip(grid, probs)])
