#!/usr/bin/env python3
"""Generate SQL Server / Oracle V1 from PostgreSQL DDL + MySQL demo seed (merged Flyway V1).

警告：会覆盖 oracle/、sqlserver/ 的 V1；生成后务必 review。
已部署环境仅追加 V2+（勿改已执行 V1 checksum）。
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent / "easybi-server/src/main/resources/db/migration"
SEED_MARKER = "-- ---------------------------------------------------------------------------\n-- 种子数据"

PG_FULL = (ROOT / "postgresql/V1__baseline_schema.sql").read_text(encoding="utf-8")
MYSQL_FULL = (ROOT / "mysql/V1__baseline_schema.sql").read_text(encoding="utf-8")

if SEED_MARKER not in PG_FULL or SEED_MARKER not in MYSQL_FULL:
    raise SystemExit("Expected merged V1 with seed banner; run merge or restore V1 structure.")

PG_DDL = PG_FULL.split(SEED_MARKER, 1)[0].rstrip()
MYSQL_SEED = SEED_MARKER + MYSQL_FULL.split(SEED_MARKER, 1)[1]


def to_sqlserver(s: str) -> str:
    s = re.sub(
        r"-- Flyway V1.*",
        "-- Flyway V1 (SQL Server): metadata baseline DDL + seed",
        s,
        count=1,
    )
    s = re.sub(r"\bJSONB\b", "NVARCHAR(MAX)", s)
    s = re.sub(r"\bTEXT\b", "NVARCHAR(MAX)", s)
    s = re.sub(r"\bVARCHAR\b", "NVARCHAR", s)
    s = re.sub(r"\bTIMESTAMP\b", "DATETIME2", s)
    s = s.replace("DEFAULT CURRENT_TIMESTAMP", "DEFAULT SYSUTCDATETIME()")
    s = s.replace(
        "DEFAULT '{\"maxPoolSize\":10,\"queryTimeoutMs\":30000}'::jsonb",
        "DEFAULT N'{\"maxPoolSize\":10,\"queryTimeoutMs\":30000}'",
    )
    s = re.sub(r"::jsonb", "", s)
    s = s.replace("BOOLEAN DEFAULT FALSE", "BIT DEFAULT 0")
    return s


def to_oracle(s: str) -> str:
    s = re.sub(
        r"-- Flyway V1.*",
        "-- Flyway V1 (Oracle): metadata baseline DDL + seed",
        s,
        count=1,
    )
    s = re.sub(r"\bJSONB\b", "CLOB", s)
    s = re.sub(r"\bTEXT\b", "CLOB", s)
    s = re.sub(r"\bVARCHAR\b", "VARCHAR2", s)
    s = re.sub(r"\bSMALLINT\b", "NUMBER(1)", s)
    s = re.sub(r"\bINT\b", "NUMBER(10)", s)
    s = s.replace(
        "    pool_config     CLOB DEFAULT '{\"maxPoolSize\":10,\"queryTimeoutMs\":30000}'::jsonb,",
        "    pool_config     CLOB DEFAULT '{\"maxPoolSize\":10,\"queryTimeoutMs\":30000}',",
    )
    s = re.sub(r"::jsonb", "", s)
    s = s.replace("BOOLEAN DEFAULT FALSE", "NUMBER(1) DEFAULT 0")
    return s


def oracle_multivalue_insert_to_all(sql: str) -> str:
    """将 INSERT INTO t (cols) VALUES (a), (b); 转为 INSERT ALL ... SELECT 1 FROM DUAL（Oracle 19c 兼容）。"""

    def repl(match: re.Match) -> str:
        table = match.group(1)
        cols = match.group(2)
        values_block = match.group(3)
        rows = re.findall(r"\(([^)]*(?:\([^)]*\)[^)]*)*)\)", values_block)
        if len(rows) <= 1:
            return match.group(0)
        parts = [
            f"    INTO {table} ({cols}) VALUES ({row.strip()})" for row in rows
        ]
        return "INSERT ALL\n" + "\n".join(parts) + "\nSELECT 1 FROM DUAL;"

    pattern = re.compile(
        r"INSERT INTO (\w+) \(([^)]+)\) VALUES\s*((?:\([^;]+\),?\s*)+);",
        re.MULTILINE | re.DOTALL,
    )
    return pattern.sub(repl, sql)


def sqlserver_identity_insert_wrap(sql: str, table: str = "demo_orders") -> str:
    marker = f"INSERT INTO {table}"
    if marker not in sql or "SET IDENTITY_INSERT" in sql:
        return sql
    return sql.replace(
        marker,
        f"SET IDENTITY_INSERT {table} ON;\n\n{marker}",
        1,
    ).replace(
        "INSERT INTO bi_data_source",
        f"SET IDENTITY_INSERT {table} OFF;\n\nINSERT INTO bi_data_source",
        1,
    )


def sqlserver_unicode_literals(sql: str) -> str:
    """为含中文的字符串字面量加 N 前缀（SQL Server NVARCHAR）；按行处理避免多行 JSON 字面量干扰。"""

    def fix_line(line: str) -> str:
        def repl(match: re.Match) -> str:
            inner = match.group(1)
            if inner.startswith("{") or inner.startswith("["):
                return f"'{inner}'"
            if re.search(r"[\u4e00-\u9fff]", inner):
                return f"N'{inner}'"
            return f"'{inner}'"

        return re.sub(r"(?<!N)'([^']*)'", repl, line)

    return "\n".join(fix_line(line) for line in sql.split("\n"))


def to_sqlserver_seed(s: str) -> str:
    s = re.sub(
        r"CREATE TABLE IF NOT EXISTS demo_orders \(\s*id BIGINT AUTO_INCREMENT PRIMARY KEY,",
        "CREATE TABLE demo_orders (\n    id BIGINT IDENTITY(1,1) PRIMARY KEY,",
        s,
        flags=re.DOTALL,
    )
    s = s.replace(") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;", ");")
    s = s.replace("INSERT IGNORE INTO demo_orders", "INSERT INTO demo_orders")
    s = re.sub(
        r"INSERT INTO bi_data_source.*?VALUES \(\s*'ds-demo-mysql', 'default', '演示 MySQL', 'mysql',\s*'\{\"host\":\"localhost\",\"port\":3306,\"database\":\"easybi\",\"username\":\"root\",\"schema\":\"easybi\"\}',\s*'\{\"maxPoolSize\":5,\"queryTimeoutMs\":30000\}',\s*'active', 'user-admin'\s*\);",
        "INSERT INTO bi_data_source (id, tenant_id, name, source_type, config, pool_config, status, created_by)\n"
        "VALUES (\n"
        "    N'ds-demo-mysql', N'default', N'演示 SQL Server', N'jdbc',\n"
        "    N'{\"jdbcUrl\":\"jdbc:sqlserver://localhost:1433;databaseName=easybi;encrypt=false;trustServerCertificate=true\",\"driverClassName\":\"com.microsoft.sqlserver.jdbc.SQLServerDriver\",\"sqlDialect\":\"sqlserver\",\"username\":\"sa\",\"schema\":\"dbo\"}',\n"
        "    N'{\"maxPoolSize\":5,\"queryTimeoutMs\":30000}',\n"
        "    N'active', N'user-admin'\n"
        ");",
        s,
        flags=re.DOTALL,
    )
    s = s.replace("'{\"schema\":\"easybi\",\"table\":\"demo_orders\"}'", "N'{\"schema\":\"dbo\",\"table\":\"demo_orders\"}'")
    s = sqlserver_identity_insert_wrap(s)
    return sqlserver_unicode_literals(s)


def to_oracle_seed(s: str) -> str:
    s = re.sub(
        r"CREATE TABLE IF NOT EXISTS demo_orders \(\s*id BIGINT AUTO_INCREMENT PRIMARY KEY,",
        "CREATE TABLE DEMO_ORDERS (\n    id NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,",
        s,
        flags=re.DOTALL,
    )
    s = s.replace(") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;", ");")
    s = s.replace("INSERT IGNORE INTO demo_orders", "INSERT INTO DEMO_ORDERS")
    s = s.replace("CREATE TABLE demo_orders", "CREATE TABLE DEMO_ORDERS")
    s = s.replace("INTO demo_orders", "INTO DEMO_ORDERS")
    s = re.sub(
        r"INSERT INTO bi_data_source.*?VALUES \(\s*'ds-demo-mysql', 'default', '演示 MySQL', 'mysql',\s*'\{\"host\":\"localhost\",\"port\":3306,\"database\":\"easybi\",\"username\":\"root\",\"schema\":\"easybi\"\}',\s*'\{\"maxPoolSize\":5,\"queryTimeoutMs\":30000\}',\s*'active', 'user-admin'\s*\);",
        "INSERT INTO bi_data_source (id, tenant_id, name, source_type, config, pool_config, status, created_by)\n"
        "VALUES (\n"
        "    'ds-demo-mysql', 'default', '演示 Oracle', 'jdbc',\n"
        "    '{\"jdbcUrl\":\"jdbc:oracle:thin:@//localhost:1521/FREEPDB1\",\"driverClassName\":\"oracle.jdbc.OracleDriver\",\"sqlDialect\":\"oracle\",\"username\":\"easybi\",\"schema\":\"EASYBI\"}',\n"
        "    '{\"maxPoolSize\":5,\"queryTimeoutMs\":30000}',\n"
        "    'active', 'user-admin'\n"
        ");",
        s,
        flags=re.DOTALL,
    )
    s = s.replace("'{\"schema\":\"easybi\",\"table\":\"demo_orders\"}'", "'{\"schema\":\"EASYBI\",\"table\":\"DEMO_ORDERS\"}'")
    s = s.replace('"table":"demo_orders"', '"table":"DEMO_ORDERS"')
    s = re.sub(
        r"'(\d{4}-\d{2}-\d{2})'",
        r"DATE '\1'",
        s,
    )
    return oracle_multivalue_insert_to_all(s)


sqlserver_v1 = sqlserver_unicode_literals(
    to_sqlserver(PG_DDL) + "\n\n" + to_sqlserver_seed(MYSQL_SEED) + "\n"
)
oracle_v1 = to_oracle(PG_DDL) + "\n\n" + to_oracle_seed(MYSQL_SEED) + "\n"

(ROOT / "sqlserver/V1__baseline_schema.sql").write_text(sqlserver_v1, encoding="utf-8")
(ROOT / "oracle/V1__baseline_schema.sql").write_text(oracle_v1, encoding="utf-8")
print("Generated sqlserver/oracle V1 (review before commit)")
