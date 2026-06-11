# 一键启动本地前后端（加载 .env，默认 profile=dev）
param(
    [switch]$SkipBackend,
    [switch]$SkipFrontend
)

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$EnvFile = Join-Path $Root ".env"

if (-not (Test-Path $EnvFile)) {
    Copy-Item (Join-Path $Root ".env.example") $EnvFile
    Write-Host "已创建 .env"
}

# dev 元库以 application-dev.yml 为准，不加载 .env 中的 DB_*（避免覆盖本地配置）
$skipEnv = @('DB_USER', 'DB_PASSWORD', 'DB_HOST', 'DB_PORT', 'DB_NAME')
Get-Content $EnvFile | ForEach-Object {
    $line = $_.Trim()
    if ($line -eq "" -or $line.StartsWith("#")) { return }
    $idx = $line.IndexOf("=")
    if ($idx -gt 0) {
        $name = $line.Substring(0, $idx).Trim()
        if ($skipEnv -contains $name) { return }
        $value = $line.Substring($idx + 1).Trim()
        Set-Item -Path "env:$name" -Value $value
    }
}

if (-not $env:SPRING_PROFILES_ACTIVE) { $env:SPRING_PROFILES_ACTIVE = "dev" }
if (-not $env:SERVER_PORT) { $env:SERVER_PORT = "8080" }
if (-not $env:FRONTEND_PORT) { $env:FRONTEND_PORT = "5173" }
if (-not $env:EASYBI_CORS_ORIGINS) {
    $env:EASYBI_CORS_ORIGINS = "http://localhost:$($env:FRONTEND_PORT)"
}
if (-not $env:VITE_SERVER_PORT) { $env:VITE_SERVER_PORT = $env:SERVER_PORT }

Write-Host "SPRING_PROFILES_ACTIVE=$env:SPRING_PROFILES_ACTIVE"
Write-Host "SERVER_PORT=$env:SERVER_PORT  FRONTEND_PORT=$env:FRONTEND_PORT"
Write-Host "EASYBI_CORS_ORIGINS=$env:EASYBI_CORS_ORIGINS"
Write-Host "MySQL: application-dev.yml -> spring.datasource"

if (-not $SkipBackend) {
    Start-Process powershell -ArgumentList @(
        "-NoExit", "-Command",
        "Set-Location '$Root'; `$env:SPRING_PROFILES_ACTIVE='dev'; `$env:SERVER_PORT='$($env:SERVER_PORT)'; `$env:EASYBI_CORS_ORIGINS='$($env:EASYBI_CORS_ORIGINS)'; mvn -f easybi-server/pom.xml spring-boot:run"
    ) -WindowStyle Normal
    Write-Host "后端已在新窗口启动"
}

if (-not $SkipFrontend) {
    Start-Process powershell -ArgumentList @(
        "-NoExit", "-Command",
        "Set-Location '$Root\easybi-frontend'; `$env:SERVER_PORT='$($env:SERVER_PORT)'; `$env:FRONTEND_PORT='$($env:FRONTEND_PORT)'; `$env:VITE_SERVER_PORT='$($env:VITE_SERVER_PORT)'; npm run dev"
    ) -WindowStyle Normal
    Write-Host "前端已在新窗口启动 → http://localhost:$($env:FRONTEND_PORT)"
}

Write-Host ""
Write-Host "若连接失败：请核对 application-dev.yml 中 spring.datasource 与 Navicat 一致"
Write-Host "dev 演示账号：后端首次启动后 DevSeedUserBootstrap 创建 admin/admin123、viewer/viewer123"
