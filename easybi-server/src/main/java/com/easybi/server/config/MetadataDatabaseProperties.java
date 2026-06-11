package com.easybi.server.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "easybi.metadata")
public record MetadataDatabaseProperties(
        /** 可选：强制 mysql | postgresql | oracle | sqlserver，不填则从 spring.datasource.url 推断 */
        String jdbcVendor,
        /** 可选：覆盖 Flyway locations（如 classpath:db/migration/mysql） */
        String flywayLocations
) {
}
