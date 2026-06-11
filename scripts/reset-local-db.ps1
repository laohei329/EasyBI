# 本地开发：删除并重建 easybi 元库（Flyway V1）
# 警告：会清空元库全部数据。仅用于本机开发库。
# Usage: .\scripts\reset-local-db.ps1
#        .\scripts\reset-local-db.ps1 -Vendor postgresql -Password 'secret'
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

$metadataUrl = $env:METADATA_JDBC_URL
if ($metadataUrl) {
    if ($metadataUrl -match '(?i)^jdbc:postgresql:') { $Vendor = 'postgresql' }
    elseif ($metadataUrl -match '(?i)^jdbc:(mysql|mariadb):') { $Vendor = 'mysql' }
    elseif ($metadataUrl -match '(?i)^jdbc:oracle:') { $Vendor = 'oracle' }
    elseif ($metadataUrl -match '(?i)^jdbc:(sqlserver|microsoft:sqlserver):') { $Vendor = 'sqlserver' }
    if ($metadataUrl -match '(?i)databaseName=([^;]+)') { $Database = $Matches[1] }
    elseif ($metadataUrl -match '(?i)^jdbc:oracle:thin:@//[^/]+/([^?]+)') { $Database = $Matches[1] }
    elseif ($metadataUrl -match '(?i)^jdbc:(?:mysql|mariadb|postgresql)://[^/]+/([^?]+)') { $Database = $Matches[1] }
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
if (-not $User -and $env:METADATA_JDBC_USER) { $User = $env:METADATA_JDBC_USER }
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

Write-Host "Will DROP and recreate metadata database '$Database' ($Vendor) on ${DbHost}:${Port} as $User" -ForegroundColor Yellow
$confirm = Read-Host "Type yes to continue"
if ($confirm -ne "yes") {
    Write-Host "Cancelled."
    exit 0
}

switch ($Vendor) {
    'mysql' {
        $sql = "DROP DATABASE IF EXISTS ``$Database``; CREATE DATABASE ``$Database`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
        $env:MYSQL_PWD = $Password
        & mysql -h $DbHost -P $Port -u $User -e $sql
        Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
        if ($LASTEXITCODE -ne 0) {
            Write-Error "mysql failed. Ensure mysql client is on PATH."
        }
    }
    'postgresql' {
        if ($Database -eq 'postgres') {
            Write-Error "Refusing to drop system database 'postgres'. Use another database name."
        }
        $env:PGPASSWORD = $Password
        $dropCreate = "DROP DATABASE IF EXISTS `"$Database`"; CREATE DATABASE `"$Database`" ENCODING 'UTF8';"
        & psql -h $DbHost -p $Port -U $User -d postgres -v ON_ERROR_STOP=1 -c $dropCreate
        Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
        if ($LASTEXITCODE -ne 0) {
            Write-Error "psql failed. Ensure PostgreSQL client (psql) is on PATH."
        }
    }
    'sqlserver' {
        $query = @"
IF DB_ID(N'$Database') IS NOT NULL
BEGIN
    ALTER DATABASE [$Database] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE [$Database];
END;
CREATE DATABASE [$Database];
"@
        & sqlcmd -S "$DbHost,$Port" -U $User -P $Password -Q $query
        if ($LASTEXITCODE -ne 0) {
            Write-Error "sqlcmd failed. Ensure SQL Server tools (sqlcmd) are installed."
        }
    }
    'oracle' {
        Write-Host "Oracle 元库请手工执行：" -ForegroundColor Cyan
        Write-Host "  1. sqlplus sys/***@//${DbHost}:${Port}/${Database} as sysdba"
        Write-Host "     DROP USER $User CASCADE;  然后 @sql/oracle-create-user.sql"
        Write-Host "  2. .\scripts\init-db.ps1 -Vendor oracle -Password '***'"
        exit 0
    }
}

Write-Host "Done ($Vendor). Run: .\scripts\init-db.ps1" -ForegroundColor Green
