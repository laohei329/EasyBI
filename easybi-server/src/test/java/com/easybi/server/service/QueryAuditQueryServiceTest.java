package com.easybi.server.service;

import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.easybi.server.entity.BiQueryLog;
import com.easybi.server.entity.BiUser;
import com.easybi.server.mapper.BiQueryLogMapper;
import com.easybi.server.mapper.BiUserMapper;
import com.easybi.server.security.UserContextService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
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
class QueryAuditQueryServiceTest {

    @Mock
    BiQueryLogMapper queryLogMapper;
    @Mock
    BiUserMapper userMapper;
    @Mock
    UserContextService userContextService;

    @InjectMocks
    QueryAuditQueryService queryService;

    @Test
    void listQueries_filtersByTenantAndMapsUsername() {
        when(userContextService.currentTenantId()).thenReturn("default");

        BiQueryLog row = new BiQueryLog();
        row.setId("log-1");
        row.setTenantId("default");
        row.setUserId("user-admin");
        row.setChartId("chart-1");
        row.setDatasetId("ds-1");
        row.setSqlText("SELECT 1");
        row.setQueryTimeMs(42);
        row.setRowCount(1);
        row.setCacheHit(false);
        row.setCreatedAt(LocalDateTime.of(2026, 6, 1, 10, 0));

        Page<BiQueryLog> page = new Page<>(1, 20);
        page.setRecords(List.of(row));
        page.setTotal(1);
        when(queryLogMapper.selectPage(any(), any())).thenReturn(page);

        BiUser user = new BiUser();
        user.setId("user-admin");
        user.setUsername("admin");
        when(userMapper.selectBatchIds(anyCollection())).thenReturn(List.of(user));

        var result = queryService.listQueries(1, 20, null, null, null, null, null, null);

        assertEquals(1, result.total());
        assertEquals("admin", result.items().get(0).username());
        assertEquals("SELECT 1", result.items().get(0).sqlPreview());
        verify(queryLogMapper).selectPage(any(), any());
    }

    @Test
    void listQueries_publicUserLabel() {
        when(userContextService.currentTenantId()).thenReturn("default");

        BiQueryLog row = new BiQueryLog();
        row.setId("log-2");
        row.setTenantId("default");
        row.setUserId("__public__");
        row.setChartId("chart-1");
        row.setCreatedAt(LocalDateTime.now());

        Page<BiQueryLog> page = new Page<>(1, 20);
        page.setRecords(List.of(row));
        page.setTotal(1);
        when(queryLogMapper.selectPage(any(), any())).thenReturn(page);

        var result = queryService.listQueries(1, 20, null, null, null, null, null, null);
        assertEquals("public", result.items().get(0).username());
    }
}
