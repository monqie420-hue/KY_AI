# Prompt Tuner — Model Behavior & Prompt Optimizer

A small web app that answers three questions:

1. **How does this AI model behave — from a user's perspective?** Type a model
   name (e.g. `o1`, `Claude 3.5 Sonnet`, `Cursor`, `DeepSeek R1`) and get a full
   profile: archetype (standard / reasoning / code-specialist / IDE tool),
   context window, strengths, weaknesses, best-for, approximate pricing, speed,
   access, agentic ability, multimodality, and alternatives.
2. **How should my prompt change for it?** Paste your prompt, pick an output
   boundary (complete code vs. diff-only) and optionally a language, and get a
   rewritten prompt tuned to that model's archetype — with **added text
   highlighted** and **removed text struck through**. Export the result as a
   downloadable Markdown report or copy it.
3. **How do I make it foolproof?** A hardening engine (`tricks.json`) analyzes
   your prompt and automatically applies anti-failure techniques:
   JSON-schema report locks (claims with evidence + confidence), citation /
   anti-hallucination locks, self-verification passes, test-case requirements,
   assumption surfacing, definition-of-done, and stripping of "think step by
   step" micromanagement for reasoning models.

Unknown models fall back to **live web search** (DuckDuckGo, no API key) and
are heuristically classified from the search results.

## Feedback loop features

- **Response grading**: paste the model's answer back into a result card and it
  is checked against the exact hardening rules that were applied — placeholders
  present? diff-style output? valid JSON with the required fields? citations or
  explicit "unknown"? — giving a per-model compliance score.
- **Prompt library** (localStorage, stays in your browser): save tuned prompts
  with their grade, rate outcomes 👍/👎, search, load back into the form, and
  export/import the whole library as JSON.
- **Cost & speed estimator**: every tuned prompt shows estimated tokens and
  USD cost per run and per 1,000 runs (from structured `pricingIn`/`pricingOut`
  fields), plus how much the hardening rules add.
- **Data freshness**: `models.json` carries a `_meta.lastUpdated` stamp; the UI
  warns when data is older than 60 days. `python update_data.py` best-effort
  refreshes prices from vendor pages (dry-run by default; `--write` applies) and
  lists which vendors need a manual check.

## Chrome extension

`extension/` contains an MV3 extension that rewrites the prompt **in place** on
any AI chat site: focus the input, press **Alt+Shift+R** (or use the popup), and
the tuned prompt replaces the text. Same engine and tricks as the web app; all
local, nothing sent anywhere. See `extension/README.md`.

## Run

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Open <http://127.0.0.1:5000>.

## Structure

```
app.py                 Flask server: /api/model/<name>, /api/optimize, static files
models.json            Model knowledge base shared by backend and frontend
tricks.json            Prompt-hardening trick library (declarative triggers)
static_data.py         Server-side loader for models.json
trick_data.py          Server-side loader for tricks.json
static/index.html      UI (model info panel, diff view, trick list)
static/style.css       Dark theme styling
static/app.js          Model lookup, analysis, trick engine, diff highlighting, Markdown export
```

## How the rewrites work

- **Standard models** get explicit numbered steps, strict formatting rules, and
  a verbatim output boundary (prevents lazy placeholders).
- **Reasoning models** (o1/o3, R1, Opus, Grok…) get goal + constraints +
  definition of done. Procedural micromanagement ("think step by step") is
  stripped because they plan internally.
- **Code specialists** (Codestral, Qwen Coder…) get input/output contracts and
  an edge-case checklist.
- **IDE tools** (Copilot, Cursor…) get the prompt compressed to a short,
  file-scoped request with scope limits instead of pasted context.

On top of the archetype template, the trick engine appends relevant hardening
rules based on what the prompt actually asks for (code task, factual question,
report/analysis, debug, missing success criteria), capped at 6 tricks.

> A note on the JSON trick: forcing JSON does **not** make a model unable to
> lie — it makes each claim a separate, checkable field with stated evidence
> and confidence, so fabrications stand out instead of blending into prose.

The same trick engine is implemented twice (Python in `app.py` for
`/api/optimize`, JavaScript in `static/app.js` for the offline-capable
frontend), both driven by the same declarative `tricks.json`.
