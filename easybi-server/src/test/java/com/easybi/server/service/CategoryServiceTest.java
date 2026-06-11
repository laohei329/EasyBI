package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.constants.CategoryTypes;
import com.easybi.server.dto.CategoryRequest;
import com.easybi.server.entity.BiCategory;
import com.easybi.server.mapper.BiCategoryMapper;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.mapper.BiDataSourceMapper;
import com.easybi.server.mapper.BiDatasetMapper;
import com.easybi.server.security.UserContextService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CategoryServiceTest {

    @Mock
    BiCategoryMapper categoryMapper;
    @Mock
    BiDataSourceMapper dataSourceMapper;
    @Mock
    BiDatasetMapper datasetMapper;
    @Mock
    BiDashboardMapper dashboardMapper;
    @Mock
    UserContextService userContextService;

    @InjectMocks
    CategoryService categoryService;

    @Test
    void create_insertsCategory() {
        when(userContextService.currentTenantId()).thenReturn("default");
        CategoryRequest request = new CategoryRequest("销售", null, CategoryTypes.DASHBOARD, 1);
        var response = categoryService.create(request);
        ArgumentCaptor<BiCategory> captor = ArgumentCaptor.forClass(BiCategory.class);
        verify(categoryMapper).insert(captor.capture());
        assertEquals("销售", captor.getValue().getName());
        assertEquals(CategoryTypes.DASHBOARD, captor.getValue().getCategoryType());
        assertEquals(CategoryTypes.DASHBOARD, response.categoryType());
    }

    @Test
    void delete_rejectsWhenReferenced() {
        when(userContextService.currentTenantId()).thenReturn("default");
        BiCategory cat = new BiCategory();
        cat.setId("cat-1");
        cat.setCategoryType(CategoryTypes.DATASET);
        cat.setTenantId("default");
        when(categoryMapper.selectOne(any())).thenReturn(cat);
        when(dataSourceMapper.selectCount(any(LambdaQueryWrapper.class))).thenReturn(0L);
        when(datasetMapper.selectCount(any(LambdaQueryWrapper.class))).thenReturn(1L);
        when(dashboardMapper.selectCount(any(LambdaQueryWrapper.class))).thenReturn(0L);
        assertThrows(BizException.class, () -> categoryService.delete("cat-1"));
    }

    @Test
    void requireCategoryForType_rejectsMismatch() {
        when(userContextService.currentTenantId()).thenReturn("default");
        BiCategory cat = new BiCategory();
        cat.setId("cat-1");
        cat.setCategoryType(CategoryTypes.DATASOURCE);
        cat.setTenantId("default");
        when(categoryMapper.selectOne(any())).thenReturn(cat);
        assertThrows(BizException.class,
                () -> categoryService.requireCategoryForType("cat-1", CategoryTypes.DATASET));
    }
}
