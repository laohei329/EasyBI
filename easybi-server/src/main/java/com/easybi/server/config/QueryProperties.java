package com.easybi.server.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 查询引擎默认参数，见 {@code easybi.query.*}。
 */
@ConfigurationProperties(prefix = "easybi.query")
public record QueryProperties(
        int defaultCacheTtlSeconds,
        int acquireTimeoutSeconds,
        int defaultQueryTimeoutMs,
        int previewRowLimit,
        int chartRowLimit,
        int fieldValuesLimit,
        int dashboardBatchParallelism
) {
    public QueryProperties {
        if (defaultCacheTtlSeconds <= 0) {
            defaultCacheTtlSeconds = 300;
        }
        if (acquireTimeoutSeconds <= 0) {
            acquireTimeoutSeconds = 30;
        }
        if (defaultQueryTimeoutMs <= 0) {
            defaultQueryTimeoutMs = 30_000;
        }
        if (previewRowLimit <= 0) {
            previewRowLimit = 100;
        }
        if (chartRowLimit <= 0) {
            chartRowLimit = 1000;
        }
        if (fieldValuesLimit <= 0) {
            fieldValuesLimit = 10_000;
        }
        if (dashboardBatchParallelism <= 0) {
            dashboardBatchParallelism = 4;
        }
    }
}
