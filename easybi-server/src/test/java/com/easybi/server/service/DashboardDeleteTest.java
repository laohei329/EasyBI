package com.easybi.server.service;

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
import com.easybi.server.service.dashboard.DashboardPublishService;
import com.easybi.server.service.dashboard.DashboardSupport;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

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
    @Mock
    DashboardPublishService publishService;

    DashboardSupport support;
    DashboardCrudService crudService;

    @BeforeEach
    void setUp() {
        support = new DashboardSupport(
                dashboardMapper, chartMapper, versionMapper, objectMapper,
                chartConfigValidation, resourceAccessService, userContextService, dashboardEventPublisher);
        crudService = new DashboardCrudService(
                support, dashboardAccessPolicy, userContextService,
                publishedDashboardAccess, queryCacheInvalidator, publishService);
    }

    @Test
    void delete_softDeletesAndClearsPublish() {
        BiDashboard d = new BiDashboard();
        d.setId("d1");
        d.setVersion(1);
        d.setIsPublished(1);
        d.setPublishToken("tok");
        when(dashboardAccessPolicy.requireManage("d1")).thenReturn(d);

        crudService.delete("d1");

        ArgumentCaptor<BiDashboard> captor = ArgumentCaptor.forClass(BiDashboard.class);
        verify(dashboardMapper).updateById(captor.capture());
        BiDashboard updated = captor.getValue();
        assertNotNull(updated.getDeletedAt());
        org.junit.jupiter.api.Assertions.assertEquals(0, updated.getIsPublished());
        org.junit.jupiter.api.Assertions.assertNull(updated.getPublishToken());
    }
}
