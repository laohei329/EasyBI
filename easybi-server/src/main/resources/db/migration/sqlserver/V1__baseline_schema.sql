-- Flyway V1 (SQL Server): metadata baseline DDL + seed
-- Includes bi_audit_log, bi_refresh_token, export request_payload

CREATE TABLE bi_data_source (
    id              NVARCHAR(36) PRIMARY KEY,
    name            NVARCHAR(200) NOT NULL,
    source_type     NVARCHAR(50) NOT NULL,
    config          NVARCHAR(MAX) NOT NULL,
    pool_config     NVARCHAR(MAX) DEFAULT N'{"maxPoolSize":10,"queryTimeoutMs":30000}',
    status          NVARCHAR(20) DEFAULT 'active',
    sync_interval   INT DEFAULT 3600,
    last_sync_at    DATETIME2,
    schema_stale    SMALLINT DEFAULT 0,
    created_by      NVARCHAR(36),
    created_at      DATETIME2 DEFAULT SYSUTCDATETIME(),
    updated_at      DATETIME2 DEFAULT SYSUTCDATETIME(),
    deleted_at      DATETIME2
);

CREATE TABLE bi_dataset (
    id              NVARCHAR(36) PRIMARY KEY,
    name            NVARCHAR(200) NOT NULL,
    source_id       NVARCHAR(36),
    dataset_type    NVARCHAR(20) NOT NULL,
    query_config    NVARCHAR(MAX) NOT NULL,
    cache_ttl       INT DEFAULT 300,
    row_limit       INT DEFAULT 10000,
    schema_snapshot NVARCHAR(MAX),
    schema_stale    SMALLINT DEFAULT 0,
    description     NVARCHAR(MAX),
    created_by      NVARCHAR(36),
    created_at      DATETIME2 DEFAULT SYSUTCDATETIME(),
    updated_at      DATETIME2 DEFAULT SYSUTCDATETIME(),
    CONSTRAINT fk_dataset_source FOREIGN KEY (source_id) REFERENCES bi_data_source(id)
);

CREATE INDEX idx_dataset_source ON bi_dataset(source_id);

CREATE TABLE bi_dataset_relation (
    id              NVARCHAR(36) PRIMARY KEY,
    dataset_id      NVARCHAR(36) NOT NULL,
    left_table      NVARCHAR(200) NOT NULL,
    right_table     NVARCHAR(200) NOT NULL,
    join_type       NVARCHAR(20) NOT NULL,
    join_condition  NVARCHAR(MAX) NOT NULL,
    sort_order      INT DEFAULT 0,
    CONSTRAINT fk_relation_dataset FOREIGN KEY (dataset_id) REFERENCES bi_dataset(id) ON DELETE CASCADE
);

CREATE INDEX idx_relation_dataset ON bi_dataset_relation(dataset_id);

CREATE TABLE bi_dataset_field (
    id              NVARCHAR(36) PRIMARY KEY,
    dataset_id      NVARCHAR(36) NOT NULL,
    field_name      NVARCHAR(200) NOT NULL,
    display_name    NVARCHAR(200),
    data_type       NVARCHAR(50) NOT NULL,
    field_role      NVARCHAR(50) DEFAULT 'dimension',
    is_calculated   SMALLINT DEFAULT 0,
    formula         NVARCHAR(MAX),
    format_config   NVARCHAR(MAX),
    sort_order      INT DEFAULT 0,
    visible         SMALLINT DEFAULT 1,
    created_at      DATETIME2 DEFAULT SYSUTCDATETIME(),
    CONSTRAINT fk_field_dataset FOREIGN KEY (dataset_id) REFERENCES bi_dataset(id) ON DELETE CASCADE
);

CREATE INDEX idx_field_dataset ON bi_dataset_field(dataset_id);

CREATE TABLE bi_dashboard (
    id              NVARCHAR(36) PRIMARY KEY,
    name            NVARCHAR(200) NOT NULL,
    description     NVARCHAR(MAX),
    layout_config   NVARCHAR(MAX) NOT NULL,
    theme_config    NVARCHAR(MAX),
    auto_refresh    INT DEFAULT 0,
    is_published    SMALLINT DEFAULT 0,
    publish_token   NVARCHAR(64),
    publish_token_expires_at DATETIME2 NULL,
    publish_url     NVARCHAR(500),
    permission_type NVARCHAR(20) DEFAULT 'private',
    version         INT DEFAULT 1,
    created_by      NVARCHAR(36),
    created_at      DATETIME2 DEFAULT SYSUTCDATETIME(),
    updated_at      DATETIME2 DEFAULT SYSUTCDATETIME(),
    deleted_at      DATETIME2
);

CREATE TABLE bi_chart (
    id              NVARCHAR(36) PRIMARY KEY,
    dashboard_id    NVARCHAR(36) NOT NULL,
    widget_id       NVARCHAR(36) NOT NULL,
    dataset_id      NVARCHAR(36),
    chart_type      NVARCHAR(50) NOT NULL,
    title           NVARCHAR(200),
    config          NVARCHAR(MAX) NOT NULL,
    refresh_interval INT DEFAULT 0,
    created_at      DATETIME2 DEFAULT SYSUTCDATETIME(),
    updated_at      DATETIME2 DEFAULT SYSUTCDATETIME(),
    CONSTRAINT uk_chart_dashboard_widget UNIQUE (dashboard_id, widget_id),
    CONSTRAINT fk_chart_dashboard FOREIGN KEY (dashboard_id) REFERENCES bi_dashboard(id) ON DELETE CASCADE,
    CONSTRAINT fk_chart_dataset FOREIGN KEY (dataset_id) REFERENCES bi_dataset(id)
);

CREATE INDEX idx_chart_dashboard ON bi_chart(dashboard_id);

CREATE TABLE bi_role (
    id              NVARCHAR(36) PRIMARY KEY,
    name            NVARCHAR(100) NOT NULL,
    description     NVARCHAR(MAX),
    permissions     NVARCHAR(MAX) NOT NULL,
    created_at      DATETIME2 DEFAULT SYSUTCDATETIME(),
    CONSTRAINT uk_role_name UNIQUE (name)
);

CREATE TABLE bi_user (
    id              NVARCHAR(36) PRIMARY KEY,
    username        NVARCHAR(100) NOT NULL,
    password_hash   NVARCHAR(255) NOT NULL,
    display_name    NVARCHAR(200),
    data_scope      NVARCHAR(MAX),
    status          NVARCHAR(20) DEFAULT 'active',
    last_login_at   DATETIME2,
    created_at      DATETIME2 DEFAULT SYSUTCDATETIME(),
    CONSTRAINT uk_user_username UNIQUE (username)
);

CREATE TABLE bi_user_role (
    user_id         NVARCHAR(36) NOT NULL,
    role_id         NVARCHAR(36) NOT NULL,
    PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_user_role_user FOREIGN KEY (user_id) REFERENCES bi_user(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_role_role FOREIGN KEY (role_id) REFERENCES bi_role(id) ON DELETE CASCADE
);

CREATE TABLE bi_resource_permission (
    id              NVARCHAR(36) PRIMARY KEY,
    resource_type   NVARCHAR(50) NOT NULL,
    resource_id     NVARCHAR(36) NOT NULL,
    subject_type    NVARCHAR(20) NOT NULL,
    subject_id      NVARCHAR(36) NOT NULL,
    permission      NVARCHAR(50) NOT NULL,
    created_at      DATETIME2 DEFAULT SYSUTCDATETIME()
);

CREATE INDEX idx_resource_perm ON bi_resource_permission(resource_type, resource_id);
CREATE UNIQUE INDEX uk_resource_perm_subject
    ON bi_resource_permission (resource_type, resource_id, subject_type, subject_id);

CREATE TABLE bi_dashboard_version (
    id              NVARCHAR(36) PRIMARY KEY,
    dashboard_id    NVARCHAR(36) NOT NULL,
    version         INT NOT NULL,
    snapshot        NVARCHAR(MAX) NOT NULL,
    created_by      NVARCHAR(36),
    created_at      DATETIME2 DEFAULT SYSUTCDATETIME(),
    CONSTRAINT fk_dashboard_version FOREIGN KEY (dashboard_id) REFERENCES bi_dashboard(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX uk_dashboard_version ON bi_dashboard_version (dashboard_id, version);

CREATE TABLE bi_query_log (
    id              NVARCHAR(36) PRIMARY KEY,
    user_id         NVARCHAR(36),
    chart_id        NVARCHAR(36),
    dataset_id      NVARCHAR(36),
    sql_text        NVARCHAR(MAX),
    query_time_ms   INT,
    row_count       INT,
    row_limit       INT DEFAULT 0,
    truncated       BIT DEFAULT 0,
    cache_hit       SMALLINT DEFAULT 0,
    error_message   NVARCHAR(MAX),
    created_at      DATETIME2 DEFAULT SYSUTCDATETIME()
);

CREATE INDEX idx_query_log_user ON bi_query_log(user_id);
CREATE INDEX idx_query_log_time ON bi_query_log(created_at);

CREATE TABLE bi_export_task (
    id              NVARCHAR(36) PRIMARY KEY,
    user_id         NVARCHAR(36) NOT NULL,
    task_type       NVARCHAR(20) NOT NULL,
    resource_type   NVARCHAR(20) NOT NULL,
    resource_id     NVARCHAR(36) NOT NULL,
    request_payload NVARCHAR(MAX) NULL,
    status          NVARCHAR(20) DEFAULT 'pending',
    progress        INT DEFAULT 0,
    file_path       NVARCHAR(500),
    error_message   NVARCHAR(MAX),
    expires_at      DATETIME2,
    created_at      DATETIME2 DEFAULT SYSUTCDATETIME(),
    updated_at      DATETIME2 DEFAULT SYSUTCDATETIME()
);

CREATE INDEX idx_export_task_user ON bi_export_task(user_id);
CREATE INDEX idx_export_task_status ON bi_export_task(status);

-- V14: Refresh Token
CREATE TABLE bi_refresh_token (
    jti          NVARCHAR(64)  NOT NULL PRIMARY KEY,
    user_id      NVARCHAR(36)  NOT NULL,
    expires_at   DATETIME2     NOT NULL,
    revoked      SMALLINT   NOT NULL DEFAULT 0,
    created_at   DATETIME2     NOT NULL
);

-- V17: ??

-- V18: ????
CREATE TABLE bi_audit_log (
    id              NVARCHAR(36) PRIMARY KEY,
    user_id         NVARCHAR(36),
    action          NVARCHAR(64) NOT NULL,
    resource_type   NVARCHAR(50),
    resource_id     NVARCHAR(36),
    detail          NVARCHAR(MAX),
    ip              NVARCHAR(64),
    user_agent      NVARCHAR(500),
    success         SMALLINT NOT NULL DEFAULT 1,
    error_message   NVARCHAR(MAX),
    created_at      DATETIME2 DEFAULT SYSUTCDATETIME()
);

CREATE INDEX idx_audit_action ON bi_audit_log (action);

CREATE INDEX idx_refresh_user ON bi_refresh_token (user_id);

-- ---------------------------------------------------------------------------
-- 种子数据（原 V2 RBAC + V3 演示；不插入用户，dev 由 DevSeedUserBootstrap 补演示账号）
-- ---------------------------------------------------------------------------


INSERT INTO bi_role (id, name, description, permissions) VALUES
    ('role-admin', 'admin', 'Administrator',
     '["datasource:manage","datasource:view","dataset:manage","dataset:view","dashboard:manage","dashboard:view","audit:view","user:manage","role:manage"]'),
    ('role-viewer', 'viewer', 'Read-only viewer',
     '["datasource:view","dataset:view","dashboard:view"]');

CREATE TABLE demo_orders (
    id BIGINT IDENTITY(1,1) PRIMARY KEY,
    order_date DATE NOT NULL,
    region VARCHAR(50) NOT NULL,
    product VARCHAR(100) NOT NULL,
    amount DECIMAL(12, 2) NOT NULL,
    quantity INT NOT NULL DEFAULT 1
);

SET IDENTITY_INSERT demo_orders ON;

INSERT INTO demo_orders (id, order_date, region, product, amount, quantity) VALUES
    (1, '2024-01-15', N'华东', N'产品A', 1200.50, 2),
    (2, '2024-01-20', N'华北', N'产品B', 800.00, 1),
    (3, '2024-02-10', N'华东', N'产品C', 2500.75, 3),
    (4, '2024-02-18', N'华南', N'产品A', 1500.00, 2),
    (5, '2024-03-05', N'华北', N'产品D', 3200.00, 4),
    (6, '2024-03-12', N'华东', N'产品B', 950.25, 1),
    (7, '2024-03-22', N'华南', N'产品C', 1800.00, 2),
    (8, '2024-04-01', N'华西', N'产品A', 2100.00, 3),
    (9, '2024-04-15', N'华北', N'产品C', 2750.50, 2),
    (10, '2024-05-01', N'华东', N'产品D', 4100.00, 5),
    (11, '2024-05-15', N'华南', N'产品B', 1300.00, 2),
    (12, '2024-06-01', N'华东', N'产品A', 2200.00, 3),
    (13, '2024-06-10', N'华北', N'产品C', 1900.50, 2),
    (14, '2024-06-18', N'华西', N'产品D', 1600.00, 2),
    (15, '2024-07-05', N'华东', N'产品C', 3400.00, 4),
    (16, '2024-07-20', N'华南', N'产品A', 1750.25, 2),
    (17, '2024-08-01', N'华北', N'产品B', 980.00, 1),
    (18, '2024-08-12', N'华东', N'产品D', 2900.00, 3),
    (19, '2024-09-01', N'华西', N'产品C', 2100.00, 2),
    (20, '2024-09-15', N'华南', N'产品D', 3600.00, 4);

SET IDENTITY_INSERT demo_orders OFF;

INSERT INTO bi_data_source (id, name, source_type, config, pool_config, status, created_by)
VALUES (
    'ds-demo-mysql', N'演示 MySQL', 'mysql',
    '{"host":"localhost","port":3306,"database":"easybi","username":"root","schema":"easybi"}',
    '{"maxPoolSize":5,"queryTimeoutMs":30000}',
    'active', 'user-admin'
);

INSERT INTO bi_dataset (id, name, source_id, dataset_type, query_config, cache_ttl, description, created_by)
VALUES (
    'dataset-orders', N'销售订单', 'ds-demo-mysql', 'table',
    N'{"schema":"dbo","table":"demo_orders"}',
    300, N'演示订单明细表', 'user-admin'
);

INSERT INTO bi_dataset_field (id, dataset_id, field_name, display_name, data_type, field_role, sort_order, visible) VALUES
    ('field-date', 'dataset-orders', 'order_date', N'订单日期', 'date', 'dimension', 0, 1),
    ('field-region', 'dataset-orders', 'region', N'地区', 'string', 'dimension', 1, 1),
    ('field-product', 'dataset-orders', 'product', N'产品', 'string', 'dimension', 2, 1),
    ('field-amount', 'dataset-orders', 'amount', N'销售额', 'number', 'measure', 3, 1),
    ('field-qty', 'dataset-orders', 'quantity', N'数量', 'number', 'measure', 4, 1);

INSERT INTO bi_dataset_field (
    id, dataset_id, field_name, display_name, data_type, field_role,
    is_calculated, formula, sort_order, visible
) VALUES (
    'field-line-amount', 'dataset-orders', 'line_amount', N'行金额', 'number', 'measure',
    1, '[amount] * [quantity]', 10, 1
);

INSERT INTO bi_dashboard (id, name, description, layout_config, theme_config, version, is_published, publish_token, publish_url, created_by)
VALUES (
    'dashboard-sales', N'销售概览', N'演示仪表盘（整合终态）',
    '{
  "grid": {"cols": 12, "rowHeight": 30, "compactType": "vertical", "margin": [8, 8]},
  "background": "#f5f5f5",
  "widgets": [
    {"id": "w-bar", "type": "chart", "refId": "chart-bar", "x": 0, "y": 0, "w": 6, "h": 8},
    {"id": "w-line", "type": "chart", "refId": "chart-line", "x": 6, "y": 0, "w": 6, "h": 8},
    {"id": "w-pie", "type": "chart", "refId": "chart-pie", "x": 0, "y": 8, "w": 4, "h": 8},
    {"id": "w-kpi", "type": "chart", "refId": "chart-kpi", "x": 4, "y": 8, "w": 4, "h": 4},
    {"id": "w-table", "type": "chart", "refId": "chart-table", "x": 8, "y": 8, "w": 4, "h": 12},
    {"id": "w-filter-region", "type": "filter", "x": 0, "y": 16, "w": 12, "h": 2,
     "config": {"fieldName": "region", "label": "地区", "filterType": "select", "datasetId": "dataset-orders"}},
    {"id": "w-pivot", "type": "chart", "refId": "chart-pivot", "x": 0, "y": 18, "w": 12, "h": 8},
    {"id": "w-filter-date", "type": "filter", "x": 0, "y": 26, "w": 6, "h": 2,
     "config": {"fieldName": "order_date", "label": "订单日期", "filterType": "dateRange", "datasetId": "dataset-orders"}}
  ]
}',
    '{"primaryColor":"#1677ff"}',
    1, 0, NULL, NULL, 'user-admin'
);

INSERT INTO bi_chart (id, dashboard_id, widget_id, dataset_id, chart_type, title, config) VALUES
    ('chart-bar', 'dashboard-sales', 'w-bar', 'dataset-orders', 'bar', N'地区销售额',
     '{"chartType":"bar","dimensions":[{"field_name":"region","display_name":"地区"}],"measures":[{"field_name":"amount","aggregation":"sum","alias":"销售额"}],"drillDown":{"enabled":true,"levels":[{"field_name":"region"},{"field_name":"product"}]}}'),
    ('chart-line', 'dashboard-sales', 'w-line', 'dataset-orders', 'line', N'月度趋势',
     '{"chartType":"line","dimensions":[{"field_name":"order_date","display_name":"日期"}],"measures":[{"field_name":"amount","aggregation":"sum","alias":"销售额"}]}'),
    ('chart-pie', 'dashboard-sales', 'w-pie', 'dataset-orders', 'pie', N'产品占比',
     '{"chartType":"pie","dimensions":[{"field_name":"product","display_name":"产品"}],"measures":[{"field_name":"amount","aggregation":"sum","alias":"销售额"}]}'),
    ('chart-kpi', 'dashboard-sales', 'w-kpi', 'dataset-orders', 'kpi', N'总销售额',
     '{"chartType":"kpi","dimensions":[],"measures":[{"field_name":"amount","aggregation":"sum","alias":"总销售额"}]}'),
    ('chart-table', 'dashboard-sales', 'w-table', 'dataset-orders', 'table', N'订单明细',
     '{"chartType":"table","dimensions":[{"field_name":"order_date"},{"field_name":"region"},{"field_name":"product"},{"field_name":"amount","display_name":"销售额"},{"field_name":"quantity","display_name":"数量"}],"measures":[]}'),
    ('chart-pivot', 'dashboard-sales', 'w-pivot', 'dataset-orders', 'pivot', N'地区×产品交叉',
     '{"chartType":"pivot","rows":[{"field_name":"region","display_name":"region"}],"columns":[{"field_name":"product","display_name":"product"}],"measures":[{"field_name":"amount","aggregation":"sum","alias":"amount"}]}');

-- 演示仪表盘默认未公开（种子 is_published=0；幂等 UPDATE，兼容曾写入固定 publish_token 的旧环境）
UPDATE bi_dashboard
SET is_published = 0,
    publish_token = NULL,
    publish_token_expires_at = NULL,
    publish_url = NULL
WHERE id = 'dashboard-sales';

-- publish_token 存储 SHA-256 hex（64 字符）；幂等迁移遗留明文 32 hex（新库种子为 NULL 则无影响）
UPDATE bi_dashboard
SET publish_token = LOWER(CONVERT(VARCHAR(64), HASHBYTES('SHA2_256', publish_token), 2))
WHERE publish_token IS NOT NULL
  AND LEN(publish_token) = 32
  AND publish_token NOT LIKE '%[^0-9a-fA-F]%';

