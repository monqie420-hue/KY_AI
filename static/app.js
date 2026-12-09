/* Prompt Tuner frontend: model analysis, multi-model selection, comparison,
   task-based recommendation, trick-based hardening, diff highlighting,
   response grading, cost estimation, local prompt library, Markdown export. */

let MODELS = {};
let DATA_META = {};
let TRICKS = [];
let SELECTED = []; // [{name, entry|null}]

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
const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function showFatal(message) {
  const banner = $("error-banner");
  if (!banner) { console.error(message); return; }
  banner.textContent = "⚠️ " + message;
  banner.classList.remove("hidden");
}
window.addEventListener("error", (e) => showFatal("Script error: " + e.message));
window.addEventListener("unhandledrejection", (e) => showFatal("Async error: " + e.reason));

function setStatus(msg) {
  const el = $("form-status");
  if (el) el.textContent = msg;
  setTimeout(() => { if (el && el.textContent === msg) el.textContent = ""; }, 4000);
}

/* ---------------- data loading ---------------- */

function modelEntries() {
  return Object.values(MODELS).filter((m) => m && m.name);
}

const DEFAULT_CHIP_KEYS = [
  "gpt-5", "gpt-4o", "claude-sonnet-4", "claude-opus-4",
  "o1", "gemini-2.5-pro", "deepseek-r1", "cursor",
];

function renderModelChips(query) {
  const chips = $("chips");
  if (!chips) return;
  chips.innerHTML = "";
  const q = (query || "").trim().toLowerCase();
  let entries = q
    ? modelEntries().filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          (m.vendor || "").toLowerCase().includes(q)
      )
    : DEFAULT_CHIP_KEYS.map((k) => MODELS[k]).filter(Boolean);
  entries = entries.slice(0, 10);
  const label = $("chips-label");
  if (label) {
    label.textContent = q
      ? entries.length
        ? `Matches for “${query.trim()}” — click to add:`
        : "No matches in the knowledge base — press Analyze to search the web."
      : "Popular models — click to add:";
  }
  for (const m of entries) {
    const chip = document.createElement("button");
    chip.className = "chip";
    chip.dataset.key = m.name;
    chip.textContent = m.name;
    chip.title = "Click to add/remove from the selected set";
    chip.addEventListener("click", () => toggleSelected(m.name, m));
    chips.appendChild(chip);
  }
  document.querySelectorAll("#chips .chip").forEach((c) => {
    c.classList.toggle("active", isSelected(c.dataset.key));
  });
}

async function loadData() {
  try {
    let m, t;
    try {
      const d = await fetch("/api/data").then((r) => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      });
      m = d.models;
      t = d.tricks;
    } catch {
      const [m2, t2] = await Promise.all([
        fetch("/static/models.json").then((r) => r.json()),
        fetch("/static/tricks.json").then((r) => r.json()),
      ]);
      m = m2;
      t = t2;
    }
    DATA_META = m._meta || {};
    MODELS = m;
    TRICKS = t.tricks;

    const list = $("model-list");
    for (const m of modelEntries()) {
      const opt = document.createElement("option");
      opt.value = m.name;
      list.appendChild(opt);
    }
    renderModelChips("");
    showDataAge();
  } catch (err) {
    showFatal("Could not load model data. Is the server running (python app.py) and did you git pull the latest code? Details: " + err.message);
  }
}

function findModel(query) {
  const q = query.trim().toLowerCase();
  if (MODELS[q] && MODELS[q].name) return MODELS[q];
  for (const m of modelEntries()) {
    if (m.name.toLowerCase() === q) return m;
  }
  for (const m of modelEntries()) {
    if (m.name.toLowerCase().includes(q) || q.includes(m.name.toLowerCase().split(" (")[0])) {
      return m;
    }
  }
  return null;
}

function showDataAge() {
  if (!DATA_META.lastUpdated) return;
  const days = Math.floor((Date.now() - new Date(DATA_META.lastUpdated)) / 86400000);
  const el = $("data-age");
  if (!el) return;
  el.textContent =
    days > 60
      ? `⚠️ Model data is ${days} days old (last updated ${DATA_META.lastUpdated}) — pricing and specs may be stale. Run update_data.py to refresh.`
      : `Model data last updated ${DATA_META.lastUpdated} (${days} day${days === 1 ? "" : "s"} ago).`;
  el.classList.toggle("stale", days > 60);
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
  if (!q) { $("model-input").focus(); return null; }
  const entry = findModel(q);
  const name = entry ? entry.name : q;
  if (!isSelected(name)) SELECTED.push({ name, entry });
  renderSelected();
  return entry;
}

function renderSelected() {
  $("selected-wrap").classList.toggle("hidden", SELECTED.length === 0);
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
  const known = value && String(value).trim().toLowerCase() !== "unknown";
  el.textContent = known ? value : "—";
  el.closest(".info-cell").classList.toggle("hidden", !known);
}

function plainEnglish(m) {
  const type = (ARCHETYPE_LABEL[m.archetype] || "AI model")
    .toLowerCase()
    .replace(/\bide\b/g, "IDE")
    .replace(/\bai\b/g, "AI");
  const parts = [];

  if (!m.vendor || m.vendor.toLowerCase() === "unknown") {
    parts.push(`“${m.name}” is not in KY_AI's built-in knowledge base.`);
    if (m.hf) {
      const stats = [];
      if (m.hf.downloads) stats.push(`${m.hf.downloads.toLocaleString()} downloads`);
      if (m.hf.likes) stats.push(`${m.hf.likes} likes`);
      if (m.hf.createdAt) stats.push(`added ${m.hf.createdAt}`);
      parts.push(`Best match on Hugging Face: ${m.hf.id}${stats.length ? ` (${stats.join(", ")})` : ""}.`);
      if (m.hf.tags && m.hf.tags.length) {
        parts.push(`Listed abilities: ${m.hf.tags.slice(0, 6).join(", ")}.`);
      }
    } else {
      parts.push(
        "No confident match on Hugging Face either — it may be very new, private, or not a real model name. Check the live web results below before trusting anything."
      );
    }
    parts.push(
      `KY_AI still tunes your prompt below, treating it as a ${type.toLowerCase()} based on its name${m.hf && m.hf.tags && m.hf.tags.length ? " and Hugging Face tags" : ""}.`
    );
    return parts.join(" ");
  }

  parts.push(
    `${m.name} is ${m.vendor}'s ${type}, released ${m.released || "at an unknown date"}.`
  );
  if (m.tunedFor) parts.push(`It was built/tuned for: ${m.tunedFor.toLowerCase().replace(/\.$/, "")}.`);
  if (m.bestFor) parts.push(`In practice, pick it when you need ${m.bestFor.toLowerCase().replace(/\.$/, "")}.`);
  if (m.weaknesses && m.weaknesses.length) {
    parts.push(`Main thing to watch: ${m.weaknesses[0].toLowerCase().replace(/\.$/, "")}.`);
  }
  if (m.pricingIn) {
    parts.push(`Costs about $${m.pricingIn}/$${m.pricingOut} per million tokens in/out.`);
  } else if (m.pricingUnit) {
    parts.push(`Priced as a ${m.pricingUnit.replace("-based", "")}.`);
  }
  return parts.join(" ");
}

function showBehavior(entry, source) {
  stopSearchLadder();
  $("behavior").classList.remove("hidden");
  $("model-name").textContent = entry.name;
  const vendorKnown = entry.vendor && entry.vendor.toLowerCase() !== "unknown";
  $("model-vendor").textContent = vendorKnown ? entry.vendor : null;
  $("model-vendor").classList.toggle("hidden", !vendorKnown);
  $("model-archetype").textContent = ARCHETYPE_LABEL[entry.archetype] || entry.archetype;
  $("model-released").textContent = entry.released ? `Released ${entry.released}` : null;
  $("model-released").classList.toggle("hidden", !entry.released);
  $("model-context").textContent = entry.context ? `Context: ${entry.context}` : null;
  $("model-context").classList.toggle("hidden", !entry.context);
  $("model-source").textContent =
    source === "web-search" ? "via live web search" : "knowledge base";
  $("model-plain").textContent = plainEnglish(entry);
  $("model-behavior").textContent = entry.behavior;

  const hfBox = $("hf-box");
  if (entry.hf) {
    const stats = [];
    if (entry.hf.downloads) stats.push(`${entry.hf.downloads.toLocaleString()} downloads`);
    if (entry.hf.likes) stats.push(`${entry.hf.likes} likes`);
    if (entry.hf.createdAt) stats.push(`added ${entry.hf.createdAt}`);
    hfBox.innerHTML =
      `🤗 Found on Hugging Face: <a href="${escapeHtml(entry.hf.url)}" target="_blank" rel="noopener">${escapeHtml(entry.hf.id)}</a>` +
      (stats.length ? ` · ${stats.join(" · ")}` : "");
    hfBox.classList.remove("hidden");
  } else {
    hfBox.classList.add("hidden");
    hfBox.innerHTML = "";
  }

  const origin = entry.origin || (entry.vendor && entry.vendor.toLowerCase() !== "unknown" ? entry.vendor : null);
  fillText("m-origin", origin);
  fillText("m-tunedfor", entry.tunedFor);
  fillList("m-strengths", entry.strengths);
  fillList("m-weaknesses", entry.weaknesses);
  fillText("m-bestfor", entry.bestFor);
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

const RECENT_KEY = "pt-recent-models-v1";

function loadRecent() {
  try {
    const r = JSON.parse(localStorage.getItem(RECENT_KEY));
    return Array.isArray(r) ? r : [];
  } catch {
    return [];
  }
}

function recordRecent(name) {
  if (!name) return;
  try {
    const r = [name, ...loadRecent().filter((n) => n !== name)].slice(0, 3);
    localStorage.setItem(RECENT_KEY, JSON.stringify(r));
  } catch {}
  renderRecent();
}

function renderRecent() {
  const wrap = $("recent-wrap");
  const box = $("recent-chips");
  if (!wrap || !box) return;
  const recent = loadRecent();
  wrap.classList.toggle("hidden", !recent.length);
  box.innerHTML = "";
  for (const name of recent) {
    const chip = document.createElement("button");
    chip.className = "chip";
    chip.textContent = name;
    chip.title = "Analyze + add to set";
    chip.addEventListener("click", () => {
      $("model-input").value = name;
      lookup();
      addToSelectedFromInput();
    });
    box.appendChild(chip);
  }
}

let LADDER_TIMERS = [];

function stopSearchLadder() {
  LADDER_TIMERS.forEach((t) => {
    try { clearTimeout(t); } catch {}
  });
  LADDER_TIMERS = [];
  const el = $("search-status");
  if (el) {
    el.classList.add("hidden");
    el.textContent = "";
  }
}

function searchLadder() {
  stopSearchLadder();
  const el = $("search-status");
  if (!el) return;
  const steps = [
    ["Checking knowledge base…", 0],
    ["Asking Hugging Face…", 900],
    ["Searching the web…", 2600],
  ];
  for (const [text, delay] of steps) {
    LADDER_TIMERS.push(
      setTimeout(() => {
        el.textContent = text;
        el.classList.remove("hidden");
      }, delay)
    );
  }
}

async function lookup() {
  const query = $("model-input").value.trim();
  if (!query) return;
  const local = findModel(query);
  if (local) {
    showBehavior(local, "knowledge-base");
    recordRecent(local.name);
    return;
  }
  $("behavior").classList.remove("hidden");
  $("model-name").textContent = query + " …";
  searchLadder();
  try {
    const res = await fetch(`/api/model/${encodeURIComponent(query)}`);
    const data = await res.json();
    showBehavior(data.model, data.source);
    recordRecent(data.model.name || query);
  } catch {
    stopSearchLadder();
    $("model-behavior").textContent =
      "Could not reach the search backend. Is the Flask server running?";
  }
}

/* ---------------- comparison ---------------- */

const COMPARE_ROWS = [
  ["From", (m) => m.origin || m.vendor, null],
  ["Tuned for", (m) => m.tunedFor, null],
  ["Type", (m) => ARCHETYPE_LABEL[m.archetype] || m.archetype, null],
  ["Context", (m) => m.context, (a, b) => parseContext(a.context) - parseContext(b.context), "high"],
  ["Strengths", (m) => (m.strengths || []).join("; "), null],
  ["Weaknesses", (m) => (m.weaknesses || []).join("; "), null],
  ["Best for", (m) => m.bestFor, null],
  ["Pricing (approx.)", (m) => m.pricing, (a, b) => priceValue(a) - priceValue(b), "low"],  ["Speed", (m) => m.speed, null],
  ["Access", (m) => m.access, null],
  ["Agentic", (m) => m.agentic, null],
  ["Multimodal", (m) => m.multimodal, null],
  ["Try instead", (m) => m.alternatives, null],
];

function parseContext(s) {
  if (!s) return NaN;
  const m = String(s).match(/([\d.]+)\s*([kKmMbB]+)/);
  if (!m) return NaN;
  const n = parseFloat(m[1]);
  if (isNaN(n)) return NaN;
  const unit = m[2].toLowerCase();
  if (unit.startsWith("m")) return n * 1e6;
  if (unit.startsWith("k")) return n * 1e3;
  return n;
}

function priceValue(m) {
  if (typeof m.pricingIn === "number" && typeof m.pricingOut === "number") {
    return m.pricingIn + m.pricingOut;
  }
  return NaN;
}

function compare() {
  const entries = SELECTED.map((s) => s.entry).filter(Boolean);
  if (entries.length < 2) return;
  const table = $("compare-table");
  table.innerHTML = "";

  const thead = document.createElement("tr");
  const th0 = document.createElement("th");
  thead.appendChild(th0);
  for (const m of entries) {
    const th = document.createElement("th");
    th.textContent = m.name;
    thead.appendChild(th);
  }
  table.appendChild(thead);

  for (const [label, get, cmp, dir] of COMPARE_ROWS) {
    const tr = document.createElement("tr");
    const td0 = document.createElement("td");
    td0.className = "row-label";
    td0.textContent = label;
    tr.appendChild(td0);

    let bestIdx = -1;
    if (cmp && entries.length > 1) {
      const scored = entries
        .map((m, i) => [i, m])
        .filter(([, m]) => !isNaN(cmp(m, m)));
      if (scored.length > 1) {
        scored.sort((x, y) =>
          dir === "low"
            ? cmp(x[1], y[1]) - cmp(y[1], x[1])
            : cmp(y[1], x[1]) - cmp(x[1], y[1])
        );
        const [topI, topM] = scored[0];
        const [, runnerM] = scored[1];
        if (cmp(topM, runnerM) !== cmp(runnerM, topM)) {
          bestIdx = topI;
        }
      }
    }

    entries.forEach((m, i) => {
      const td = document.createElement("td");
      td.textContent = get(m) || "—";
      if (i === bestIdx) td.classList.add("best");
      tr.appendChild(td);
    });
    table.appendChild(tr);
  }
  $("compare").classList.remove("hidden");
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

/* ---------------- cost estimation ---------------- */

function estimateTokens(s) {
  return Math.max(1, Math.ceil((s || "").length / 4));
}

function estimateCost(entry, original, tuned) {
  if (!entry || !entry.pricingIn) return null;
  const inTok = estimateTokens(tuned);
  const outTok = estimateTokens(tuned);
  const inCost = (inTok / 1e6) * entry.pricingIn;
  const outCost = (outTok / 1e6) * entry.pricingOut;
  return {
    inTok, outTok, inCost, outCost,
    perRun: inCost + outCost,
    per1k: (inCost + outCost) * 1000,
    baseline: estimateTokens(original) / 1e6 * (entry.pricingIn + entry.pricingOut),
  };
}

function countUp(el, target, format, duration = 500) {
  if (
    typeof requestAnimationFrame === "undefined" ||
    typeof performance === "undefined"
  ) {
    el.textContent = format(target);
    return;
  }
  const start = performance.now();
  const step = (t) => {
    const p = Math.min(1, (t - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = format(Math.round(target * eased));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function runExample() {
  $("prompt-input").value = "fix my login function, it doesn't work";
  const demo = findModel("o1") || modelEntries()[0];
  if (demo && !isSelected(demo.name)) {
    SELECTED.push({ name: demo.name, entry: demo });
  }
  renderSelected();
  optimize();
}

function costLineHtml(entry, original, tuned) {
  const est = estimateCost(entry, original, tuned);
  if (!est) return `<span class="cost subtle">Subscription-based pricing — no per-token estimate.</span>`;
  const fmt = (v) => (v < 0.01 ? "$" + v.toFixed(5) : "$" + v.toFixed(4));
  const delta = est.perRun - est.baseline;
  const deltaTxt = delta >= 0 ? `+${fmt(delta)}` : `−${fmt(Math.abs(delta))}`;
  return `<span class="cost">Est. cost: <strong>${fmt(est.perRun)}/run</strong> (${fmt(est.per1k)} per 1k runs) · ~${est.inTok} in / ~${est.outTok} tokens · hardening adds ${deltaTxt}/run · speed: ${escapeHtml(entry.speed || "unknown")}</span>`;
}

/* ---------------- response grading ---------------- */

const GRADE_PATTERNS = {
  placeholder: /(\/\/\s*rest|\/\*\s*rest|\.\.\.\s*unchanged|<!--\s*rest|\bTODO\b|\bimplement later\b|<placeholder>|\[insert .*?\])/i,
  diff: /(^|\n)\s*(\+{1,3}|\-{1,3})\s|\b```diff\b|(^|\n)@@/m,
  tests: /\b(test|spec)\b|\bassert\b|\bexpect\(|toEqual|assertEqual|\bshould (return|output|be)\b/i,
  cite: /(https?:\/\/|\[\d+\]|\bsource[s]?:|\barxiv\b|\bper \b|\baccording to\b|\bi don't know\b|\bunknown\b)/i,
  assumptions: /\bassumption/i,
  edgeCases: /\bedge[- ]case/i,
  contract: /\b(input|output|parameter|returns?|signature|contract)\b/i,
  confidence: /\b(confiden|uncertain|less than 90|not fully sure)\b/i,
  brevityProse: null,
};

function gradeResponse(response, tricks) {
  const checks = [];
  for (const t of tricks) {
    switch (t.id) {
      case "no-placeholder": {
        const found = GRADE_PATTERNS.placeholder.test(response);
        checks.push({ id: t.id, title: t.title, pass: !found, detail: found ? "placeholder patterns found in output" : "no placeholder patterns" });
        break;
      }
      case "diff-only": {
        const looksDiff = GRADE_PATTERNS.diff.test(response);
        const huge = response.split(/\n/).length > 60 && !looksDiff;
        checks.push({ id: t.id, title: t.title, pass: looksDiff, detail: looksDiff ? "diff-style output detected" : huge ? "no diff markers and long output — looks like a full reprint" : "no diff markers found" });
        break;
      }
      case "tests": {
        const has = GRADE_PATTERNS.tests.test(response);
        checks.push({ id: t.id, title: t.title, pass: has, detail: has ? "test cases present" : "no test cases detected" });
        break;
      }
      case "cite": {
        const has = GRADE_PATTERNS.cite.test(response);
        checks.push({ id: t.id, title: t.title, pass: has, detail: has ? "citations or explicit 'unknown' present" : "no citations and no explicit 'unknown'" });
        break;
      }
      case "json-report": {
        const block = response.match(/```json\n([\s\S]*?)```/) || response.match(/(\{[\s\S]*\})/);
        let pass = false, detail = "no JSON found";
        if (block) {
          try {
            const j = JSON.parse(block[1] || block[0]);
            pass = !!(j.findings || j.summary);
            detail = pass ? "valid JSON with expected fields" : "JSON present but missing 'findings'/'summary'";
          } catch {
            detail = "JSON block present but invalid";
          }
        }
        checks.push({ id: t.id, title: t.title, pass, detail });
        break;
      }
      case "assumptions": {
        const has = GRADE_PATTERNS.assumptions.test(response);
        checks.push({ id: t.id, title: t.title, pass: has, detail: has ? "assumptions listed" : "no assumptions section" });
        break;
      }
      case "edge-cases": {
        const has = GRADE_PATTERNS.edgeCases.test(response);
        checks.push({ id: t.id, title: t.title, pass: has, detail: has ? "edge cases discussed" : "no edge-case discussion" });
        break;
      }
      case "contract": {
        const has = GRADE_PATTERNS.contract.test(response);
        checks.push({ id: t.id, title: t.title, pass: has, detail: has ? "input/output contract stated" : "no explicit contract" });
        break;
      }
      case "uncertainty": {
        const has = GRADE_PATTERNS.confidence.test(response);
        checks.push({ id: t.id, title: t.title, pass: has, detail: has ? "confidence flags present" : "no confidence flags" });
        break;
      }
      case "brevity": {
        const sentences = (response.match(/[.!?]+(\s|$)/g) || []).length;
        const proseOnly = !/\b```\b/.test(response);
        if (proseOnly && sentences > 5) {
          checks.push({ id: t.id, title: t.title, pass: false, detail: `${sentences} sentences of prose (cap was 5, code blocks excluded)` });
        } else {
          checks.push({ id: t.id, title: t.title, pass: true, detail: proseOnly ? `${sentences} sentences` : "contains code artifact" });
        }
        break;
      }
      case "dod": {
        const has = /(interpret|criteria|definition of done|success means)/i.test(response);
        checks.push({ id: t.id, title: t.title, pass: has, detail: has ? "interpretation/criteria stated" : "no interpretation of success criteria" });
        break;
      }
      default:
        checks.push({ id: t.id, title: t.title, pass: null, detail: "process rule — not checkable from output alone" });
    }
  }
  const checkable = checks.filter((c) => c.pass !== null);
  const passed = checkable.filter((c) => c.pass).length;
  return { checks, passed, total: checkable.length };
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

/* ---------------- prompt library (localStorage) ---------------- */

const LIB_KEY = "prompt-tuner-library-v1";

function loadLib() {
  try { return JSON.parse(localStorage.getItem(LIB_KEY)) || []; } catch { return []; }
}

function saveLib(list) {
  localStorage.setItem(LIB_KEY, JSON.stringify(list));
  renderLibrary();
}

function saveToLibrary(item) {
  const list = loadLib();
  list.unshift({ id: Date.now() + "-" + Math.random().toString(36).slice(2, 7), date: new Date().toISOString(), outcome: null, ...item });
  saveLib(list);
}

function renderLibrary() {
  const wrap = $("lib-list");
  if (!wrap) return;
  const q = ($("lib-search").value || "").toLowerCase();
  const all = loadLib();
  const items = all.filter((it) =>
    !q || (it.model + " " + it.original + " " + it.tuned).toLowerCase().includes(q)
  );
  wrap.innerHTML = "";
  $("lib-empty").classList.toggle("hidden", all.length > 0);
  const statsEl = $("lib-stats");
  if (statsEl) {
    const graded = all.filter((it) => it.grade && it.grade.total);
    const pct = graded.length
      ? Math.round(
          (graded.reduce((a, it) => a + it.grade.passed / it.grade.total, 0) /
            graded.length) *
            100
        )
      : null;
    const label =
      all.length > 0
        ? `${all.length} prompt${all.length === 1 ? "" : "s"} hardened` +
          (pct !== null ? ` · ${pct}% of rules followed on average` : "")
        : "";
    statsEl.textContent = label;
    statsEl.classList.toggle("hidden", !label);
    if (pct !== null) {
      statsEl.classList.toggle("good", pct >= 80);
      statsEl.classList.toggle("warn", pct < 80);
    }
  }
  if (!items.length) return;

  for (const it of items) {
    const card = document.createElement("div");
    card.className = "lib-item";
    const scoreTxt = it.grade ? ` · grade ${it.grade.passed}/${it.grade.total}` : "";
    const outcomeTxt = it.outcome === "good" ? " 👍" : it.outcome === "bad" ? " 👎" : "";
    card.innerHTML =
      `<div class="lib-head"><strong>${escapeHtml(it.model)}</strong> · ${escapeHtml(it.date.slice(0, 10))}${scoreTxt}${outcomeTxt}</div>` +
      `<div class="lib-snippet">${escapeHtml(it.tuned.slice(0, 180))}${it.tuned.length > 180 ? "…" : ""}</div>`;
    const row = document.createElement("div");
    row.className = "row";
    const mk = (label, fn) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.addEventListener("click", fn);
      return b;
    };
    row.appendChild(mk("Load", () => loadFromLibrary(it)));
    row.appendChild(mk("👍", () => setOutcome(it.id, "good")));
    row.appendChild(mk("👎", () => setOutcome(it.id, "bad")));
    row.appendChild(mk("Delete", () => deleteFromLibrary(it.id)));
    card.appendChild(row);
    wrap.appendChild(card);
  }
}

function setOutcome(id, outcome) {
  const list = loadLib().map((it) => (it.id === id ? { ...it, outcome } : it));
  saveLib(list);
}

function deleteFromLibrary(id) {
  saveLib(loadLib().filter((it) => it.id !== id));
}

function loadFromLibrary(it) {
  $("prompt-input").value = it.original;
  $("model-input").value = it.model;
  if (!isSelected(it.model)) toggleSelected(it.model, findModel(it.model));
  $("result").scrollIntoView({ behavior: "smooth" });
}

function exportLibrary() {
  const blob = new Blob([JSON.stringify(loadLib(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "prompt-tuner-library.json";
  a.click();
  URL.revokeObjectURL(a.href);
}

function importLibrary(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);
      if (!Array.isArray(imported)) throw new Error("not a list");
      const existing = loadLib();
      const ids = new Set(existing.map((x) => x.id));
      saveLib([...imported.filter((x) => x && x.id && !ids.has(x.id)), ...existing]);
    } catch {
      alert("Import failed: not a valid Prompt Tuner library file.");
    }
  };
  reader.readAsText(file);
}

/* ---------------- results rendering ---------------- */

function optimize() {
  const prompt = $("prompt-input").value.trim();
  if (!prompt) {
    setStatus("Paste a prompt in the middle column first");
    $("prompt-input").focus();
    return;
  }
  if (!SELECTED.length) addToSelectedFromInput();
  if (!SELECTED.length) {
    setStatus("Pick a model on the left first (or click a model chip)");
    $("model-input").focus();
    return;
  }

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
    if (view.querySelectorAll) {
      let mi = 0;
      for (const m of view.querySelectorAll("mark")) {
        m.style.animationDelay = `${Math.min(mi * 30, 600)}ms`;
        mi++;
      }
    }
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

    const cost = document.createElement("div");
    cost.className = "cost-row";
    cost.innerHTML = costLineHtml(m, prompt, text);
    card.appendChild(cost);

    const grade = document.createElement("details");
    grade.className = "grade-box";
    grade.innerHTML = `<summary>Grade the model's response against these rules</summary>`;
    const gWrap = document.createElement("div");
    const gText = document.createElement("textarea");
    gText.rows = 3;
    gText.placeholder = "Paste the response the model gave to this tuned prompt…";
    const gBtn = document.createElement("button");
    gBtn.textContent = "Grade response";
    const gOut = document.createElement("div");
    gBtn.addEventListener("click", () => {
      const resp = gText.value.trim();
      if (!resp) { gText.focus(); return; }
      const result = gradeResponse(resp, tricks);
      const scorePct = result.total ? result.passed / result.total : 0;
      gOut.innerHTML =
        `<p class="grade-score"><strong class="${scorePct >= 0.8 ? "good" : "warn"}"></strong></p>` +
        `<ul class="grade-list">` +
        result.checks.map((c) =>
          `<li class="${c.pass === true ? "pass" : c.pass === false ? "fail" : "na"}">${c.pass === true ? "✅" : c.pass === false ? "❌" : "➖"} <strong>${escapeHtml(c.title)}</strong> — ${escapeHtml(c.detail)}</li>`
        ).join("") +
        `</ul>`;
      const scoreEl = gOut.querySelector(".grade-score strong");
      if (scoreEl) {
        countUp(scoreEl, result.passed, (n) => `${n}/${result.total} rules followed`);
      }
      const saveBtn = document.createElement("button");
      saveBtn.textContent = "💾 Save prompt + grade to library";
      saveBtn.addEventListener("click", () => {
        saveToLibrary({
          model: m.name, archetype, original: prompt, tuned: text,
          tricks: tricks.map((t) => t.title),
          grade: { passed: result.passed, total: result.total },
        });
        saveBtn.textContent = "Saved ✓";
        setTimeout(() => (saveBtn.textContent = "💾 Save prompt + grade to library"), 1500);
      });
      gOut.appendChild(saveBtn);
    });
    gWrap.append(gText, gBtn, gOut);
    grade.appendChild(gWrap);
    card.appendChild(grade);

    const tl = document.createElement("details");
    tl.className = "tricks-list";
    tl.innerHTML = `<summary>Applied hardening tricks (${tricks.length})</summary>`;
    const ul = document.createElement("ul");
    for (const t of tricks) {
      const li = document.createElement("li");
      li.innerHTML = `<strong>${t.title}</strong> — ${t.why}`;
      ul.appendChild(li);
    }
    tl.appendChild(ul);
    const why = document.createElement("div");
    why.className = "why";
    why.innerHTML = WHY[archetype] || WHY.standard;
    tl.appendChild(why);
    card.appendChild(tl);

    resultsList.appendChild(card);
  }

  $("result").classList.remove("hidden");
  const empty = $("result-empty");
  if (empty) empty.classList.add("hidden");
  const viewRow = $("view-row");
  if (viewRow) {
    resultsList.classList.remove("ab");
    $("ab-toggle").textContent = "⇔ Side-by-side";
    viewRow.classList.toggle("hidden", usable.length < 2);
  }
  renderLibrary();
  $("result").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/* ---------------- markdown export ---------------- */

function buildMarkdown(entry, result) {
  const m = entry || {};
  const date = new Date().toISOString().slice(0, 16).replace("T", " ");
  const est = estimateCost(m, result.original, result.text);
  const lines = [
    "# Prompt Tuning Report",
    "",
    `**Model:** ${m.name}${m.vendor ? ` (${m.vendor})` : ""} — ${ARCHETYPE_LABEL[m.archetype] || m.archetype || ""}`,
    `**From:** ${m.origin || m.vendor || "unknown"}`,
    `**Tuned for:** ${m.tunedFor || "—"}`,
    `**Context window:** ${m.context || "unknown"}`,
    `**Generated:** ${date} by Prompt Tuner`,
  ];
  if (est) {
    const fmt = (v) => (v < 0.01 ? "$" + v.toFixed(5) : "$" + v.toFixed(4));
    lines.push(`**Est. cost:** ~${est.inTok} in / ~${est.outTok} tokens ≈ ${fmt(est.perRun)}/run (${fmt(est.per1k)} per 1,000 runs)`);
  }
  lines.push(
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
  );
  for (const t of result.tricks) lines.push(`- **${t.title}** — ${t.why}`);
  if (result.grade) lines.push(`- **Graded response:** ${result.grade.passed}/${result.grade.total} rules followed`);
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
  $("model-input").addEventListener("input", () => {
    renderModelChips($("model-input").value);
  });
  $("compare-btn").addEventListener("click", compare);
  $("compare-close").addEventListener("click", () => $("compare").classList.add("hidden"));
  $("compare").addEventListener("click", (e) => {
    if (e.target === $("compare")) $("compare").classList.add("hidden");
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") $("compare").classList.add("hidden");
  });
  $("clear-btn").addEventListener("click", () => { SELECTED = []; renderSelected(); $("compare").classList.add("hidden"); });
  $("optimize-btn").addEventListener("click", optimize);
  $("ab-toggle").addEventListener("click", () => {
    const on = $("results-list").classList.toggle("ab");
    $("ab-toggle").textContent = on ? "▤ Stacked" : "⇔ Side-by-side";
  });
  $("example-btn").addEventListener("click", runExample);
  $("prompt-input").addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") optimize();
  });
  $("lib-search").addEventListener("input", renderLibrary);
  $("lib-export").addEventListener("click", exportLibrary);
  $("lib-import").addEventListener("click", () => $("lib-import-file").click());
  $("lib-import-file").addEventListener("change", (e) => {
    if (e.target.files[0]) importLibrary(e.target.files[0]);
    e.target.value = "";
  });
  $("lib-clear").addEventListener("click", () => {
    if (confirm("Delete all saved prompts?")) saveLib([]);
  });
  renderLibrary();
  renderRecent();
}

loadData().then(wire);
