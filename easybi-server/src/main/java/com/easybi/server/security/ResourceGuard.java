package com.easybi.server.security;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.easybi.common.exception.BizException;
import com.easybi.server.entity.BiChart;
import com.easybi.server.entity.BiDashboard;
import com.easybi.server.entity.BiDataSource;
import com.easybi.server.entity.BiDataset;
import com.easybi.server.mapper.BiDashboardMapper;
import com.easybi.server.mapper.BiDataSourceMapper;
import com.easybi.server.mapper.BiDatasetMapper;
import org.springframework.stereotype.Service;

/** 资源存在性校验（查询/ACL 入口统一调用）。 */
@Service
public class ResourceGuard {

    private final BiDatasetMapper datasetMapper;
    private final BiDashboardMapper dashboardMapper;
    private final BiDataSourceMapper dataSourceMapper;

    public ResourceGuard(BiDatasetMapper datasetMapper,
                         BiDashboardMapper dashboardMapper,
                         BiDataSourceMapper dataSourceMapper) {
        this.datasetMapper = datasetMapper;
        this.dashboardMapper = dashboardMapper;
        this.dataSourceMapper = dataSourceMapper;
    }

    public BiDataset requireDataset(String datasetId) {
        BiDataset entity = datasetMapper.selectOne(new LambdaQueryWrapper<BiDataset>()
                .eq(BiDataset::getId, datasetId));
        if (entity == null) {
            throw new BizException(404, "Dataset not found");
        }
        return entity;
    }

    public BiDashboard requireDashboard(String dashboardId) {
        BiDashboard entity = dashboardMapper.selectOne(new LambdaQueryWrapper<BiDashboard>()
                .eq(BiDashboard::getId, dashboardId)
                .isNull(BiDashboard::getDeletedAt));
        if (entity == null) {
            throw new BizException(404, "Dashboard not found");
        }
        return entity;
    }

    public void requireDashboardExists(BiDashboard dashboard) {
        if (dashboard == null || dashboard.getDeletedAt() != null) {
            throw new BizException(404, "Dashboard not found");
        }
    }

    public BiDashboard requireChartDashboard(BiChart chart) {
        if (chart.getDashboardId() == null || chart.getDashboardId().isBlank()) {
            throw new BizException(400, "Chart has no dashboard");
        }
        return requireDashboard(chart.getDashboardId());
    }

    public BiDataSource requireDataSource(String sourceId) {
        BiDataSource entity = dataSourceMapper.selectOne(new LambdaQueryWrapper<BiDataSource>()
                .eq(BiDataSource::getId, sourceId)
                .isNull(BiDataSource::getDeletedAt));
        if (entity == null) {
            throw new BizException(404, "Data source not found");
        }
        return entity;
    }
}
