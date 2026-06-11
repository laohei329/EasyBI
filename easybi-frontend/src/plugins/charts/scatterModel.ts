/**
 * 散点图数据模型说明（产品定位）
 *
 * **当前实现（v1）**：笛卡尔「分类维度 + Y 轴度量」模型，与柱/线图一致。
 * - 维度：X 轴分类（类目轴）
 * - 度量：Y 轴数值（可多个，并列系列）
 * - 系列（可选）：图例/颜色分组
 *
 * **规划（v2，未实现）**：典型 BI 双数值轴散点/气泡图
 * - X 度量、Y 度量（均为数值轴，无分类维度）
 * - 可选：颜色维度、气泡大小度量
 *
 * 扩展 v2 时需同步：chartTypeRequirements、ChartTypeRequirements.java、ChartSQLBuilder、scatterOption。
 */
export const SCATTER_CHART_MODEL_V1 = 'category-x-measure-y' as const;
export const SCATTER_CHART_MODEL_V2_PLANNED = 'measure-x-measure-y-bubble' as const;
