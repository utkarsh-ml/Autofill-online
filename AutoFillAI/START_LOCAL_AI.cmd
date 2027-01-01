@echo off
setlocal
where llama-server.exe >nul 2>&1
if errorlevel 1 (
  echo llama.cpp is not installed or not on PATH.
  echo Run: winget install --id ggml.llamacpp -e
  echo Then open a new terminal and run this script again.
  pause
  exit /b 1
)
echo Starting local 7B coding model on http://127.0.0.1:18181
echo Optimized with Flash Attention (-fa on) and q8_0 KV cache (-c 4096).
echo Keep this window open; Ctrl+C stops the model server.
llama-server.exe -hf Qwen/Qwen2.5-Coder-7B-Instruct-GGUF:Q4_K_M --host 127.0.0.1 --port 18181 --alias autofill-local -c 4096 -ngl 24 -fa on -ctk q8_0 -ctv q8_0 --parallel 1
if errorlevel 1 (
  echo Model server exited with an error. Try START_LOCAL_AI_BALANCED.cmd for 6 GB VRAM.
  pause
)
