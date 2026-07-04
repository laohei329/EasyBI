package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import io.jsonwebtoken.Claims;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * 从 HttpOnly Cookie Access JWT 解析用户，并从数据库加载 active 状态与最新权限。
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthenticationFilter.class);

    private final JwtTokenProvider jwtTokenProvider;
    private final LiveSessionAuthorityService liveSessionAuthorityService;
    private final AuthCookieService authCookieService;
    private final ActiveAccessTokenService activeAccessTokenService;

    public JwtAuthenticationFilter(JwtTokenProvider jwtTokenProvider,
                                   LiveSessionAuthorityService liveSessionAuthorityService,
                                   AuthCookieService authCookieService,
                                   ActiveAccessTokenService activeAccessTokenService) {
        this.jwtTokenProvider = jwtTokenProvider;
        this.liveSessionAuthorityService = liveSessionAuthorityService;
        this.authCookieService = authCookieService;
        this.activeAccessTokenService = activeAccessTokenService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String token = authCookieService.readAccessToken(request).orElse(null);
        if (token != null && !token.isBlank()) {
            try {
                Claims claims = jwtTokenProvider.parseClaims(token);
                if (jwtTokenProvider.isAccessToken(claims)
                        && SecurityContextHolder.getContext().getAuthentication() == null) {
                    String userId = claims.get("uid", String.class);
                    String jti = claims.get("jti", String.class);
                    if (!activeAccessTokenService.isActive(userId, jti)) {
                        filterChain.doFilter(request, response);
                        return;
                    }
                    EasyBiUserDetails userDetails = liveSessionAuthorityService.resolveAuthenticationDetails(userId);
                    List<String> permissions = userDetails.getPermissions();
                    RequestAuthorityCache.cachePermissions(request, permissions);
                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(
                                    userDetails, null, userDetails.getAuthorities());
                    authentication.setDetails(
                            new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            } catch (BizException e) {
                log.debug("JWT authentication rejected: {}", e.getMessage());
            } catch (Exception e) {
                log.debug("JWT authentication failed: {}", e.toString());
            }
        }
        filterChain.doFilter(request, response);
    }
}
