"""Server-side mirror of models.json for /api/model lookups."""
from __future__ import annotations

import json
from pathlib import Path

MODELS: dict[str, dict] = {}

for _key, _entry in json.loads(
    (Path(__file__).parent / "models.json").read_text(encoding="utf-8")
).items():
    MODELS[_key] = _entry
    MODELS[_entry["name"].lower()] = _entry
