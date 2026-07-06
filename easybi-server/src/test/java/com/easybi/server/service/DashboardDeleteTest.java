package com.easybi.server.service;

import com.easybi.server.dto.ChartDto;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.mapper.BiDashboardVersionMapper;
import com.easybi.server.realtime.DashboardEventPublisher;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.PermissionChecker;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.dashboard.DashboardCrudService;
import com.easybi.server.service.dashboard.DashboardSupport;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.ArgumentMatchers;

@ExtendWith(MockitoExtension.class)
class DashboardDeleteTest {

    @Mock
    BiDashboardMapper dashboardMapper;
    @Mock
    BiChartMapper chartMapper;
    @Mock
    BiDashboardVersionMapper versionMapper;
    @Mock
    ObjectMapper objectMapper;
    @Mock
    ChartConfigValidationService chartConfigValidation;
    @Mock
    ResourceAccessService resourceAccessService;
    @Mock
    PermissionChecker permissionChecker;
    @Mock
    UserContextService userContextService;
    @Mock
    DashboardEventPublisher dashboardEventPublisher;
    @Mock
    PublishedDashboardAccess publishedDashboardAccess;
    @Mock
    com.easybi.server.service.query.QueryCacheInvalidator queryCacheInvalidator;
    @Mock
    DashboardAccessPolicy dashboardAccessPolicy;

    DashboardSupport support;
    DashboardCrudService crudService;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
        support = new DashboardSupport(
                dashboardMapper, chartMapper, versionMapper, objectMapper,
                chartConfigValidation, resourceAccessService, dashboardEventPublisher);
        crudService = new DashboardCrudService(
                support, dashboardAccessPolicy, userContextService,
                queryCacheInvalidator);
    }

    @Test
    void delete_softDeletesAndClearsPublish() {
        BiDashboard d = new BiDashboard();
        d.setId("d1");
        d.setVersion(1);
        d.setIsPublished(1);
        d.setPublishToken("01234567890123456789012345678901");
        when(dashboardAccessPolicy.requireManage("d1")).thenReturn(d);
        when(chartMapper.selectList(any())).thenReturn(List.of());

        crudService.delete("d1");

        ArgumentCaptor<BiDashboard> captor = ArgumentCaptor.forClass(BiDashboard.class);
        verify(dashboardMapper).updateById(captor.capture());
        BiDashboard updated = captor.getValue();
        assertNotNull(updated.getDeletedAt());
        org.junit.jupiter.api.Assertions.assertEquals(0, updated.getIsPublished());
        org.junit.jupiter.api.Assertions.assertNull(updated.getPublishToken());
        verify(dashboardEventPublisher).publishUpdated(
                eq("d1"), eq(1), eq("delete"), isNull(), isNull(), eq("01234567890123456789012345678901"));
        verify(queryCacheInvalidator).evictAfterDashboardMutation(ArgumentMatchers.<List<ChartDto>>any());
    }
}
