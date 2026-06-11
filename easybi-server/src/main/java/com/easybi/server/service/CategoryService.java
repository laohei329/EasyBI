package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.constants.CategoryTypes;
import com.easybi.server.dto.CategoryRequest;
import com.easybi.server.dto.CategoryResponse;
import com.easybi.server.entity.BiCategory;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiDataSource;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.mapper.BiCategoryMapper;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.mapper.BiDataSourceMapper;
import com.easybi.server.mapper.BiDatasetMapper;
import com.easybi.server.security.UserContextService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class CategoryService {

    private final BiCategoryMapper categoryMapper;
    private final BiDataSourceMapper dataSourceMapper;
    private final BiDatasetMapper datasetMapper;
    private final BiDashboardMapper dashboardMapper;
    private final UserContextService userContextService;

    public CategoryService(BiCategoryMapper categoryMapper,
                           BiDataSourceMapper dataSourceMapper,
                           BiDatasetMapper datasetMapper,
                           BiDashboardMapper dashboardMapper,
                           UserContextService userContextService) {
        this.categoryMapper = categoryMapper;
        this.dataSourceMapper = dataSourceMapper;
        this.datasetMapper = datasetMapper;
        this.dashboardMapper = dashboardMapper;
        this.userContextService = userContextService;
    }

    public List<CategoryResponse> list(String categoryType) {
        if (categoryType != null && !categoryType.isBlank()) {
            assertValidType(categoryType);
        }
        LambdaQueryWrapper<BiCategory> q = tenantWrapper()
                .orderByAsc(BiCategory::getSortOrder)
                .orderByAsc(BiCategory::getName);
        if (categoryType != null && !categoryType.isBlank()) {
            q.eq(BiCategory::getCategoryType, categoryType);
        }
        return categoryMapper.selectList(q).stream().map(this::toResponse).toList();
    }

    public CategoryResponse get(String id) {
        return toResponse(require(id));
    }

    @Transactional
    public CategoryResponse create(CategoryRequest request) {
        assertValidType(request.categoryType());
        BiCategory parent = resolveParent(request.parentId(), request.categoryType());
        BiCategory entity = new BiCategory();
        entity.setId(UUID.randomUUID().toString());
        entity.setTenantId(userContextService.currentTenantId());
        entity.setName(request.name().trim());
        entity.setParentId(parent != null ? parent.getId() : null);
        entity.setCategoryType(request.categoryType());
        entity.setSortOrder(request.sortOrder() != null ? request.sortOrder() : 0);
        entity.setCreatedAt(LocalDateTime.now());
        categoryMapper.insert(entity);
        return toResponse(entity);
    }

    @Transactional
    public CategoryResponse update(String id, CategoryRequest request) {
        BiCategory entity = require(id);
        assertValidType(request.categoryType());
        if (!entity.getCategoryType().equals(request.categoryType())) {
            throw new BizException(400, "Cannot change category type");
        }
        if (id.equals(request.parentId())) {
            throw new BizException(400, "Category cannot be its own parent");
        }
        BiCategory parent = resolveParent(request.parentId(), request.categoryType());
        entity.setName(request.name().trim());
        entity.setParentId(parent != null ? parent.getId() : null);
        entity.setSortOrder(request.sortOrder() != null ? request.sortOrder() : entity.getSortOrder());
        categoryMapper.updateById(entity);
        return toResponse(entity);
    }

    @Transactional
    public void delete(String id) {
        require(id);
        long children = categoryMapper.selectCount(
                tenantWrapper().eq(BiCategory::getParentId, id));
        if (children > 0) {
            throw new BizException(400, "Delete child categories first");
        }
        if (referenceCount(id) > 0) {
            throw new BizException(400, "Category is still referenced by resources");
        }
        categoryMapper.deleteById(id);
    }

    /** 资源保存时校验 category_id 与 category_type 一致（同租户）。 */
    public void requireCategoryForType(String categoryId, String categoryType) {
        if (categoryId == null || categoryId.isBlank()) {
            return;
        }
        BiCategory cat = require(categoryId);
        if (!cat.getCategoryType().equals(categoryType)) {
            throw new BizException(400, "Category type mismatch");
        }
    }

    private long referenceCount(String categoryId) {
        String tenantId = userContextService.currentTenantId();
        long ds = dataSourceMapper.selectCount(
                new LambdaQueryWrapper<BiDataSource>()
                        .eq(BiDataSource::getCategoryId, categoryId)
                        .eq(BiDataSource::getTenantId, tenantId));
        long dt = datasetMapper.selectCount(
                new LambdaQueryWrapper<BiDataset>()
                        .eq(BiDataset::getCategoryId, categoryId)
                        .eq(BiDataset::getTenantId, tenantId));
        long db = dashboardMapper.selectCount(
                new LambdaQueryWrapper<BiDashboard>()
                        .eq(BiDashboard::getCategoryId, categoryId)
                        .eq(BiDashboard::getTenantId, tenantId));
        return ds + dt + db;
    }

    private BiCategory resolveParent(String parentId, String categoryType) {
        if (parentId == null || parentId.isBlank()) {
            return null;
        }
        BiCategory parent = require(parentId);
        if (!parent.getCategoryType().equals(categoryType)) {
            throw new BizException(400, "Parent category type mismatch");
        }
        return parent;
    }

    private BiCategory require(String id) {
        BiCategory entity = categoryMapper.selectOne(
                tenantWrapper().eq(BiCategory::getId, id));
        if (entity == null) {
            throw new BizException(404, "Category not found");
        }
        return entity;
    }

    private LambdaQueryWrapper<BiCategory> tenantWrapper() {
        return new LambdaQueryWrapper<BiCategory>()
                .eq(BiCategory::getTenantId, userContextService.currentTenantId());
    }

    private void assertValidType(String type) {
        if (!CategoryTypes.isValid(type)) {
            throw new BizException(400, "Invalid category type");
        }
    }

    private CategoryResponse toResponse(BiCategory entity) {
        return new CategoryResponse(
                entity.getId(),
                entity.getName(),
                entity.getParentId(),
                entity.getCategoryType(),
                entity.getSortOrder() != null ? entity.getSortOrder() : 0,
                entity.getCreatedAt());
    }
}
