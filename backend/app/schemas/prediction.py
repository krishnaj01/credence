from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

HomeOwnership = Literal["RENT", "OWN", "MORTGAGE", "OTHER"]
LoanIntent = Literal["DEBTCONSOLIDATION", "EDUCATION", "HOMEIMPROVEMENT", "MEDICAL", "PERSONAL", "VENTURE"]
LoanGrade = Literal["A", "B", "C", "D", "E", "F", "G"]
EARLIEST_WORK_AGE = 14  # same domain rule as the notebook's cleaning step


class Applicant(BaseModel):
    """One loan application, in the raw columns of the dataset (loan_percent_income is derived)."""

    model_config = ConfigDict(json_schema_extra={"example": {
        "person_age": 26, "person_income": 62000, "person_emp_length": 4, "loan_amnt": 20000,
        "loan_int_rate": 10.38, "cb_person_cred_hist_length": 4, "person_home_ownership": "MORTGAGE",
        "loan_intent": "MEDICAL", "loan_grade": "B", "cb_person_default_on_file": "N"}})

    person_age: int = Field(ge=18, le=100, description="Applicant age in years")
    person_income: float = Field(gt=0, le=10_000_000, description="Annual income")
    person_emp_length: float | None = Field(default=None, ge=0, le=60, description="Years employed; null if unknown")
    loan_amnt: float = Field(gt=0, le=1_000_000, description="Requested loan amount")
    loan_int_rate: float | None = Field(default=None, ge=0, le=40, description="Interest rate in %; null if unknown")
    cb_person_cred_hist_length: int = Field(ge=0, le=80, description="Credit history length in years")
    person_home_ownership: HomeOwnership
    loan_intent: LoanIntent
    loan_grade: LoanGrade
    cb_person_default_on_file: Literal["Y", "N"]

    @model_validator(mode="after")
    def check_consistency(self) -> "Applicant":
        limit = self.person_age - EARLIEST_WORK_AGE
        if self.person_emp_length is not None and self.person_emp_length > limit:
            raise ValueError(f"person_emp_length cannot exceed age - {EARLIEST_WORK_AGE} ({limit})")
        if self.cb_person_cred_hist_length > limit:
            raise ValueError(f"cb_person_cred_hist_length cannot exceed age - {EARLIEST_WORK_AGE} ({limit})")
        return self


class Contribution(BaseModel):
    feature: str
    label: str
    value: str
    shap: float


class RangeWarning(BaseModel):
    """An input outside the range seen in training: the model cannot extrapolate, so the score is unreliable."""

    feature: str
    label: str
    value: float
    min: float
    max: float


class Prediction(BaseModel):
    model: str
    probability: float
    decision: Literal["approve", "decline"]
    threshold: float
    risk_band: Literal["low", "moderate", "elevated", "high"]
    base_value: float
    log_odds: float
    loan_to_income: float
    contributions: list[Contribution]
    reasons: list[Contribution]
    age_in_reasons: bool
    out_of_range: list[RangeWarning] = []


SensitivityFeature = Literal["loan_amnt", "person_income", "loan_int_rate", "person_age", "person_emp_length",
                             "cb_person_cred_hist_length"]


class SensitivityRequest(BaseModel):
    applicant: Applicant
    feature: SensitivityFeature = "loan_amnt"
    points: int | None = Field(default=None, ge=5, le=60)


class SensitivityPoint(BaseModel):
    value: float
    probability: float


class Sensitivity(BaseModel):
    feature: str
    current_value: float | None
    threshold: float
    points: list[SensitivityPoint]
