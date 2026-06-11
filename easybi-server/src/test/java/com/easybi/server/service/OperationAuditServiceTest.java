package com.easybi.server.service;

import com.easybi.server.entity.BiAuditLog;
import com.easybi.server.mapper.BiAuditLogMapper;
import com.easybi.server.security.UserContextService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OperationAuditServiceTest {

    @Mock
    BiAuditLogMapper auditLogMapper;
    @Mock
    UserContextService userContextService;

    @InjectMocks
    OperationAuditService operationAuditService;

    @Test
    void logOperation_writesAuditEntry() {
        when(userContextService.currentTenantId()).thenReturn("default");
        operationAuditService.logOperation(
                "dashboard.save",
                "dashboard",
                "dash-1",
                "{\"version\":2}",
                true,
                null,
                null,
                "user-1",
                "192.168.1.1",
                "Mozilla/5.0");
        ArgumentCaptor<BiAuditLog> captor = ArgumentCaptor.forClass(BiAuditLog.class);
        verify(auditLogMapper).insert(captor.capture());
        BiAuditLog saved = captor.getValue();
        assertEquals("dashboard.save", saved.getAction());
        assertEquals("dashboard", saved.getResourceType());
        assertEquals("dash-1", saved.getResourceId());
        assertEquals("user-1", saved.getUserId());
        assertEquals("192.168.1.1", saved.getIp());
        assertEquals("Mozilla/5.0", saved.getUserAgent());
        assertEquals(true, saved.getSuccess());
    }

    @Test
    void logOperation_recordsFailure() {
        operationAuditService.logOperation(
                "auth.login",
                "user",
                "admin",
                null,
                false,
                "Invalid username or password",
                "default",
                null,
                "10.0.0.1",
                null);
        ArgumentCaptor<BiAuditLog> captor = ArgumentCaptor.forClass(BiAuditLog.class);
        verify(auditLogMapper).insert(captor.capture());
        assertFalse(captor.getValue().getSuccess());
        assertEquals("Invalid username or password", captor.getValue().getErrorMessage());
        assertEquals("10.0.0.1", captor.getValue().getIp());
    }
}
