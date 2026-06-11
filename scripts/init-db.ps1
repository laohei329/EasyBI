# Run Flyway migrations (db/migration/<vendor>/ per JDBC URL) without starting Spring Boot.
# Usage: .\scripts\init-db.ps1
#        .\scripts\init-db.ps1 -Password 'secret' -Vendor postgresql -Port 5432 -User postgres
param(
    [string]$Password,
    [string]$User,
    [string]$DbHost = "127.0.0.1",
    [int]$Port,
    [string]$Database = "easybi",
    [ValidateSet('mysql', 'postgresql', 'oracle', 'sqlserver', 'auto')]
    [string]$Vendor = 'auto'
)

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot

$metadataUrl = $env:METADATA_JDBC_URL
if ($metadataUrl) {
    if ($metadataUrl -match '(?i)^jdbc:postgresql:') { $Vendor = 'postgresql' }
    elseif ($metadataUrl -match '(?i)^jdbc:(mysql|mariadb):') { $Vendor = 'mysql' }
    elseif ($metadataUrl -match '(?i)^jdbc:oracle:') { $Vendor = 'oracle' }
    elseif ($metadataUrl -match '(?i)^jdbc:(sqlserver|microsoft:sqlserver):') { $Vendor = 'sqlserver' }
}

if ($Vendor -eq 'auto') { $Vendor = 'mysql' }
if (-not $Port) {
    switch ($Vendor) {
        'postgresql' { $Port = 5432 }
        'oracle' { $Port = 1521 }
        'sqlserver' { $Port = 1433 }
        default { $Port = 3306 }
    }
}
if (-not $User -and $env:METADATA_JDBC_USER) {
    $User = $env:METADATA_JDBC_USER
}
if (-not $User) {
    switch ($Vendor) {
        'postgresql' { $User = 'postgres' }
        'oracle' { $User = 'easybi' }
        'sqlserver' { $User = 'sa' }
        default { $User = 'root' }
    }
}

if (-not $Password) { $Password = $env:METADATA_JDBC_PASSWORD }
if (-not $Password) {
    Write-Host "Set METADATA_JDBC_PASSWORD env or -Password" -ForegroundColor Yellow
    exit 1
}

if ($metadataUrl) {
    $jdbc = $metadataUrl
} elseif ($Vendor -eq 'postgresql') {
    $jdbc = "jdbc:postgresql://${DbHost}:${Port}/${Database}"
} elseif ($Vendor -eq 'oracle') {
    $jdbc = "jdbc:oracle:thin:@//${DbHost}:${Port}/${Database}"
} elseif ($Vendor -eq 'sqlserver') {
    $jdbc = "jdbc:sqlserver://${DbHost}:${Port};databaseName=${Database};encrypt=false;trustServerCertificate=true"
} else {
    $jdbc = "jdbc:mysql://${DbHost}:${Port}/${Database}?useUnicode=true&characterEncoding=utf8&serverTimezone=UTC&allowPublicKeyRetrieval=true&useSSL=false"
}

$flywayDir = switch ($Vendor) {
    'postgresql' { 'postgresql' }
    'oracle'     { 'oracle' }
    'sqlserver'  { 'sqlserver' }
    default      { 'mysql' }
}
Write-Host "Flyway migrate ($Vendor): ${Database}@${DbHost}:${Port} as $User" -ForegroundColor Cyan

Push-Location (Join-Path $repoRoot "easybi-server")
try {
    $env:FLYWAY_URL = $jdbc
    $env:FLYWAY_USER = $User
    $env:FLYWAY_PASSWORD = $Password
    $env:FLYWAY_LOCATIONS = "filesystem:src/main/resources/db/migration/$flywayDir"
    mvn -q flyway:migrate "-Dflyway.locations=filesystem:src/main/resources/db/migration/$flywayDir"
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    Write-Host "Done ($Vendor). dev: DevSeedUserBootstrap provides admin/viewer demo accounts." -ForegroundColor Green
}
finally {
    Pop-Location
}
