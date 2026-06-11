package com.easybi.common.result;

import java.util.List;

/** 分页结果，与前端 {@code PageResult<T>} 对齐。 */
public record PageResult<T>(List<T> items, long total, int page, int size) {
}
