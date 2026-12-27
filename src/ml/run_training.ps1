# Full ML run on Windows (PowerShell). Run from src\ml:  powershell -ExecutionPolicy Bypass -File run_training.ps1
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (-not (Test-Path .venv\Scripts\python.exe)) {
    if ($env:FRAUDGUARD_PYTHON) { & $env:FRAUDGUARD_PYTHON -m venv .venv } else { py -3 -m venv .venv }
    if ($LASTEXITCODE -ne 0) { Write-Host "Python 3.10+ is required."; exit 1 }
}
.\.venv\Scripts\Activate.ps1
python -m pip install -q --upgrade pip
pip install -q -r requirements.txt; if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "== 1. Tests"
pytest -q; if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "== 2. Datasets"
python scripts\download_data.py
if ($LASTEXITCODE -ne 0) { Write-Host "Put the missing files into src\ml\data\raw\ and run again."; exit 1 }

Write-Host "== 3. Training and evaluation"
$trainArgs = @("--d1", "data\raw\Dataset_5971.csv", "--d2", "data\raw\SMSSpamCollection", "--out", "artifacts")
if (Test-Path data\raw\smishtank.csv)  { $trainArgs += @("--d3", "data\raw\smishtank.csv") }
if (Test-Path data\raw\smishtank.xlsx) { $trainArgs += @("--d3", "data\raw\smishtank.xlsx") }
if (Test-Path data\relabels.csv)       { $trainArgs += @("--relabels", "data\relabels.csv") }
python -m fraudguard_ml.train @trainArgs | Tee-Object -FilePath artifacts-train.log
if ($LASTEXITCODE -ne 0) { Write-Host "Training failed, see the error above."; exit 1 }
Write-Host "== Done: artifacts\metrics.json , artifacts\model.joblib, artifacts/history.csv (commit all three)"
