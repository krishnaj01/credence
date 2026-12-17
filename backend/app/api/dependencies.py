from fastapi import HTTPException, Request, status

from app.services.model_service import ModelService
from app.services.results_service import ResultsService


def get_results(request: Request) -> ResultsService:
    return request.app.state.results


def get_model(request: Request) -> ModelService:
    model: ModelService | None = request.app.state.model
    if model is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE,
                            "Model not loaded: backend/artifacts/credit_risk_xgb.pkl is missing (run scripts/export_notebook_results.py)")
    return model
