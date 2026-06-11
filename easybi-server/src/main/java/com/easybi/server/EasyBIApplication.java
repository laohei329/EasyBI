package com.easybi.server;

import com.easybi.server.config.DashboardTrashProperties;
import com.easybi.server.config.ExportProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * EasyBI 服务端入口。扫描 {@code com.easybi.server} 等应用层组件；
 * metadata/query 纯 Java 组件由 {@link com.easybi.server.config.CoreBeansConfiguration} 显式装配。
 * <p>元库：任意 JDBC（Flyway 自动选择 mysql/postgresql/oracle/sqlserver 迁移目录）。
 */
@SpringBootApplication(scanBasePackages = "com.easybi")
@EnableScheduling
@EnableConfigurationProperties({DashboardTrashProperties.class, ExportProperties.class})
public class EasyBIApplication {

    public static void main(String[] args) {
        SpringApplication.run(EasyBIApplication.class, args);
    }
}
