<#
.SYNOPSIS
    Local helper for building, testing, and running the Inventory Monitoring Dashboard.

.DESCRIPTION
    Wraps the backend Maven Wrapper, frontend npm scripts, and Docker Compose
    commands documented in README.md. Run from any directory:

        .\run.ps1 help
        .\run.ps1 setup
        .\run.ps1 dev
        .\run.ps1 build
        .\run.ps1 test
        .\run.ps1 verify
#>
[CmdletBinding()]
param(
    [Parameter(Position = 0)]
    [ValidateSet("setup", "dev", "backend", "frontend", "build", "test", "verify", "db", "help")]
    [string]$Task = "help",

    [Parameter(Position = 1)]
    [ValidateSet("up", "down")]
    [string]$DbAction
)

$ErrorActionPreference = "Stop"

$repoRoot = $PSScriptRoot
$backendDir = Join-Path $repoRoot "backend"
$frontendDir = Join-Path $repoRoot "frontend"
$isWindowsHost = $env:OS -eq "Windows_NT"
$mvn = if ($isWindowsHost) { Join-Path $backendDir "mvnw.cmd" } else { Join-Path $backendDir "mvnw" }
$npm = if (Get-Command "npm.cmd" -ErrorAction SilentlyContinue) { "npm.cmd" } else { "npm" }
$docker = "docker"

function Write-Step {
    param([string]$Message)

    Write-Host ""
    Write-Host "==> $Message" -ForegroundColor Cyan
}

function Write-Detail {
    param([string]$Message)

    Write-Host "    $Message" -ForegroundColor DarkGray
}

function Invoke-Native {
    param(
        [Parameter(Mandatory = $true)][string]$FilePath,
        [string[]]$Arguments = @(),
        [Parameter(Mandatory = $true)][string]$WorkingDirectory
    )

    Write-Detail ("{0} {1}" -f $FilePath, ($Arguments -join " "))
    if (-not (Get-Command $FilePath -ErrorAction SilentlyContinue)) {
        throw "Command not found: $FilePath"
    }

    Push-Location $WorkingDirectory
    $previousErrorAction = $ErrorActionPreference
    try {
        # Windows PowerShell can turn native stderr (for example Docker progress
        # or Jest summary lines) into a terminating error when
        # ErrorActionPreference is Stop. Stream both native streams through the
        # host and rely on the exit code below to detect failures.
        $ErrorActionPreference = "Continue"
        & $FilePath @Arguments 2>&1 | ForEach-Object {
            if ($_ -is [System.Management.Automation.ErrorRecord]) {
                Write-Host $_.Exception.Message
            }
            else {
                Write-Host $_
            }
        }
        $exitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $previousErrorAction
        Pop-Location
    }

    if ($null -eq $exitCode -or $exitCode -ne 0) {
        throw ("Command failed with exit code {0}: {1} {2}" -f $exitCode, $FilePath, ($Arguments -join " "))
    }
}

function Initialize-RootEnvironment {
    $envPath = Join-Path $repoRoot ".env"
    $examplePath = Join-Path $repoRoot ".env.example"

    if (Test-Path $envPath) {
        Write-Detail ".env already exists; leaving it unchanged."
        return
    }

    Copy-Item -LiteralPath $examplePath -Destination $envPath
    Write-Host "Created .env from .env.example." -ForegroundColor Yellow
    Write-Host "Fill in DB_PASSWORD, JWT_SECRET, and APP_ADMIN_PASSWORD before starting the backend." -ForegroundColor Yellow
}

function Initialize-FrontendEnvironment {
    $envPath = Join-Path $frontendDir ".env.local"
    $examplePath = Join-Path $frontendDir ".env.example"

    if (Test-Path $envPath) {
        Write-Detail "frontend\.env.local already exists; leaving it unchanged."
        return
    }

    Copy-Item -LiteralPath $examplePath -Destination $envPath
    Write-Host "Created frontend\.env.local from frontend\.env.example." -ForegroundColor Yellow
}

function Assert-RootEnvironment {
    if (-not (Test-Path (Join-Path $repoRoot ".env"))) {
        throw "Missing .env. Run .\run.ps1 setup first."
    }
}

function Assert-Environment {
    $missing = @()
    if (-not (Test-Path (Join-Path $repoRoot ".env"))) {
        $missing += ".env"
    }
    if (-not (Test-Path (Join-Path $frontendDir ".env.local"))) {
        $missing += "frontend\.env.local"
    }
    if ($missing.Count -gt 0) {
        throw ("Missing {0}. Run .\run.ps1 setup first." -f ($missing -join ", "))
    }
}

function Ensure-FrontendDependencies {
    if (-not (Test-Path (Join-Path $frontendDir "node_modules"))) {
        Write-Step "Installing frontend dependencies"
        Invoke-Native $npm @("ci") $frontendDir
    }
}

function Start-Database {
    if (-not (Get-Command $docker -ErrorAction SilentlyContinue)) {
        throw "Docker CLI not found. Install Docker Desktop or start PostgreSQL manually."
    }

    Write-Step "Starting PostgreSQL"
    Invoke-Native $docker @("compose", "up", "-d", "--wait") $repoRoot
}

function Stop-Database {
    if (-not (Get-Command $docker -ErrorAction SilentlyContinue)) {
        throw "Docker CLI not found. Install Docker Desktop or stop PostgreSQL manually."
    }

    Write-Step "Stopping PostgreSQL"
    Invoke-Native $docker @("compose", "down") $repoRoot
}

function Start-DevServers {
    Assert-Environment
    Start-Database
    Ensure-FrontendDependencies

    $shell = (Get-Process -Id $PID).Path
    $backendCommand = "& '{0}' spring-boot:run" -f $mvn
    $frontendCommand = "& '{0}' run dev" -f $npm

    Write-Step "Starting backend in a new window"
    Start-Process -FilePath $shell `
        -ArgumentList @("-NoExit", "-NoProfile", "-Command", $backendCommand) `
        -WorkingDirectory $backendDir | Out-Null

    Write-Step "Starting frontend in a new window"
    Start-Process -FilePath $shell `
        -ArgumentList @("-NoExit", "-NoProfile", "-Command", $frontendCommand) `
        -WorkingDirectory $frontendDir | Out-Null

    Write-Host ""
    Write-Host "Backend:  http://localhost:8080" -ForegroundColor Green
    Write-Host "Frontend: http://localhost:3000" -ForegroundColor Green
    Write-Host "Close the two new windows to stop the servers."
}

function Invoke-Backend {
    Assert-RootEnvironment
    Write-Step "Starting backend"
    Invoke-Native $mvn @("spring-boot:run") $backendDir
}

function Invoke-Frontend {
    Initialize-FrontendEnvironment
    Ensure-FrontendDependencies
    Write-Step "Starting frontend"
    Invoke-Native $npm @("run", "dev") $frontendDir
}

function Invoke-Build {
    Initialize-FrontendEnvironment
    Ensure-FrontendDependencies

    Write-Step "Building backend (tests skipped; use test or verify to run them)"
    Invoke-Native $mvn @("--batch-mode", "--no-transfer-progress", "clean", "package", "-DskipTests") $backendDir

    Write-Step "Building frontend"
    Invoke-Native $npm @("run", "build") $frontendDir
}

function Invoke-Tests {
    Assert-RootEnvironment
    Start-Database
    Ensure-FrontendDependencies

    Write-Step "Running backend tests"
    Invoke-Native $mvn @("--batch-mode", "--no-transfer-progress", "test") $backendDir

    Write-Step "Linting frontend"
    Invoke-Native $npm @("run", "lint") $frontendDir

    Write-Step "Type-checking frontend"
    Invoke-Native $npm @("run", "typecheck") $frontendDir

    Write-Step "Running frontend tests"
    Invoke-Native $npm @("test", "--", "--ci") $frontendDir

    Write-Step "Validating API and docs"
    Invoke-Native $npm @("run", "verify:docs") $frontendDir
}

function Show-Help {
    Write-Host "Inventory Monitoring Dashboard - local helper"
    Write-Host ""
    Write-Host "Usage: .\run.ps1 <command>"
    Write-Host ""
    Write-Host "Commands:"
    Write-Host "  setup      Copy missing env files, install frontend deps, start PostgreSQL"
    Write-Host "  dev        Start PostgreSQL, backend, and frontend in separate windows"
    Write-Host "  backend    Run Spring Boot in the current terminal"
    Write-Host "  frontend   Run the Next.js dev server in the current terminal"
    Write-Host "  build      Package the backend (tests skipped) and build the frontend"
    Write-Host "  test       Run backend tests, frontend lint, typecheck, Jest, and docs check"
    Write-Host "  verify     Run test, then build"
    Write-Host "  db up      Start PostgreSQL and wait until it is healthy"
    Write-Host "  db down    Stop PostgreSQL without deleting data"
    Write-Host "  help       Show this message"
}

switch ($Task) {
    "setup" {
        Initialize-RootEnvironment
        Initialize-FrontendEnvironment
        Write-Step "Installing frontend dependencies"
        Invoke-Native $npm @("ci") $frontendDir
        Start-Database
        Write-Host ""
        Write-Host "Setup complete. Edit .env if you have not filled in the placeholders, then run: .\run.ps1 dev" -ForegroundColor Green
    }
    "dev" {
        Start-DevServers
    }
    "backend" {
        Invoke-Backend
    }
    "frontend" {
        Invoke-Frontend
    }
    "build" {
        Invoke-Build
    }
    "test" {
        Invoke-Tests
    }
    "verify" {
        Invoke-Tests
        Invoke-Build
    }
    "db" {
        if (-not $DbAction) {
            throw "Usage: .\run.ps1 db up|down"
        }
        Assert-RootEnvironment
        if ($DbAction -eq "up") {
            Start-Database
        }
        else {
            Stop-Database
        }
    }
    default {
        Show-Help
    }
}
