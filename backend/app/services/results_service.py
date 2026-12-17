"""Serves the JSON results exported from the notebook (see scripts/export_notebook_results.py)."""

from __future__ import annotations

import json
from functools import cached_property
from pathlib import Path

RESULT_NAMES = ("overview", "analysis", "models", "interpretation", "evaluation", "schema")


class ResultsService:
    def __init__(self, data_dir: Path):
        self.data_dir = data_dir
        self._cache: dict[str, dict] = {}

    @cached_property
    def available(self) -> list[str]:
        return [name for name in RESULT_NAMES if (self.data_dir / f"{name}.json").exists()]

    def get(self, name: str) -> dict:
        if name not in RESULT_NAMES:
            raise KeyError(name)
        if name not in self._cache:
            path = self.data_dir / f"{name}.json"
            if not path.exists():
                raise FileNotFoundError(path)
            self._cache[name] = json.loads(path.read_text())
        return self._cache[name]
