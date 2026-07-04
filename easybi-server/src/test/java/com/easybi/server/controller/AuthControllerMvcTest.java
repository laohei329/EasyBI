package com.easybi.server.controller;

import com.easybi.common.exception.BizException;
import com.easybi.server.config.AuthProperties;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.config.JwtProperties;
import com.easybi.server.config.WebProperties;
import com.easybi.server.dto.AuthResult;
import com.easybi.server.dto.AuthSessionResponse;
import com.easybi.server.dto.ChangePasswordRequest;
import com.easybi.server.dto.LoginRequest;
import com.easybi.server.security.AuthCookieService;
import com.easybi.server.security.ClientIpResolver;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.service.AuthService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AuthController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import({GlobalExceptionHandler.class, AuthControllerMvcTest.AuthTestConfig.class})
class AuthControllerMvcTest {

    @TestConfiguration
    static class AuthTestConfig {
        @Bean
        JwtProperties jwtProperties() {
            return new JwtProperties("test-jwt-secret-key-at-least-32-chars", 30, 7);
        }

        @Bean
        AuthProperties authProperties() {
            return new AuthProperties(false, "Lax");
        }

        @Bean
        AuthCookieService authCookieService(JwtProperties jwt, AuthProperties auth) {
            return new AuthCookieService(jwt, auth);
        }

        @Bean
        ClientIpResolver clientIpResolver() {
            return new ClientIpResolver(new WebProperties(List.of(), List.of(), List.of()));
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private AuthService authService;
    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    private static AuthSessionResponse sampleSession() {
        return new AuthSessionResponse(
                "Bearer", 1800, "admin", "Admin",
                List.of("admin"), List.of("dashboard:view"), false, List.of());
    }

    @BeforeEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void login_setsHttpOnlyCookies() throws Exception {
        when(authService.login(any(LoginRequest.class), eq("127.0.0.1:admin"))).thenReturn(
                new AuthResult(sampleSession(), "access-token", "refresh-token"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"admin","password":"secret"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("admin"))
                .andExpect(header().string("Set-Cookie",
                        org.hamcrest.Matchers.containsString("easybi_access_token=access-token")))
                .andExpect(header().string("Set-Cookie",
                        org.hamcrest.Matchers.containsString("HttpOnly")));
    }

    @Test
    void refresh_requiresRefreshCookie() throws Exception {
        when(authService.refresh(eq("refresh-token"), any())).thenReturn(
                new AuthResult(sampleSession(), "new-access", "new-refresh"));

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(new Cookie("easybi_refresh_token", "refresh-token")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("admin"))
                .andExpect(header().string("Set-Cookie",
                        org.hamcrest.Matchers.containsString("easybi_access_token=new-access")));
    }

    @Test
    void refresh_missingCookie_returnsEmptySession() throws Exception {
        mockMvc.perform(post("/api/v1/auth/refresh"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data").isEmpty());
    }

    @Test
    void changePassword_rewritesCookies() throws Exception {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "admin", "admin", "",
                List.of("admin"), List.of("role-admin"),
                List.of("dashboard:manage"),
                true, null, true);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));

        when(authService.changePassword(any(ChangePasswordRequest.class))).thenReturn(
                new AuthResult(sampleSession(), "rotated-access", "rotated-refresh"));

        ChangePasswordRequest body = new ChangePasswordRequest("old-pass", "new-pass-123456");
        mockMvc.perform(post("/api/v1/auth/change-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(header().string("Set-Cookie",
                        org.hamcrest.Matchers.containsString("easybi_access_token=rotated-access")));
    }

    @Test
    void logout_clearsCookies() throws Exception {
        mockMvc.perform(post("/api/v1/auth/logout")
                        .cookie(new Cookie("easybi_access_token", "access-token")))
                .andExpect(status().isOk())
                .andExpect(header().string("Set-Cookie",
                        org.hamcrest.Matchers.containsString("easybi_access_token=")));

        verify(authService).logout(any());
    }

    @Test
    void session_delegatesToAuthService() throws Exception {
        when(authService.currentSession()).thenReturn(Optional.of(sampleSession()));

        mockMvc.perform(get("/api/v1/auth/session"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("admin"));
    }

    @Test
    void session_withoutAuth_returnsEmptyData() throws Exception {
        when(authService.currentSession()).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/v1/auth/session"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data").isEmpty());
    }
}
