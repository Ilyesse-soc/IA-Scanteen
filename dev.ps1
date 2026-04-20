Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $root 'backend'
$frontendDir = Join-Path $root 'frontend'

$workspaceRoot = Split-Path -Parent $root
$venvPython = Join-Path $workspaceRoot '.venv\Scripts\python.exe'
$pythonCmd = 'python'
if (Test-Path $venvPython) {
  $pythonCmd = ('"' + $venvPython + '"')
}

Write-Host "[SmartCanteen] Démarrage backend (FastAPI) + frontend (Next.js)" -ForegroundColor Cyan
Write-Host "- Backend:  http://localhost:8000" -ForegroundColor Cyan
Write-Host "- Frontend: http://localhost:3000" -ForegroundColor Cyan
Write-Host "" 

if (-not (Test-Path $backendDir)) { throw "Backend folder not found: $backendDir" }
if (-not (Test-Path $frontendDir)) { throw "Frontend folder not found: $frontendDir" }

# Backend
Start-Process -FilePath 'powershell' -WorkingDirectory $backendDir -ArgumentList @(
  '-NoExit',
  '-Command',
  "chcp 65001 | Out-Null; [Console]::OutputEncoding=[System.Text.Encoding]::UTF8; $env:PYTHONUTF8='1'; $env:PYTHONIOENCODING='utf-8'; $pythonCmd -m pip install -r requirements.txt; $pythonCmd -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload"
)

# Frontend
Start-Process -FilePath 'powershell' -WorkingDirectory $frontendDir -ArgumentList @(
  '-NoExit',
  '-Command',
  "chcp 65001 | Out-Null; [Console]::OutputEncoding=[System.Text.Encoding]::UTF8; npm install; npm run dev"
)
