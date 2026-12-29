# Starts the whole platform on Windows: PostgreSQL, ML service, Go backend and frontend. Ctrl+C stops everything.
#   powershell -ExecutionPolicy Bypass -File scripts\dev.ps1 [-NoBrowser]
# Programs are taken from PATH or from %LOCALAPPDATA%\Programs\fraudguard-tools (portable go, node and pgsql folders).
# The first run creates a local database in %LOCALAPPDATA%\FraudGuard and writes config\.env with a random password.
# Messages are in English because Windows PowerShell 5.1 reads scripts without BOM in the ANSI code page.
param([switch]$NoBrowser)
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$tools = Join-Path $env:LOCALAPPDATA "Programs\fraudguard-tools"
$home_ = Join-Path $env:LOCALAPPDATA "FraudGuard"
$pgData = Join-Path $home_ "pgdata"
$pgPort = 5433
$logs = Join-Path $root "logs"
$envFile = Join-Path $root "config\.env"
$ml = Join-Path $root "src\ml"
$backend = Join-Path $root "src\backend"
$frontend = Join-Path $root "src\frontend"

function Find-Program($name, $portable, $hint) {
    $p = Join-Path $tools $portable
    if (Test-Path $p) { return $p }
    $c = Get-Command $name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($c) { return $c.Source }
    throw "$name was not found. $hint"
}
function Invoke-Hidden($file, $arguments) {
    # Not -Wait: it would also wait for the database server that pg_ctl leaves running.
    $p = Start-Process $file -ArgumentList $arguments -WindowStyle Hidden -PassThru
    $null = $p.Handle
    $p.WaitForExit()
    return $p.ExitCode
}
function Test-MlPython($exe) {
    # An interrupted "pip install" leaves python.exe without the libraries, so its presence alone is not enough.
    if (-not (Test-Path $exe)) { return $false }
    & $exe -c "import sys, importlib.util as u; sys.exit(any(u.find_spec(m) is None for m in ('uvicorn', 'fastapi', 'sklearn', 'pandas', 'joblib')))"
    return $LASTEXITCODE -eq 0
}
function Start-Service_($name, $file, $arguments, $dir) {
    Write-Host "Starting $name (log: logs\$name.log)"
    $p = Start-Process $file -ArgumentList $arguments -WorkingDirectory $dir -NoNewWindow -PassThru `
        -RedirectStandardOutput "$logs\$name.log" -RedirectStandardError "$logs\$name.err.log"
    $null = $p.Handle
    $script:started += @{ Name = $name; Process = $p }
}
function Wait-Url($name, $url, $seconds) {
    $end = (Get-Date).AddSeconds($seconds)
    while ((Get-Date) -lt $end) {
        foreach ($s in $script:started) {
            if ($s.Process.HasExited) { throw "$($s.Name) stopped, see logs\$($s.Name).log and logs\$($s.Name).err.log" }
        }
        try { $null = Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 8; return } catch { Start-Sleep -Milliseconds 500 }
    }
    throw "$name did not answer at $url in $seconds seconds, see the logs folder."
}

$started = @()
$pgCtl = $null
New-Item -ItemType Directory -Force $logs, $home_ | Out-Null
try {
    # --- checks before anything is started
    $go = Find-Program "go.exe" "go\bin\go.exe" "Install Go from https://go.dev/dl/"
    $node = Find-Program "node.exe" "node\node.exe" "Install Node.js from https://nodejs.org/"
    $python = @("$ml\.venv\Scripts\python.exe", "$root\..\ml\.venv\Scripts\python.exe") | Where-Object { Test-MlPython $_ } | Select-Object -First 1
    if (-not $python) { throw "No Python environment with all libraries was found. Run src\ml\run_training.ps1 and let it finish." }
    if (-not (Test-Path "$ml\artifacts\model.joblib")) { throw "The model was not found. Run src\ml\run_training.ps1 first." }
    foreach ($port in 8000, 8080, 5173) {
        if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
            throw "Port $port is already in use. Is the platform already running?"
        }
    }

    # --- settings and database
    $firstRun = -not (Test-Path $envFile)
    if ($firstRun) {
        if (Test-Path $pgData) { throw "$pgData exists but config\.env is missing. Restore config\.env or move the old database folder away." }
        $initdb = Find-Program "initdb.exe" "pgsql\bin\initdb.exe" "Install PostgreSQL from https://www.postgresql.org/download/"
        Write-Host "First run: creating a local database in $pgData"
        $password = [Guid]::NewGuid().ToString("N")
        $pwFile = Join-Path $home_ "pw.tmp"
        [IO.File]::WriteAllText($pwFile, $password)
        try {
            $code = Invoke-Hidden $initdb @("-D", "`"$pgData`"", "-U", "fraudguard", "--pwfile=`"$pwFile`"", "-A", "scram-sha-256", "-E", "UTF8", "--locale=C")
        } finally { Remove-Item $pwFile -Force }
        if ($code -ne 0) { throw "initdb failed with code $code" }
        [IO.File]::WriteAllText($envFile, "DATABASE_URL=postgres://fraudguard:$password@127.0.0.1:$pgPort/postgres?sslmode=disable`n")
    }
    if (-not ([IO.File]::ReadAllText($envFile) -match '(?m)^\s*JWT_SECRET=')) {
        $bytes = New-Object byte[] 32
        [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
        [IO.File]::AppendAllText($envFile, "`nJWT_SECRET=" + [BitConverter]::ToString($bytes).Replace("-", "") + "`n")
    }
    foreach ($line in [IO.File]::ReadAllLines($envFile)) {
        if ($line -match '^\s*([A-Z_]+)=(.*)$') { [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2].Trim(), "Process") }
    }
    if ($env:DATABASE_URL -like "*@127.0.0.1:$pgPort/*" -and (Test-Path $pgData)) {
        $ctl = Find-Program "pg_ctl.exe" "pgsql\bin\pg_ctl.exe" "Install PostgreSQL."
        if ((Invoke-Hidden $ctl @("-D", "`"$pgData`"", "status")) -ne 0) {
            Write-Host "Starting PostgreSQL on port $pgPort (log: logs\postgres.log)"
            $code = Invoke-Hidden $ctl @("-D", "`"$pgData`"", "-l", "`"$logs\postgres.log`"", "-o", "`"-p $pgPort -c listen_addresses=127.0.0.1`"", "-w", "start")
            if ($code -ne 0) { throw "PostgreSQL did not start, see logs\postgres.log" }
        }
        $pgCtl = $ctl
        if ($firstRun) {
            & "$PSScriptRoot\db-limit-rights.ps1" -EnvFile $envFile
            $env:DATABASE_URL = [regex]::Match([IO.File]::ReadAllText($envFile), '(?m)^\s*DATABASE_URL=(\S+)').Groups[1].Value
        }
    }

    # --- services; they listen on 127.0.0.1 only
    $env:PYTHONUTF8 = "1"
    $env:FRAUDGUARD_MODEL = "artifacts/model.joblib"
    $env:API_HOST = "127.0.0.1"
    $env:API_PORT = "8080"
    $env:ML_SERVICE_URL = "http://127.0.0.1:8000"
    $env:CORS_ORIGIN = "http://localhost:5173"
    $env:VITE_API_URL = "http://localhost:8080" # not 127.0.0.1: the sign-in cookie needs the same host as the page
    $env:VITE_USE_MOCK = "false"
    Start-Service_ "ml" $python "-m uvicorn fraudguard_ml.service:app --host 127.0.0.1 --port 8000" $ml

    Write-Host "Building the backend"
    Push-Location $backend
    try { & $go build -o "bin\api.exe" ./cmd/api; if ($LASTEXITCODE -ne 0) { throw "The backend was not built." } } finally { Pop-Location }
    Start-Service_ "backend" "$backend\bin\api.exe" "serve" $backend

    if (-not (Test-Path "$frontend\node_modules")) {
        Write-Host "Installing frontend packages"
        $env:Path = (Split-Path $node) + ";" + $env:Path
        Push-Location $frontend
        try { & npm.cmd ci --no-audit --no-fund; if ($LASTEXITCODE -ne 0) { throw "npm ci failed." } } finally { Pop-Location }
    }
    Start-Service_ "frontend" $node "node_modules/vite/bin/vite.js --port 5173 --strictPort" $frontend

    Wait-Url "The backend" "http://127.0.0.1:8080/readyz" 90
    Wait-Url "The frontend" "http://localhost:5173" 60
    Write-Host ""
    Write-Host "FraudGuard is running: http://localhost:5173   (press Ctrl+C to stop)" -ForegroundColor Green
    if (-not $NoBrowser) { Start-Process "http://localhost:5173" }
    while ($true) {
        foreach ($s in $started) { if ($s.Process.HasExited) { throw "$($s.Name) stopped, see logs\$($s.Name).log and logs\$($s.Name).err.log" } }
        Start-Sleep 1
    }
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
} finally {
    foreach ($s in $started) { if (-not $s.Process.HasExited) { Stop-Process -Id $s.Process.Id -Force -ErrorAction SilentlyContinue } }
    if ($pgCtl) { $null = Invoke-Hidden $pgCtl @("-D", "`"$pgData`"", "-m", "fast", "stop") }
    Write-Host "Stopped."
}
