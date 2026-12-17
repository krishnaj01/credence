from fastapi import APIRouter, Depends, Request

from app import __version__
from app.api.dependencies import get_results
from app.schemas.system import Health
from app.services.results_service import ResultsService

router = APIRouter(tags=["system"])


@router.get("/health", response_model=Health)
def health(request: Request, results: ResultsService = Depends(get_results)) -> Health:
    model = request.app.state.model
    return Health(status="ok", model_loaded=model is not None,
                  model=model.model_name if model else None, threshold=model.threshold if model else None,
                  results_available=results.available, version=__version__)
