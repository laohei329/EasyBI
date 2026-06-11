package com.easybi.server.service;

import com.easybi.common.enums.DataSourceType;
import com.easybi.common.exception.BizException;
import com.easybi.metadata.adapter.model.ConnectionConfig;
import com.easybi.server.validation.security.DataSourceHostValidator;
import com.easybi.server.validation.security.JdbcUrlHostValidator;
import com.easybi.server.dto.DataSourceConfigDto;
import com.easybi.server.security.SensitiveEncryptor;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Set;

/**
 * 数据源 config JSON 与 {@link ConnectionConfig} 互转。
 */
@Component
public class DataSourceConfigHelper {

    private static final String PASSWORD_ENC = "passwordEnc";

    private final ObjectMapper objectMapper;
    private final SensitiveEncryptor encryptor;
    private final boolean allowLocalhostHost;

    public DataSourceConfigHelper(ObjectMapper objectMapper,
                                  SensitiveEncryptor encryptor,
                                  @Value("${easybi.security.datasource-allow-localhost:false}") boolean allowLocalhostHost) {
        this.objectMapper = objectMapper;
        this.encryptor = encryptor;
        this.allowLocalhostHost = allowLocalhostHost;
    }

    public String toStoredJson(String sourceType, DataSourceConfigDto dto) {
        DataSourceType type = DataSourceType.fromCode(sourceType);
        ObjectNode node = objectMapper.createObjectNode();
        node.put("username", dto.username());

        if (dto.schema() != null && !dto.schema().isBlank()) {
            node.put("schema", dto.schema());
        }

        if (type == DataSourceType.JDBC) {
            requireText(dto.jdbcUrl(), "jdbcUrl");
            requireText(dto.driverClassName(), "driverClassName");
            JdbcUrlHostValidator.validateJdbcUrl(dto.jdbcUrl(), "JDBC URL", allowLocalhostHost);
            node.put("jdbcUrl", dto.jdbcUrl().trim());
            node.put("driverClassName", dto.driverClassName().trim());
            String dialect = dto.sqlDialect() != null ? dto.sqlDialect().trim().toLowerCase() : "mysql";
            if (!Set.of("mysql", "postgresql", "oracle", "sqlserver").contains(dialect)) {
                throw new BizException(400, "sqlDialect must be mysql, postgresql, oracle, or sqlserver");
            }
            node.put("sqlDialect", dialect);
            node.put("host", "-");
            node.put("port", 0);
            node.put("database", "-");
        } else {
            requireText(dto.host(), "host");
            requireText(dto.database(), "database");
            if (dto.port() == null) {
                throw new BizException(400, "port is required");
            }
            DataSourceHostValidator.validateHost(dto.host(), "Data source host", allowLocalhostHost);
            node.put("host", dto.host().trim());
            node.put("port", dto.port());
            node.put("database", dto.database().trim());
        }

        if (dto.password() != null && !dto.password().isBlank()) {
            node.put(PASSWORD_ENC, encryptor.encrypt(dto.password()));
        }
        return node.toString();
    }

    public String mergeStoredJson(String sourceType, String existingJson, DataSourceConfigDto dto) {
        return toStoredJson(sourceType, dto);
    }

    public DataSourceConfigDto toPublicDto(String sourceType, String storedJson) {
        JsonNode node = readTree(storedJson);
        DataSourceType type = DataSourceType.fromCode(sourceType);
        if (type == DataSourceType.JDBC) {
            return new DataSourceConfigDto(
                    null,
                    null,
                    null,
                    node.get("username").asText(),
                    null,
                    node.has("schema") ? node.get("schema").asText() : null,
                    node.get("jdbcUrl").asText(),
                    node.get("driverClassName").asText(),
                    node.has("sqlDialect") ? node.get("sqlDialect").asText() : "mysql");
        }
        return new DataSourceConfigDto(
                node.get("host").asText(),
                node.get("port").asInt(),
                node.get("database").asText(),
                node.get("username").asText(),
                null,
                node.has("schema") ? node.get("schema").asText() : null,
                null,
                null,
                null);
    }

    public ConnectionConfig toConnectionConfig(String sourceType, String storedJson,
                                                Integer maxPoolSize, Integer queryTimeoutMs) {
        JsonNode node = readTree(storedJson);
        String password = resolvePassword(node);
        DataSourceType type = DataSourceType.fromCode(sourceType);
        DataSourceType sqlDialect = resolveSqlDialect(type, node);

        if (type == DataSourceType.JDBC) {
            String jdbcUrl = node.get("jdbcUrl").asText();
            JdbcUrlHostValidator.validateJdbcUrl(jdbcUrl, "JDBC URL", allowLocalhostHost);
            return new ConnectionConfig(
                    type,
                    "-",
                    0,
                    "-",
                    node.get("username").asText(),
                    password,
                    node.has("schema") ? node.get("schema").asText() : null,
                    maxPoolSize,
                    queryTimeoutMs,
                    jdbcUrl,
                    node.get("driverClassName").asText(),
                    sqlDialect);
        }

        int defaultPort = type == DataSourceType.MYSQL ? 3306 : 5432;
        String host = node.get("host").asText();
        DataSourceHostValidator.validateHost(host, "Data source host", allowLocalhostHost);
        return new ConnectionConfig(
                type,
                host,
                node.has("port") ? node.get("port").asInt() : defaultPort,
                node.get("database").asText(),
                node.get("username").asText(),
                password,
                node.has("schema") ? node.get("schema").asText() : null,
                maxPoolSize,
                queryTimeoutMs,
                null,
                null,
                sqlDialect);
    }

    private static DataSourceType resolveSqlDialect(DataSourceType type, JsonNode node) {
        if (type != DataSourceType.JDBC) {
            return type;
        }
        String d = node.has("sqlDialect") ? node.get("sqlDialect").asText("mysql") : "mysql";
        return switch (d.trim().toLowerCase()) {
            case "postgresql", "postgres", "pg" -> DataSourceType.POSTGRESQL;
            case "oracle" -> DataSourceType.ORACLE;
            case "sqlserver", "mssql", "sql-server" -> DataSourceType.SQLSERVER;
            default -> DataSourceType.MYSQL;
        };
    }

    private String resolvePassword(JsonNode node) {
        if (node.has(PASSWORD_ENC)) {
            return encryptor.decrypt(node.get(PASSWORD_ENC).asText());
        }
        if (node.has("password")) {
            return node.get("password").asText();
        }
        return "";
    }

    private static void requireText(String value, String field) {
        if (value == null || value.isBlank()) {
            throw new BizException(400, field + " is required");
        }
    }

    private JsonNode readTree(String json) {
        try {
            return objectMapper.readTree(json);
        } catch (Exception e) {
            throw new IllegalArgumentException("Invalid data source config JSON");
        }
    }
}
