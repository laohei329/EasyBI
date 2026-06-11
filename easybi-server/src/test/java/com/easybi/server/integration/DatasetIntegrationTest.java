package com.easybi.server.integration;

import com.easybi.common.exception.BizException;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.controller.DatasetController;
import com.easybi.server.dto.PreviewResult;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.DatasetService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = DatasetController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import(GlobalExceptionHandler.class)
class DatasetIntegrationTest {

    @Autowired
    MockMvc mockMvc;

    @MockBean
    DatasetService datasetService;
    @MockBean
    PermissionChecker permissionChecker;
    @MockBean
    JwtAuthenticationFilter jwtAuthenticationFilter;

    @BeforeEach
    void auth() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "admin", "", List.of("admin"), List.of("role-admin"),
                List.of("dataset:view"), true, null, true, "default");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
    }

    @Test
    void previewReturnsRows() throws Exception {
        when(datasetService.preview(eq("ds-1"))).thenReturn(
                new PreviewResult(List.of("region"), List.of(), 12L));

        mockMvc.perform(post("/api/v1/datasets/ds-1/preview"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.columns[0]").value("region"));
    }

    @Test
    void previewPropagatesBizException() throws Exception {
        doThrow(new BizException(502, "Field values query failed: timeout"))
                .when(datasetService).preview(eq("ds-1"));

        mockMvc.perform(post("/api/v1/datasets/ds-1/preview"))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value(502))
                .andExpect(jsonPath("$.message").value("Field values query failed: timeout"));
    }
}
