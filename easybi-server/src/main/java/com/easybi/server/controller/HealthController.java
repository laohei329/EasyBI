package com.easybi.server.controller;

import com.easybi.common.result.R;
import com.easybi.server.dto.HealthResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 健康检查，供 Compose / 负载均衡探活。
 * <p>Security 白名单：{@code GET /api/v1/health}（非 {@code /actuator/health}）。
 * <p>响应格式与全站一致：{@link R}{@code <HealthResponse>}。
 */
@RestController
@RequestMapping("/api/v1")
public class HealthController {

    @GetMapping("/health")
    public R<HealthResponse> health() {
        return R.ok(new HealthResponse("UP", "easybi-server"));
    }
}
