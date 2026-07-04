import type { ChartConfig, ChartType } from '../../../types/chart';
import type { ChartEditorMeta } from '../../../plugins/charts/types';
import {
  isGroupedTableMode,
  isTableFamilyChartType,
  tableDimensionLabel,
} from '../../../utils/tableChartMode';

export type FieldZoneKey = 'dimensions' | 'series' | 'measures' | 'rows' | 'columns';

export interface FieldZoneDef {
  key: FieldZoneKey;
  label: string;
  hint?: string;
  /** any=明细表显示列可放任意字段 */
  accept: 'dimension' | 'measure' | 'any';
}

/** 按图表插件 editor 元数据生成帆软式字段槽位 */
export function getChartFieldZones(
  chartType: ChartType | undefined,
  editor: ChartEditorMeta | undefined,
  config?: Pick<ChartConfig, 'chartType' | 'dimensions' | 'measures'>,
): FieldZoneDef[] {
  if (!chartType || !editor) return [];

  if (isTableFamilyChartType(chartType)) {
    const grouped = config ? isGroupedTableMode(config, chartType) : false;
    const zones: FieldZoneDef[] = [
      {
        key: 'dimensions',
        label: tableDimensionLabel(config ?? { chartType, dimensions: [], measures: [] }, chartType),
        hint: grouped ? '可多字段分组；左侧维度列合并单元格' : '明细列，维度与度量均可选',
        accept: grouped ? 'dimension' : 'any',
      },
    ];
    zones.push({
      key: 'measures',
      label: '度量',
      hint: grouped ? '汇总指标' : '留空=明细；配置后=分组汇总',
      accept: 'measure',
    });
    return zones;
  }

  const zones: FieldZoneDef[] = [];

  if (editor.showRows) {
    zones.push({ key: 'rows', label: '行维度', hint: '透视表行', accept: 'dimension' });
  }
  if (editor.showColumns) {
    zones.push({ key: 'columns', label: '列维度', hint: '透视表列', accept: 'dimension' });
  }
  if (editor.showDimensions && !editor.showRows) {
    zones.push({
      key: 'dimensions',
      label: chartType === 'map' ? '地理维度' : chartType === 'heatmap' ? 'X轴' : chartType === 'wordcloud' ? '词条' : chartType === 'scatter' ? '分类/X轴' : '维度',
      hint:
        chartType === 'pie'
          ? '分类'
          : chartType === 'map'
            ? '省份或大区'
            : chartType === 'heatmap'
              ? '列分类'
              : chartType === 'wordcloud'
                ? '文本维度'
                : chartType === 'scatter'
                  ? '当前：分类维度作 X 轴（双数值轴散点见规划）'
                  : 'X轴/分类',
      accept: 'dimension',
    });
  }
  if (editor.showSeries) {
    zones.push({
      key: 'series',
      label: chartType === 'heatmap' ? 'Y轴' : '系列',
      hint: chartType === 'heatmap' ? '热力图行分类' : '图例/颜色分组（可选）',
      accept: 'dimension',
    });
  }
  if (editor.showMeasures) {
    zones.push({
      key: 'measures',
      label: chartType === 'kpi' ? '指标' : chartType === 'scatter' ? 'Y轴度量' : '度量',
      hint:
        chartType === 'kpi'
          ? undefined
          : chartType === 'scatter'
            ? 'Y 轴数值；可多个度量并列系列'
            : '可添加多个度量；先点本槽位再点左侧字段',
      accept: 'measure',
    });
  }

  return zones;
}

export function defaultZoneForRole(
  zones: FieldZoneDef[],
  role: 'dimension' | 'measure',
): FieldZoneKey | null {
  const match = zones.find((z) => z.accept === role);
  return match?.key ?? null;
}

/** 单槽位维度：系列 / 饼图等只允许一个字段（表格明细/汇总均支持多维度） */
export function isSingleDimensionSlot(
  chartType: ChartType | undefined,
  zoneKey: FieldZoneKey,
  _config?: Pick<ChartConfig, 'chartType' | 'dimensions' | 'measures'>,
): boolean {
  if (zoneKey === 'series') return true;
  if (zoneKey === 'dimensions' && isTableFamilyChartType(chartType)) {
    return false;
  }
  return zoneKey === 'dimensions' && chartType !== 'table';
}
