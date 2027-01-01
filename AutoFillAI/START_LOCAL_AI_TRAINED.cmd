@echo off
setlocal
where llama-server.exe >nul 2>&1
if errorlevel 1 (
  echo Install llama.cpp first: winget install --id ggml.llamacpp -e
  pause
  exit /b 1
)
if not exist "%~dp0train\output\autofill-lora.gguf" (
  echo Trained LoRA file not found at: %~dp0train\output\autofill-lora.gguf
  echo See train\README_TRAIN.md to train on your exported autofill_training.jsonl first.
  pause
  exit /b 1
)
echo Starting trained 3B model with LoRA adapter on http://127.0.0.1:18181
llama-server.exe -hf Qwen/Qwen2.5-Coder-3B-Instruct-GGUF:Q4_K_M --lora "%~dp0train\output\autofill-lora.gguf" --host 127.0.0.1 --port 18181 --alias autofill-local -c 4096 -ngl 99 -fa on -ctk q8_0 -ctv q8_0 --parallel 1
if errorlevel 1 pause
