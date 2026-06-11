package com.easybi.server.service;

import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.easybi.server.entity.BiAuditLog;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiAuditLogMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.security.UserContextService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OperationAuditQueryServiceTest {

    @Mock
    BiAuditLogMapper auditLogMapper;
    @Mock
    BiUserMapper userMapper;
    @Mock
    UserContextService userContextService;

    @InjectMocks
    OperationAuditQueryService queryService;

    @Test
    void listOperations_filtersByTenantAndMapsUsername() {
        when(userContextService.currentTenantId()).thenReturn("default");

        BiAuditLog row = new BiAuditLog();
        row.setId("log-1");
        row.setTenantId("default");
        row.setUserId("user-admin");
        row.setAction("dashboard.save");
        row.setResourceType("dashboard");
        row.setResourceId("dash-1");
        row.setSuccess(true);
        row.setCreatedAt(LocalDateTime.of(2026, 6, 1, 10, 0));

        Page<BiAuditLog> page = new Page<>(1, 20);
        page.setRecords(List.of(row));
        page.setTotal(1);
        when(auditLogMapper.selectPage(any(), any())).thenReturn(page);

        BiUser user = new BiUser();
        user.setId("user-admin");
        user.setUsername("admin");
        when(userMapper.selectBatchIds(anyCollection())).thenReturn(List.of(user));

        var result = queryService.listOperations(1, 20, null, null, null, null, null, null);

        assertEquals(1, result.total());
        assertEquals("admin", result.items().get(0).username());
        assertEquals("dashboard.save", result.items().get(0).action());

        ArgumentCaptor<com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper<BiAuditLog>> captor =
                ArgumentCaptor.forClass(com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper.class);
        verify(auditLogMapper).selectPage(any(), captor.capture());
    }
}
