package com.easybi.common.result;

/**
 * 统一 API 响应体，与前端 {@code ApiResponse<T>} 对齐。
 * <p>成功：{@code code = 0}；业务错误：HTTP 4xx/5xx + body.code（见 development-standards §4.2）。
 */
public record R<T>(int code, String message, T data) {

    /** 成功响应，携带 data。 */
    public static <T> R<T> ok(T data) {
        return new R<>(0, "ok", data);
    }

    /** 成功响应，无 data。 */
    public static <T> R<T> ok() {
        return ok(null);
    }

    /** 失败响应；{@code data} 恒为 null。 */
    public static <T> R<T> fail(int code, String message) {
        return new R<>(code, message, null);
    }
}
