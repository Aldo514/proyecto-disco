<#
.SYNOPSIS
    Publica Proyecto Disco (frontend + API) en una carpeta lista para copiar al servidor.

.DESCRIPTION
    1. Compila el frontend con Vite (npm ci + npm run build), usando la variable VITE_BASE_PATH para que
       los enlaces a los assets lleven el prefijo de la URL (p. ej. /aldo/).
    2. Copia frontend\dist a <Output>\wwwroot (la API sirve esa carpeta).
    3. Publica la API con "dotnet publish" (framework-dependent).

    El resultado queda en <Output> (por defecto artifacts\publish, ignorado por git); el repositorio no se ensucia.

    Framework-dependent (--self-contained false): la carpeta solo trae NUESTRO codigo y exige que el
    servidor tenga instalado el runtime ASP.NET Core 10 (o usar una imagen Docker que ya lo incluya).
    Pesa poco y se actualiza con el runtime. Self-contained incluiria el runtime dentro (~70 MB)
    y no haria falta instalar nada, pero hay que republicar para recibir parches de seguridad de .NET.

.PARAMETER PathBase
    Prefijo de la URL donde colgara la app. "/aldo" para https://chobos.es/aldo/; "/" para la raiz.

.PARAMETER Runtime
    Sistema/arquitectura del servidor: linux-x64, linux-arm64 o win-x64.

.PARAMETER Output
    Carpeta de salida.

.EXAMPLE
    .\scripts\publish.ps1 -PathBase "/aldo" -Runtime linux-arm64
#>
param(
    [string]$PathBase = "/",
    [ValidateSet("linux-x64", "linux-arm64", "win-x64")]
    [string]$Runtime = "linux-x64",
    [string]$Output = "artifacts\publish"
)

# Ojo: en PowerShell 5.1 Stop convierte en error cualquier texto que un programa externo (npm) escriba
# por stderr, incluso simples avisos. Por eso se deja Continue y se comprueba $LASTEXITCODE a mano.
$ErrorActionPreference = "Continue"

$root = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $root "frontend"
$apiProject = Join-Path $root "backend\src\ProyectoDisco.Api\ProyectoDisco.Api.csproj"
if (-not [System.IO.Path]::IsPathRooted($Output)) { $Output = Join-Path $root $Output }

# VITE_BASE_PATH debe llevar barra inicial y final: "/aldo/" (o "/" para la raiz).
$base = $PathBase.Trim().Trim("/")
if ($base.Length -eq 0) { $viteBase = "/" } else { $viteBase = "/$base/" }
Write-Host "Ruta base del frontend: $viteBase | Runtime: $Runtime | Salida: $Output" -ForegroundColor Cyan

# Una salida anterior se borra para no mezclar archivos viejos (p. ej. assets con hash antiguos).
if (Test-Path $Output) { Remove-Item -Recurse -Force $Output }

# --- 1. Frontend ---
Push-Location $frontend
try {
    $env:VITE_BASE_PATH = $viteBase
    # npm ci = instalacion limpia y reproducible desde package-lock.json
    npm ci
    if ($LASTEXITCODE -ne 0) { throw "npm ci fallo (codigo $LASTEXITCODE)" }
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "npm run build fallo (codigo $LASTEXITCODE)" }
}
finally {
    Remove-Item Env:\VITE_BASE_PATH -ErrorAction SilentlyContinue
    Pop-Location
}

# --- 2. API ---
dotnet publish $apiProject -c Release -r $Runtime --self-contained false -o $Output
if ($LASTEXITCODE -ne 0) { throw "dotnet publish fallo (codigo $LASTEXITCODE)" }

# --- 3. Copiar el frontend compilado a wwwroot ---
$wwwroot = Join-Path $Output "wwwroot"
if (Test-Path $wwwroot) { Remove-Item -Recurse -Force $wwwroot }
New-Item -ItemType Directory -Force $wwwroot | Out-Null
Copy-Item -Path (Join-Path $frontend "dist\*") -Destination $wwwroot -Recurse -Force

Write-Host ""
Write-Host "Publicado en: $Output" -ForegroundColor Green
Write-Host "En el servidor hace falta el runtime ASP.NET Core 10 (o Docker). Ver backend\README.md, seccion Produccion."
