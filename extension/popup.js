// Popup: settings + grab/rewrite flow for the focused prompt field.

const $ = (id) => document.getElementById(id);

function rewrite(prompt, prefs) {
  const entry = Object.values(MODELS).find(
    (m) => m.name.toLowerCase() === (prefs.model || "").toLowerCase()
  );
  const archetype = entry ? entry.archetype : "standard";
  const { text, tricks } = optimizeLocally(prompt, archetype, prefs.outputMode || "full", prefs.language || "");
  return { text, tricks, archetype };
}

async function init() {
  const datalist = $("models");
  for (const m of Object.values(MODELS)) {
    if (!m.name) continue;
    const opt = document.createElement("option");
    opt.value = m.name;
    datalist.appendChild(opt);
  }
  const prefs = await chrome.storage.sync.get(["model", "outputMode", "language"]);
  $("model").value = prefs.model || "";
  $("outputMode").value = prefs.outputMode || "full";
  $("language").value = prefs.language || "";

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) {
    try {
      const grabbed = await chrome.tabs.sendMessage(tab.id, { type: "PT_GET" });
      if (grabbed?.ok && grabbed.value) $("prompt").value = grabbed.value;
    } catch {
      $("status").textContent = "Open a normal web page (not chrome://) to grab a field.";
      $("status").classList.add("err");
    }
  }

  for (const id of ["model", "outputMode", "language"]) {
    $(id).addEventListener("change", async () => {
      await chrome.storage.sync.set({
        model: $("model").value,
        outputMode: $("outputMode").value,
        language: $("language").value,
      });
    });
  }

  $("rewrite").addEventListener("click", async () => {
    const prompt = $("prompt").value.trim();
    if (!prompt) { $("prompt").focus(); return; }
    const prefs = await chrome.storage.sync.get(["model", "outputMode", "language"]);
    const result = rewrite(prompt, prefs);

    $("preview").textContent = result.text;
    $("preview-wrap").classList.remove("hidden");

    if (tab?.id) {
      try {
        await chrome.tabs.sendMessage(tab.id, { type: "PT_SET", value: result.text });
        $("status").textContent = `Rewritten in place (${result.tricks.length} hardening rules applied).`;
      } catch {
        await navigator.clipboard.writeText(result.text).catch(() => {});
        $("status").textContent = "Copied tuned prompt to clipboard (couldn't reach the page field).";
      }
    }
  });
}

init();
