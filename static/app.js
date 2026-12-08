/* Prompt Tuner frontend: model lookup, behavior display, prompt analysis,
   trick-based hardening, change highlighting, Markdown export. */

let MODELS = {};
let TRICKS = [];

const ARCHETYPE_LABEL = {
  standard: "Standard chat model",
  reasoning: "Reasoning model",
  code: "Code specialist",
  ide: "IDE tool",
};
const WHY = {
  standard:
    "<strong>Why:</strong> standard models follow explicit step-by-step instructions and strict formatting rules best, so the rewrite adds structure and hardening rules instead of relying on the model's judgment.",
  reasoning:
    "<strong>Why:</strong> reasoning models plan internally. The rewrite replaces step-by-step micromanagement with a goal and constraints, and strips procedural phrases from your original prompt.",
  code:
    "<strong>Why:</strong> code specialists are tuned for contracts, not conversation. The rewrite states the input/output contract and demands checkable artifacts (tests, edge cases).",
  ide:
    "<strong>Why:</strong> IDE tools are tuned for short, local, file-scoped prompts. The rewrite compresses the request and pins the scope to the current file.",
};

const CODE_WORDS = ["implement", "function", "write", "code", "class", "endpoint", "api", "script", "component", "refactor", "sql", "regex", "parse", "convert", "fix", "bug", "error", "debug", "fails", "crash", "wrong", "broken", "algorithm", "optimize", "handle", "validate", "test"];
const FACT_WORDS = ["who", "what", "when", "why", "history", "latest", "fact", "true", "source", "according", "version", "release", "current", "compare", "research"];
const CRITERIA_WORDS = ["must", "should", "criteria", "requirement", "so that", "passing", "within", "limit", "constraint"];
const MICROMANAGE_PATTERNS = [/think\s+step[- ]by[- ]step[:,]?\s*/gi, /\bstep[- ]by[- ]step[:,]?\s*/gi, /\bfirst\s+outline,?\s+then\s+implement\b[:,]?\s*/gi, /\bdon'?t\s+be\s+lazy[:,]?\s*/gi];

const $ = (id) => document.getElementById(id);
let LAST_RESULT = null; // {text, tricks, model, archetype, original}

async function loadData() {
  const [m, t] = await Promise.all([
    fetch("/static/models.json").then((r) => r.json()),
    fetch("/static/tricks.json").then((r) => r.json()),
  ]);
  MODELS = m;
  TRICKS = t.tricks;
  const list = $("model-list");
  const chips = $("chips");
  for (const m of Object.values(MODELS)) {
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

/* ---------------- model info panel ---------------- */

function fillList(id, items) {
  const ul = $(id);
  ul.innerHTML = "";
  for (const it of items || []) {
    const li = document.createElement("li");
    li.textContent = it;
    ul.appendChild(li);
  }
  ul.parentElement.classList.toggle("hidden", !items || !items.length);
}

function fillText(id, value) {
  const el = $(id);
  el.textContent = value || "—";
  el.parentElement.classList.toggle("hidden", !value);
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

  fillList("m-strengths", entry.strengths);
  fillList("m-weaknesses", entry.weaknesses);
  fillText("m-bestfor", entry.bestFor);
  fillText("m-pricing", entry.pricing);
  fillText("m-speed", entry.speed);
  fillText("m-access", entry.access);
  fillText("m-agentic", entry.agentic);
  fillText("m-multimodal", entry.multimodal);
  fillText("m-alternatives", entry.alternatives);

  $("model-tips").innerHTML = "";
  for (const tip of entry.tips || []) {
    const li = document.createElement("li");
    li.textContent = tip;
    $("model-tips").appendChild(li);
  }
  $("model-tips").classList.toggle("hidden", !(entry.tips || []).length);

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

/* ---------------- prompt analysis + tricks ---------------- */

function analyzePrompt(prompt) {
  const text = " " + prompt.toLowerCase() + " ";
  const has = (words) => words.some((w) => text.includes(" " + w + " ") || text.includes(w + " ") && text.includes(" " + w));
  return {
    text,
    isCode: has(CODE_WORDS),
    isFactual: has(FACT_WORDS),
    isReport: /\b(report|analysis|analyz|compare|research|audit|summar|review|assess|evaluat)\b/.test(text),
    isDebug: /\b(bug|error|fails?|crash|wrong|broken|debug|root cause)\b/.test(text),
    hasCriteria: CRITERIA_WORDS.some((w) => text.includes(" " + w + " ")) || /\bso that\b/.test(text),
    short: prompt.trim().length < 60,
  };
}

function matchKeyword(kw, text) {
  return new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(text);
}

function trickApplies(trick, flags, archetype, mode) {
  if (trick.archetypes && !trick.archetypes.includes(archetype)) return false;
  if (trick.mode && trick.mode !== mode) return false;
  const tr = trick.triggers || {};
  if (tr.always) return true;
  if (tr.no_criteria && !flags.hasCriteria) return true;
  if (tr.any && tr.any.some((kw) => matchKeyword(kw, flags.text))) return true;
  return false;
}

function selectTricks(flags, archetype, mode) {
  const sel = [];
  for (const t of TRICKS) {
    if (t.id === "no-placeholder" && flags.isCode === false && archetype === "ide") continue;
    if (trickApplies(t, flags, archetype, mode)) sel.push(t);
    if (sel.length >= 6) break;
  }
  return sel;
}

function stripMicromanagement(prompt) {
  let out = prompt;
  for (const p of MICROMANAGE_PATTERNS) out = out.replace(p, "");
  return out.trim() || prompt;
}

function optimizeLocally(prompt, archetype, outputMode, language) {
  const lang = language.trim();
  const full = outputMode === "full";
  const flags = analyzePrompt(prompt);
  const tricks = selectTricks(flags, archetype, outputMode);
  const strip = tricks.find((t) => t.type === "strip");
  const effectivePrompt = strip ? stripMicromanagement(prompt) : prompt;

  const rules = [];
  for (const t of tricks) if (t.text) rules.push(t.text);

  let text;
  if (archetype === "ide") {
    const short = effectivePrompt.length > 160 ? effectivePrompt.slice(0, effectivePrompt.lastIndexOf(" ", 157)).trimEnd() + "…" : effectivePrompt;
    const inline = rules.length ? rules.join(" ") : (full ? "return complete code." : "return only changed lines.");
    text = `${short}${lang ? ` (${lang})` : ""} — current file only. ${inline}`;
  } else if (archetype === "reasoning") {
    text =
      `Goal: ${effectivePrompt}\n\n` +
      `Constraints:\n` +
      `- Language: ${lang ? lang : "your choice — state it"}\n` +
      `- Plan your own steps; no intermediate confirmation needed.\n` +
      rules.map((r) => `- ${r}`).join("\n");
  } else if (archetype === "code") {
    text =
      `Task: ${effectivePrompt}${lang ? ` (${lang})` : ""}\n\n` +
      rules.map((r) => `- ${r}`).join("\n");
  } else {
    text =
      `You are a senior ${lang ? lang + " " : ""}software engineer. Task: ${effectivePrompt}\n\n` +
      `1. Briefly outline the structure you will create.\n` +
      `2. Implement it, one module at a time.\n\n` +
      `Hardening rules:\n` +
      rules.map((r) => `- ${r}`).join("\n");
  }
  return { text, tricks, effectivePrompt };
}

/* ---------------- diff highlighting ---------------- */

function tokenize(s) {
  return s.split(/(\s+)/).filter((t) => t !== "");
}

function diffTokens(a, b) {
  const n = a.length, m = b.length;
  if (n * m > 4_000_000) return null;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { out.push(["same", a[i]]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push(["del", a[i]]); i++; }
    else { out.push(["add", b[j]]); j++; }
  }
  while (i < n) out.push(["del", a[i++]]);
  while (j < m) out.push(["add", b[j++]]);
  return out;
}

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function renderHighlighted(original, tuned) {
  const diff = diffTokens(tokenize(original), tokenize(tuned));
  if (!diff) return escapeHtml(tuned);
  let html = "";
  let buf = [];
  let cur = "";
  const flush = () => {
    if (buf.length) {
      const s = escapeHtml(buf.join(""));
      html += cur === "add" ? `<mark>${s}</mark>` : cur === "del" ? `<del>${s}</del>` : s;
      buf = [];
    }
  };
  for (const [t, v] of diff) {
    if (t !== cur) { flush(); cur = t; }
    buf.push(v);
  }
  flush();
  return html;
}

/* ---------------- result rendering ---------------- */

function optimize() {
  const prompt = $("prompt-input").value.trim();
  if (!prompt) { $("prompt-input").focus(); return; }

  const current = findModel($("model-input").value);
  const archetype = current ? current.archetype : "standard";
  const modelName = current ? current.name : $("model-input").value.trim() || "unknown model";
  const sourceNote = current
    ? `tuned for <strong>${current.name}</strong> (${ARCHETYPE_LABEL[archetype]})`
    : `tuned for <strong>${modelName}</strong>, classified as a standard chat model — analyze the model first for a tighter match`;

  const { text, tricks, effectivePrompt } = optimizeLocally(
    prompt, archetype, $("output-mode").value, $("language").value
  );

  LAST_RESULT = { text, tricks, model: modelName, archetype, original: prompt };

  const view = $("optimized-view");
  view.innerHTML = renderHighlighted(prompt, text);
  $("optimized-output").textContent = text;
  view.classList.remove("hidden");
  $("optimized-output").classList.add("hidden");
  $("plain-toggle").checked = false;

  const tl = $("tricks-list");
  tl.innerHTML = "<h3>Applied hardening tricks</h3>";
  const ul = document.createElement("ul");
  for (const t of tricks) {
    const li = document.createElement("li");
    li.innerHTML = `<strong>${t.title}</strong> — ${t.why}`;
    ul.appendChild(li);
  }
  tl.appendChild(ul);
  tl.classList.remove("hidden");

  $("why").innerHTML = `${sourceNote}. ${WHY[archetype] || WHY.standard}`;
  $("result").classList.remove("hidden");
  $("result").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function togglePlain() {
  const plain = $("plain-toggle").checked;
  $("optimized-view").classList.toggle("hidden", plain);
  $("optimized-output").classList.toggle("hidden", !plain);
}

function buildMarkdown() {
  const r = LAST_RESULT;
  const m = findModel(r.model) || {};
  const date = new Date().toISOString().slice(0, 16).replace("T", " ");
  const lines = [
    "# Prompt Tuning Report",
    "",
    `**Model:** ${r.model}${m.vendor ? ` (${m.vendor})` : ""} — ${ARCHETYPE_LABEL[r.archetype] || r.archetype}`,
    `**Context window:** ${m.context || "unknown"}`,
    `**Generated:** ${date} by Prompt Tuner`,
    "",
    "## Original prompt",
    "",
    "```",
    r.original,
    "```",
    "",
    "## Tuned prompt",
    "",
    "```",
    r.text,
    "```",
    "",
    "## Applied hardening tricks",
    "",
  ];
  for (const t of r.tricks) {
    lines.push(`- **${t.title}** — ${t.why}`);
  }
  lines.push(
    "",
    "## Model notes",
    ""
  );
  if (m.strengths) lines.push(`- **Strengths:** ${m.strengths.join("; ")}`);
  if (m.weaknesses) lines.push(`- **Watch out for:** ${m.weaknesses.join("; ")}`);
  if (m.bestFor) lines.push(`- **Best for:** ${m.bestFor}`);
  if (m.pricing) lines.push(`- **Pricing (approx.):** ${m.pricing}`);
  if (m.alternatives) lines.push(`- **Try instead:** ${m.alternatives}`);
  return lines.join("\n") + "\n";
}

function downloadMarkdown() {
  if (!LAST_RESULT) return;
  const blob = new Blob([buildMarkdown()], { type: "text/markdown" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const slug = (LAST_RESULT.model || "prompt").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  a.download = `prompt-tuning-${slug}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

/* ---------------- wiring ---------------- */

function wire() {
  $("lookup-btn").addEventListener("click", lookup);
  $("model-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") lookup();
  });
  $("optimize-btn").addEventListener("click", optimize);
  $("plain-toggle").addEventListener("change", togglePlain);
  $("download-btn").addEventListener("click", downloadMarkdown);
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

loadData().then(wire);
