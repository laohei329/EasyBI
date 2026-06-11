package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.doThrow;

@ExtendWith(MockitoExtension.class)
class ResourceAccessServiceTenantTest {

    @Mock
    BiResourcePermissionMapper permissionMapper;
    @Mock
    PermissionChecker permissionChecker;
    @Mock
    UserContextService userContextService;
    @Mock
    TenantGuard tenantGuard;

    @InjectMocks
    ResourceAccessService resourceAccessService;

    @Test
    void requireDatasetView_otherTenantDataset_throws404() {
        doThrow(new BizException(404, "Dataset not found"))
                .when(tenantGuard).requireDataset("ds-other");
        BizException ex = assertThrows(BizException.class,
                () -> resourceAccessService.requireDatasetView("ds-other"));
        assertEquals(404, ex.getCode());
    }
}
