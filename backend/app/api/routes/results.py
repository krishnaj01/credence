from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.api.dependencies import get_results
from app.services.results_service import ResultsService

router = APIRouter(prefix="/results", tags=["results"])

ResultName = Literal["overview", "analysis", "models", "interpretation", "evaluation", "schema"]


@router.get("/{name}", summary="Results exported from the notebook")
def get_result(name: ResultName, response: Response, results: ResultsService = Depends(get_results)) -> dict:
    """Return one results bundle (all numbers come from `credit_risk_modeling.ipynb`)."""
    try:
        payload = results.get(name)
    except FileNotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND,
                            f"'{name}' not exported yet: run backend/scripts/export_notebook_results.py")
    response.headers["Cache-Control"] = "public, max-age=300"
    return payload
