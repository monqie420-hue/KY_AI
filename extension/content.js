// Runs in every page. Exposes the focused input/textarea to the popup and
// replaces its value with the tuned prompt.

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "PT_GET") {
    const el = document.activeElement;
    const ok = el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && /^(text|search)$/i.test(el.type || "text")) || el.isContentEditable);
    sendResponse({ ok: !!ok, value: ok ? (el.isContentEditable ? el.innerText : el.value) : null });
  } else if (msg.type === "PT_SET" && msg.value != null) {
    const el = document.activeElement;
    if (!el) return sendResponse({ ok: false });
    if (el.isContentEditable) {
      el.innerText = msg.value;
    } else if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
      const setter = Object.getOwnPropertyDescriptor(
        el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
        "value"
      ).set;
      setter.call(el, msg.value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      return sendResponse({ ok: false });
    }
    sendResponse({ ok: true });
  }
  return true;
});
