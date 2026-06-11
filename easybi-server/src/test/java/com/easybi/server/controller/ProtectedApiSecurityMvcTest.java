package com.easybi.server.controller;

import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.security.PasswordChangeRequiredFilter;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.CategoryService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 受保护 API 在未登录时应返回 401。
 * {@code R.fail(401)} JSON 契约见 {@link com.easybi.server.security.ApiAuthenticationEntryPointTest}。
 */
@WebMvcTest(controllers = CategoryController.class)
@Import(GlobalExceptionHandler.class)
class ProtectedApiSecurityMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private CategoryService categoryService;
    @MockBean
    private PermissionChecker permissionChecker;
    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;
    @MockBean
    private PasswordChangeRequiredFilter passwordChangeRequiredFilter;

    @BeforeEach
    void passThroughWithoutAuthentication() throws Exception {
        doAnswer(invocation -> {
            FilterChain chain = invocation.getArgument(2);
            chain.doFilter(
                    invocation.getArgument(0, HttpServletRequest.class),
                    invocation.getArgument(1, HttpServletResponse.class));
            return null;
        }).when(jwtAuthenticationFilter).doFilter(any(), any(), any());
    }

    @Test
    void protectedApi_withoutAuth_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/categories").param("type", "dataset"))
                .andExpect(status().isUnauthorized());
    }
}
