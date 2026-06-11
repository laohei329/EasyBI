package com.easybi.server.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.util.HashMap;
import java.util.Map;

/**
 * 按元库 JDBC URL 补全 {@code spring.datasource.driver-class-name}（未显式配置时）。
 */
@Order(Ordered.HIGHEST_PRECEDENCE + 20)
public class MetadataJdbcEnvironmentPostProcessor implements EnvironmentPostProcessor {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String jdbcUrl = environment.getProperty("spring.datasource.url");
        if (jdbcUrl == null || jdbcUrl.isBlank() || jdbcUrl.contains("${")) {
            return;
        }
        String driver = environment.getProperty("spring.datasource.driver-class-name");
        if (driver != null && !driver.isBlank()) {
            return;
        }
        try {
            MetadataDatabaseVendor vendor = resolveVendor(environment, jdbcUrl.trim());
            Map<String, Object> props = new HashMap<>();
            props.put("spring.datasource.driver-class-name", vendor.defaultDriverClassName());
            environment.getPropertySources().addFirst(new MapPropertySource("easybi-metadata-jdbc", props));
        } catch (IllegalStateException ignored) {
            // 非受支持 URL 时保持 Spring 默认行为
        }
    }

    static MetadataDatabaseVendor resolveVendor(org.springframework.core.env.Environment environment, String jdbcUrl) {
        MetadataDatabaseVendor override =
                MetadataDatabaseVendor.parseOverride(environment.getProperty("easybi.metadata.jdbc-vendor"));
        return override != null ? override : MetadataDatabaseVendor.fromJdbcUrl(jdbcUrl);
    }
}
