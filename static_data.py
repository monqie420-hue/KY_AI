"""Server-side mirror of models.json for /api/model lookups."""
from __future__ import annotations

import json
from pathlib import Path

MODELS: dict[str, dict] = {}
CANONICAL: dict[str, dict] = {}

_raw = json.loads(
    (Path(__file__).parent / "models.json").read_text(encoding="utf-8")
)
DATA_META = _raw.get("_meta", {})

for _key, _entry in _raw.items():
    if _key.startswith("_"):
        continue
    CANONICAL[_key] = _entry
    MODELS[_key] = _entry
    MODELS[_entry["name"].lower()] = _entry
