import { Breadcrumb, Button } from 'antd';
import type { DrillStackEntry } from '../../types/interaction';
import { formatDrillBreadcrumb } from '../../utils/drillDown';

interface Props {
  chartId: string;
  chartTitle?: string;
  stack: DrillStackEntry[];
  onPop: (chartId: string, depth: number) => void;
  onClear: (chartId: string) => void;
}

export default function DrillBreadcrumb({ chartId, chartTitle, stack, onPop, onClear }: Props) {
  if (!stack.length) return null;

  const items = [
    {
      title: (
        <Button type="link" size="small" style={{ padding: 0 }} onClick={() => onClear(chartId)}>
          {chartTitle ?? '顶层'}
        </Button>
      ),
    },
    ...stack.map((s, i) => ({
      title:
        i < stack.length - 1 ? (
          <Button
            type="link"
            size="small"
            style={{ padding: 0 }}
            onClick={() => onPop(chartId, i + 1)}
          >
            {s.value}
          </Button>
        ) : (
          <span>{s.value}</span>
        ),
    })),
  ];

  return (
    <div className="dashboard-drill-interactive" style={{ marginBottom: 4, fontSize: 12 }}>
      <Breadcrumb items={items} />
      <span style={{ color: '#888', marginLeft: 8 }}>{formatDrillBreadcrumb(stack)}</span>
    </div>
  );
}
