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

app = Flask(__name__, static_folder="static", static_url_path="/static")

UA = {"User-Agent": "Mozilla/5.0 (compatible; PromptTuner/1.0)"}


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


# --------------------------------------------------------------------------
# Simple heuristic classification of unknown models
# --------------------------------------------------------------------------

ARCHETYPE_HINTS = {
    "reasoning": ["thinking", "reason", "chain-of-thought", "qwq"],
    "code": ["code", "coder", "codestral", "devstral", "starcoder"],
    "ide": ["copilot", "cursor", "autocomplete", "tabnine"],
}

SHORT_TOKENS = {"o1", "o3", "o4", "r1"}


def classify_unknown(name: str, snippets: str) -> str:
    name_blob = name.lower()
    blob = f"{name} {snippets}".lower()
    for archetype, hints in ARCHETYPE_HINTS.items():
        for hint in hints:
            if re.search(rf"\b{re.escape(hint)}\b", blob):
                return archetype
    for token in sorted(SHORT_TOKENS):
        if re.search(rf"\b{re.escape(token)}\b", name_blob):
            return "reasoning"
    return "standard"


# --------------------------------------------------------------------------
# Routes
# --------------------------------------------------------------------------

@app.get("/")
def index():
    return send_from_directory("static", "index.html")


@app.get("/api/model/<path:name>")
def model_profile(name: str):
    name_clean = name.strip()
    from static_data import MODELS  # tiny python mirror for server-side lookup

    entry = MODELS.get(name_clean.lower())
    if entry:
        return jsonify({"source": "knowledge-base", "model": entry})

    results = web_search(f"{name_clean} AI model context window coding behavior")
    snippets = " ".join(r["snippet"] for r in results)
    archetype = classify_unknown(name_clean, snippets)
    return jsonify(
        {
            "source": "web-search",
            "model": {
                "name": name_clean,
                "vendor": "unknown",
                "archetype": archetype,
                "behavior": (
                    "Not in the built-in knowledge base. Classified as "
                    f"'{archetype}' from live web results; verify details below."
                ),
                "context": "unknown",
                "tips": [],
                "search": results,
            },
        }
    )


@app.post("/api/optimize")
def optimize():
    data = request.get_json(silent=True) or {}
    prompt = data.get("prompt", "")
    archetype = data.get("archetype", "standard")
    output_mode = data.get("outputMode", "full")
    language = data.get("language", "")
    return jsonify({"optimized": build_optimized(prompt, archetype, output_mode, language)})


def build_optimized(prompt: str, archetype: str, output_mode: str, language: str) -> str:
    prompt = prompt.strip()
    if not prompt:
        return ""
    lang = language.strip()
    lang_note = f" in {lang}" if lang else ""
    if archetype == "reasoning":
        boundary = (
            "Deliver complete, copy-pasteable code with no placeholders."
            if output_mode == "full"
            else "Return only the changed lines as a minimal diff."
        )
        return (
            f"Goal: {prompt}\n\n"
            f"Constraints:\n"
            f"- Language: {lang if lang else 'your choice, state it'}\n"
            f"- Plan your own steps before writing code; do not ask me for intermediate confirmation.\n"
            f"- Prefer simple, readable solutions over clever ones; note any edge cases you deliberately skip.\n\n"
            f"Definition of done: {boundary}"
        )
    if archetype == "ide":
        return (
            f"{prompt}{f' ({lang})' if lang else ''} // implement this for the current file/scope only, "
            + ("return complete code" if output_mode == "full" else "return only changed lines")
        )
    if archetype == "code":
        boundary = (
            "Output one complete, runnable code block with no omissions."
            if output_mode == "full"
            else "Output only the changed lines as a diff."
        )
        return (
            f"Task: {prompt}\n\n"
            f"Step 1: State the input/output contract (types, errors){f' for {lang}' if lang else ''}.\n"
            f"Step 2: Write the code{lang_note}.\n"
            f"Step 3: List edge cases handled.\n\n"
            f"Format: {boundary}"
        )
    boundary = (
        "Provide the complete final code, ready to copy-paste, with no placeholders like '// rest unchanged'."
        if output_mode == "full"
        else "Show only the changed lines, as a unified diff or clearly marked snippets."
    )
    role = f"You are a senior {lang} engineer." if lang else "You are a senior software engineer."
    return (
        f"{role} Task: {prompt}\n\n"
        f"Follow these steps exactly:\n"
        f"1. Briefly outline the file/function structure you will create.\n"
        f"2. Implement it, one module at a time.\n"
        f"3. List edge cases and how you handled them.\n\n"
        f"Output rules: {boundary} Keep explanations under 5 sentences."
    )


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
