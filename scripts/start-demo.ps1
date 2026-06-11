# 本地演示环境：Flyway 迁移 + 启动说明（元库 vendor 由 METADATA_JDBC_* 决定，默认 MySQL）
$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot

$envFile = Join-Path $repoRoot ".env"
if (-not (Test-Path $envFile)) {
    Copy-Item (Join-Path $repoRoot ".env.example") $envFile
    Write-Host "已创建 .env — 请编辑 METADATA_JDBC_PASSWORD 后重新运行" -ForegroundColor Yellow
    exit 1
}

# 加载 .env（简单 KEY=VALUE，不覆盖已设环境变量）
Get-Content $envFile | ForEach-Object {
    if ($_ -match '^\s*([^#][^=]+)=(.*)$') {
        $key = $Matches[1].Trim()
        $val = $Matches[2].Trim().Trim('"').Trim("'")
        if ([string]::IsNullOrEmpty($val)) { return }
        $existing = [Environment]::GetEnvironmentVariable($key, 'Process')
        if ([string]::IsNullOrEmpty($existing)) {
            Set-Item -Path "Env:$key" -Value $val
        }
    }
}

if (-not $env:METADATA_JDBC_PASSWORD) {
    Write-Host "请在 .env 中设置 METADATA_JDBC_PASSWORD，或 export 该环境变量" -ForegroundColor Yellow
    exit 1
}

$vendor = 'mysql'
$url = $env:METADATA_JDBC_URL
if ($url -match '(?i)^jdbc:postgresql:') { $vendor = 'postgresql' }
elseif ($url -match '(?i)^jdbc:oracle:') { $vendor = 'oracle' }
elseif ($url -match '(?i)^jdbc:(sqlserver|microsoft:sqlserver):') { $vendor = 'sqlserver' }

Write-Host "初始化元库（Flyway, vendor=$vendor）..." -ForegroundColor Cyan
& (Join-Path $repoRoot "scripts\init-db.ps1")
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "演示环境已就绪（vendor=$vendor）：" -ForegroundColor Green
switch ($vendor) {
    'postgresql' { Write-Host "  PostgreSQL  见 METADATA_JDBC_URL  库 easybi（V1 含销售概览演示）" }
    'oracle' { Write-Host "  Oracle  见 METADATA_JDBC_URL  用户 easybi（V1 含销售概览演示）" }
    'sqlserver' { Write-Host "  SQL Server  见 METADATA_JDBC_URL  库 easybi（V1 含销售概览演示）" }
    default { Write-Host "  MySQL   localhost:3306  库 easybi（V1 含销售概览演示）" }
}
Write-Host ""
Write-Host "下一步："
Write-Host "  .\scripts\start-dev.ps1   启动前后端（dev profile 下 DevSeedUserBootstrap 补 admin/viewer）"
Write-Host "  登录 admin/admin123 或 viewer/viewer123，打开「销售概览」"
Write-Host ""
Write-Host "重置元库: .\scripts\reset-local-db.ps1  然后再次 init-db 或本脚本"
Write-Host "可选验收: .\scripts\acceptance-integration.ps1（需前后端已启动）"
