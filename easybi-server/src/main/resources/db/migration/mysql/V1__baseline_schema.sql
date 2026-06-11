-- Flyway V1：元库 DDL + RBAC 种子 + 演示数据（原 V1～V5 合并；bi_query_log 含 row_limit/truncated）
-- 含：业务表 + bi_tenant + bi_audit_log + bi_refresh_token + publish_token_expires_at

CREATE TABLE bi_category (
    id              VARCHAR(36) PRIMARY KEY,
    tenant_id       VARCHAR(36) NOT NULL DEFAULT 'default',
    name            VARCHAR(200) NOT NULL,
    parent_id       VARCHAR(36),
    category_type   VARCHAR(20) NOT NULL,
    sort_order      INT DEFAULT 0,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_category_tenant_type ON bi_category (tenant_id, category_type);

CREATE TABLE bi_data_source (
    id              VARCHAR(36) PRIMARY KEY,
    tenant_id       VARCHAR(36) DEFAULT 'default',
    name            VARCHAR(200) NOT NULL,
    source_type     VARCHAR(50) NOT NULL,
    config          JSON NOT NULL,
    pool_config     JSON DEFAULT (JSON_OBJECT('maxPoolSize', 10, 'queryTimeoutMs', 30000)),
    status          VARCHAR(20) DEFAULT 'active',
    sync_interval   INT DEFAULT 3600,
    last_sync_at    DATETIME,
    schema_stale    TINYINT(1) DEFAULT 0,
    category_id     VARCHAR(36),
    created_by      VARCHAR(36),
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at      DATETIME,
    CONSTRAINT fk_ds_category FOREIGN KEY (category_id) REFERENCES bi_category(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE bi_dataset (
    id              VARCHAR(36) PRIMARY KEY,
    tenant_id       VARCHAR(36) DEFAULT 'default',
    name            VARCHAR(200) NOT NULL,
    source_id       VARCHAR(36),
    dataset_type    VARCHAR(20) NOT NULL,
    query_config    JSON NOT NULL,
    cache_ttl       INT DEFAULT 300,
    row_limit       INT DEFAULT 10000,
    schema_snapshot JSON,
    schema_stale    TINYINT(1) DEFAULT 0,
    publish_safe    TINYINT(1) DEFAULT 0,
    category_id     VARCHAR(36),
    description     TEXT,
    created_by      VARCHAR(36),
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_dataset_source FOREIGN KEY (source_id) REFERENCES bi_data_source(id),
    CONSTRAINT fk_dataset_category FOREIGN KEY (category_id) REFERENCES bi_category(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_dataset_source ON bi_dataset(source_id);
CREATE INDEX idx_dataset_category ON bi_dataset(category_id);

CREATE TABLE bi_dataset_relation (
    id              VARCHAR(36) PRIMARY KEY,
    dataset_id      VARCHAR(36) NOT NULL,
    left_table      VARCHAR(200) NOT NULL,
    right_table     VARCHAR(200) NOT NULL,
    join_type       VARCHAR(20) NOT NULL,
    join_condition  JSON NOT NULL,
    sort_order      INT DEFAULT 0,
    CONSTRAINT fk_relation_dataset FOREIGN KEY (dataset_id) REFERENCES bi_dataset(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_relation_dataset ON bi_dataset_relation(dataset_id);

CREATE TABLE bi_dataset_field (
    id              VARCHAR(36) PRIMARY KEY,
    dataset_id      VARCHAR(36) NOT NULL,
    field_name      VARCHAR(200) NOT NULL,
    display_name    VARCHAR(200),
    data_type       VARCHAR(50) NOT NULL,
    field_role      VARCHAR(50) DEFAULT 'dimension',
    is_calculated   TINYINT(1) DEFAULT 0,
    formula         TEXT,
    format_config   JSON,
    sort_order      INT DEFAULT 0,
    visible         TINYINT(1) DEFAULT 1,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_field_dataset FOREIGN KEY (dataset_id) REFERENCES bi_dataset(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_field_dataset ON bi_dataset_field(dataset_id);

CREATE TABLE bi_dashboard (
    id              VARCHAR(36) PRIMARY KEY,
    tenant_id       VARCHAR(36) DEFAULT 'default',
    name            VARCHAR(200) NOT NULL,
    description     TEXT,
    layout_config   JSON NOT NULL,
    theme_config    JSON,
    auto_refresh    INT DEFAULT 0,
    is_published    TINYINT(1) DEFAULT 0,
    publish_token   VARCHAR(64),
    publish_token_expires_at DATETIME NULL COMMENT '公开链接过期，NULL=永不过期',
    publish_config  JSON,
    publish_url     VARCHAR(500),
    category_id     VARCHAR(36),
    permission_type VARCHAR(20) DEFAULT 'private',
    version         INT DEFAULT 1,
    created_by      VARCHAR(36),
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at      DATETIME,
    CONSTRAINT fk_dashboard_category FOREIGN KEY (category_id) REFERENCES bi_category(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE bi_chart (
    id              VARCHAR(36) PRIMARY KEY,
    dashboard_id    VARCHAR(36) NOT NULL,
    widget_id       VARCHAR(36) NOT NULL,
    dataset_id      VARCHAR(36),
    chart_type      VARCHAR(50) NOT NULL,
    title           VARCHAR(200),
    config          JSON NOT NULL,
    refresh_interval INT DEFAULT 0,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_chart_dashboard_widget (dashboard_id, widget_id),
    CONSTRAINT fk_chart_dashboard FOREIGN KEY (dashboard_id) REFERENCES bi_dashboard(id) ON DELETE CASCADE,
    CONSTRAINT fk_chart_dataset FOREIGN KEY (dataset_id) REFERENCES bi_dataset(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_chart_dashboard ON bi_chart(dashboard_id);

CREATE TABLE bi_role (
    id              VARCHAR(36) PRIMARY KEY,
    tenant_id       VARCHAR(36) DEFAULT 'default',
    name            VARCHAR(100) NOT NULL,
    description     TEXT,
    permissions     JSON NOT NULL,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_role_tenant_name (tenant_id, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE bi_user (
    id              VARCHAR(36) PRIMARY KEY,
    tenant_id       VARCHAR(36) DEFAULT 'default',
    username        VARCHAR(100) NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    display_name    VARCHAR(200),
    data_scope      JSON,
    status          VARCHAR(20) DEFAULT 'active',
    last_login_at   DATETIME,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_tenant_username (tenant_id, username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE bi_user_role (
    user_id         VARCHAR(36) NOT NULL,
    role_id         VARCHAR(36) NOT NULL,
    PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_user_role_user FOREIGN KEY (user_id) REFERENCES bi_user(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_role_role FOREIGN KEY (role_id) REFERENCES bi_role(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE bi_resource_permission (
    id              VARCHAR(36) PRIMARY KEY,
    tenant_id       VARCHAR(36) DEFAULT 'default',
    resource_type   VARCHAR(50) NOT NULL,
    resource_id     VARCHAR(36) NOT NULL,
    subject_type    VARCHAR(20) NOT NULL,
    subject_id      VARCHAR(36) NOT NULL,
    permission      VARCHAR(50) NOT NULL,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_resource_perm ON bi_resource_permission(resource_type, resource_id);

CREATE TABLE bi_dashboard_version (
    id              VARCHAR(36) PRIMARY KEY,
    dashboard_id    VARCHAR(36) NOT NULL,
    version         INT NOT NULL,
    snapshot        JSON NOT NULL,
    created_by      VARCHAR(36),
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_dashboard_version FOREIGN KEY (dashboard_id) REFERENCES bi_dashboard(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE bi_query_log (
    id              VARCHAR(36) PRIMARY KEY,
    tenant_id       VARCHAR(36) DEFAULT 'default',
    user_id         VARCHAR(36),
    chart_id        VARCHAR(36),
    dataset_id      VARCHAR(36),
    sql_text        TEXT,
    query_time_ms   INT,
    row_count       INT,
    row_limit       INT DEFAULT 0,
    truncated       TINYINT(1) DEFAULT 0,
    cache_hit       TINYINT(1) DEFAULT 0,
    error_message   TEXT,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_query_log_user ON bi_query_log(user_id);
CREATE INDEX idx_query_log_time ON bi_query_log(created_at);
CREATE INDEX idx_query_log_tenant_time ON bi_query_log (tenant_id, created_at);

CREATE TABLE bi_export_task (
    id              VARCHAR(36) PRIMARY KEY,
    tenant_id       VARCHAR(36) DEFAULT 'default',
    user_id         VARCHAR(36) NOT NULL,
    task_type       VARCHAR(20) NOT NULL,
    resource_type   VARCHAR(20) NOT NULL,
    resource_id     VARCHAR(36) NOT NULL,
    request_payload JSON NULL COMMENT '导出请求 JSON（runtimeFilters 等）',
    status          VARCHAR(20) DEFAULT 'pending',
    progress        INT DEFAULT 0,
    file_path       VARCHAR(500),
    error_message   TEXT,
    expires_at      DATETIME,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_export_task_user ON bi_export_task(user_id);
CREATE INDEX idx_export_task_status ON bi_export_task(status);

-- V14: Refresh Token
CREATE TABLE bi_refresh_token (
    jti          VARCHAR(64)  NOT NULL PRIMARY KEY,
    user_id      VARCHAR(36)  NOT NULL,
    tenant_id    VARCHAR(64)  NOT NULL,
    expires_at   DATETIME     NOT NULL,
    revoked      TINYINT(1)   NOT NULL DEFAULT 0,
    created_at   DATETIME     NOT NULL,
    INDEX idx_refresh_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- V17: 租户
CREATE TABLE bi_tenant (
    id              VARCHAR(36) PRIMARY KEY,
    name            VARCHAR(100) NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'active',
    plan            VARCHAR(20) DEFAULT 'standard',
    config          JSON,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- V18: 操作审计
CREATE TABLE bi_audit_log (
    id              VARCHAR(36) PRIMARY KEY,
    tenant_id       VARCHAR(36) NOT NULL DEFAULT 'default',
    user_id         VARCHAR(36),
    action          VARCHAR(64) NOT NULL,
    resource_type   VARCHAR(50),
    resource_id     VARCHAR(36),
    detail          JSON,
    ip              VARCHAR(64),
    user_agent      VARCHAR(500),
    success         TINYINT(1) NOT NULL DEFAULT 1,
    error_message   TEXT,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_audit_tenant_time ON bi_audit_log (tenant_id, created_at);
CREATE INDEX idx_audit_action ON bi_audit_log (action);
-- ---------------------------------------------------------------------------
-- 种子数据（原 V2 RBAC + V3 演示；不插入用户，dev 由 DevSeedUserBootstrap 补演示账号）
-- ---------------------------------------------------------------------------

INSERT INTO bi_tenant (id, name, status, plan)
VALUES ('default', 'Default Tenant', 'active', 'standard');

INSERT INTO bi_role (id, tenant_id, name, description, permissions) VALUES
    ('role-admin', 'default', 'admin', 'Administrator',
     '["datasource:manage","datasource:view","dataset:manage","dataset:view","dashboard:manage","dashboard:view","platform:manage","audit:view"]'),
    ('role-viewer', 'default', 'viewer', 'Read-only viewer',
     '["datasource:view","dataset:view","dashboard:view"]');

CREATE TABLE IF NOT EXISTS demo_orders (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_date DATE NOT NULL,
    region VARCHAR(50) NOT NULL,
    product VARCHAR(100) NOT NULL,
    amount DECIMAL(12, 2) NOT NULL,
    quantity INT NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO demo_orders (id, order_date, region, product, amount, quantity) VALUES
    (1, '2024-01-15', '华东', '产品A', 1200.50, 2),
    (2, '2024-01-20', '华北', '产品B', 800.00, 1),
    (3, '2024-02-10', '华东', '产品C', 2500.75, 3),
    (4, '2024-02-18', '华南', '产品A', 1500.00, 2),
    (5, '2024-03-05', '华北', '产品D', 3200.00, 4),
    (6, '2024-03-12', '华东', '产品B', 950.25, 1),
    (7, '2024-03-22', '华南', '产品C', 1800.00, 2),
    (8, '2024-04-01', '华西', '产品A', 2100.00, 3),
    (9, '2024-04-15', '华北', '产品C', 2750.50, 2),
    (10, '2024-05-01', '华东', '产品D', 4100.00, 5),
    (11, '2024-05-15', '华南', '产品B', 1300.00, 2),
    (12, '2024-06-01', '华东', '产品A', 2200.00, 3),
    (13, '2024-06-10', '华北', '产品C', 1900.50, 2),
    (14, '2024-06-18', '华西', '产品D', 1600.00, 2),
    (15, '2024-07-05', '华东', '产品C', 3400.00, 4),
    (16, '2024-07-20', '华南', '产品A', 1750.25, 2),
    (17, '2024-08-01', '华北', '产品B', 980.00, 1),
    (18, '2024-08-12', '华东', '产品D', 2900.00, 3),
    (19, '2024-09-01', '华西', '产品C', 2100.00, 2),
    (20, '2024-09-15', '华南', '产品D', 3600.00, 4);

INSERT INTO bi_data_source (id, tenant_id, name, source_type, config, pool_config, status, created_by)
VALUES (
    'ds-demo-mysql', 'default', '演示 MySQL', 'mysql',
    '{"host":"localhost","port":3306,"database":"easybi","username":"root","schema":"easybi"}',
    '{"maxPoolSize":5,"queryTimeoutMs":30000}',
    'active', 'user-admin'
);

INSERT INTO bi_dataset (id, tenant_id, name, source_id, dataset_type, query_config, cache_ttl, description, publish_safe, created_by)
VALUES (
    'dataset-orders', 'default', '销售订单', 'ds-demo-mysql', 'table',
    '{"schema":"easybi","table":"demo_orders"}',
    300, '演示订单明细表', 1, 'user-admin'
);

INSERT INTO bi_dataset_field (id, dataset_id, field_name, display_name, data_type, field_role, sort_order, visible) VALUES
    ('field-date', 'dataset-orders', 'order_date', '订单日期', 'date', 'dimension', 0, 1),
    ('field-region', 'dataset-orders', 'region', '地区', 'string', 'dimension', 1, 1),
    ('field-product', 'dataset-orders', 'product', '产品', 'string', 'dimension', 2, 1),
    ('field-amount', 'dataset-orders', 'amount', '销售额', 'number', 'measure', 3, 1),
    ('field-qty', 'dataset-orders', 'quantity', '数量', 'number', 'measure', 4, 1);

INSERT INTO bi_dataset_field (
    id, dataset_id, field_name, display_name, data_type, field_role,
    is_calculated, formula, sort_order, visible
) VALUES (
    'field-line-amount', 'dataset-orders', 'line_amount', '行金额', 'number', 'measure',
    1, '[amount] * [quantity]', 10, 1
);

INSERT INTO bi_dashboard (id, tenant_id, name, description, layout_config, theme_config, version, is_published, publish_token, publish_config, publish_url, created_by)
VALUES (
    'dashboard-sales', 'default', '销售概览', '演示仪表盘（整合终态）',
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
    1, 0, NULL, NULL, NULL, 'user-admin'
);

INSERT INTO bi_chart (id, dashboard_id, widget_id, dataset_id, chart_type, title, config) VALUES
    ('chart-bar', 'dashboard-sales', 'w-bar', 'dataset-orders', 'bar', '地区销售额',
     '{"chartType":"bar","dimensions":[{"field_name":"region","display_name":"地区"}],"measures":[{"field_name":"amount","aggregation":"sum","alias":"销售额"}],"drillDown":{"enabled":true,"levels":[{"field_name":"region"},{"field_name":"product"}]}}'),
    ('chart-line', 'dashboard-sales', 'w-line', 'dataset-orders', 'line', '月度趋势',
     '{"chartType":"line","dimensions":[{"field_name":"order_date","display_name":"日期"}],"measures":[{"field_name":"amount","aggregation":"sum","alias":"销售额"}]}'),
    ('chart-pie', 'dashboard-sales', 'w-pie', 'dataset-orders', 'pie', '产品占比',
     '{"chartType":"pie","dimensions":[{"field_name":"product","display_name":"产品"}],"measures":[{"field_name":"amount","aggregation":"sum","alias":"销售额"}]}'),
    ('chart-kpi', 'dashboard-sales', 'w-kpi', 'dataset-orders', 'kpi', '总销售额',
     '{"chartType":"kpi","dimensions":[],"measures":[{"field_name":"amount","aggregation":"sum","alias":"总销售额"}]}'),
    ('chart-table', 'dashboard-sales', 'w-table', 'dataset-orders', 'table', '订单明细',
     '{"chartType":"table","dimensions":[{"field_name":"order_date"},{"field_name":"region"},{"field_name":"product"},{"field_name":"amount","display_name":"销售额"},{"field_name":"quantity","display_name":"数量"}],"measures":[]}'),
    ('chart-pivot', 'dashboard-sales', 'w-pivot', 'dataset-orders', 'pivot', '地区×产品交叉',
     '{"chartType":"pivot","rows":[{"field_name":"region","display_name":"region"}],"columns":[{"field_name":"product","display_name":"product"}],"measures":[{"field_name":"amount","aggregation":"sum","alias":"amount"}]}');

-- 演示仪表盘默认未公开（种子 is_published=0；幂等 UPDATE，兼容曾写入固定 publish_token 的旧环境）
UPDATE bi_dashboard
SET is_published = 0,
    publish_token = NULL,
    publish_token_expires_at = NULL,
    publish_url = NULL
WHERE id = 'dashboard-sales';
