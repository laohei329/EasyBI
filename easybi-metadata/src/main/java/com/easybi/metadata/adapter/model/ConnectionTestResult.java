package com.easybi.metadata.adapter.model;

/**
 * 数据源连接测试结果。
 */
public record ConnectionTestResult(boolean success, String message, long latencyMs) {

    public static ConnectionTestResult ok(long latencyMs) {
        return new ConnectionTestResult(true, "Connection successful", latencyMs);
    }

    public static ConnectionTestResult fail(String message) {
        return new ConnectionTestResult(false, message, 0);
    }
}
