# EasyBI 开发脚本 — Windows PowerShell（本地 MySQL，无 Docker）
param(
    [Parameter(Position = 0)]
    [ValidateSet("init-db", "start", "help")]
    [string]$Command = "help"
)

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)

switch ($Command) {
    "init-db" {
        & (Join-Path $Root "scripts\init-db.ps1")
    }
    "start" {
        & (Join-Path $Root "scripts\start-dev.ps1")
    }
    default {
        Write-Host "Usage: .\scripts\dev.ps1 {init-db|start|help}"
        Write-Host ""
        Write-Host "  init-db  Flyway V1（需本地元库，账号见 application-dev.yml）"
        Write-Host "  start    启动前后端（新窗口，dev profile）"
        Write-Host ""
        Write-Host "演示账号（须先 start；DevSeedUserBootstrap 补回）: admin/admin123, viewer/viewer123"
    }
}
