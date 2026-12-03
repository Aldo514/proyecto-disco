<#
.SYNOPSIS
    Arranca Proyecto Disco en local: la API (.NET) y el frontend (Vite), cada uno en su propia ventana.

.DESCRIPTION
    Uso, desde la carpeta del proyecto:
        .\dev.ps1               # arranca API + frontend y abre el navegador
        .\dev.ps1 -NoBrowser    # igual, pero sin abrir el navegador

    Para pararlo todo, cierra las dos ventanas (o pulsa Ctrl+C en cada una).

    Requisitos (una sola vez): base de datos y user-secrets configurados según backend/README.md.
#>
param(
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'

# $PSScriptRoot = carpeta donde está este script (la raíz del proyecto), da igual desde dónde se ejecute.
$root     = $PSScriptRoot
$apiPath  = Join-Path $root 'backend\src\ProyectoDisco.Api'
$webPath  = Join-Path $root 'frontend'
$apiUrl   = 'http://localhost:5148'
$webUrl   = 'http://localhost:5173'

# Comprueba si un puerto local ya está en uso (por ejemplo, si ya tienes la API abierta).
function Test-PortInUse([int]$Port) {
    $null -ne (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

# Comprueba que PostgreSQL está en marcha: sin base de datos la API arranca pero falla al consultar.
$pg = Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($null -eq $pg) {
    Write-Warning 'No encuentro el servicio de PostgreSQL. ¿Está instalado?'
} elseif ($pg.Status -ne 'Running') {
    Write-Warning "El servicio $($pg.Name) está parado. Arráncalo con: Start-Service $($pg.Name) (como administrador)."
}

# --- API ---
if (Test-PortInUse 5148) {
    Write-Host "La API ya está en marcha en $apiUrl" -ForegroundColor Yellow
} else {
    Write-Host 'Arrancando la API...' -ForegroundColor Cyan
    # Start-Process abre una ventana nueva de PowerShell; -NoExit la mantiene abierta para ver los logs.
    Start-Process powershell -WorkingDirectory $apiPath -ArgumentList @(
        '-NoExit', '-Command',
        "`$Host.UI.RawUI.WindowTitle = 'Proyecto Disco - API'; dotnet watch --launch-profile http"
    )
}

# --- Frontend ---
if (Test-PortInUse 5173) {
    Write-Host "El frontend ya está en marcha en $webUrl" -ForegroundColor Yellow
} else {
    Write-Host 'Arrancando el frontend...' -ForegroundColor Cyan
    # Si es la primera vez (o tras clonar el repositorio) no existe node_modules: instalamos dependencias.
    $install = if (Test-Path (Join-Path $webPath 'node_modules')) { '' } else { 'npm install; ' }
    Start-Process powershell -WorkingDirectory $webPath -ArgumentList @(
        '-NoExit', '-Command',
        "`$Host.UI.RawUI.WindowTitle = 'Proyecto Disco - Frontend'; ${install}npm run dev"
    )
}

# --- Navegador ---
if (-not $NoBrowser) {
    Write-Host 'Esperando a que el frontend responda...' -ForegroundColor Cyan
    for ($i = 0; $i -lt 60; $i++) {
        try {
            Invoke-WebRequest $webUrl -UseBasicParsing -TimeoutSec 2 | Out-Null
            Start-Process $webUrl
            break
        } catch {
            Start-Sleep -Seconds 1
        }
    }
}

Write-Host ''
Write-Host "Aplicación: $webUrl" -ForegroundColor Green
Write-Host "API (Scalar): $apiUrl/scalar" -ForegroundColor Green
Write-Host 'Para parar: cierra las ventanas "Proyecto Disco - API" y "Proyecto Disco - Frontend".'
