package com.easybi.server.service.query;

import com.easybi.common.exception.BizException;
import com.easybi.query.ChartQueryRequest;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.security.ResourceGuard;
import com.easybi.server.service.ChartConfigValidationService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ChartQueryExecutorTest {

    @Mock
    com.easybi.query.QueryEngine queryEngine;
    @Mock
    com.easybi.server.service.DataSourceConfigHelper configHelper;
    @Mock
    ObjectMapper objectMapper;
    @Mock
    ChartConfigValidationService chartConfigValidation;
    @Mock
    com.easybi.server.security.ResourceAccessService resourceAccessService;
    @Mock
    com.easybi.server.security.UserContextService userContextService;
    @Mock
    ResourceGuard resourceGuard;
    @Mock
    com.easybi.server.config.QueryProperties queryProperties;
    @Mock
    QueryConcurrencyLimiter concurrencyLimiter;
    @Mock
    ChartQuerySupport chartQuerySupport;

    @InjectMocks
    ChartQueryExecutor executor;

    @Test
    void executePublic_rejectsDisallowedChartType() {
        ChartQueryRequest request = new ChartQueryRequest(
                "c1", "ds1", "table", new ObjectMapper().createObjectNode());

        BizException ex = assertThrows(BizException.class, () -> executor.executePublic(request));
        assertEquals(403, ex.getCode());
    }

    @Test
    void executePublic_rejectsNonPublishSafeDataset() {
        ChartQueryRequest request = new ChartQueryRequest(
                "c1", "ds1", "bar", new ObjectMapper().createObjectNode());
        BiDataset dataset = new BiDataset();
        dataset.setId("ds1");
        dataset.setSourceId("src1");
        dataset.setPublishSafe(0);
        when(resourceGuard.requireDataset("ds1")).thenReturn(dataset);

        BizException ex = assertThrows(BizException.class, () -> executor.executePublic(request));
        assertEquals(403, ex.getCode());
    }

    @Test
    void execute_requiresDataSourceViewAfterDatasetView() {
        ChartQueryRequest request = new ChartQueryRequest(
                "c1", "ds1", "bar", new ObjectMapper().createObjectNode());
        BiDataset dataset = new BiDataset();
        dataset.setId("ds1");
        dataset.setSourceId("src1");
        when(resourceGuard.requireDataset("ds1")).thenReturn(dataset);
        doThrow(new BizException(403, "datasource denied"))
                .when(resourceAccessService).requireDataSourceView("src1");

        BizException ex = assertThrows(BizException.class, () -> executor.execute(request));
        assertEquals(403, ex.getCode());

        verify(resourceAccessService).requireDatasetView("ds1");
        verify(resourceAccessService).requireDataSourceView("src1");
    }
}
