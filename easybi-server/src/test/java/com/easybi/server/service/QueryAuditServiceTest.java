package com.easybi.server.service;

import com.easybi.server.entity.BiQueryLog;
import com.easybi.server.mapper.BiQueryLogMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class QueryAuditServiceTest {

    @Mock
    BiQueryLogMapper queryLogMapper;

    @InjectMocks
    QueryAuditService queryAuditService;

    @Test
    void logQuery_truncatesLongSql() {
        String longSql = "SELECT ".repeat(2000);
        queryAuditService.logQuery("tenant-a", "user-1", "c1", "ds1", longSql, 120, 5, false, null);
        ArgumentCaptor<BiQueryLog> captor = ArgumentCaptor.forClass(BiQueryLog.class);
        verify(queryLogMapper).insert(captor.capture());
        BiQueryLog saved = captor.getValue();
        assertEquals("tenant-a", saved.getTenantId());
        assertEquals("user-1", saved.getUserId());
        assertEquals("c1", saved.getChartId());
        assertEquals("ds1", saved.getDatasetId());
        assertEquals(120, saved.getQueryTimeMs());
        assertEquals(5, saved.getRowCount());
        assertEquals(false, saved.getCacheHit());
        assertTrue(saved.getSqlText().endsWith("...[truncated]"));
    }

    @Test
    void logQuery_recordsCacheHitWithoutSql() {
        queryAuditService.logQuery("default", "admin", "c1", "ds1", null, 0, 10, true, null);
        ArgumentCaptor<BiQueryLog> captor = ArgumentCaptor.forClass(BiQueryLog.class);
        verify(queryLogMapper).insert(captor.capture());
        assertEquals(true, captor.getValue().getCacheHit());
        assertEquals(null, captor.getValue().getSqlText());
    }

    @Test
    void logQuery_recordsErrorMessage() {
        queryAuditService.logQuery("default", "admin", "c1", "ds1", null, 0, 0, false, "Dataset not found");
        ArgumentCaptor<BiQueryLog> captor = ArgumentCaptor.forClass(BiQueryLog.class);
        verify(queryLogMapper).insert(captor.capture());
        assertEquals("Dataset not found", captor.getValue().getErrorMessage());
    }

    @Test
    void logQuery_recordsTruncationFields() {
        queryAuditService.logQuery("default", "admin", "c1", "ds1", "SELECT 1", 80, 1000, false, null, 1000, true);
        ArgumentCaptor<BiQueryLog> captor = ArgumentCaptor.forClass(BiQueryLog.class);
        verify(queryLogMapper).insert(captor.capture());
        BiQueryLog saved = captor.getValue();
        assertEquals(1000, saved.getRowLimit());
        assertEquals(true, saved.getTruncated());
        assertEquals(null, saved.getErrorMessage());
    }
}
