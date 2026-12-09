// Service worker: hotkey handler (Alt+Shift+R) — grabs the focused field,
// rewrites it with the saved model/mode, writes it back in place.

importScripts("models.js", "tricks.js", "engine.js");

function rewrite(prompt, prefs) {
  const entry = MODELS[(prefs.model || "").toLowerCase()] ||
    Object.values(MODELS).find((m) => m.name.toLowerCase() === (prefs.model || "").toLowerCase());
  const archetype = entry ? entry.archetype : "standard";
  const { text } = optimizeLocally(prompt, archetype, prefs.outputMode || "full", prefs.language || "");
  return { text, archetype };
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "rewrite-prompt") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return;
  const prefs = await chrome.storage.sync.get(["model", "outputMode", "language"]);
  let grabbed;
  try {
    grabbed = await chrome.tabs.sendMessage(tab.id, { type: "PT_GET" });
  } catch {
    return;
  }
  if (!grabbed || !grabbed.ok || !grabbed.value) return;
  const result = rewrite(grabbed.value, prefs);
  await chrome.tabs.sendMessage(tab.id, { type: "PT_SET", value: result.text });
});
