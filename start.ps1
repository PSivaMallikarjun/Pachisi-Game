Write-Host "Starting Pachisi 3D Backend (FastAPI on :8000) & Frontend (Vite on :5173)..." -ForegroundColor Yellow

$backendJob = Start-Process -FilePath "backend\.venv\Scripts\python.exe" `
  -ArgumentList "-m", "uvicorn", "app.main:app", "--reload", "--host", "0.0.0.0", "--port", "8000" `
  -WorkingDirectory "backend" `
  -PassThru

try {
  Set-Location "frontend"
  npm run dev
} finally {
  if ($backendJob -and !$backendJob.HasExited) {
    Stop-Process -Id $backendJob.Id -Force
  }
}
