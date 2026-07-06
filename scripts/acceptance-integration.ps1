# 前后端联调验收（含近期修复：preview / 发布 / 筛选器 widgetId）
# 前置：.\scripts\start-dev.ps1 已启动 dev profile 后端（DevSeedUserBootstrap 提供 admin/viewer）
$ErrorActionPreference = "Stop"
if (-not $env:SERVER_PORT) { $env:SERVER_PORT = "8080" }
if (-not $env:FRONTEND_PORT) { $env:FRONTEND_PORT = "5173" }
$Base = "http://localhost:$($env:SERVER_PORT)"
$Front = "http://localhost:$($env:FRONTEND_PORT)"
$DashId = "dashboard-sales"
$results = @()

function Add-Result($step, $name, $ok, $detail) {
    $script:results += [pscustomobject]@{ Step = $step; Name = $name; Ok = $ok; Detail = $detail }
}

function Invoke-Api {
    param(
        [string]$Method = "Get",
        [string]$Path,
        [hashtable]$Headers = @{},
        $Body = $null,
        [int]$TimeoutSec = 90
    )
    $uri = "$Base$Path"
    $params = @{
        Uri             = $uri
        Method          = $Method
        Headers         = $Headers
        UseBasicParsing = $true
        TimeoutSec      = $TimeoutSec
    }
    if ($null -ne $Body) {
        $params.ContentType = "application/json"
        if ($Body -is [string]) { $params.Body = $Body }
        else { $params.Body = ($Body | ConvertTo-Json -Depth 30 -Compress) }
    }
    try {
        $r = Invoke-WebRequest @params
        $json = $r.Content | ConvertFrom-Json
        return @{ Status = $r.StatusCode; Json = $json; Headers = $r.Headers; Error = $false }
    }
    catch {
        $resp = $_.Exception.Response
        if ($resp) {
            $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
            $text = $reader.ReadToEnd()
            try { $json = $text | ConvertFrom-Json } catch { $json = @{ message = $text } }
            return @{ Status = [int]$resp.StatusCode; Json = $json; Headers = @{}; Error = $true }
        }
        throw
    }
}

Write-Host "=== EasyBI 前后端联调 ($Base + $Front) ===" -ForegroundColor Cyan

# I0 health
$h = Invoke-Api -Path "/api/v1/health"
Add-Result "I0" "backend health" ((-not $h.Error) -and $h.Json.code -eq 0) $h.Json.data.status

# I1 Vite proxy -> backend
try {
    $px = Invoke-WebRequest "$Front/api/v1/health" -UseBasicParsing -TimeoutSec 10
    $pxj = $px.Content | ConvertFrom-Json
    Add-Result "I1" "frontend proxy /api" ($pxj.code -eq 0) "HTTP $($px.StatusCode)"
}
catch {
    Add-Result "I1" "frontend proxy /api" $false $_.Exception.Message
}

$login = Invoke-Api -Method Post -Path "/api/v1/auth/login" -Body @{ username = "admin"; password = "admin123" }
if ($login.Error -or $login.Json.code -ne 0) {
    Write-Host "admin login failed" -ForegroundColor Red
    $results | Format-Table
    exit 1
}
$authH = @{ Authorization = "Bearer $($login.Json.data.accessToken)" }

# I2 designer SPA
try {
    $fe = Invoke-WebRequest "$Front/dashboards/$DashId/design" -UseBasicParsing -TimeoutSec 12
    Add-Result "I2" "designer route" ($fe.StatusCode -eq 200) "HTTP $($fe.StatusCode)"
}
catch {
    Add-Result "I2" "designer route" $false $_.Exception.Message
}

# I3 load dashboard
$get = Invoke-Api -Path "/api/v1/dashboards/$DashId" -Headers $authH
$okGet = (-not $get.Error) -and $get.Json.code -eq 0
Add-Result "I3" "GET dashboard" $okGet $(if ($okGet) { "v$($get.Json.data.version) charts=$($get.Json.data.charts.Count)" } else { "fail" })

# I4 batch query（无筛选，与 demo 验收一致）
$dq = Invoke-Api -Method Post -Path "/api/v1/query/dashboard/$DashId" -Headers $authH -Body @{} -TimeoutSec 90
$withData = 0
if ((-not $dq.Error) -and $dq.Json.code -eq 0) {
    foreach ($c in $dq.Json.data) { if ($c.rows.Count -gt 0) { $withData++ } }
}
Add-Result "I4" "dashboard query (auth)" ($withData -ge 4) "with_data=$withData"

# I4b 全局筛选生效（华东仅 KPI 有聚合结果）
$dqF = Invoke-Api -Method Post -Path "/api/v1/query/dashboard/$DashId" -Headers $authH -Body @{
    runtimeFilters = @(@{ fieldName = "region"; op = "eq"; value = "华东" })
} -TimeoutSec 90
$kpiRows = 0
$barRows = -1
if ((-not $dqF.Error) -and $dqF.Json.code -eq 0) {
    foreach ($c in $dqF.Json.data) {
        if ($c.chartId -eq "chart-kpi") { $kpiRows = $c.rows.Count }
        if ($c.chartId -eq "chart-bar") { $barRows = $c.rows.Count }
    }
}
Add-Result "I4b" "runtime filter narrows data" ($kpiRows -ge 1 -and $barRows -eq 0) "kpi=$kpiRows bar=$barRows"

# I5 POST /query/preview (designer draft)
if ($okGet) {
    $bar = $get.Json.data.charts | Where-Object { $_.id -eq "chart-bar" } | Select-Object -First 1
    $prev = Invoke-Api -Method Post -Path "/api/v1/query/preview" -Headers $authH -Body @{
        chartId    = $bar.id
        datasetId  = $bar.datasetId
        chartType  = $bar.chartType
        chartConfig = $bar.config
    } -TimeoutSec 60
    $prevOk = (-not $prev.Error) -and $prev.Json.code -eq 0 -and $prev.Json.data.rows.Count -gt 0
    Add-Result "I5" "query/preview chart-bar" $prevOk "rows=$(if ($prevOk) { $prev.Json.data.rows.Count } else { 0 })"
}

# I6–I9 公开链接（须登录；token 来自已发布盘或现场 publish）
$publishToken = $null
if ($okGet -and $get.Json.data.publishToken) {
    $publishToken = $get.Json.data.publishToken
}
if (-not $publishToken) {
    $pubResp = Invoke-Api -Method Post -Path "/api/v1/dashboards/$DashId/publish" -Headers $authH -Body @{}
    if ((-not $pubResp.Error) -and $pubResp.Json.code -eq 0) {
        $publishToken = $pubResp.Json.data.publishToken
    }
}

if ($publishToken) {
    $pubGetAnon = Invoke-Api -Path "/api/v1/public/dashboards/$publishToken"
    Add-Result "I6" "public GET requires auth" ($pubGetAnon.Error -and $pubGetAnon.Status -eq 401) "HTTP $($pubGetAnon.Status)"

    $pubQAnon = Invoke-Api -Method Post -Path "/api/v1/public/dashboards/$publishToken/query" -Body @{} -TimeoutSec 90
    Add-Result "I7" "public query requires auth" ($pubQAnon.Error -and $pubQAnon.Status -eq 401) "HTTP $($pubQAnon.Status)"

    $pubQAuth = Invoke-Api -Method Post -Path "/api/v1/public/dashboards/$publishToken/query" -Headers $authH -Body @{} -TimeoutSec 90
    $pubAuthOk = (-not $pubQAuth.Error) -and $pubQAuth.Json.code -eq 0 -and $pubQAuth.Json.data.Count -ge 3
    Add-Result "I8" "public query + JWT" $pubAuthOk "charts=$($pubQAuth.Json.data.Count)"

    $pubGetAuth = Invoke-Api -Path "/api/v1/public/dashboards/$publishToken" -Headers $authH
    $pubMetaOk = (-not $pubGetAuth.Error) -and $pubGetAuth.Json.code -eq 0 -and $pubGetAuth.Json.data.id -eq $DashId
    Add-Result "I9" "public GET + JWT" $pubMetaOk $(if ($pubMetaOk) { "name=$($pubGetAuth.Json.data.name)" } else { "fail" })
} else {
    Add-Result "I6" "public GET requires auth" $false "no publishToken"
    Add-Result "I7" "public query requires auth" $false "no publishToken"
    Add-Result "I8" "public query + JWT" $false "no publishToken"
    Add-Result "I9" "public GET + JWT" $false "no publishToken"
}

Write-Host ""
$results | Format-Table Step, Name, Ok, Detail -AutoSize
$failed = @($results | Where-Object { -not $_.Ok })
if ($failed.Count -gt 0) {
    Write-Host "FAILED $($failed.Count)" -ForegroundColor Red
    exit 1
}
Write-Host "ALL PASSED ($($results.Count))" -ForegroundColor Green
exit 0
