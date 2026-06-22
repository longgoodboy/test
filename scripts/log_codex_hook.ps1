$ErrorActionPreference = 'Stop'

if (-not (Test-Path '.ai-log')) {
    New-Item -ItemType Directory -Path '.ai-log' | Out-Null
}

$payload = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($payload)) {
    '{}' | Out-File -FilePath '.ai-log/codex-hook-output.log' -Append -Encoding utf8
    Write-Output '{}'
    exit 0
}

$payload |
    & 'scripts/_pyrun.cmd' 'scripts/log_hook.py' '--tool=codex' 1>> '.ai-log/codex-hook-output.log' 2>> '.ai-log/codex-hook-errors.log'

Write-Output '{}'
exit 0
