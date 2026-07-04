package com.easybi.server.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/** 设计器保存前：对草稿 charts 做匿名发布约束校验（不传 charts 时与 GET 一致，读库内已存配置）。 */
public record PublishReadinessCheckRequest(
        Boolean requireAuth,
        @NotNull @Valid List<ChartDto> charts
) {
}
