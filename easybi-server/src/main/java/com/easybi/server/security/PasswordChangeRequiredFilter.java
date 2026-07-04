package com.easybi.server.security;

import com.easybi.common.result.R;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiUserMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

/**
 * 仍使用演示初始密码（{@link SeedCredentials}）的用户仅允许访问改密接口。
 */
@Component
@Profile("!dev")
@ConditionalOnBean(BiUserMapper.class)
public class PasswordChangeRequiredFilter extends OncePerRequestFilter {

    private static final Set<String> ALLOWED_PATHS = Set.of(
            "/api/v1/auth/change-password",
            "/api/v1/auth/refresh",
            "/api/v1/auth/session",
            "/api/v1/auth/logout");

    private final BiUserMapper userMapper;
    private final ObjectMapper objectMapper;

    public PasswordChangeRequiredFilter(BiUserMapper userMapper, ObjectMapper objectMapper) {
        this.userMapper = userMapper;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof EasyBiUserDetails details) {
            BiUser user = userMapper.selectById(details.getUserId());
            if (user != null && SeedCredentials.isSeedPassword(user.getPasswordHash())) {
                String path = request.getRequestURI();
                if (!ALLOWED_PATHS.contains(path)) {
                    response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    objectMapper.writeValue(response.getOutputStream(),
                            R.fail(403, "Password change required before accessing this resource"));
                    return;
                }
            }
        }
        filterChain.doFilter(request, response);
    }
}
