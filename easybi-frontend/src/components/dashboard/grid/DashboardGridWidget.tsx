import type { GridWidgetRenderContext } from './gridWidgetContext';
import { renderChartGridWidget } from './widgets/chartGridWidget';
import {
  renderDividerGridWidget,
  renderFilterGridWidget,
  renderImageGridWidget,
  renderTabGridWidget,
  renderTextGridWidget,
  renderWebGridWidget,
} from './widgets/staticGridWidgets';

export type { GridWidgetRenderContext } from './gridWidgetContext';

export function renderDashboardGridWidget(ctx: GridWidgetRenderContext) {
  switch (ctx.widget.type) {
    case 'text':
      return renderTextGridWidget(ctx);
    case 'image':
      return renderImageGridWidget(ctx);
    case 'divider':
      return renderDividerGridWidget(ctx);
    case 'web':
      return renderWebGridWidget(ctx);
    case 'tab':
      return renderTabGridWidget(ctx);
    case 'filter':
      return renderFilterGridWidget(ctx);
    case 'chart':
    default:
      return renderChartGridWidget(ctx);
  }
}
