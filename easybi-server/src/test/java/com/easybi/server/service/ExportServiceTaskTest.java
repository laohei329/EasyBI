package com.easybi.server.service;

import com.easybi.server.config.ExportProperties;
import com.easybi.server.constants.ExportTaskStatus;
import com.easybi.server.dto.ExportChartRequest;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiExportTask;
import com.easybi.server.mapper.BiExportTaskMapper;
import com.easybi.server.security.SecurityContextRunner;
import com.easybi.server.security.UserContextService;
import com.easybi.server.service.query.ChartQueryService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ExportServiceTaskTest {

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
                new ExportProperties("./target/test-exports", 7),
                exportTaskRunner,
                securityContextRunner);
    }

    @Test
    void submitChartExportAsync_createsPendingTask() {
        when(userContextService.currentTenantId()).thenReturn("default");
        when(userContextService.currentUserId()).thenReturn("user-1");
        when(chartQueryService.validateChartExportAccess("chart-1")).thenReturn(new BiChart());
        var response = exportService.submitChartExportAsync("chart-1", new ExportChartRequest(null, null, null));
        ArgumentCaptor<BiExportTask> captor = ArgumentCaptor.forClass(BiExportTask.class);
        verify(exportTaskMapper).insert(captor.capture());
        BiExportTask task = captor.getValue();
        assertEquals(ExportTaskStatus.PENDING, task.getStatus());
        assertEquals("chart-1", task.getResourceId());
        assertEquals("user-1", task.getUserId());
        assertEquals(ExportTaskStatus.PENDING, response.status());
        verify(exportTaskRunner).runTask(task.getId());
    }
}
