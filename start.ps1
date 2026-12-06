# MedAgent AI Single-Server Launch Script
$toolsDir = "$env:USERPROFILE\.tools"
$env:PATH = "$toolsDir\node;$toolsDir\python;$env:PATH"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $projectRoot "backend"
$frontendDir = Join-Path $projectRoot "frontend"
$distDir = Join-Path $frontendDir "dist"

Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "   MedAgent AI — Real-Time Healthcare Assistant  " -ForegroundColor Green
Write-Host "==================================================" -ForegroundColor Cyan

# 1. Build frontend if dist does not exist
if (-not (Test-Path $distDir)) {
    Write-Host "Building production frontend bundle..." -ForegroundColor Yellow
    Set-Location $frontendDir
    & "$toolsDir\node\npm.cmd" run build
}

# 2. Set PYTHONPATH and UTF-8
$env:PYTHONPATH = $backendDir
$env:PYTHONUTF8 = "1"

# 3. Start unified FastAPI server (serves both React UI + Backend APIs/WebSockets)
Write-Host "Starting MedAgent AI Unified Server on http://127.0.0.1:8000..." -ForegroundColor Green
Write-Host "Web Application:   http://127.0.0.1:8000" -ForegroundColor Cyan
Write-Host "API Documentation: http://127.0.0.1:8000/api/docs" -ForegroundColor Cyan
Write-Host "Press Ctrl+C to exit." -ForegroundColor Yellow

Set-Location $backendDir
& "$toolsDir\python\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
