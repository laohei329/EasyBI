package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.entity.BiResourcePermission;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ResourceAccessServiceDatasetTest {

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

    @BeforeEach
    void viewerWithExplicitAllow() {
        when(userContextService.currentTenantId()).thenReturn("tenant-a");
        EasyBiUserDetails viewer = new EasyBiUserDetails(
                "user-v", "viewer", "",
                List.of("viewer"), List.of("tenant-a-role-viewer"),
                List.of("dataset:view"),
                true, null, false, "tenant-a");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(viewer, null, viewer.getAuthorities()));
        BiDataset dataset = new BiDataset();
        dataset.setId("ds-1");
        when(tenantGuard.requireDataset("ds-1")).thenReturn(dataset);
    }

    @Test
    void requireDatasetManage_deniedWhenAclRowsButNoMatch() {
        BiResourcePermission acl = new BiResourcePermission();
        acl.setSubjectType("user");
        acl.setSubjectId("other-user");
        acl.setPermission("edit");
        when(permissionMapper.selectList(any())).thenReturn(List.of(acl));
        doThrow(new BizException(403, "Forbidden")).when(permissionChecker).requirePermission("dataset:manage");

        BizException ex = assertThrows(BizException.class,
                () -> resourceAccessService.requireDatasetManage("ds-1"));
        assertEquals(403, ex.getCode());
        verify(permissionChecker).requirePermission(eq("dataset:manage"));
    }

    @Test
    void requireDatasetManage_allowedForMatchingRoleEdit() {
        BiResourcePermission acl = new BiResourcePermission();
        acl.setSubjectType("role");
        acl.setSubjectId("tenant-a-role-viewer");
        acl.setPermission("edit");
        when(permissionMapper.selectList(any())).thenReturn(List.of(acl));

        resourceAccessService.requireDatasetManage("ds-1");
    }
}
