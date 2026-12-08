"""Refresh model data (pricing) in models.json.

Best-effort: fetches vendor pricing pages and extracts per-1M-token prices
where the page is server-rendered. Many vendor pages are JS-rendered, in which
case the script reports a manual-check reminder instead of guessing.

Usage:
    python update_data.py            # check: prints what it found / what to verify
    python update_data.py --write    # apply found prices + bump _meta.lastUpdated
"""

from __future__ import annotations

import json
import re
import sys
from datetime import date
from pathlib import Path

import requests

MODELS_PATH = Path(__file__).parent / "models.json"
UA = {"User-Agent": "Mozilla/5.0 (compatible; PromptTunerDataUpdate/1.0)"}

# vendor pages likely to be server-rendered or have extractable prices
SOURCES = {
    "deepseek": {
        "vendor": "DeepSeek",
        "url": "https://api-docs.deepseek.com/quick_start/pricing",
        "models": {"deepseek-r1": "r1", "deepseek-v3": "v3"},
        "pattern": re.compile(r"\$([\d.]+)\s*/\s*1M\s*input[^$]*\$\s*([\d.]+)\s*/\s*1M\s*output", re.I | re.S),
    },
    "xai": {
        "vendor": "xAI",
        "url": "https://docs.x.ai/docs/models",
        "models": {"grok-4": r"grok-4"},
        "pattern": re.compile(r"\$([\d.]+)\s*per\s*million[^$]*\$([\d.]+)\s*per\s*million", re.I),
    },
    "cohere": {
        "vendor": "Cohere",
        "url": "https://cohere.com/pricing",
        "models": {"command-r-plus": r"command-r-plus"},
        "pattern": re.compile(r"\$([\d.]+)/1M[^$]*\$([\d.]+)/1M", re.I),
    },
}

MANUAL_CHECK = [
    ("OpenAI", "https://openai.com/api/pricing/", ["gpt-4o", "gpt-4.1", "o1", "o3-mini", "gpt-5"]),
    ("Anthropic", "https://www.anthropic.com/pricing", ["claude-3.5-sonnet", "claude-sonnet-4", "claude-opus-4"]),
    ("Google", "https://ai.google.dev/pricing", ["gemini-2.5-pro", "gemini-2.5-flash"]),
    ("Mistral", "https://mistral.ai/pricing", ["codestral", "mistral-large"]),
    ("Alibaba/Together etc.", "host-dependent", ["llama-4", "qwen-2.5-coder"]),
    ("Subscriptions", "vendor pages", ["github-copilot", "cursor"]),
]


def fetch(url: str) -> str | None:
    try:
        resp = requests.get(url, headers=UA, timeout=10)
        resp.raise_for_status()
        return resp.text
    except Exception as exc:
        print(f"  ! fetch failed ({exc.__class__.__name__})")
        return None


def main() -> None:
    write = "--write" in sys.argv
    data = json.loads(MODELS_PATH.read_text(encoding="utf-8"))
    changes: list[tuple[str, float, float]] = []

    for source in SOURCES.values():
        print(f"\n== {source['vendor']} ({source['url']})")
        html = fetch(source["url"])
        if not html:
            continue
        text = re.sub(r"<[^>]+>", " ", html)
        text = re.sub(r"\s+", " ", text)
        for model_key, needle in source["models"].items():
            segment = text
            if isinstance(needle, str) and needle in text.lower():
                idx = text.lower().find(needle)
                segment = text[max(0, idx - 200): idx + 600]
            m = source["pattern"].search(segment)
            if m:
                found = (float(m.group(1)), float(m.group(2)))
                old = data.get(model_key, {}).get("pricingIn")
                status = "unchanged" if old == found[0] else f"was {old}"
                print(f"  {model_key}: ${found[0]} in / ${found[1]} out per 1M ({status})")
                changes.append((model_key, *found))
            else:
                print(f"  {model_key}: price pattern not found — check manually")

    print("\n== Manual check recommended (JS-rendered pages):")
    for vendor, url, models in MANUAL_CHECK:
        print(f"  {vendor}: {url} -> {', '.join(models)}")

    if write and changes:
        for key, pin, pout in changes:
            if key in data:
                data[key]["pricingIn"], data[key]["pricingOut"] = pin, pout
        data["_meta"]["lastUpdated"] = date.today().isoformat()
        MODELS_PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"\nWrote {len(changes)} price updates to models.json (lastUpdated={data['_meta']['lastUpdated']})")
    else:
        print("\nDry run only — pass --write to apply found prices.")


if __name__ == "__main__":
    main()
