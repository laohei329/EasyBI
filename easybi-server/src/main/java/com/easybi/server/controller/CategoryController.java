package com.easybi.server.controller;

import com.easybi.common.constants.Permissions;
import com.easybi.common.result.R;
import com.easybi.server.constants.CategoryTypes;
import com.easybi.server.dto.CategoryRequest;
import com.easybi.server.dto.CategoryResponse;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.service.CategoryService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/categories")
public class CategoryController {

    private final CategoryService categoryService;
    private final PermissionChecker permissionChecker;

    public CategoryController(CategoryService categoryService, PermissionChecker permissionChecker) {
        this.categoryService = categoryService;
        this.permissionChecker = permissionChecker;
    }

    @GetMapping
    public R<List<CategoryResponse>> list(
            @RequestParam(value = "type", required = false) String categoryType) {
        requireViewForType(categoryType);
        return R.ok(categoryService.list(categoryType));
    }

    @GetMapping("/{id}")
    public R<CategoryResponse> get(@PathVariable("id") String id) {
        CategoryResponse category = categoryService.get(id);
        requireViewForType(category.categoryType());
        return R.ok(category);
    }

    @PostMapping
    public R<CategoryResponse> create(@Valid @RequestBody CategoryRequest request) {
        requireManageForType(request.categoryType());
        return R.ok(categoryService.create(request));
    }

    @PutMapping("/{id}")
    public R<CategoryResponse> update(
            @PathVariable("id") String id,
            @Valid @RequestBody CategoryRequest request) {
        CategoryResponse existing = categoryService.get(id);
        requireManageForType(existing.categoryType());
        if (!existing.categoryType().equals(request.categoryType())) {
            requireManageForType(request.categoryType());
        }
        return R.ok(categoryService.update(id, request));
    }

    @DeleteMapping("/{id}")
    public R<Void> delete(@PathVariable("id") String id) {
        CategoryResponse existing = categoryService.get(id);
        requireManageForType(existing.categoryType());
        categoryService.delete(id);
        return R.ok(null);
    }

    private void requireViewForType(String categoryType) {
        if (categoryType == null || categoryType.isBlank()) {
            permissionChecker.requireAnyPermission(
                    Permissions.DATASOURCE_VIEW,
                    Permissions.DATASET_VIEW,
                    Permissions.DASHBOARD_VIEW);
            return;
        }
        if (!CategoryTypes.isValid(categoryType)) {
            return;
        }
        permissionChecker.requirePermission(viewPermissionForType(categoryType));
    }

    private void requireManageForType(String categoryType) {
        if (!CategoryTypes.isValid(categoryType)) {
            return;
        }
        permissionChecker.requirePermission(managePermissionForType(categoryType));
    }

    private static String viewPermissionForType(String categoryType) {
        return switch (categoryType) {
            case CategoryTypes.DATASOURCE -> Permissions.DATASOURCE_VIEW;
            case CategoryTypes.DATASET -> Permissions.DATASET_VIEW;
            default -> Permissions.DASHBOARD_VIEW;
        };
    }

    private static String managePermissionForType(String categoryType) {
        return switch (categoryType) {
            case CategoryTypes.DATASOURCE -> Permissions.DATASOURCE_MANAGE;
            case CategoryTypes.DATASET -> Permissions.DATASET_MANAGE;
            default -> Permissions.DASHBOARD_MANAGE;
        };
    }
}
