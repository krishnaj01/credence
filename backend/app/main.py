"""FastAPI application: `uvicorn app.main:app --reload` from the backend/ folder."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app import __version__
from app.api.router import api_router
from app.core.config import get_settings
from app.services.model_service import ModelService
from app.services.results_service import ResultsService

logging.basicConfig(level=logging.INFO, format="%(levelname)s  %(name)s  %(message)s")
logger = logging.getLogger("app")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    app.state.results = ResultsService(settings.data_dir)
    app.state.model = None
    if settings.model_path.exists():
        bounds = {}
        if "schema" in app.state.results.available:
            schema = app.state.results.get("schema")
            bounds = schema["numeric"] | schema.get("derived", {})
        app.state.model = ModelService(settings.model_path, settings.model_card_path, training_bounds=bounds)
    else:
        logger.warning("Model file not found at %s: prediction endpoints will return 503", settings.model_path)
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title=settings.app_name, version=__version__, lifespan=lifespan,
                  description="Results and predictions from the credit risk notebook.",
                  docs_url=f"{settings.api_prefix}/docs", openapi_url=f"{settings.api_prefix}/openapi.json")
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=["GET", "POST"],
                       allow_headers=["*"])
    app.include_router(api_router, prefix=settings.api_prefix)
    return app


app = create_app()
