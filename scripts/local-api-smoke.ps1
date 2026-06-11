param(
    [string]$BaseUrl = "http://127.0.0.1:8080",
    [string]$AdminUser = "admin",
    [string]$AdminPassword = "E2eAdminPass1!",
    [string]$ViewerUser = "viewer",
    [string]$ViewerPassword = "E2eViewerPass1!",
    [string]$AdminSeedPassword = "admin123",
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
    $uri = "$BaseUrl$Path"
    $params = @{
        Uri             = $uri
        Method          = $Method
        WebSession      = $WebSession
        UseBasicParsing = $true
        ContentType     = "application/json"
    }
    if ($null -ne $Body) {
        $params.Body = ($Body | ConvertTo-Json -Depth 20 -Compress)
    }
    $xsrf = $WebSession.Cookies.GetCookies($BaseUrl) | Where-Object { $_.Name -eq "XSRF-TOKEN" } | Select-Object -First 1
    if ($xsrf -and $Method -ne "GET") {
        $params.Headers = @{ "X-XSRF-TOKEN" = $xsrf.Value }
    }
    try {
        $resp = Invoke-WebRequest @params
        $code = [int]$resp.StatusCode
        if ($ExpectCodes -notcontains $code) { throw "unexpected status $code" }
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
    $resp = Invoke-WebRequest -Uri "$BaseUrl/api/v1/auth/login" -Method POST -Body (@{
        username = $username
        password = $password
    } | ConvertTo-Json) -ContentType "application/json" -WebSession $s -UseBasicParsing
    $login = $resp.Content | ConvertFrom-Json
    if ($login.code -ne 0) { throw "login failed: $($login.message)" }
    if ($resp.Headers["Set-Cookie"] -match 'XSRF-TOKEN=([^;]+)') {
        $xsrf = New-Object System.Net.Cookie("XSRF-TOKEN", $matches[1], "/", "127.0.0.1")
        $s.Cookies.Add($xsrf) | Out-Null
    }
    $setCookie = $resp.Headers["Set-Cookie"]
    if ($null -eq $setCookie) { $setCookie = @() }
    elseif ($setCookie -is [string]) { $setCookie = @($setCookie) }
    $cookieText = ($setCookie -join ",")
    foreach ($name in @("easybi_access_token", "easybi_refresh_token")) {
        if ($cookieText -match "$name=([^;]+)") {
            $c = New-Object System.Net.Cookie($name, $matches[1], "/api", "127.0.0.1")
            $s.Cookies.Add($c) | Out-Null
        }
    }
    return [pscustomobject]@{ Session = $s; Data = $login.data }
}

function Ensure-PasswordChanged {
    param(
        [Microsoft.PowerShell.Commands.WebRequestSession]$WebSession,
        [string]$SeedPassword,
        [string]$NewPassword
    )
    $session = Invoke-Api -WebSession $WebSession -Path "/api/v1/auth/session"
    if ($session.data.mustChangePassword -ne $true) { return }
    Invoke-Api -WebSession $WebSession -Method POST -Path "/api/v1/auth/change-password" -Body @{
        currentPassword = $SeedPassword
        newPassword     = $NewPassword
    } | Out-Null
}

function Login-WithFallback {
    param([string]$User, [string]$Primary, [string]$Fallback)
    try {
        return New-SessionWithLogin $User $Primary
    } catch {
        return New-SessionWithLogin $User $Fallback
    }
}

Write-Host "API smoke: $BaseUrl"

try {
    $admin = Login-WithFallback $AdminUser $AdminPassword $AdminSeedPassword
    Ensure-PasswordChanged -WebSession $admin.Session -SeedPassword $AdminSeedPassword -NewPassword $AdminPassword
    $session = Invoke-Api -WebSession $admin.Session -Path "/api/v1/auth/session"
    Record "admin login + session" ($session.data.username -eq $AdminUser -and $session.data.tenantId) "tenant=$($session.data.tenantId)"
    $adminPerms = $session.data.permissions
    Record "admin dashboard:manage" ($adminPerms -contains "dashboard:manage") ($adminPerms -join ", ")
    Record "admin audit:view" ($adminPerms -contains "audit:view") "ok"

    $tenant = Invoke-Api -WebSession $admin.Session -Path "/api/v1/tenants/current"
    Record "tenant current" ($tenant.data.id) $tenant.data.name

    $tenants = Invoke-Api -WebSession $admin.Session -Path "/api/v1/tenants"
    Record "platform tenant list" ($tenants.data.Count -ge 1) "count=$($tenants.data.Count)"

    $ds = Invoke-Api -WebSession $admin.Session -Path "/api/v1/datasources"
    Record "datasource list" ($ds.data.Count -ge 1) "count=$($ds.data.Count)"

    $datasets = Invoke-Api -WebSession $admin.Session -Path "/api/v1/datasets"
    Record "dataset list" ($datasets.data.Count -ge 1) "count=$($datasets.data.Count)"

    $dashboards = Invoke-Api -WebSession $admin.Session -Path "/api/v1/dashboards"
    Record "dashboard list" ($null -ne $dashboards.data) "count=$($dashboards.data.Count)"

    $name = "api-smoke-$(Get-Date -Format HHmmss)"
    $created = Invoke-Api -WebSession $admin.Session -Method POST -Path "/api/v1/dashboards" -Body @{
        name = $name; description = "api smoke"
    }
    $dashId = $created.data.id
    Record "dashboard create" ($dashId) $dashId

    $subjects = Invoke-Api -WebSession $admin.Session -Path "/api/v1/permissions/subjects"
    Record "acl subjects" ($subjects.data.roles.Count -ge 1) "roles=$($subjects.data.roles.Count)"

    $viewerRole = $subjects.data.roles | Where-Object { $_.subjectId -match 'viewer' -or $_.label -match 'viewer' } | Select-Object -First 1
    if ($viewerRole) {
        $grant = Invoke-Api -WebSession $admin.Session -Method POST -Path "/api/v1/permissions" -Body @{
            resourceType = "dashboard"; resourceId = $dashId
            subjectType = "role"; subjectId = $viewerRole.subjectId; permission = "view"
        }
        Record "acl grant viewer" ($grant.code -eq 0) $viewerRole.subjectId
    } else {
        Record "acl grant viewer" $false "viewer role missing"
    }

    $publish = Invoke-Api -WebSession $admin.Session -Method POST -Path "/api/v1/dashboards/$dashId/publish" -Body @{ requireAuth = $false }
    $token = $publish.data.publishToken
    Record "dashboard publish" ($token) $token

    $public = Invoke-Api -WebSession (New-Object Microsoft.PowerShell.Commands.WebRequestSession) -Path "/api/v1/public/dashboards/$token"
    Record "public dashboard" ($public.data.name -eq $name) $public.data.name

    $cats = Invoke-Api -WebSession $admin.Session -Path "/api/v1/categories"
    Record "categories" ($null -ne $cats.data) "count=$($cats.data.Count)"

    $ops = Invoke-Api -WebSession $admin.Session -Path "/api/v1/audit/operations?page=1&size=5"
    Record "operation audit" ($ops.data.items.Count -ge 0) "items=$($ops.data.items.Count)"

    $queries = Invoke-Api -WebSession $admin.Session -Path "/api/v1/audit/queries?page=1&size=5"
    Record "query audit" ($queries.data.items.Count -ge 0) "ok"

    $exports = Invoke-Api -WebSession $admin.Session -Path "/api/v1/export/tasks"
    Record "export tasks" ($null -ne $exports.data) "count=$($exports.data.Count)"

    Invoke-Api -WebSession $admin.Session -Method DELETE -Path "/api/v1/dashboards/$dashId" | Out-Null
    Record "dashboard delete" $true "soft delete"

    $trash = Invoke-Api -WebSession $admin.Session -Path "/api/v1/dashboards/trash"
    Record "dashboard trash" ([bool]($trash.data | Where-Object { $_.id -eq $dashId })) "in trash"

    try {
        Invoke-Api -WebSession $admin.Session -Method POST -Path "/api/v1/dashboards/$dashId/restore" | Out-Null
        Record "dashboard restore" $true "ok"
    } catch {
        Record "dashboard restore" $false $_.Exception.Message
    }

    try {
        Invoke-Api -WebSession $admin.Session -Method DELETE -Path "/api/v1/dashboards/$dashId" | Out-Null
        Invoke-Api -WebSession $admin.Session -Method DELETE -Path "/api/v1/dashboards/$dashId/purge" | Out-Null
        Record "dashboard purge" $true "ok"
    } catch {
        Record "dashboard purge" $false $_.Exception.Message
    }

    $viewer = Login-WithFallback $ViewerUser $ViewerPassword $ViewerSeedPassword
    Ensure-PasswordChanged -WebSession $viewer.Session -SeedPassword $ViewerSeedPassword -NewPassword $ViewerPassword
    $vSession = Invoke-Api -WebSession $viewer.Session -Path "/api/v1/auth/session"
    Record "viewer login" ($vSession.data.username -eq $ViewerUser) "tenant=$($vSession.data.tenantId)"
    Record "viewer no platform:manage" (-not ($vSession.data.permissions -contains "platform:manage")) "ok"

    try {
        Invoke-Api -WebSession $viewer.Session -Path "/api/v1/audit/operations?page=1&size=1" -ExpectCodes @(403)
        Record "viewer audit denied" $true "403"
    } catch {
        Record "viewer audit denied" ($_.Exception.Message -match "403|Forbidden") $_.Exception.Message
    }

    Invoke-Api -WebSession $admin.Session -Method POST -Path "/api/v1/auth/logout" | Out-Null
    Record "logout" $true "ok"
} catch {
    Record "fatal" $false $_.Exception.Message
}

foreach ($r in $results) {
    $mark = if ($r.Ok) { "PASS" } else { "FAIL" }
    Write-Host "[$mark] $($r.Name) - $($r.Detail)"
}
Write-Host "Passed: $passed Failed: $failed"
if ($failed -gt 0) { exit 1 }
