package com.easybi.server.integration;

import com.easybi.server.config.AuthProperties;
import com.easybi.server.config.JwtProperties;
import com.easybi.server.config.WebProperties;
import com.easybi.server.controller.AuthController;
import com.easybi.server.dto.AuthResult;
import com.easybi.server.dto.AuthSessionResponse;
import com.easybi.server.dto.LoginRequest;
import com.easybi.server.security.AuthCookieService;
import com.easybi.server.security.ClientIpResolver;
import com.easybi.server.service.AuthService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class AuthCookieIntegrationTest {

    @Mock
    AuthService authService;

    MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        JwtProperties jwt = new JwtProperties("test-jwt-secret-key-at-least-32-chars", 30, 7);
        AuthProperties auth = new AuthProperties(false, "Lax");
        AuthCookieService cookieService = new AuthCookieService(jwt, auth);
        ClientIpResolver clientIpResolver = new ClientIpResolver(new WebProperties(List.of(), List.of(), List.of()));
        AuthController controller = new AuthController(authService, cookieService, clientIpResolver);
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    void loginSetsHttpOnlyCookiesAndOmitsTokensFromBody() throws Exception {
        AuthSessionResponse session = new AuthSessionResponse(
                "Bearer", 1800, "admin", "Admin", "default",
                List.of("admin"), List.of("dashboard:view"), false, List.of());
        when(authService.login(any(LoginRequest.class), eq("127.0.0.1:admin"))).thenReturn(
                new AuthResult(session, "access-token-value", "refresh-token-value"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"admin","password":"secret"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("admin"))
                .andExpect(jsonPath("$.data.accessToken").doesNotExist())
                .andExpect(header().string("Set-Cookie",
                        org.hamcrest.Matchers.containsString("easybi_access_token=access-token-value")))
                .andExpect(header().string("Set-Cookie",
                        org.hamcrest.Matchers.containsString("HttpOnly")));
    }
}
