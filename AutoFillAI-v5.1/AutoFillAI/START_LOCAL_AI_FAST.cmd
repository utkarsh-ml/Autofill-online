@echo off
setlocal
where llama-server.exe >nul 2>&1
if errorlevel 1 (
  echo Install llama.cpp first: winget install --id ggml.llamacpp -e
  pause
  exit /b 1
)
echo Starting fast 1.5B coding model on http://127.0.0.1:18181
echo First launch downloads about 1 GB. Fast on GPU, lower accuracy than 3B/7B.
llama-server.exe -hf Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF:Q4_K_M --host 127.0.0.1 --port 18181 --alias autofill-local -c 4096 -ngl 99 -fa on --parallel 1
if errorlevel 1 pause
