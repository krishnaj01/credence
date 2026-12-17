from pydantic import BaseModel


class Health(BaseModel):
    status: str
    model_loaded: bool
    model: str | None
    threshold: float | None
    results_available: list[str]
    version: str
