"""Load the shared tricks library (tricks.json) for server-side optimization."""
from __future__ import annotations

import json
from pathlib import Path

TRICKS: list[dict] = json.loads(
    (Path(__file__).parent / "tricks.json").read_text(encoding="utf-8")
)["tricks"]
