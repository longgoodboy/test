$ErrorActionPreference = 'Stop'

$RepoRoot = (Get-Location).Path
$LogDir = Join-Path $RepoRoot '.ai-log'
$PidFile = Join-Path $LogDir 'codex-watch.pid'
$Python = Join-Path $RepoRoot 'venv\Scripts\python.exe'

if (-not (Test-Path $LogDir)) {
    New-Item -ItemType Directory -Path $LogDir | Out-Null
}

if (-not (Test-Path $Python)) {
    $Python = (Get-Command python).Source
}

if (Test-Path $PidFile) {
    $ExistingPid = Get-Content $PidFile -ErrorAction SilentlyContinue
    if ($ExistingPid) {
        $ExistingProcess = Get-Process -Id $ExistingPid -ErrorAction SilentlyContinue
        if ($ExistingProcess) {
            Write-Host "[codex-watch] Already running with PID $ExistingPid."
            exit 0
        }
    }
}

Start-Process -FilePath $Python `
    -ArgumentList 'scripts/log_codex_watch.py' `
    -WorkingDirectory $RepoRoot `
    -WindowStyle Hidden

Start-Sleep -Milliseconds 800

if (Test-Path $PidFile) {
    $NewPid = Get-Content $PidFile -ErrorAction SilentlyContinue
    Write-Host "[codex-watch] Started with PID $NewPid."
} else {
    Write-Host "[codex-watch] Started, but PID file not created yet."
}
