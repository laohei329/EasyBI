package com.easybi.server.controller;

import com.easybi.common.exception.BizException;
import com.easybi.common.result.R;
import com.easybi.server.dto.AuthResult;
import com.easybi.server.dto.AuthSessionResponse;
import com.easybi.server.dto.ChangePasswordRequest;
import com.easybi.server.dto.LoginRequest;
import com.easybi.server.security.AuthCookieService;
import com.easybi.server.security.ClientIpResolver;
import com.easybi.server.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 认证 API：登录与 Token 刷新（architecture 10.1）。
 * <p>JWT 通过 HttpOnly Cookie 下发；JSON 响应不含 Token 字符串。
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;
    private final AuthCookieService authCookieService;
    private final ClientIpResolver clientIpResolver;

    public AuthController(AuthService authService,
                          AuthCookieService authCookieService,
                          ClientIpResolver clientIpResolver) {
        this.authService = authService;
        this.authCookieService = authCookieService;
        this.clientIpResolver = clientIpResolver;
    }

    @GetMapping("/session")
    public R<AuthSessionResponse> session() {
        return R.ok(authService.currentSession().orElse(null));
    }

    @PostMapping("/login")
    public R<AuthSessionResponse> login(@Valid @RequestBody LoginRequest request,
                                        HttpServletRequest httpRequest,
                                        HttpServletResponse httpResponse) {
        String clientKey = clientIpResolver.resolve(httpRequest) + ":" + request.username();
        AuthResult result = authService.login(request, clientKey);
        authCookieService.writeTokenCookies(httpResponse, result.accessToken(), result.refreshToken());
        return R.ok(result.session());
    }

    @PostMapping("/change-password")
    public R<AuthSessionResponse> changePassword(@Valid @RequestBody ChangePasswordRequest request,
                                                   HttpServletResponse httpResponse) {
        AuthResult result = authService.changePassword(request);
        authCookieService.writeTokenCookies(httpResponse, result.accessToken(), result.refreshToken());
        return R.ok(result.session());
    }

    @PostMapping("/refresh")
    public R<AuthSessionResponse> refresh(HttpServletRequest httpRequest,
                                          HttpServletResponse httpResponse) {
        var refreshToken = authCookieService.readRefreshToken(httpRequest);
        if (refreshToken.isEmpty()) {
            return R.ok(null);
        }
        String clientKey = clientIpResolver.resolve(httpRequest);
        AuthResult result = authService.refresh(refreshToken.get(), clientKey);
        authCookieService.writeTokenCookies(httpResponse, result.accessToken(), result.refreshToken());
        return R.ok(result.session());
    }

    @PostMapping("/logout")
    public R<Void> logout(HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        authService.logout(httpRequest);
        authCookieService.clearTokenCookies(httpResponse);
        return R.ok(null);
    }
}
