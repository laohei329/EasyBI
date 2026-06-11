package com.easybi.server.service;

import org.springframework.stereotype.Component;

/** 登录限流门面，委托 {@link RequestRateLimiter}（Redis 可用时跨实例共享）。 */
@Component
public class LoginRateLimiter {

    private final RequestRateLimiter requestRateLimiter;

    public LoginRateLimiter(RequestRateLimiter requestRateLimiter) {
        this.requestRateLimiter = requestRateLimiter;
    }

    public void checkAllowed(String clientKey) {
        requestRateLimiter.checkLoginAllowed(clientKey);
    }

    public void checkRefreshAllowed(String clientKey) {
        requestRateLimiter.checkRefreshAllowed(clientKey);
    }
}
