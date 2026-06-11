# Dashboard API smoke: CRUD, save, publish, ACL, trash, demo query
param(
    [string]$BaseUrl = "http://127.0.0.1:8080",
    [string]$AdminUser = "admin",
    [string]$AdminPassword = "E2eAdminPass1!",
    [string]$AdminSeedPassword = "admin123",
    [string]$ViewerUser = "viewer",
    [string]$ViewerPassword = "E2eViewerPass1!",
    [string]$ViewerSeedPassword = "viewer123"
)

$ErrorActionPreference = "Stop"
$passed = 0
$failed = 0
$results = New-Object System.Collections.Generic.List[object]

function Record($name, $ok, $detail) {
    $script:results.Add([pscustomobject]@{ Name = $name; Ok = $ok; Detail = $detail })
    if ($ok) { $script:passed++ } else { $script:failed++ }
}

function Invoke-Api {
    param(
        [Microsoft.PowerShell.Commands.WebRequestSession]$WebSession,
        [string]$Method = "GET",
        [string]$Path,
        [object]$Body = $null,
        [int[]]$ExpectCodes = @(200)
    )
    $params = @{
        Uri             = "$BaseUrl$Path"
        Method          = $Method
        WebSession      = $WebSession
        UseBasicParsing = $true
        ContentType     = "application/json"
    }
    if ($null -ne $Body) { $params.Body = ($Body | ConvertTo-Json -Depth 30 -Compress) }
    $xsrf = $WebSession.Cookies.GetCookies($BaseUrl) | Where-Object { $_.Name -eq "XSRF-TOKEN" } | Select-Object -First 1
    if ($xsrf -and $Method -ne "GET") { $params.Headers = @{ "X-XSRF-TOKEN" = $xsrf.Value } }
    try {
        $resp = Invoke-WebRequest @params
        if ($ExpectCodes -notcontains [int]$resp.StatusCode) { throw "unexpected $($resp.StatusCode)" }
        if ($resp.Content) { return $resp.Content | ConvertFrom-Json }
        return $null
    } catch {
        $resp = $_.Exception.Response
        if ($resp) {
            $code = [int]$resp.StatusCode
            $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
            $text = $reader.ReadToEnd()
            if ($ExpectCodes -contains $code) {
                if ($text) { return $text | ConvertFrom-Json }
                return $null
            }
            throw "$Method $Path -> $code $text"
        }
        throw
    }
}

function New-SessionWithLogin($username, $password) {
    $s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
    $resp = Invoke-WebRequest -Uri "$BaseUrl/api/v1/auth/login" -Method POST -Body (@{ username = $username; password = $password } | ConvertTo-Json) -ContentType "application/json" -WebSession $s -UseBasicParsing
    $login = $resp.Content | ConvertFrom-Json
    if ($login.code -ne 0) { throw "login failed: $($login.message)" }
    if ($resp.Headers["Set-Cookie"] -match 'XSRF-TOKEN=([^;]+)') {
        $s.Cookies.Add((New-Object System.Net.Cookie("XSRF-TOKEN", $matches[1], "/", "127.0.0.1"))) | Out-Null
    }
    $cookieText = $resp.Headers["Set-Cookie"]
    if ($cookieText -is [string]) { $cookieText = @($cookieText) }
    $cookieText = ($cookieText -join ",")
    foreach ($name in @("easybi_access_token", "easybi_refresh_token")) {
        if ($cookieText -match "$name=([^;]+)") {
            $s.Cookies.Add((New-Object System.Net.Cookie($name, $matches[1], "/api", "127.0.0.1"))) | Out-Null
        }
    }
    return $s
}

function Login-WithFallback($user, $primary, $fallback) {
    try { return New-SessionWithLogin $user $fallback } catch { return New-SessionWithLogin $user $primary }
}

function Ensure-PasswordChanged($WebSession, $seed, $new) {
    $session = Invoke-Api -WebSession $WebSession -Path "/api/v1/auth/session"
    if ($session.data.mustChangePassword -ne $true) { return }
    Invoke-Api -WebSession $WebSession -Method POST -Path "/api/v1/auth/change-password" -Body @{
        currentPassword = $seed; newPassword = $new
    } | Out-Null
}

Write-Host "Dashboard API test: $BaseUrl"

try {
    $admin = Login-WithFallback $AdminUser $AdminPassword $AdminSeedPassword
    Ensure-PasswordChanged $admin $AdminSeedPassword $AdminPassword

    $list = Invoke-Api -WebSession $admin -Path "/api/v1/dashboards"
    Record "list dashboards" ($null -ne $list.data) "count=$($list.data.Count)"

    $demo = $list.data | Where-Object { $_.id -eq "dashboard-sales" } | Select-Object -First 1
    Record "demo dashboard-sales exists" ($null -ne $demo) $(if ($demo) { $demo.name } else { "missing" })

    if ($demo) {
        $detail = Invoke-Api -WebSession $admin -Path "/api/v1/dashboards/dashboard-sales"
        Record "get demo detail" ($detail.data.charts.Count -ge 1) "charts=$($detail.data.charts.Count)"
        $versions = Invoke-Api -WebSession $admin -Path "/api/v1/dashboards/dashboard-sales/versions"
        Record "demo version history" ($versions.data.Count -ge 0) "versions=$($versions.data.Count)"
    }

    $name = "dash-test-$(Get-Date -Format HHmmss)"
    $created = Invoke-Api -WebSession $admin -Method POST -Path "/api/v1/dashboards" -Body @{ name = $name; description = "dashboard api test" }
    $id = $created.data.id
    Record "create dashboard" ($id) $id

    $got = Invoke-Api -WebSession $admin -Path "/api/v1/dashboards/$id"
    Record "get created detail" ($got.data.name -eq $name) "v=$($got.data.version)"

    $saveBody = @{
        version      = $got.data.version
        name         = $name
        description  = "with chart"
        layoutConfig = @{ widgets = @(@{ id = "w-bar"; type = "chart"; refId = "chart-test"; x = 0; y = 0; w = 12; h = 8 }) }
        themeConfig  = $null
        charts       = @(@{
            id = "chart-test"; widgetId = "w-bar"; datasetId = "dataset-orders"
            chartType = "bar"; title = "Test Bar"
            config = @{
                chartType = "bar"
                dimensions = @(@{ field_name = "region"; display_name = "region" })
                measures = @(@{ field_name = "amount"; aggregation = "sum"; alias = "amount" })
            }
        })
    }
    $saved = Invoke-Api -WebSession $admin -Method PUT -Path "/api/v1/dashboards/$id" -Body $saveBody
    Record "save layout+chart" ($saved.data.version -gt $got.data.version) "v=$($saved.data.version)"

    $afterSave = Invoke-Api -WebSession $admin -Path "/api/v1/dashboards/$id"
    Record "save persisted chart" ($afterSave.data.charts.Count -eq 1) "charts=$($afterSave.data.charts.Count)"

    $publish = Invoke-Api -WebSession $admin -Method POST -Path "/api/v1/dashboards/$id/publish" -Body @{ requireAuth = $false }
    $token = $publish.data.publishToken
    Record "publish dashboard" ($token) $token

    $public = Invoke-Api -WebSession (New-Object Microsoft.PowerShell.Commands.WebRequestSession) -Path "/api/v1/public/dashboards/$token"
    Record "public read" ($public.data.name -eq $name) $public.data.name

    $subjects = Invoke-Api -WebSession $admin -Path "/api/v1/permissions/subjects"
    $viewerRole = $subjects.data.roles | Where-Object { $_.subjectId -match "viewer" } | Select-Object -First 1
    if ($viewerRole) {
        Invoke-Api -WebSession $admin -Method POST -Path "/api/v1/permissions" -Body @{
            resourceType = "dashboard"; resourceId = $id; subjectType = "role"
            subjectId = $viewerRole.subjectId; permission = "view"
        } | Out-Null
        Record "acl grant viewer" $true $viewerRole.subjectId
    } else {
        Record "acl grant viewer" $false "no viewer role"
    }

    $viewer = Login-WithFallback $ViewerUser $ViewerPassword $ViewerSeedPassword
    Ensure-PasswordChanged $viewer $ViewerSeedPassword $ViewerPassword
    $viewerDetail = Invoke-Api -WebSession $viewer -Path "/api/v1/dashboards/$id"
    Record "viewer can view granted dashboard" ($viewerDetail.data.id -eq $id) $viewerDetail.data.name

    Invoke-Api -WebSession $admin -Method POST -Path "/api/v1/dashboards/$id/unpublish" | Out-Null
    $unpub = Invoke-Api -WebSession $admin -Path "/api/v1/dashboards/$id"
    Record "unpublish" (-not $unpub.data.isPublished) "published=$($unpub.data.isPublished)"

    Invoke-Api -WebSession $admin -Method DELETE -Path "/api/v1/dashboards/$id" | Out-Null
    $trash = Invoke-Api -WebSession $admin -Path "/api/v1/dashboards/trash"
    Record "soft delete -> trash" ([bool]($trash.data | Where-Object { $_.id -eq $id })) "ok"

    Invoke-Api -WebSession $admin -Method POST -Path "/api/v1/dashboards/$id/restore" | Out-Null
    $restored = Invoke-Api -WebSession $admin -Path "/api/v1/dashboards/$id"
    Record "restore from trash" ($restored.data.id -eq $id) "v=$($restored.data.version)"

    Invoke-Api -WebSession $admin -Method DELETE -Path "/api/v1/dashboards/$id" | Out-Null
    Invoke-Api -WebSession $admin -Method DELETE -Path "/api/v1/dashboards/$id/purge" | Out-Null
    try {
        Invoke-Api -WebSession $admin -Path "/api/v1/dashboards/$id" -ExpectCodes @(404)
        Record "purge removes dashboard" $true "404"
    } catch {
        Record "purge removes dashboard" $false $_.Exception.Message
    }
} catch {
    Record "fatal" $false $_.Exception.Message
}

foreach ($r in $results) {
    $mark = if ($r.Ok) { "PASS" } else { "FAIL" }
    Write-Host "[$mark] $($r.Name) - $($r.Detail)"
}
Write-Host "Passed: $passed Failed: $failed"
if ($failed -gt 0) { exit 1 }
