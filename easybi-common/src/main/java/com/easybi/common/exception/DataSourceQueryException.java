package com.easybi.common.exception;

/**
 * 外部数据源连接或查询失败；禁止向前端暴露 JDBC 堆栈。
 */
public class DataSourceQueryException extends RuntimeException {

    public DataSourceQueryException(String message) {
        super(message);
    }

    public DataSourceQueryException(String message, Throwable cause) {
        super(message, cause);
    }
}
