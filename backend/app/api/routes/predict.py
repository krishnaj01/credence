import numpy as np
from fastapi import APIRouter, Depends

from app.api.dependencies import get_model, get_results
from app.core.config import get_settings
from app.schemas.prediction import Applicant, Prediction, Sensitivity, SensitivityRequest
from app.services.model_service import ModelService
from app.services.results_service import ResultsService

router = APIRouter(prefix="/predict", tags=["prediction"])


@router.post("", response_model=Prediction, summary="Score one application")
def predict(applicant: Applicant, model: ModelService = Depends(get_model)) -> Prediction:
    """Default probability, approve / decline decision at the cost-based threshold, and SHAP reasons."""
    return model.predict(applicant)


@router.post("/sensitivity", response_model=Sensitivity, summary="What-if curve for one input")
def sensitivity(request: SensitivityRequest, model: ModelService = Depends(get_model),
                results: ResultsService = Depends(get_results)) -> Sensitivity:
    """Probability of default as one input varies across its typical range, everything else unchanged."""
    spec = results.get("schema")["numeric"][request.feature]
    lo, hi = spec["p01"], spec["p99"]
    if request.feature == "person_emp_length":
        hi = min(hi, request.applicant.person_age - 14)
    if request.feature == "cb_person_cred_hist_length":
        hi = min(hi, request.applicant.person_age - 14)
    points = request.points or get_settings().sensitivity_points
    grid = np.linspace(lo, max(hi, lo), points)
    current = getattr(request.applicant, request.feature)
    if current is not None and lo <= current <= hi:
        grid = np.unique(np.append(grid, current))
    if spec["integer"]:
        grid = np.unique(np.round(grid))
    return model.sensitivity(request.applicant, request.feature, grid)
