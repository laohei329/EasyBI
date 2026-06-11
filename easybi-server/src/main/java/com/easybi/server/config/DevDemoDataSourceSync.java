package com.easybi.server.config;



import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;

import com.easybi.common.enums.DataSourceType;

import com.easybi.metadata.adapter.model.ConnectionConfig;

import com.easybi.metadata.adapter.pool.ConnectionPoolManager;

import com.easybi.server.dto.DataSourceConfigDto;

import com.easybi.server.entity.BiDataSource;

import com.easybi.server.mapper.BiDataSourceMapper;

import com.easybi.server.service.DataSourceConfigHelper;

import org.springframework.boot.ApplicationArguments;

import org.springframework.boot.ApplicationRunner;

import org.springframework.context.annotation.Profile;

import org.springframework.core.env.Environment;

import org.springframework.stereotype.Component;



import java.util.Locale;

import java.util.regex.Matcher;

import java.util.regex.Pattern;



/**

 * dev 环境：将种子数据源 {@code ds-demo-mysql} 与 {@code spring.datasource} 对齐（同库演示）。

 */

@Component

@Profile("dev")

public class DevDemoDataSourceSync implements ApplicationRunner {



    private static final String DEMO_SOURCE_ID = "ds-demo-mysql";

    private static final Pattern MYSQL_JDBC =

            Pattern.compile("jdbc:mysql://([^:/]+)(?::(\\d+))?/([^?]+)", Pattern.CASE_INSENSITIVE);

    private static final Pattern PG_JDBC =

            Pattern.compile("jdbc:postgresql://([^:/]+)(?::(\\d+))?/([^?]+)", Pattern.CASE_INSENSITIVE);



    private final Environment environment;

    private final BiDataSourceMapper dataSourceMapper;

    private final DataSourceConfigHelper configHelper;

    private final ConnectionPoolManager poolManager;



    public DevDemoDataSourceSync(Environment environment,

                                 BiDataSourceMapper dataSourceMapper,

                                 DataSourceConfigHelper configHelper,

                                 ConnectionPoolManager poolManager) {

        this.environment = environment;

        this.dataSourceMapper = dataSourceMapper;

        this.configHelper = configHelper;

        this.poolManager = poolManager;

    }



    @Override

    public void run(ApplicationArguments args) {

        String jdbcUrl = environment.getProperty("spring.datasource.url");

        String username = environment.getProperty("spring.datasource.username");

        String password = environment.getProperty("spring.datasource.password");

        if (jdbcUrl == null || jdbcUrl.isBlank() || username == null || username.isBlank()) {

            return;

        }



        BiDataSource entity = dataSourceMapper.selectOne(

                new LambdaQueryWrapper<BiDataSource>()

                        .eq(BiDataSource::getId, DEMO_SOURCE_ID)

                        .isNull(BiDataSource::getDeletedAt));

        if (entity == null) {

            return;

        }



        jdbcUrl = jdbcUrl.trim();

        Matcher mysql = MYSQL_JDBC.matcher(jdbcUrl);

        if (mysql.find()) {

            sync(entity, DataSourceType.MYSQL,

                    mysql.group(1),

                    mysql.group(2) != null ? Integer.parseInt(mysql.group(2)) : 3306,

                    mysql.group(3),

                    mysql.group(3),

                    username,

                    password);

            return;

        }



        Matcher pg = PG_JDBC.matcher(jdbcUrl);

        if (pg.find()) {

            sync(entity, DataSourceType.POSTGRESQL,

                    pg.group(1),

                    pg.group(2) != null ? Integer.parseInt(pg.group(2)) : 5432,

                    pg.group(3),

                    "public",

                    username,

                    password);

            return;

        }



        if ("jdbc".equalsIgnoreCase(entity.getSourceType())) {

            syncJdbcDemo(entity, jdbcUrl, username, password);

            return;

        }



        System.err.println("[EasyBI] ds-demo-mysql 同步跳过：元库 URL 非 mysql/postgresql/jdbc-demo");

    }



    private void syncJdbcDemo(BiDataSource entity, String jdbcUrl, String username, String password) {

        MetadataDatabaseVendor vendor = MetadataJdbcEnvironmentPostProcessor.resolveVendor(environment, jdbcUrl);

        String driver = environment.getProperty("spring.datasource.driver-class-name");

        if (driver == null || driver.isBlank()) {

            driver = vendor.defaultDriverClassName();

        }

        String sqlDialect = switch (vendor) {

            case ORACLE -> "oracle";

            case SQLSERVER -> "sqlserver";

            case POSTGRESQL -> "postgresql";

            default -> "mysql";

        };

        String schema = switch (vendor) {

            case SQLSERVER -> "dbo";

            case ORACLE -> username.trim().toUpperCase(Locale.ROOT);

            default -> username.trim();

        };

        DataSourceConfigDto dto = new DataSourceConfigDto(

                null, null, null,

                username,

                password != null ? password : "",

                schema,

                jdbcUrl,

                driver,

                sqlDialect);

        entity.setConfig(configHelper.toStoredJson(DataSourceType.JDBC.getCode(), dto));

        entity.setSourceType(DataSourceType.JDBC.getCode());

        dataSourceMapper.updateById(entity);

        ConnectionConfig conn = configHelper.toConnectionConfig(

                entity.getSourceType(), entity.getConfig(), 5, 30_000);

        poolManager.refreshPool(DEMO_SOURCE_ID, conn);

        System.out.println("[EasyBI] 演示 JDBC 数据源 " + DEMO_SOURCE_ID + " 已同步 spring.datasource (" + sqlDialect + ")");

    }



    private void sync(BiDataSource entity,

                      DataSourceType type,

                      String host,

                      int port,

                      String database,

                      String schema,

                      String username,

                      String password) {

        DataSourceConfigDto dto = new DataSourceConfigDto(

                host, port, database, username, password != null ? password : "", schema,

                null, null, null);

        entity.setConfig(configHelper.toStoredJson(type.getCode(), dto));

        entity.setSourceType(type.getCode());

        dataSourceMapper.updateById(entity);



        ConnectionConfig conn = configHelper.toConnectionConfig(

                entity.getSourceType(),

                entity.getConfig(),

                5,

                30_000);

        poolManager.refreshPool(DEMO_SOURCE_ID, conn);

        System.out.println("[EasyBI] 演示数据源 " + DEMO_SOURCE_ID + " 已同步 spring.datasource -> "

                + host + ":" + port + "/" + database + " (" + type.getCode() + ")");

    }

}


