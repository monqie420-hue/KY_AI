// Shared tuning engine — keep in sync with static/app.js (both derive the
// same pipeline from the same declarative tricks.json).

const ARCHETYPE_LABEL = {
  standard: "Standard chat model",
  reasoning: "Reasoning model",
  code: "Code specialist",
  ide: "IDE tool",
};
const CODE_WORDS = ["implement", "function", "write", "code", "class", "endpoint", "api", "script", "component", "refactor", "sql", "regex", "parse", "convert", "fix", "bug", "error", "debug", "fails", "crash", "wrong", "broken", "algorithm", "optimize", "handle", "validate", "test"];
const CRITERIA_WORDS = ["must", "should", "criteria", "requirement", "passing", "within", "limit", "constraint"];
const MICROMANAGE_PATTERNS = [/think\s+step[- ]by[- ]step[:,]?\s*/gi, /\bstep[- ]by[- ]step[:,]?\s*/gi, /\bfirst\s+outline,?\s+then\s+implement\b[:,]?\s*/gi, /\bdon'?t\s+be\s+lazy[:,]?\s*/gi];

function analyzePrompt(prompt) {
  const text = " " + prompt.toLowerCase() + " ";
  const hasWord = (w) => text.includes(" " + w + " ");
  return {
    text,
    isCode: CODE_WORDS.some(hasWord),
    hasCriteria: CRITERIA_WORDS.some(hasWord) || /\bso that\b/.test(text),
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
  const lang = (language || "").trim();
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
  return { text, tricks };
}
