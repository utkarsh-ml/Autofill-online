# Training Your Local AutoFill AI Model

## 1. Why the local model can be slow or inaccurate (and instant fixes)

- **7B on 6 GB VRAM (`START_LOCAL_AI.cmd`)**: A 7B Q4_K_M model (~4.7 GB) + 8192 context KV cache exceeds 6 GB VRAM, forcing layers onto CPU (slow).
- **1.5B (`START_LOCAL_AI_FAST.cmd`)**: Fits 100% in VRAM (fast), but 1.5B makes more JSON/coding mistakes.
- **Recommended fix — `START_LOCAL_AI_BALANCED.cmd`**: Uses **Qwen2.5-Coder-3B-Instruct** (~2.1 GB) with `-ngl 99 -fa on -c 4096 -ctk q8_0 -ctv q8_0`. It fits 100% on a 6 GB GPU, runs much faster than 7B, and is much more accurate than 1.5B.
- **Instant in-context learning (no GPU training needed)**: AutoFill AI v5.1 automatically saves every verified passing step and injects up to 2 similar past solved examples into future prompts (toggleable under **Local model training & memory**).

## 2. Fine-tuning a real LoRA adapter on your own solved steps

1. Run AutoFill AI (using Groq/Gemini or Local 3B/7B) on practice challenges. Every time a check passes, it is saved locally.
2. Open the extension popup -> **Local model training & memory** -> click **Export JSONL** and save `autofill_training.jsonl` into this `train/` folder. (Aim for at least 30–100+ examples for noticeable improvement.)
3. Create a Python virtual environment with CUDA PyTorch and install dependencies:
   ```powershell
   cd train
   python -m venv .venv
   .venv\Scripts\activate
   pip install torch --index-url https://download.pytorch.org/whl/cu121
   pip install -r requirements.txt
   ```
4. Train the QLoRA adapter (tuned for 6 GB VRAM):
   ```powershell
   python train_lora.py --data autofill_training.jsonl --model Qwen/Qwen2.5-Coder-3B-Instruct --out output/lora_hf --epochs 3
   ```
5. Convert the Hugging Face LoRA adapter to GGUF using `llama.cpp`:
   ```powershell
   git clone --depth 1 https://github.com/ggml-org/llama.cpp.git
   python llama.cpp/convert_lora_to_gguf.py output/lora_hf --outfile output/autofill-lora.gguf --base Qwen/Qwen2.5-Coder-3B-Instruct
   ```
6. Double-click **`START_LOCAL_AI_TRAINED.cmd`** in the parent `AutoFillAI` folder to run `llama-server.exe` with your trained LoRA adapter!
