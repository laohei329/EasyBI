package com.easybi.server.service;

import com.easybi.common.exception.BizException;
import com.easybi.server.config.ExportProperties;
import com.easybi.server.constants.ExportTaskStatus;
import com.easybi.server.entity.BiExportTask;
import com.easybi.server.mapper.BiExportTaskMapper;
import com.easybi.server.security.SecurityContextRunner;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.query.ChartQueryService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ExportServiceTest {

    @Mock
    ChartQueryService chartQueryService;
    @Mock
    BiExportTaskMapper exportTaskMapper;
    @Mock
    UserContextService userContextService;
    @Mock
    ExportTaskRunner exportTaskRunner;
    @Mock
    SecurityContextRunner securityContextRunner;

    private ExportService exportService;

    @BeforeEach
    void setUp() {
        exportService = new ExportService(
                chartQueryService,
                exportTaskMapper,
                userContextService,
                new ObjectMapper(),
                new ExportProperties("./data/exports-test", 7),
                exportTaskRunner,
                securityContextRunner);
    }

    @Test
    void getTask_rejectsCrossTenantTask() {
        when(userContextService.currentUserId()).thenReturn("user-1");
        when(userContextService.currentTenantId()).thenReturn("default");
        BiExportTask task = ownedTask("user-1", "other-tenant");
        when(exportTaskMapper.selectById("task-1")).thenReturn(task);

        BizException ex = assertThrows(BizException.class, () -> exportService.getTask("task-1"));
        assertEquals(403, ex.getCode());
    }

    @Test
    void getTask_rejectsCrossUserTask() {
        when(userContextService.currentUserId()).thenReturn("user-1");
        BiExportTask task = ownedTask("user-2", "default");
        when(exportTaskMapper.selectById("task-1")).thenReturn(task);

        BizException ex = assertThrows(BizException.class, () -> exportService.getTask("task-1"));
        assertEquals(403, ex.getCode());
    }

    @Test
    void downloadTaskFile_rejectsCrossTenantTask() {
        when(userContextService.currentUserId()).thenReturn("user-1");
        when(userContextService.currentTenantId()).thenReturn("default");
        BiExportTask task = ownedTask("user-1", "other-tenant");
        task.setStatus(ExportTaskStatus.COMPLETED);
        when(exportTaskMapper.selectById("task-1")).thenReturn(task);

        BizException ex = assertThrows(BizException.class, () -> exportService.downloadTaskFile("task-1"));
        assertEquals(403, ex.getCode());
    }

    @Test
    void downloadTaskFile_rejectsPathOutsideStorageRoot() {
        when(userContextService.currentUserId()).thenReturn("user-1");
        when(userContextService.currentTenantId()).thenReturn("default");
        BiExportTask task = ownedTask("user-1", "default");
        task.setStatus(ExportTaskStatus.COMPLETED);
        task.setFilePath("C:\\Windows\\System32\\drivers\\etc\\hosts");
        when(exportTaskMapper.selectById("task-1")).thenReturn(task);

        BizException ex = assertThrows(BizException.class, () -> exportService.downloadTaskFile("task-1"));
        assertEquals(403, ex.getCode());
    }

    @Test
    void purgeExpiredTasks_skipsDeleteOutsideStorageRoot() {
        BiExportTask task = ownedTask("user-1", "default");
        task.setFilePath("C:\\Windows\\System32\\drivers\\etc\\hosts");
        task.setExpiresAt(java.time.LocalDateTime.now().minusDays(1));
        when(exportTaskMapper.selectList(any())).thenReturn(java.util.List.of(task));

        int removed = exportService.purgeExpiredTasks();

        assertEquals(1, removed);
        verify(exportTaskMapper).deleteById("task-1");
    }

    private static BiExportTask ownedTask(String userId, String tenantId) {
        BiExportTask task = new BiExportTask();
        task.setId("task-1");
        task.setUserId(userId);
        task.setTenantId(tenantId);
        task.setStatus(ExportTaskStatus.COMPLETED);
        return task;
    }
}
