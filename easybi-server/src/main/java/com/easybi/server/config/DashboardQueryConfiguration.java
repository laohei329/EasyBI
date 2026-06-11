package com.easybi.server.config;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * 仪表盘批量查询共享线程池（避免每 batch 新建/销毁）。
 */
@Configuration
public class DashboardQueryConfiguration {

    public static final String DASHBOARD_QUERY_EXECUTOR = "dashboardQueryExecutor";

    @Bean(name = DASHBOARD_QUERY_EXECUTOR, destroyMethod = "shutdown")
    @Qualifier(DASHBOARD_QUERY_EXECUTOR)
    ExecutorService dashboardQueryExecutor(QueryProperties queryProperties) {
        int parallelism = Math.max(1, queryProperties.dashboardBatchParallelism());
        AtomicInteger seq = new AtomicInteger();
        ThreadFactory factory = r -> {
            Thread t = new Thread(r, "dashboard-query-" + seq.incrementAndGet());
            t.setDaemon(true);
            return t;
        };
        return Executors.newFixedThreadPool(parallelism, factory);
    }
}
