package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.mapper.BiDataSourceMapper;
import com.easybi.server.mapper.BiDatasetMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TenantGuardTest {

    @Mock
    BiDatasetMapper datasetMapper;
    @Mock
    BiDashboardMapper dashboardMapper;
    @Mock
    BiDataSourceMapper dataSourceMapper;
    @Mock
    UserContextService userContextService;

    @InjectMocks
    TenantGuard tenantGuard;

    @BeforeEach
    void setUp() {
        when(userContextService.currentTenantId()).thenReturn("tenant-a");
    }

    @Test
    void requireDataset_returnsEntityInCurrentTenant() {
        BiDataset ds = new BiDataset();
        ds.setId("ds1");
        ds.setTenantId("tenant-a");
        when(datasetMapper.selectOne(any())).thenReturn(ds);

        BiDataset result = tenantGuard.requireDataset("ds1");
        assertEquals("ds1", result.getId());
    }

    @Test
    void requireDataset_otherTenant_returns404() {
        when(datasetMapper.selectOne(any())).thenReturn(null);
        BizException ex = assertThrows(BizException.class, () -> tenantGuard.requireDataset("ds-other"));
        assertEquals(404, ex.getCode());
    }

    @Test
    void requireDashboard_returnsEntityInCurrentTenant() {
        BiDashboard d = new BiDashboard();
        d.setId("d1");
        d.setTenantId("tenant-a");
        when(dashboardMapper.selectOne(any())).thenReturn(d);

        BiDashboard result = tenantGuard.requireDashboard("d1");
        assertEquals("d1", result.getId());
    }
}
