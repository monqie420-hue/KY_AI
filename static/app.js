/* Prompt Tuner frontend: model analysis, multi-model selection, head-to-head
   comparison, task-based recommendation, trick-based hardening, diff
   highlighting, Markdown export. */

let MODELS = {};
let TRICKS = [];
let SELECTED = [];       // [{name, entry|null}]
let LAST_INPUT_RESULT = null;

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
const CRITERIA_WORDS = ["must", "should", "criteria", "requirement", "passing", "within", "limit", "constraint"];
const MICROMANAGE_PATTERNS = [/think\s+step[- ]by[- ]step[:,]?\s*/gi, /\bstep[- ]by[- ]step[:,]?\s*/gi, /\bfirst\s+outline,?\s+then\s+implement\b[:,]?\s*/gi, /\bdon'?t\s+be\s+lazy[:,]?\s*/gi];

const $ = (id) => document.getElementById(id);
const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* ---------------- data loading ---------------- */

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
    chip.dataset.key = m.name;
    chip.textContent = m.name;
    chip.title = "Click to add/remove from the selected set";
    chip.addEventListener("click", () => toggleSelected(m.name, m));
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

/* ---------------- selection set ---------------- */

function isSelected(name) {
  return SELECTED.some((s) => s.name === name);
}

function toggleSelected(name, entry) {
  if (isSelected(name)) {
    SELECTED = SELECTED.filter((s) => s.name !== name);
  } else {
    SELECTED.push({ name, entry: entry || findModel(name) });
  }
  renderSelected();
}

function addToSelectedFromInput() {
  const q = $("model-input").value.trim();
  if (!q) { $("model-input").focus(); return; }
  const entry = findModel(q);
  const name = entry ? entry.name : q;
  if (!isSelected(name)) SELECTED.push({ name, entry });
  renderSelected();
}

function renderSelected() {
  const wrap = $("selected-wrap");
  wrap.classList.toggle("hidden", SELECTED.length === 0);
  const list = $("selected-list");
  list.innerHTML = "";
  for (const s of SELECTED) {
    const chip = document.createElement("button");
    chip.className = "chip active";
    chip.textContent = "✓ " + s.name;
    chip.title = "Click to remove";
    chip.addEventListener("click", () => toggleSelected(s.name));
    list.appendChild(chip);
  }
  document.querySelectorAll("#chips .chip").forEach((c) => {
    c.classList.toggle("active", isSelected(c.dataset.key));
  });
  $("optimize-btn").textContent =
    SELECTED.length > 1
      ? `Optimize + harden for ${SELECTED.length} models`
      : "Optimize + harden for selected model";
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
  $(id.replace("m-", "cell-")).classList.toggle("hidden", !items || !items.length);
}

function fillText(id, value) {
  const el = $(id);
  el.textContent = value || "—";
  el.closest(".info-cell").classList.toggle("hidden", !value);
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

  fillText("m-origin", entry.origin || (entry.vendor ? `${entry.vendor}` : null));
  fillText("m-tunedfor", entry.tunedFor);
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

/* ---------------- comparison ---------------- */

const COMPARE_ROWS = [
  ["From", (m) => m.origin || m.vendor],
  ["Tuned for", (m) => m.tunedFor],
  ["Type", (m) => ARCHETYPE_LABEL[m.archetype] || m.archetype],
  ["Context", (m) => m.context],
  ["Strengths", (m) => (m.strengths || []).join("; ")],
  ["Weaknesses", (m) => (m.weaknesses || []).join("; ")],
  ["Best for", (m) => m.bestFor],
  ["Pricing (approx.)", (m) => m.pricing],
  ["Speed", (m) => m.speed],
  ["Access", (m) => m.access],
  ["Agentic", (m) => m.agentic],
  ["Multimodal", (m) => m.multimodal],
  ["Try instead", (m) => m.alternatives],
];

function compare() {
  const entries = SELECTED.map((s) => s.entry).filter(Boolean);
  if (entries.length < 2) return;
  const table = $("compare-table");
  table.innerHTML = "";

  const thead = document.createElement("tr");
  const th0 = document.createElement("th");
  th0.textContent = "";
  thead.appendChild(th0);
  for (const m of entries) {
    const th = document.createElement("th");
    th.textContent = m.name;
    thead.appendChild(th);
  }
  table.appendChild(thead);

  for (const [label, get] of COMPARE_ROWS) {
    const tr = document.createElement("tr");
    const td0 = document.createElement("td");
    td0.className = "row-label";
    td0.textContent = label;
    tr.appendChild(td0);
    for (const m of entries) {
      const td = document.createElement("td");
      td.textContent = get(m) || "—";
      tr.appendChild(td);
    }
    table.appendChild(tr);
  }
  $("compare").classList.remove("hidden");
  $("compare").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/* ---------------- prompt analysis + tricks ---------------- */

function analyzePrompt(prompt) {
  const text = " " + prompt.toLowerCase() + " ";
  const hasWord = (w) => text.includes(" " + w + " ");
  return {
    text,
    isCode: CODE_WORDS.some(hasWord),
    isFactual: /\b(who|what|when|where|which|history|latest|fact|true|source|according|version|release|current)\b/.test(text),
    isReport: /\b(report|analysis|analyz|compare|research|audit|summar|review|assess|evaluat)\b/.test(text),
    isDebug: /\b(bug|error|fails?|crash|wrong|broken|debug|root cause)\b/.test(text),
    isLarge: /\b(entire|whole|codebase|architecture|platform|system|migrate|refactor)\b/.test(text),
    hasCriteria: CRITERIA_WORDS.some(hasWord) || /\bso that\b/.test(text),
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
    if (t.id === "no-placeholder" && !flags.isCode && archetype === "ide") continue;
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
  const flags = analyzePrompt(prompt);
  const tricks = selectTricks(flags, archetype, outputMode);
  const strip = tricks.find((t) => t.type === "strip");
  const effectivePrompt = strip ? stripMicromanagement(prompt) : prompt;

  const rules = [];
  for (const t of tricks) if (t.text) rules.push(t.text);

  let text;
  if (archetype === "ide") {
    const short = effectivePrompt.length > 160
      ? effectivePrompt.slice(0, effectivePrompt.lastIndexOf(" ", 157)).trimEnd() + "…"
      : effectivePrompt;
    const inline = rules.length ? rules.join(" ") : (outputMode === "full" ? "return complete code." : "return only changed lines.");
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

/* ---------------- recommendation scoring ---------------- */

function recommendModels(entries, flags) {
  const scored = entries.map((m) => {
    let score = 0;
    const reasons = [];
    const blob = [m.tunedFor, m.bestFor, (m.strengths || []).join(" "), m.behavior, m.agentic]
      .join(" ").toLowerCase();

    if (flags.isDebug && m.archetype === "reasoning") {
      score += 4;
      reasons.push("reasoning models are strongest at root-cause analysis and debugging");
    }
    if (flags.isCode && !flags.isDebug && !flags.isLarge) {
      if (m.archetype === "code") { score += 4; reasons.push("code specialist tuned for implementation tasks"); }
      else if (m.archetype === "standard") { score += 3; reasons.push("strong instruction following suits a well-scoped code task"); }
      else if (m.archetype === "reasoning") { score += 2; reasons.push("reasoning helps, but may be slow and costly for routine code"); }
    }
    if (flags.isCode && flags.isLarge) {
      if (/multi-file|agentic|long-horizon|repo/.test(blob)) { score += 4; reasons.push("built for multi-file / agentic work on larger scopes"); }
      if (m.archetype === "ide" && !/retrieval|repo-aware/.test(blob)) { score -= 2; reasons.push("IDE completers are scoped too narrowly for a big refactor"); }
      if (m.archetype === "reasoning") { score += 2; reasons.push("planning depth pays off on architectural tasks"); }
    }
    if ((flags.isReport || flags.isFactual) && !flags.isCode) {
      if (m.archetype === "reasoning") { score += 2; reasons.push("deeper analysis for factual/analytical questions"); }
      if (/citations|ground|rag|retrieval/.test(blob)) { score += 3; reasons.push("RAG-grounded with citation support"); }
      if (/realtime|social|news|current events/.test(blob)) { score += 2; reasons.push("access to realtime data for current topics"); }
    }
    if (flags.isCode && /fill-in-the-middle|autocomplete|fim/.test(blob)) {
      if (flags.short) { score += 3; reasons.push("built for short, local code edits"); }
      else { score -= 2; reasons.push("completion-focused; too narrow for a full task"); }
    }
    if (!flags.isCode && m.archetype === "ide") {
      score -= 2;
      reasons.push("IDE tools are scoped to editor tasks, not general questions");
    }
    if (!reasons.length) {
      reasons.push(`general fit as a ${ARCHETYPE_LABEL[m.archetype] || m.archetype}`);
      score += 1;
    }
    return { model: m, score, reasons };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored;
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

/* ---------------- results rendering ---------------- */

function optimize() {
  const prompt = $("prompt-input").value.trim();
  if (!prompt) { $("prompt-input").focus(); return; }
  if (!SELECTED.length) addToSelectedFromInput();
  if (!SELECTED.length) { $("model-input").focus(); return; }

  const outputMode = $("output-mode").value;
  const language = $("language").value;
  const flags = analyzePrompt(prompt);
  const resultsList = $("results-list");
  resultsList.innerHTML = "";

  const usable = SELECTED.map((s) =>
    s.entry || { name: s.name, archetype: "standard", vendor: "unknown" }
  );

  if (usable.length > 1) {
    const ranked = recommendModels(usable, flags);
    const rec = $("recommendation");
    const best = ranked[0];
    rec.innerHTML =
      `<h3>🏆 Recommendation for this task</h3>` +
      `<p class="best-pick"><strong>${escapeHtml(best.model.name)}</strong> — ${escapeHtml(best.reasons.join("; "))}.</p>` +
      `<ol class="ranking">` +
      ranked.map((r) =>
        `<li><strong>${escapeHtml(r.model.name)}</strong> <span class="score">(${r.score > 0 ? "+" : ""}${r.score})</span> — ${escapeHtml(r.reasons.join("; "))}</li>`
      ).join("") +
      `</ol>`;
    rec.classList.remove("hidden");
  } else {
    $("recommendation").classList.add("hidden");
  }

  for (const m of usable) {
    const archetype = m.archetype || "standard";
    const { text, tricks } = optimizeLocally(prompt, archetype, outputMode, language);

    const card = document.createElement("div");
    card.className = "model-result";

    const head = document.createElement("h3");
    head.textContent = `${m.name} — ${ARCHETYPE_LABEL[archetype] || archetype}`;
    card.appendChild(head);

    const view = document.createElement("div");
    view.className = "prompt-view";
    view.innerHTML = renderHighlighted(prompt, text);
    card.appendChild(view);

    const plain = document.createElement("pre");
    plain.className = "hidden";
    plain.textContent = text;
    card.appendChild(plain);

    const row = document.createElement("div");
    row.className = "row";
    const copyBtn = document.createElement("button");
    copyBtn.textContent = "Copy";
    copyBtn.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(text); copyMsg.textContent = "Copied ✓"; }
      catch { copyMsg.textContent = "Copy failed — use the plain text view."; }
      setTimeout(() => (copyMsg.textContent = ""), 2000);
    });
    const dlBtn = document.createElement("button");
    dlBtn.textContent = "Download .md report";
    dlBtn.addEventListener("click", () => downloadMarkdown(m, { text, tricks, original: prompt }));
    const plainLabel = document.createElement("label");
    plainLabel.className = "opt inline";
    plainLabel.innerHTML = `<input type="checkbox" /> Plain text`;
    const checkbox = plainLabel.querySelector("input");
    checkbox.addEventListener("change", () => {
      view.classList.toggle("hidden", checkbox.checked);
      plain.classList.toggle("hidden", !checkbox.checked);
    });
    const copyMsg = document.createElement("span");
    copyMsg.className = "subtle";
    row.append(copyBtn, dlBtn, plainLabel, copyMsg);
    card.appendChild(row);

    const tl = document.createElement("div");
    tl.className = "tricks-list";
    tl.innerHTML = `<h4>Applied hardening tricks</h4>`;
    const ul = document.createElement("ul");
    for (const t of tricks) {
      const li = document.createElement("li");
      li.innerHTML = `<strong>${t.title}</strong> — ${t.why}`;
      ul.appendChild(li);
    }
    tl.appendChild(ul);
    card.appendChild(tl);

    const why = document.createElement("div");
    why.className = "why";
    why.innerHTML = WHY[archetype] || WHY.standard;
    card.appendChild(why);

    resultsList.appendChild(card);
  }

  $("result").classList.remove("hidden");
  $("result").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/* ---------------- markdown export ---------------- */

function buildMarkdown(entry, result) {
  const m = entry || {};
  const date = new Date().toISOString().slice(0, 16).replace("T", " ");
  const lines = [
    "# Prompt Tuning Report",
    "",
    `**Model:** ${m.name}${m.vendor ? ` (${m.vendor})` : ""} — ${ARCHETYPE_LABEL[m.archetype] || m.archetype || ""}`,
    `**From:** ${m.origin || m.vendor || "unknown"}`,
    `**Tuned for:** ${m.tunedFor || "—"}`,
    `**Context window:** ${m.context || "unknown"}`,
    `**Generated:** ${date} by Prompt Tuner`,
    "",
    "## Original prompt",
    "",
    "```",
    result.original,
    "```",
    "",
    "## Tuned prompt",
    "",
    "```",
    result.text,
    "```",
    "",
    "## Applied hardening tricks",
    "",
  ];
  for (const t of result.tricks) lines.push(`- **${t.title}** — ${t.why}`);
  lines.push("", "## Model notes", "");
  if (m.strengths) lines.push(`- **Strengths:** ${m.strengths.join("; ")}`);
  if (m.weaknesses) lines.push(`- **Watch out for:** ${m.weaknesses.join("; ")}`);
  if (m.bestFor) lines.push(`- **Best for:** ${m.bestFor}`);
  if (m.pricing) lines.push(`- **Pricing (approx.):** ${m.pricing}`);
  if (m.alternatives) lines.push(`- **Try instead:** ${m.alternatives}`);
  return lines.join("\n") + "\n";
}

function downloadMarkdown(entry, result) {
  const blob = new Blob([buildMarkdown(entry, result)], { type: "text/markdown" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const slug = (entry.name || "prompt").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  a.download = `prompt-tuning-${slug}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

/* ---------------- wiring ---------------- */

function wire() {
  $("lookup-btn").addEventListener("click", lookup);
  $("add-btn").addEventListener("click", addToSelectedFromInput);
  $("model-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { lookup(); addToSelectedFromInput(); }
  });
  $("compare-btn").addEventListener("click", compare);
  $("clear-btn").addEventListener("click", () => { SELECTED = []; renderSelected(); $("compare").classList.add("hidden"); });
  $("optimize-btn").addEventListener("click", optimize);
}

loadData().then(wire);
