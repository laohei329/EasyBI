# 为 EasyBI 本地开发放行 Windows 防火墙（需「以管理员身份运行」）
# 用法：右键 PowerShell -> 以管理员身份运行 -> .\scripts\open-firewall-dev.ps1

$ErrorActionPreference = 'Stop'

if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
        [Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host '请右键 PowerShell，选择「以管理员身份运行」后再执行本脚本。' -ForegroundColor Red
    exit 1
}

$rules = @(
    @{ Name = 'EasyBI Frontend Dev 5173'; Port = 5173 },
    @{ Name = 'EasyBI Backend Dev 8080'; Port = 8080 }
)

foreach ($rule in $rules) {
    $existing = Get-NetFirewallRule -DisplayName $rule.Name -ErrorAction SilentlyContinue
    if ($existing) {
        Enable-NetFirewallRule -DisplayName $rule.Name | Out-Null
        Write-Host "已启用规则: $($rule.Name)"
        continue
    }

    New-NetFirewallRule `
        -DisplayName $rule.Name `
        -Direction Inbound `
        -Action Allow `
        -Protocol TCP `
        -LocalPort $rule.Port `
        -Profile Any | Out-Null
    Write-Host "已创建规则: $($rule.Name) (TCP $($rule.Port))"
}

Write-Host ''
Write-Host '防火墙已放行。同事访问: http://<你的IPv4>:5173' -ForegroundColor Green
Write-Host '查看 IPv4: ipconfig | findstr IPv4'
