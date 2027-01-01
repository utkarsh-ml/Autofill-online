# AutoFill AI v5.0 — Chrome extension

One-click AI writing for ordinary forms and supported code editors on the active tab, with optional practice checking, feedback-driven repair, and continuous **Submit & Continue** / **Submit and go to next challenge** progression via API (Groq by default, plus OpenAI, Gemini OpenAI-compatible, OpenRouter, or custom OpenAI-compatible endpoints). No Python server, Playwright or Node.js is required to use the extension. For local demo pages, turn off Auto-advance.

## Update from earlier versions

Extract this new ZIP, remove or disable the old version under chrome://extensions, and load the new folder. If you replace the contents of your original unpacked folder and click Reload, the extension ID and saved settings should remain unchanged.

## Install (Windows Chrome or Edge)

1. Extract the ZIP.
2. Open Chrome and enter `chrome://extensions` in the address bar (Edge: `edge://extensions`).
3. Enable Developer mode.
4. Click **Load unpacked** and select the extracted **AutoFillAI** folder (the folder containing manifest.json).
5. Pin AutoFill AI from the browser's extensions menu.
6. Click the extension, open API settings and enter your existing Groq API key. Save settings. The default model is llama-3.3-70b-versatile; change it if your Groq account requires a different compatible model.
7. Open a form or coding workspace you have permission to edit. Optionally describe what to write in **Instruction**, or leave it blank to use the page task. Enable **Automatically check answers**, **Analyze and correct errors**, and **Auto-advance on passed workshop steps** (enabled by default). Click **Start automation** once. The popup reports progress; you can reopen it to stop. Disable auto-advance for ordinary forms, other websites, or single-step practice. Use **Stop** to cancel the next action; existing changes are not undone.

Use it first on the included demo.html and editor-demo.html. To scan a local file, enable **Allow access to file URLs** for this extension under its Details page, or serve the demo on localhost (optional). Always review the inserted answers.

## Continuous workshop mode

1. Scan and write code for the current numbered freeCodeCamp workshop step.
2. Click a single explicitly labeled Check Your Code/Run Tests control.
3. Wait for fresh visible feedback. If it fails, correct the extension's own changes and check again, at most twice.
4. Only on a verified passing result, click the unique **Submit and go to next challenge** control on the same numbered workshop page. The extension does not send blind Ctrl+Enter shortcuts.
5. Wait for the same workshop's next consecutive step to load; scan automatically with no additional popup click.
6. Stop after five completed steps, three minutes, failed/ambiguous feedback, unexpected navigation, unsupported editor/button, or Stop. Click Start again for another session.

This feature is intentionally limited to URLs matching https://www.freecodecamp.org/learn/<course>/workshop-<name>/step-<number> (also the non-www host). It records normal workshop completion. It does not click other submit buttons, take certification exams, finish assessment projects, or bypass restrictions. Use the feature only where permitted; review and learn from the code. Disable auto-advance to retain manual progression. No additional broad website permissions are requested.

Checking and advancement use local DOM actions, not AI calls. The extension uses compact workshop task text (up to 8,000 characters) and only calls the AI once per initial write and once per necessary correction. Model token consumption still depends on task/code length; no guaranteed token count.

## How it works

- Scans visible text in the top-level page (up to 22,000 characters) and detects up to 100 empty supported fields.
- Detects visible Monaco, CodeMirror 5/6, Ace, code-labelled textareas, and contenteditable regions. It prioritizes code editors over unrelated inputs.
- Sends text, any optional instruction, field descriptions/options, and supported editor contents to Groq over HTTPS in one API call.
- Uses the JSON response to map answers to field IDs. Never evaluates returned code.
- Fills native text inputs, text areas, number/URL/search fields, radio buttons, checkboxes, single-select menus, and some accessible custom radio or checkbox controls.
- Leaves existing ordinary input values/selections alone. Code editors may receive a complete revised document, including existing starter code; the scanner checks that the document is unchanged since scanning. Monaco updates use undo stops. Recognized sensitive fields and certain obvious credential strings are skipped.
- Can click an explicitly labeled practice check/test button. If auto-advance is enabled, it may also click only a unique verified workshop completion button after fresh passing feedback. It does not submit ordinary forms, press Enter or click arbitrary buttons. A website's own scripts may react to ordinary field changes; the extension cannot control that.

## Privacy

Scan only pages you have permission to share with Groq. Page text, field labels and test feedback may contain personal or confidential information. The scanner omits regular input values, and recognized sensitive fields and credentials, but code from supported editors is sent to Groq. This is not complete data-loss prevention; do not scan confidential or secret-bearing code. The key is saved in Chrome's local extension storage (not encrypted by the extension); do not use this on shared PCs. The extension does not send the key to the webpage. Do not distribute your key or commit it to source control.

## Limits

- The AI may answer incorrectly or omit uncertain questions. It does not invent personal details or affirm consent.
- Some rich-text and code editors expose no accessible editor API and will be skipped; cross-origin/embedded editors, shadow DOM, custom dropdowns, and browser-internal pages are not supported. The extension uses Monaco’s public editor APIs when exposed and attempts a narrowly scoped React editor-ref fallback for bundled Monaco versions. Compatibility is not guaranteed on every site.
- Intended for coding workspaces such as freeCodeCamp that use Monaco. The exact linked freeCodeCamp page was not tested live. Review code and practice feedback before progressing; follow the platform’s coursework rules.
- Editor documents larger than 24,000 characters (40,000 total) or with recognizable credentials are excluded from AI writing.
- The extension does not bypass website controls, sign-ins, restrictions, or rate limits.
- Groq availability, model access, and quota depend on your account. The extension does not retry automatically.
- Tested JavaScript syntax, mocked API flow, fail → correct → pass, correction limit, cancellation, exact check/completion labels, five-step continuous workshop progression with one AI call per passing step, and editor safeguards. Real browser end-to-end tests were not executed in the build environment because its browser binary was unavailable. Live Groq calls require your own API key and were not tested.

## Developer tests (optional)

- `node tests/test_background.cjs`
- `node tests/test_editors.cjs`
- `node tests/test_checker.cjs`
- Browser scanner test: `pip install playwright`, `python -m playwright install chromium`, then `python tests/test_fields.py`.
- Optional: set CHROMIUM_PATH to a Chromium executable to use an existing installation.
