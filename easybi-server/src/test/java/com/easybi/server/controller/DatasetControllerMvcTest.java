package com.easybi.server.controller;

import com.easybi.common.exception.BizException;
import com.easybi.server.config.AopMvcTestConfig;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.dto.DatasetResponse;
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

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = DatasetController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import({GlobalExceptionHandler.class, AopMvcTestConfig.class})
class DatasetControllerMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private DatasetService datasetService;
    @MockBean
    private PermissionChecker permissionChecker;
    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    private static final DatasetResponse DATASET = new DatasetResponse(
            "ds-1",
            "Orders",
            "src-1",
            "table",
            null,
            300,
            null,
            null,
            false,
            List.of(),
            List.of(),
            LocalDateTime.now(),
            LocalDateTime.now(),
            true,
            true);

    @BeforeEach
    void authAsDatasetViewer() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "viewer", "",
                List.of("viewer"), List.of("role-viewer"),
                List.of("dataset:view"),
                true, null, true);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
    }

    @Test
    void list_requiresDatasetView() throws Exception {
        when(datasetService.list()).thenReturn(List.of(DATASET));

        mockMvc.perform(get("/api/v1/datasets"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value("ds-1"));
    }

    @Test
    void list_forbiddenWithoutView() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission("dataset:view");

        mockMvc.perform(get("/api/v1/datasets"))
                .andExpect(status().isForbidden());
    }
}
