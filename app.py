"""AI Model Behavior & Prompt Tuner.

Serves the static frontend and provides two JSON endpoints:

GET /api/model/<name>   -> behavior profile for a model (knowledge base first,
                           live web-search fallback for unknown models)
POST /api/optimize      -> rewrites a prompt for a target model (also done
                           client-side; this endpoint exists for API consumers)

Run:  python app.py  (then open http://127.0.0.1:5000)
"""

from __future__ import annotations

import re
import html
import requests
from flask import Flask, jsonify, request, send_from_directory

from static_data import MODELS
from trick_data import TRICKS

app = Flask(__name__, static_folder="static", static_url_path="/static")
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0  # never serve stale JS/CSS

UA = {"User-Agent": "Mozilla/5.0 (compatible; PromptTuner/1.0)"}

GENERIC_TIPS = {
    "standard": [
        "Give explicit numbered steps and strict output rules.",
        "State whether you want complete code or only the changed lines.",
        "Break big tasks into one function per message.",
    ],
    "reasoning": [
        "Give the goal and constraints — the model plans its own steps.",
        "Don't write 'think step by step'; it plans internally.",
        "Save it for hard logic, planning, and debugging.",
    ],
    "code": [
        "State the input/output contract (types, errors) up front.",
        "Ask for an edge-case checklist — these models comply well.",
        "Keep prompts local to the code being written.",
    ],
    "ide": [
        "Keep prompts short and tied to the current file.",
        "Open files with the naming/style patterns you want copied.",
        "Scope limits ('only this route') beat long explanations.",
    ],
}


# --------------------------------------------------------------------------
# Web search (DuckDuckGo HTML lite endpoint, no API key required)
# --------------------------------------------------------------------------

def web_search(query: str, max_results: int = 5) -> list[dict]:
    """Best-effort DuckDuckGo search. Returns [{title, url, snippet}]."""
    try:
        resp = requests.post(
            "https://html.duckduckgo.com/html/",
            data={"q": query},
            headers=UA,
            timeout=8,
        )
        resp.raise_for_status()
    except Exception:
        return []

    text = resp.text
    results: list[dict] = []
    # result blocks: <a rel="nofollow" class="result__a" href="...">Title</a>
    for m in re.finditer(
        r'<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>', text, re.S
    ):
        url, title = m.group(1), re.sub(r"<[^>]+>", "", m.group(2)).strip()
        # unwrap ddg redirect links
        if "uddg=" in url:
            import urllib.parse

            try:
                url = urllib.parse.unquote(
                    url.split("uddg=")[1].split("&")[0]
                )
            except Exception:
                pass
        results.append({"title": html.unescape(title), "url": url, "snippet": ""})
        if len(results) >= max_results:
            break

    # snippets: <a class="result__snippet" ...>...</a>
    snippets = re.findall(
        r'class="result__snippet"[^>]*>(.*?)</a>', text, re.S
    )
    for i, snip in enumerate(snippets[: len(results)]):
        results[i]["snippet"] = html.unescape(
            re.sub(r"<[^>]+>", "", snip).strip()
        )
    return results


HF_TAG_NOISE = {
    "transformers", "safetensors", "text-generation-inference", "conversational",
    "custom_code", "eval-results", "endpoints_compatible", "model-index",
    "text-classification", "has_space",
}


def hf_lookup(name: str) -> dict | None:
    """Best-effort Hugging Face Hub lookup (public API, no key needed).
    Returns {id, url, org, downloads, likes, pipeline, createdAt, tags} or None."""
    try:
        resp = requests.get(
            "https://huggingface.co/api/models",
            params={"search": name, "limit": 5, "sort": "downloads", "direction": -1},
            headers=UA,
            timeout=6,
        )
        resp.raise_for_status()
        items = resp.json()
    except Exception:
        return None
    if not isinstance(items, list) or not items:
        return None

    q_tokens = name.lower().replace("-", " ").split()

    def score(it: dict) -> tuple:
        mid = (it.get("id") or "").lower().replace("-", " ").replace("/", " ")
        return (sum(1 for t in q_tokens if t in mid), it.get("downloads") or 0)

    items.sort(key=score, reverse=True)
    best = items[0]
    if score(best)[0] == 0:
        return None

    model_id = best.get("id") or ""
    org = model_id.split("/")[0] if "/" in model_id else ""
    tags = [
        t
        for t in best.get("tags", [])
        if ":" not in t and t not in HF_TAG_NOISE
    ][:8]
    return {
        "id": model_id,
        "url": f"https://huggingface.co/{model_id}",
        "org": org,
        "downloads": best.get("downloads") or 0,
        "likes": best.get("likes") or 0,
        "pipeline": best.get("pipeline_tag") or "",
        "createdAt": (best.get("createdAt") or "")[:10],
        "tags": tags,
    }


# --------------------------------------------------------------------------
# Simple heuristic classification of unknown models
# --------------------------------------------------------------------------

ARCHETYPE_HINTS = {
    "reasoning": ["thinking", "reason", "reasoning", "chain-of-thought", "qwq"],
    "code": ["code", "coder", "coding", "codestral", "devstral", "starcoder"],
    "ide": ["copilot", "cursor", "autocomplete", "tabnine"],
}

SHORT_TOKENS = {"o1", "o3", "o4", "r1"}


def classify_unknown(name: str, snippets: str = "", evidence: str = "") -> str:
    # Classify from the model name first, then from trusted evidence such as
    # Hugging Face tags. Generic AI search snippets mention words like
    # "cursor"/"autocomplete" far too often to be reliable signals.
    for blob in (name.lower(), evidence.lower()):
        for archetype, hints in ARCHETYPE_HINTS.items():
            for hint in hints:
                if re.search(rf"\b{re.escape(hint)}\b", blob):
                    return archetype
    for token in sorted(SHORT_TOKENS):
        if re.search(rf"\b{re.escape(token)}\b", name.lower()):
            return "reasoning"
    return "standard"


ARCHETYPE_PHRASE = {
    "standard": "a general-purpose (standard) model",
    "reasoning": "a reasoning model",
    "code": "a code-specialist model",
    "ide": "an IDE tool",
}


# --------------------------------------------------------------------------
# Routes
# --------------------------------------------------------------------------

@app.get("/")
def index():
    return send_from_directory("static", "index.html")


@app.get("/api/data")
def api_data():
    """Model + tricks data served via the API so the frontend never depends
    on static-file resolution (which can break on stale local checkouts)."""
    from static_data import CANONICAL as _M, DATA_META
    return jsonify({"models": {**_M, "_meta": DATA_META}, "tricks": {"tricks": TRICKS}})


@app.get("/api/model/<path:name>")
def model_profile(name: str):
    name_clean = name.strip()

    entry = MODELS.get(name_clean.lower())
    if entry:
        return jsonify({"source": "knowledge-base", "model": entry})

    hf = hf_lookup(name_clean)
    results = web_search(
        f"{hf['id']} AI model" if hf else f"{name_clean} AI model context window coding behavior"
    )
    evidence = " ".join(r["snippet"] for r in results)
    if hf:
        evidence += " " + " ".join(hf["tags"]) + " " + (hf["pipeline"] or "")
    archetype = classify_unknown(name_clean, evidence, " ".join(hf["tags"]) if hf else "")
    phrase = ARCHETYPE_PHRASE.get(archetype, "a general-purpose model")

    if hf and results:
        behavior = (
            f"Not in the built-in knowledge base, but found on Hugging Face "
            f"as {hf['id']} ({hf['downloads']:,} downloads, {hf['likes']} likes) "
            f"plus {len(results)} web results below. Treated as {phrase} for "
            f"prompt tuning — verify specifics on the linked pages."
        )
    elif hf:
        behavior = (
            f"Not in the built-in knowledge base, but found on Hugging Face "
            f"as {hf['id']} ({hf['downloads']:,} downloads, {hf['likes']} likes). "
            f"Treated as {phrase} for prompt tuning — verify specifics on the "
            f"model page below."
        )
    elif results:
        behavior = (
            f"Not in the built-in knowledge base and no confident Hugging Face "
            f"match. Based on the name, this looks like {phrase}. Check the "
            f"linked sources below before trusting the details."
        )
    else:
        behavior = (
            f"Not in the built-in knowledge base, and neither Hugging Face nor "
            f"live web search found a confident match right now (offline, "
            f"private, very new, or not a real model name). Based on the name "
            f"alone it's treated as {phrase} — the prompt tuning below still "
            f"applies."
        )

    entry = {
        "name": name_clean,
        "vendor": (hf["org"] if hf and hf["org"] else "unknown"),
        "archetype": archetype,
        "behavior": behavior,
        "context": "unknown",
        "released": hf["createdAt"] if hf else None,
        "tips": GENERIC_TIPS.get(archetype, GENERIC_TIPS["standard"]),
        "search": results,
        "hf": hf,
    }
    if hf:
        entry["origin"] = f"Hugging Face ({hf['org']})" if hf["org"] else "Hugging Face"
        id_words = {w for w in hf["id"].lower().replace("/", "-").split("-") if w}
        useful_tags = [
            t for t in hf["tags"]
            if not id_words.intersection(t.lower().replace("-", " ").split())
        ]
        entry["tunedFor"] = ", ".join(useful_tags[:5]) if useful_tags else None
    return jsonify({"source": "web-search", "model": entry})


@app.post("/api/optimize")
def optimize():
    data = request.get_json(silent=True) or {}
    prompt = data.get("prompt", "")
    archetype = data.get("archetype", "standard")
    output_mode = data.get("outputMode", "full")
    language = data.get("language", "")
    result = build_optimized(prompt, archetype, output_mode, language)
    return jsonify(result)


MICROMANAGE_PATTERNS = [
    re.compile(r"think\s+step[- ]by[- ]step[:,]?\s*", re.I),
    re.compile(r"\bstep[- ]by[- ]step[:,]?\s*", re.I),
    re.compile(r"\bfirst\s+outline,?\s+then\s+implement\b[:,]?\s*", re.I),
    re.compile(r"\bdon'?t\s+be\s+lazy[:,]?\s*", re.I),
]

CODE_WORDS = ["implement", "function", "write", "code", "class", "endpoint", "api", "script",
              "component", "refactor", "sql", "regex", "parse", "convert", "fix", "bug",
              "error", "debug", "fails", "crash", "wrong", "broken", "algorithm",
              "optimize", "handle", "validate", "test"]
FACT_WORDS = ["who", "what", "when", "why", "history", "latest", "fact", "true", "source",
              "according", "version", "release", "current", "compare", "research"]
CRITERIA_WORDS = ["must", "should", "criteria", "requirement", "passing", "within", "limit", "constraint"]


def analyze_prompt(prompt: str) -> dict:
    text = f" {prompt.lower()} "
    return {
        "text": text,
        "isCode": any(re.search(rf"\b{re.escape(w)}\b", text) for w in CODE_WORDS),
        "isFactual": any(re.search(rf"\b{re.escape(w)}\b", text) for w in FACT_WORDS),
        "isReport": bool(re.search(r"\b(report|analysis|analyz|compare|research|audit|summar|review|assess|evaluat)\b", text)),
        "hasCriteria": any(re.search(rf"\b{re.escape(w)}\b", text) for w in CRITERIA_WORDS)
        or bool(re.search(r"\bso that\b", text)),
    }


def select_tricks(flags: dict, archetype: str, output_mode: str) -> list[dict]:
    selected = []
    for t in TRICKS:
        if archetype not in t.get("archetypes", []):
            continue
        if t.get("mode") and t["mode"] != output_mode:
            continue
        tr = t.get("triggers", {})
        if tr.get("always"):
            pass
        elif tr.get("no_criteria") and not flags["hasCriteria"]:
            pass
        elif tr.get("any") and any(
            re.search(rf"\b{re.escape(kw)}\b", flags["text"]) for kw in tr["any"]
        ):
            pass
        else:
            continue
        selected.append(t)
        if len(selected) >= 6:
            break
    return selected


def build_optimized(prompt: str, archetype: str, output_mode: str, language: str) -> dict:
    prompt = prompt.strip()
    if not prompt:
        return {"text": "", "tricks": []}
    flags = analyze_prompt(prompt)
    tricks = select_tricks(flags, archetype, output_mode)

    effective = prompt
    for t in tricks:
        if t.get("type") == "strip":
            for p in MICROMANAGE_PATTERNS:
                effective = p.sub("", effective)
            effective = effective.strip() or prompt

    rules = [t["text"] for t in tricks if t.get("text")]
    lang = language.strip()

    if archetype == "ide":
        short = effective
        if len(short) > 160:
            cut = short.rfind(" ", 0, 157)
            short = short[: cut if cut > 0 else 157].rstrip() + "\u2026"
        inline = " ".join(rules) if rules else (
            "return complete code." if output_mode == "full" else "return only changed lines."
        )
        text = f"{short}{f' ({lang})' if lang else ''} - current file only. {inline}"
    elif archetype == "reasoning":
        text = (
            f"Goal: {effective}\n\n"
            "Constraints:\n"
            f"- Language: {lang if lang else 'your choice, state it'}\n"
            "- Plan your own steps; no intermediate confirmation needed.\n"
            + "\n".join(f"- {r}" for r in rules)
        )
    elif archetype == "code":
        text = f"Task: {effective}{f' ({lang})' if lang else ''}\n\n" + "\n".join(f"- {r}" for r in rules)
    else:
        text = (
            f"You are a senior {lang + ' ' if lang else ''}software engineer. Task: {effective}\n\n"
            "1. Briefly outline the structure you will create.\n"
            "2. Implement it, one module at a time.\n\n"
            "Hardening rules:\n"
            + "\n".join(f"- {r}" for r in rules)
        )
    return {
        "text": text,
        "tricks": [{"title": t["title"], "why": t["why"]} for t in tricks],
    }


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
