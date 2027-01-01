# AutoFill AI v5.1

AutoFill AI is a Chrome Manifest V3 extension for AI-assisted form filling and coding practice. It supports local llama.cpp models plus Groq and NVIDIA NIM cloud APIs.

## Install

1. Open `chrome://extensions` or `edge://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked**.
4. Select this `AutoFillAI` folder.
5. Pin the extension and open its settings.

For local file demos, enable **Allow access to file URLs** in the extension details.

## Start

- Open `demo.html` or `editor-demo.html`.
- Choose Local AI or enter a Groq/NVIDIA API key.
- Add an optional instruction or leave it blank.
- Enable the automation features you want.
- Click **Start automation**.

## Local models

Install llama.cpp, then use one of the Windows launch scripts:

| Script | Model |
| --- | --- |
| `START_LOCAL_AI_BALANCED.cmd` | Qwen2.5-Coder 3B (recommended) |
| `START_LOCAL_AI_FAST.cmd` | Qwen2.5-Coder 1.5B |
| `START_LOCAL_AI.cmd` | Qwen2.5-Coder 7B |
| `START_LOCAL_AI_TRAINED.cmd` | 3B model with a trained LoRA adapter |

The local server runs at `http://127.0.0.1:18181`.

## Features

- Native form fields and supported code editors
- Automatic answer checking and bounded correction
- Verified freeCodeCamp workshop continuation
- Local verified-example memory
- Local -> NVIDIA -> Groq fallback
- Exportable JSONL training data and LoRA fine-tuning
- Stop controls and configurable step limits

## Tests

```bash
node tests/test_background.cjs
node tests/test_editors.cjs
node tests/test_checker.cjs

pip install playwright
python -m playwright install chromium
python tests/test_fields.py
```

Set `CHROMIUM_PATH` to use an existing Chromium executable.

## Documentation

See the [repository README](../README.md) for installation, provider setup, architecture, privacy, limits, and training details.
