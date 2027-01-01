@echo off
setlocal
where llama-server.exe >nul 2>&1
if errorlevel 1 (
  echo Install llama.cpp first: winget install --id ggml.llamacpp -e
  pause
  exit /b 1
)
echo Starting balanced 3B coding model on http://127.0.0.1:18181
echo Recommended for 6 GB VRAM: fits 100%% on GPU, much faster than 7B and smarter than 1.5B.
echo First launch downloads about 2.1 GB. Keep this window open.
llama-server.exe -hf Qwen/Qwen2.5-Coder-3B-Instruct-GGUF:Q4_K_M --host 127.0.0.1 --port 18181 --alias autofill-local -c 4096 -ngl 99 -fa on -ctk q8_0 -ctv q8_0 --parallel 1
if errorlevel 1 pause
