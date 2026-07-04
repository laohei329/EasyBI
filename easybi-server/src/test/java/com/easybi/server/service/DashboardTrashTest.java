package com.easybi.server.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.mapper.BiDashboardVersionMapper;
import com.easybi.server.realtime.DashboardEventPublisher;
import com.easybi.server.security.DashboardAccessPolicy;
import com.easybi.server.security.ResourceAccessService;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.dashboard.DashboardSupport;
import com.easybi.server.service.dashboard.DashboardTrashService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardTrashTest {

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
    UserContextService userContextService;
    @Mock
    DashboardEventPublisher dashboardEventPublisher;
    @Mock
    DashboardAccessPolicy dashboardAccessPolicy;

    DashboardSupport support;
    DashboardTrashService trashService;

    @BeforeEach
    void setUp() {
        support = new DashboardSupport(
                dashboardMapper, chartMapper, versionMapper, objectMapper,
                chartConfigValidation, resourceAccessService, userContextService, dashboardEventPublisher);
        trashService = new DashboardTrashService(
                support, dashboardAccessPolicy, resourceAccessService);
    }

    @Test
    void listTrash_filtersByResourceManageAcl() {
        BiDashboard managed = deletedDashboard();
        managed.setName("Managed");
        BiDashboard other = deletedDashboard();
        other.setId("d2");
        other.setName("Other");
        when(dashboardMapper.selectList(any())).thenReturn(List.of(managed, other));
        when(resourceAccessService.canDashboardManage(managed)).thenReturn(true);
        when(resourceAccessService.canDashboardManage(other)).thenReturn(false);

        var result = trashService.listTrash();

        assertEquals(1, result.size());
        assertEquals("d1", result.get(0).id());
    }

    @Test
    void restore_clearsDeletedAt() {
        BiDashboard d = deletedDashboard();
        when(dashboardMapper.selectOne(any())).thenReturn(d);
        when(dashboardMapper.update(any(), any())).thenReturn(1);
        doNothing().when(dashboardAccessPolicy).requireManage(d);

        trashService.restore("d1");

        verify(dashboardMapper).update(any(), any(UpdateWrapper.class));
    }

    @Test
    void purge_deletesChartsVersionsAndDashboard() {
        BiDashboard d = deletedDashboard();
        when(dashboardMapper.selectOne(any())).thenReturn(d);
        doNothing().when(dashboardAccessPolicy).requireManage(d);

        trashService.purge("d1");

        verify(chartMapper).delete(any(LambdaQueryWrapper.class));
        verify(versionMapper).delete(any(LambdaQueryWrapper.class));
        verify(dashboardMapper).deleteById("d1");
    }

    private static BiDashboard deletedDashboard() {
        BiDashboard d = new BiDashboard();
        d.setId("d1");
        d.setVersion(1);
        d.setDeletedAt(LocalDateTime.now());
        return d;
    }
}
