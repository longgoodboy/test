# Install git pre-push hook for AI log submission (Windows PowerShell).
# Run once after cloning: powershell -ExecutionPolicy Bypass -File scripts\setup_hooks.ps1

$ErrorActionPreference = 'Stop'

$HookFile = Join-Path '.git/hooks' 'pre-push'
$HookDir = Split-Path -Parent $HookFile

# Git on Windows runs hooks with sh; avoid depending on bash being on PATH.
$HookBody = @'
#!/usr/bin/env sh
# Pre-push: backfill Codex + Antigravity prompts, then submit AI logs.
sh scripts/_pyrun.sh scripts/log_codex.py --all || true
sh scripts/_pyrun.sh scripts/log_antigravity.py --auto || true
sh scripts/_pyrun.sh scripts/submit_log.py || true
exit 0
'@

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
if (-not (Test-Path $HookDir)) { New-Item -ItemType Directory -Path $HookDir | Out-Null }
[System.IO.File]::WriteAllText((Join-Path (Get-Location) $HookFile), $HookBody, $Utf8NoBom)
Write-Host "[ai-log] Git pre-push hook installed."

if (-not (Test-Path .ai-log)) { New-Item -ItemType Directory -Path .ai-log | Out-Null }
if (-not (Test-Path .ai-log/.gitkeep)) { New-Item -ItemType File -Path .ai-log/.gitkeep | Out-Null }
if (-not (Test-Path .ai-log/archive)) { New-Item -ItemType Directory -Path .ai-log/archive | Out-Null }

Write-Host "[ai-log] Setup complete. Configure AI_LOG_SERVER in your .env file."
