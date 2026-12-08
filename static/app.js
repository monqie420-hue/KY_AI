/* Prompt Tuner frontend: model lookup, behavior display, prompt optimization. */

let MODELS = {};          // key -> entry
const ARCHETYPE_LABEL = {
  standard: "Standard chat model",
  reasoning: "Reasoning model",
  code: "Code specialist",
  ide: "IDE tool",
};
const WHY = {
  standard:
    "<strong>Why:</strong> standard models follow explicit step-by-step instructions and strict formatting rules best, so the rewrite adds structure and states the output boundary verbatim.",
  reasoning:
    "<strong>Why:</strong> reasoning models plan internally. The rewrite replaces step-by-step micromanagement with a goal, constraints, and a definition of done — that is what they respond to.",
  code:
    "<strong>Why:</strong> code specialists are tuned for contracts, not conversation. The rewrite states the input/output contract and demands an edge-case checklist.",
  ide:
    "<strong>Why:</strong> IDE tools are tuned for short, local, file-scoped prompts. The rewrite compresses the request and pins the scope to the current file.",
};

const $ = (id) => document.getElementById(id);

async function loadModels() {
  const res = await fetch("/static/models.json");
  MODELS = await res.json();
  const list = $("model-list");
  const chips = $("chips");
  for (const [key, m] of Object.entries(MODELS)) {
    const opt = document.createElement("option");
    opt.value = m.name;
    list.appendChild(opt);

    const chip = document.createElement("button");
    chip.className = "chip";
    chip.textContent = m.name;
    chip.addEventListener("click", () => {
      $("model-input").value = m.name;
      lookup();
    });
    chips.appendChild(chip);
  }
}

function findModel(query) {
  const q = query.trim().toLowerCase();
  if (MODELS[q]) return MODELS[q];
  for (const m of Object.values(MODELS)) {
    if (m.name.toLowerCase() === q) return m;
  }
  for (const m of Object.values(MODELS)) {
    if (m.name.toLowerCase().includes(q) || q.includes(m.name.toLowerCase().split(" (")[0])) {
      return m;
    }
  }
  return null;
}

function showBehavior(entry, source) {
  $("behavior").classList.remove("hidden");
  $("model-name").textContent = entry.name;
  $("model-vendor").textContent = entry.vendor || "unknown vendor";
  $("model-archetype").textContent = ARCHETYPE_LABEL[entry.archetype] || entry.archetype;
  $("model-context").textContent = `Context: ${entry.context || "unknown"}`;
  $("model-source").textContent =
    source === "web-search" ? "via live web search" : "knowledge base";
  $("model-behavior").textContent = entry.behavior;
  $("model-tips").innerHTML = "";
  for (const tip of entry.tips || []) {
    const li = document.createElement("li");
    li.textContent = tip;
    $("model-tips").appendChild(li);
  }
  const details = $("search-details");
  details.classList.add("hidden");
  if (entry.search && entry.search.length) {
    details.classList.remove("hidden");
    const ul = $("search-results");
    ul.innerHTML = "";
    for (const r of entry.search) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = r.url;
      a.textContent = r.title;
      a.target = "_blank";
      a.rel = "noopener";
      li.appendChild(a);
      if (r.snippet) {
        const p = document.createElement("div");
        p.className = "snippet";
        p.textContent = r.snippet;
        li.appendChild(p);
      }
      ul.appendChild(li);
    }
  }
}

async function lookup() {
  const query = $("model-input").value.trim();
  if (!query) return;
  const local = findModel(query);
  if (local) {
    showBehavior(local, "knowledge-base");
    return;
  }
  $("model-name").textContent = query + " …";
  $("behavior").classList.remove("hidden");
  $("model-behavior").textContent = "Searching the web…";
  try {
    const res = await fetch(`/api/model/${encodeURIComponent(query)}`);
    const data = await res.json();
    showBehavior(data.model, data.source);
  } catch {
    $("model-behavior").textContent =
      "Could not reach the search backend. Is the Flask server running?";
  }
}

function optimizeLocally(prompt, archetype, outputMode, language) {
  const lang = language.trim();
  const langPhrase = lang ? `in ${lang}` : "";
  const full = outputMode === "full";

  if (archetype === "reasoning") {
    const boundary = full
      ? "Deliver complete, copy-pasteable code with no placeholders."
      : "Return only the changed lines as a minimal diff.";
    return (
      `Goal: ${prompt}\n\n` +
      `Constraints:\n` +
      `- Language: ${lang ? lang : "your choice — state it"}\n` +
      `- Plan your own steps; no intermediate confirmation needed.\n` +
      `- Prefer simple, readable solutions; note edge cases you deliberately skip.\n\n` +
      `Definition of done: ${boundary}`
    );
  }
  if (archetype === "ide") {
    const short = prompt.length > 160 ? prompt.slice(0, 157).trimEnd() + "…" : prompt;
    return (
      `${short}${lang ? ` (${lang})` : ""} — ` +
      `current file only, ` +
      (full ? "return complete code." : "return only changed lines.")
    );
  }
  if (archetype === "code") {
    const boundary = full
      ? "One complete, runnable code block, no omissions."
      : "Only the changed lines, as a diff.";
    return (
      `Task: ${prompt}\n\n` +
      `1. State the input/output contract (types, errors)${lang ? ` for ${lang}` : ""}.\n` +
      `2. Implement it.\n` +
      `3. List edge cases handled.\n\n` +
      `Format: ${boundary}`
    );
  }
  const boundary = full
    ? "Provide the complete final code, ready to copy-paste, with no placeholders like '// rest unchanged'."
    : "Show only the changed lines, as a diff or clearly marked snippets.";
  return (
    `You are a senior ${[lang, "engineer"].filter(Boolean).join(" ")}. ` +
    `Task: ${prompt}\n\n` +
    `Follow these steps exactly:\n` +
    `1. Briefly outline the file/function structure you will create.\n` +
    `2. Implement it, one module at a time.\n` +
    `3. List edge cases and how you handled them.\n\n` +
    `Output rules: ${boundary} Keep explanations under 5 sentences.`
  );
}

function optimize() {
  const prompt = $("prompt-input").value.trim();
  if (!prompt) {
    $("prompt-input").focus();
    return;
  }
  const current = findModel($("model-input").value);
  let archetype = current ? current.archetype : "standard";
  let sourceNote = current
    ? `tuned for <strong>${current.name}</strong> (${ARCHETYPE_LABEL[archetype]})`
    : `tuned for <strong>${$("model-input").value.trim() || "an unknown model"}</strong>, classified as a standard chat model — analyze the model first for a tighter match`;

  const outputMode = $("output-mode").value;
  const language = $("language").value;
  const optimized = optimizeLocally(prompt, archetype, outputMode, language);

  $("optimized-output").textContent = optimized;
  $("why").innerHTML = `${sourceNote}. ${WHY[archetype] || WHY.standard}`;
  $("result").classList.remove("hidden");
  $("result").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function wire() {
  $("lookup-btn").addEventListener("click", lookup);
  $("model-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") lookup();
  });
  $("optimize-btn").addEventListener("click", optimize);
  $("copy-btn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("optimized-output").textContent);
      $("copy-msg").textContent = "Copied ✓";
    } catch {
      $("copy-msg").textContent = "Select the text and copy manually.";
    }
    setTimeout(() => ($("copy-msg").textContent = ""), 2000);
  });
}

loadModels().then(wire);
