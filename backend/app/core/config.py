from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]
ARTIFACTS_DIR = BACKEND_ROOT / "artifacts"


class Settings(BaseSettings):
    """Runtime settings; each can be overridden with a CREDIT_RISK_<NAME> environment variable."""

    model_config = SettingsConfigDict(env_prefix="CREDIT_RISK_", env_file=BACKEND_ROOT / ".env", extra="ignore")

    app_name: str = "Credit Risk API"
    api_prefix: str = "/api"
    model_path: Path = ARTIFACTS_DIR / "credit_risk_xgb.pkl"
    model_card_path: Path = ARTIFACTS_DIR / "model_card.json"
    data_dir: Path = BACKEND_ROOT / "app" / "data"
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    sensitivity_points: int = 25


@lru_cache
def get_settings() -> Settings:
    return Settings()
