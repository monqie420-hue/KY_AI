# Prompt Tuner — Model Behavior & Prompt Optimizer

A small web app that answers two questions:

1. **How does this AI model behave?** Type a model name (e.g. `o1`,
   `Claude 3.5 Sonnet`, `Cursor`, `DeepSeek R1`) and get its behavior profile:
   archetype (standard / reasoning / code-specialist / IDE tool), context
   window, coding style, and prompting tips.
2. **How should my prompt change for it?** Paste your prompt, pick an output
   boundary (complete code vs. diff-only) and optionally a language, and get a
   rewritten prompt tuned to that model's archetype.

Unknown models fall back to **live web search** (DuckDuckGo, no API key) and
are heuristically classified from the search results.

## Run

```bash
pip install -r requirements.txt
python app.py
```

Open <http://127.0.0.1:5000>.

## Structure

```
app.py                 Flask server: /api/model/<name>, /api/optimize, static files
models.json            Knowledge base shared by backend and frontend
static_data.py         Server-side loader for models.json
static/index.html      UI
static/style.css       Dark theme styling
static/app.js          Model lookup, behavior display, prompt-rewrite engine
```

## How the rewrites work

The rewrites encode the strategies from the project notes:

- **Standard models** get explicit numbered steps, strict formatting rules, and
  a verbatim output boundary (prevents lazy placeholders).
- **Reasoning models** (o1/o3, R1, Opus, Grok…) get goal + constraints +
  definition of done. Procedural micromanagement ("think step by step") is
  removed because they plan internally.
- **Code specialists** (Codestral, Qwen Coder…) get input/output contracts and
  an edge-case checklist.
- **IDE tools** (Copilot, Cursor…) get the prompt compressed to a short,
  file-scoped request with scope limits instead of pasted context.
