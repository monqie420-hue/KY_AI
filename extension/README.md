# Prompt Tuner — Chrome Extension

Rewrite the prompt in any input box, tuned and hardened for the AI model
you're chatting with — without leaving the page.

## Install (unpacked)

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked** and select this `extension/` folder
4. Pin the Prompt Tuner icon to the toolbar

## Use

1. Click the icon on any AI chat site (ChatGPT, Claude, Gemini, DeepSeek...).
2. Pick your target model (saved across sessions), optionally set output mode
   and language. The focused prompt field is auto-loaded into the popup.
3. Click **Rewrite in place** (or just press **Alt+Shift+R** anywhere after
   focusing a prompt field). The tuned + hardened prompt replaces the field's
   text — same engine, tricks, and diff philosophy as the web app.

## Files

- `manifest.json` — MV3 manifest (activeTab + scripting + storage)
- `background.js` — service worker handling the Alt+Shift+R command
- `content.js` — reads/writes the focused input/textarea (including
  contenteditable fields, with proper React-compatible input events)
- `engine.js` — the same tuning pipeline as the web app
- `models.js`, `tricks.js` — generated copies of the shared JSON data

## Data sync

`models.js` and `tricks.js` are generated from the repo's `models.json` /
`tricks.json`. Regenerate them after data changes with the snippet in
`../README.md`.

## Notes

- Only the active tab's focused field is read or written; nothing is sent to
  any server — all rewriting happens locally in the extension.
- Works on standard textareas/inputs and contenteditable boxes (most modern
  chat UIs). Sites with fully custom editors may need the clipboard fallback
  (the popup copies the tuned prompt automatically if the field is unwritable).
