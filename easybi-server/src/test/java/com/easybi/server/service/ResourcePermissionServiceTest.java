package com.easybi.server.service;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiResourcePermission;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import com.easybi.server.security.TenantGuard;
import com.easybi.server.security.UserContextService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ResourcePermissionServiceTest {

    @Mock
    BiResourcePermissionMapper permissionMapper;
    @Mock
    UserContextService userContextService;
    @Mock
    TenantGuard tenantGuard;

    @InjectMocks
    ResourcePermissionService permissionService;

    @BeforeEach
    void setUp() {
        when(userContextService.currentTenantId()).thenReturn("tenant-a");
    }

    @Test
    void requireInCurrentTenant_notFound() {
        when(permissionMapper.selectOne(any())).thenReturn(null);
        BizException ex = assertThrows(BizException.class, () -> permissionService.requireInCurrentTenant("p1"));
        assertEquals(404, ex.getCode());
    }

    @Test
    void revoke_deletesPermissionInTenant() {
        BiResourcePermission perm = new BiResourcePermission();
        perm.setId("p1");
        perm.setTenantId("tenant-a");
        perm.setResourceType("dataset");
        when(permissionMapper.selectOne(any())).thenReturn(perm);

        permissionService.revoke("p1");
        verify(permissionMapper).deleteById("p1");
    }
}
