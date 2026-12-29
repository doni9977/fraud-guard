# Gives the local backend its own database account without administrator rights. PostgreSQL must be running.
#   powershell -ExecutionPolicy Bypass -File scripts\db-limit-rights.ps1
# Run it once and restart the backend. The data stays as it is. DATABASE_URL in config\.env is replaced; the address
# of the administrator is kept in config\.env.admin for backups and maintenance. Neither file is in git.
param([string]$EnvFile = (Join-Path (Split-Path $PSScriptRoot -Parent) "config\.env"))
$ErrorActionPreference = "Stop"
$role = "fraudguard_app"

$text = [IO.File]::ReadAllText($EnvFile)
if ($text -notmatch '(?m)^\s*DATABASE_URL=(postgres(?:ql)?://([^:@/\s]+):([^@/\s]+)@([^:/\s]+):(\d+)/([^?\s]+)(\S*))') {
    throw "DATABASE_URL was not found in $EnvFile"
}
$url, $admin, $adminPassword, $hostName, $port, $database, $options = $Matches[1..7]
if ($admin -eq $role) { Write-Host "Already done: the backend uses $role."; exit 0 }

$psql = Join-Path $env:LOCALAPPDATA "Programs\fraudguard-tools\pgsql\bin\psql.exe"
if (-not (Test-Path $psql)) { $psql = (Get-Command psql.exe).Source }
$password = [Guid]::NewGuid().ToString("N") + [Guid]::NewGuid().ToString("N")
$sql = @"
BEGIN;
SELECT 'CREATE ROLE $role' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '$role') \gexec
ALTER ROLE $role LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD '$password';
GRANT USAGE, CREATE ON SCHEMA public TO $role;
SELECT format('ALTER TABLE public.%I OWNER TO $role', tablename) FROM pg_tables WHERE schemaname = 'public' \gexec
COMMIT;
"@
$env:PGPASSWORD = [Uri]::UnescapeDataString($adminPassword)
try {
    $sql | & $psql -X -q -v ON_ERROR_STOP=1 -h $hostName -p $port -U $admin -d $database
    if ($LASTEXITCODE -ne 0) { throw "The database refused the change, nothing was changed." }
} finally { Remove-Item Env:PGPASSWORD }

[IO.File]::WriteAllText("$EnvFile.admin", "DATABASE_URL=$url`n")
[IO.File]::WriteAllText($EnvFile, $text.Replace($url, "postgres://${role}:$password@${hostName}:$port/$database$options"))
Write-Host "Done: the backend now uses $role. Restart the backend."
