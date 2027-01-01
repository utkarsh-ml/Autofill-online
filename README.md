# AutoFill AI

<div align="center">

**An intelligent Chrome extension that helps fill forms, work through coding exercises, and continue verified practice steps.**

[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/)
[![Local AI](https://img.shields.io/badge/Local-llama.cpp-7C3AED)](https://github.com/ggerganov/llama.cpp)
[![Cloud APIs](https://img.shields.io/badge/AI-Groq%20%7C%20NVIDIA-22C55E)](#ai-providers)
[![License](https://img.shields.io/badge/License-TBD-lightgrey)](#license)

</div>

## Why AutoFill AI?

AutoFill AI combines browser automation with AI-assisted answers in a privacy-conscious, local-first workflow. It scans the active page, understands supported form fields and code editors, writes an answer, and can verify and repair practice submissions when enabled.

> [!IMPORTANT]
> Use this extension only where you have permission. Review every generated answer, follow site rules, and keep human oversight for important or sensitive submissions.

## Highlights

- **Local or cloud AI** - Run with llama.cpp or connect Groq and NVIDIA NIM.
- **General form support** - Text, number, URL, search, textarea, radio, checkbox, select, and accessible custom controls.
- **Coding workspace support** - Monaco, CodeMirror, Ace, code-labelled textareas, and editable regions.
- **Verified repair loop** - Check an answer, inspect fresh feedback, and make a focused correction.
- **Learning memory** - Save verified solved examples locally and add similar examples to future prompts.
- **LoRA fine-tuning** - Export JSONL training data and train a Qwen Coder LoRA adapter.
- **Continuous practice** - Advance through supported freeCodeCamp workshop steps after a verified pass.
- **Safe by default** - Existing ordinary values are preserved; sensitive fields and credential-like content are excluded.

## Demo

Open `AutoFillAI/demo.html` and `AutoFillAI/editor-demo.html` in Chrome to try the extension without a third-party website.

```text
AutoFillAI/
├── demo.html             # General form and field demo
├── editor-demo.html      # Coding editor demo
├── manifest.json         # Chrome Manifest V3 configuration
├── popup.html / .js      # Provider settings and automation controls
├── background.js         # AI providers, fallback, and training memory
├── content.js            # Page scanning and field writing
├── editor.js             # Monaco and CodeMirror integrations
├── automation.js         # Answer checking and workshop progression
├── START_LOCAL_AI*.cmd   # Local llama.cpp launch profiles
└── train/                # LoRA export and fine-tuning guide
```

## Installation

### Chrome or Edge

1. Clone or download this repository.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
3. Enable **Developer mode**.
4. Choose **Load unpacked**.
5. Select the `AutoFillAI` folder that contains `manifest.json`.
6. Pin **AutoFill AI** from the browser toolbar.

For a local demo file, enable **Allow access to file URLs** for the extension under **Details**.

### Quick start

1. Open a form or coding page.
2. Click the extension.
3. Enter an optional instruction, or leave it blank to answer from the page.
4. Choose **Local AI** or an **API provider** in settings.
5. Select the desired automation controls.
6. Click **Start automation**.
7. Review all inserted content before submitting.

## AI Providers

| Provider | Setup | Default model |
| --- | --- | --- |
| Local llama.cpp | Run a local server on `127.0.0.1:18181` | `autofill-local` |
| NVIDIA NIM | Add an NVIDIA API key | Nemotron-compatible model |
| Groq | Add a Groq API key | `openai/gpt-oss-120b` |

When **Auto-switch** is enabled, requests can fall back in this order:

```text
Local AI -> NVIDIA Nemotron -> Groq
```

API keys are stored in Chrome local extension storage. They are not sent to the webpage, but Chrome extension storage is not encrypted by this project. Avoid shared devices and never commit API keys to source control.

## Run a Local Model

The included Windows launch scripts use llama.cpp and Hugging Face GGUF model downloads.

### Recommended: balanced 3B model

```powershell
winget install --id ggml.llamacpp -e
START_LOCAL_AI_BALANCED.cmd
```

This profile is tuned for roughly 6 GB of VRAM and serves a Qwen2.5-Coder 3B model on `http://127.0.0.1:18181`.

### Other profiles

| Script | Model | Intended use |
| --- | --- | --- |
| `START_LOCAL_AI_FAST.cmd` | Qwen2.5-Coder 1.5B | Fastest; lower accuracy |
| `START_LOCAL_AI.cmd` | Qwen2.5-Coder 7B | Higher accuracy; may spill to CPU |
| `START_LOCAL_AI_BALANCED.cmd` | Qwen2.5-Coder 3B | Recommended for 6 GB VRAM |
| `START_LOCAL_AI_TRAINED.cmd` | 3B model + exported LoRA | Use after local fine-tuning |

Keep the terminal open while using the model. If it does not start, verify that `llama-server.exe` is available on `PATH`.

## How It Works

```mermaid
flowchart LR
    A[Active tab] --> B[Content scanner]
    B --> C[Popup / automation controller]
    C --> D{AI provider}
    D -->|Local| E[llama.cpp]
    D -->|Cloud| F[Groq / NVIDIA]
    E --> G[Structured JSON answers]
    F --> G
    G --> H[Field and editor writer]
    H --> I[Verified check and repair]
    I --> J[Optional workshop advancement]
```

1. The scanner reads visible page context and finds supported fields.
2. The extension sends page text, labels, options, and optional user instructions to the selected provider.
3. The provider returns field IDs and answers.
4. The writer updates native fields or supported code editors.
5. Optional checking reads fresh feedback, then attempts bounded corrections.
6. Verified freeCodeCamp workshop passes may trigger the next supported workshop step.

## Workshop Continuation

The continuous mode is restricted to supported freeCodeCamp workshop URLs. It can:

- Scan and edit the current workshop step.
- Click one explicitly labeled check/run control.
- Read fresh visible test feedback.
- Repair the extension's own changes after a failed check, up to a bounded correction limit.
- Advance only after a verified pass and only to the expected next workshop step.

Disable **Auto-advance** for ordinary forms or when you prefer manual progress.

## Local Learning and Training

Verified passing examples are saved in Chrome local storage and can be exported as JSONL.

1. Complete practice challenges with AutoFill AI.
2. Open **Local model training & memory** in the popup.
3. Enable few-shot examples or export JSONL.
4. Follow [`AutoFillAI/train/README_TRAIN.md`](AutoFillAI/train/README_TRAIN.md) to fine-tune a LoRA adapter.
5. Place the resulting adapter at `AutoFillAI/train/output/autofill-lora.gguf`.
6. Start `START_LOCAL_AI_TRAINED.cmd`.

## Development

This project is plain HTML, CSS, JavaScript, and Python test tooling. No npm installation or Node.js server is required to use the extension.

Run the built-in JavaScript tests:

```bash
node AutoFillAI/tests/test_background.cjs
node AutoFillAI/tests/test_editors.cjs
node AutoFillAI/tests/test_checker.cjs
```

Run the optional browser field test:

```bash
pip install playwright
python -m playwright install chromium
python AutoFillAI/tests/test_fields.py
```

Set `CHROMIUM_PATH` to use an existing Chromium executable instead of Playwright's downloaded browser.

## Privacy and Safety

- Ordinary form values are not included in the page scan; editor contents are sent when editing is requested.
- Sensitive field types and recognizable credentials are excluded.
- Page text and editable code may contain personal or confidential information.
- The extension does not encrypt stored API keys.
- Generated code is not executed by the extension.
- The extension does not bypass sign-in, restrictions, paywalls, rate limits, or site controls.
- Some websites, shadow DOM editors, rich-text fields, and custom controls are unsupported.

Always review generated answers and use AI assistance responsibly.

## Limits

- AI responses can be incomplete or incorrect.
- Browser compatibility and editor APIs vary by website.
- Cloud providers depend on account access, quota, and availability.
- Large documents, credentials, and unsupported editor APIs may be excluded.
- Live API and real end-to-end browser behavior should be tested by the user with their own credentials.

## License

A license has not yet been declared. Until one is added, usage is subject to the repository owner's terms and applicable law.
