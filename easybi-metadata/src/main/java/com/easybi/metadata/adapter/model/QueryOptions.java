package com.easybi.metadata.adapter.model;

public record QueryOptions(int maxRows, int timeoutMs) {

    public static QueryOptions defaults() {
        return new QueryOptions(10_000, 30_000);
    }

    public static QueryOptions preview() {
        return new QueryOptions(100, 30_000);
    }

    public static QueryOptions forQuery(ConnectionConfig config) {
        return new QueryOptions(10_000, config.effectiveQueryTimeoutMs());
    }
}
