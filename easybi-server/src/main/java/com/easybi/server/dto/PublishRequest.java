package com.easybi.server.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/** 发布 / 轮换公开链接时的可选参数。 */
public record PublishRequest(
        @Min(1) @Max(3650) Integer expiresInDays
) {
}
