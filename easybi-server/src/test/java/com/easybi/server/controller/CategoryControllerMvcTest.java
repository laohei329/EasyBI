package com.easybi.server.controller;

import com.easybi.common.exception.BizException;
import com.easybi.server.config.GlobalExceptionHandler;
import com.easybi.server.dto.CategoryRequest;
import com.easybi.server.dto.CategoryResponse;
import com.easybi.server.security.EasyBiUserDetails;
import com.easybi.server.security.JwtAuthenticationFilter;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.CategoryService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = CategoryController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import({GlobalExceptionHandler.class})
class CategoryControllerMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private CategoryService categoryService;
    @MockBean
    private PermissionChecker permissionChecker;
    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    private static final CategoryResponse DATASET_CAT = new CategoryResponse(
            "cat-1", "销售", null, "dataset", 0, LocalDateTime.now());

    @BeforeEach
    void authAsDatasetViewer() {
        EasyBiUserDetails user = new EasyBiUserDetails(
                "user-1", "viewer", "",
                List.of("viewer"), List.of("role-viewer"),
                List.of("dataset:view"),
                true, null, true, "default");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
    }

    @Test
    void list_withDatasetType_checksDatasetView() throws Exception {
        when(categoryService.list("dataset")).thenReturn(List.of(DATASET_CAT));

        mockMvc.perform(get("/api/v1/categories").param("type", "dataset"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].categoryType").value("dataset"));
    }

    @Test
    void list_withDatasetType_forbiddenWithoutView() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission("dataset:view");

        mockMvc.perform(get("/api/v1/categories").param("type", "dataset"))
                .andExpect(status().isForbidden());
    }

    @Test
    void create_requiresManageForType() throws Exception {
        CategoryRequest body = new CategoryRequest("新分类", null, "dataset", 0);
        when(categoryService.create(any())).thenReturn(DATASET_CAT);

        mockMvc.perform(post("/api/v1/categories")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("销售"));
    }

    @Test
    void create_forbiddenWithoutDatasetManage() throws Exception {
        doThrow(new BizException(403, "Forbidden"))
                .when(permissionChecker).requirePermission("dataset:manage");

        CategoryRequest body = new CategoryRequest("新分类", null, "dataset", 0);
        mockMvc.perform(post("/api/v1/categories")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    @Test
    void get_checksViewForExistingType() throws Exception {
        when(categoryService.get("cat-1")).thenReturn(DATASET_CAT);

        mockMvc.perform(get("/api/v1/categories/cat-1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value("cat-1"));
    }
}
