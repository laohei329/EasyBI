package com.easybi.server.config;

import org.springframework.boot.autoconfigure.flyway.FlywayConfigurationCustomizer;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

/**
 * 按元库 JDBC URL 选择 Flyway 迁移目录（mysql / postgresql / oracle / sqlserver）。
 */
@Configuration
@EnableConfigurationProperties(MetadataDatabaseProperties.class)
public class MetadataDatabaseConfig {

    @Bean
    MetadataDatabaseVendor metadataDatabaseVendor(Environment environment,
                                                  MetadataDatabaseProperties properties) {
        String jdbcUrl = environment.getProperty("spring.datasource.url");
        MetadataDatabaseVendor detected = MetadataDatabaseVendor.fromJdbcUrl(jdbcUrl);
        MetadataDatabaseVendor override = MetadataDatabaseVendor.parseOverride(properties.jdbcVendor());
        if (override != null && override != detected) {
            throw new IllegalStateException(
                    "easybi.metadata.jdbc-vendor=" + properties.jdbcVendor()
                            + " 与 spring.datasource.url 推断的 " + detected.folder() + " 不一致");
        }
        return override != null ? override : detected;
    }

    @Bean
    FlywayConfigurationCustomizer metadataFlywayCustomizer(MetadataDatabaseVendor vendor,
                                                           MetadataDatabaseProperties properties) {
        return configuration -> {
            if (properties.flywayLocations() != null && !properties.flywayLocations().isBlank()) {
                configuration.locations(properties.flywayLocations().trim());
            } else {
                configuration.locations(vendor.flywayClasspathLocation());
            }
        };
    }
}
