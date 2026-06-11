import { InputNumber, Slider, Space, Typography } from 'antd';
import type { FilterConfig } from '../../types/dashboard';
import { resolveRangeBoundsWithStep, resolveRangeVariant } from '../../utils/filterRangeUtils';

interface Props {
  cfg: FilterConfig;
  gf?: { value?: string; valueTo?: string };
  disabled?: boolean;
  widgetId: string;
  onFilterChange?: (
    widgetId: string,
    fieldName: string,
    value: string,
    valueTo?: string,
  ) => void;
}

/** 数值区间：range + variant（input / slider）共用 between 语义 */
export default function RangeFilterControl({
  cfg,
  gf,
  disabled,
  widgetId,
  onFilterChange,
}: Props) {
  const variant = resolveRangeVariant(cfg);
  const { min, max, step } = resolveRangeBoundsWithStep(cfg);
  const low = gf?.value !== undefined && gf.value !== '' ? Number(gf.value) : min;
  const high = gf?.valueTo !== undefined && gf.valueTo !== '' ? Number(gf.valueTo) : max;

  if (variant === 'slider') {
    return (
      <div className="dashboard-filter-range-slider">
        <Slider
          range
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          value={[low, high]}
          onChange={(vals) =>
            onFilterChange?.(
              widgetId,
              cfg.fieldName,
              String(vals[0] ?? min),
              String(vals[1] ?? max),
            )
          }
        />
        <Typography.Text type="secondary" className="dashboard-filter-range-slider__value">
          {low} — {high}
        </Typography.Text>
      </div>
    );
  }

  return (
    <Space.Compact style={{ width: '100%' }}>
      <InputNumber
        style={{ width: '50%' }}
        placeholder="最小值"
        disabled={disabled}
        value={gf?.value !== undefined && gf.value !== '' ? Number(gf.value) : undefined}
        onChange={(v) =>
          onFilterChange?.(widgetId, cfg.fieldName, v == null ? '' : String(v), gf?.valueTo ?? '')
        }
      />
      <InputNumber
        style={{ width: '50%' }}
        placeholder="最大值"
        disabled={disabled}
        value={gf?.valueTo !== undefined && gf.valueTo !== '' ? Number(gf.valueTo) : undefined}
        onChange={(v) =>
          onFilterChange?.(widgetId, cfg.fieldName, gf?.value ?? '', v == null ? '' : String(v))
        }
      />
    </Space.Compact>
  );
}
