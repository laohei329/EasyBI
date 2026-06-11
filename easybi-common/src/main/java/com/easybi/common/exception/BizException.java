package com.easybi.common.exception;

/**
 * 可预期的业务异常，由 {@code GlobalExceptionHandler} 转为 {@link com.easybi.common.result.R}。
 * <p>{@code code} 同时作为 HTTP 状态码（400–599 范围内）。
 */
public class BizException extends RuntimeException {

    private final int code;

    public BizException(int code, String message) {
        super(message);
        this.code = code;
    }

    /** 业务错误码，与 HTTP status 一致。 */
    public int getCode() {
        return code;
    }
}
