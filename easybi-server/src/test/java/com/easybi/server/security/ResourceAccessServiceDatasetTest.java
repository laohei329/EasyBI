package com.easybi.server.security;

import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.entity.BiResourcePermission;
import com.easybi.server.mapper.BiChartMapper;
import com.easybi.server.mapper.BiResourcePermissionMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ResourceAccessServiceDatasetTest {

    @Mock
    BiResourcePermissionMapper permissionMapper;
    @Mock
    BiChartMapper chartMapper;
    @Mock
    ObjectMapper objectMapper;
    @Mock
    PermissionChecker permissionChecker;
    @Mock
    UserContextService userContextService;
    @Mock
    ResourceGuard resourceGuard;

    @InjectMocks
    ResourceAccessService resourceAccessService;

    @BeforeEach
    void viewerWithExplicitAllow() {
        EasyBiUserDetails viewer = new EasyBiUserDetails(
                "user-v", "viewer", "",
                List.of("viewer"), List.of("tenant-a-role-viewer"),
                List.of("dataset:view"),
                true, null, false);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(viewer, null, viewer.getAuthorities()));
        BiDataset dataset = new BiDataset();
        dataset.setId("ds-1");
        when(resourceGuard.requireDataset("ds-1")).thenReturn(dataset);
    }

    @Test
    void requireDatasetManage_deniedWhenAclRowsButNoMatch() {
        BiResourcePermission acl = new BiResourcePermission();
        acl.setSubjectType("user");
        acl.setSubjectId("other-user");
        acl.setPermission("edit");
        when(permissionMapper.selectList(any())).thenReturn(List.of(acl));

        BizException ex = assertThrows(BizException.class,
                () -> resourceAccessService.requireDatasetManage("ds-1"));
        assertEquals(403, ex.getCode());
        verify(permissionChecker, never()).requirePermission("dataset:manage");
    }

    @Test
    void requireDatasetEdit_allowedForMatchingRoleEdit() {
        BiResourcePermission acl = new BiResourcePermission();
        acl.setSubjectType("role");
        acl.setSubjectId("tenant-a-role-viewer");
        acl.setPermission("edit");
        when(permissionMapper.selectList(any())).thenReturn(List.of(acl));

        resourceAccessService.requireDatasetEdit("ds-1");
    }

    @Test
    void requireDatasetManage_deniedForEditOnlyAcl() {
        BiResourcePermission acl = new BiResourcePermission();
        acl.setSubjectType("role");
        acl.setSubjectId("tenant-a-role-viewer");
        acl.setPermission("edit");
        when(permissionMapper.selectList(any())).thenReturn(List.of(acl));

        assertThrows(BizException.class, () -> resourceAccessService.requireDatasetManage("ds-1"));
    }
}
