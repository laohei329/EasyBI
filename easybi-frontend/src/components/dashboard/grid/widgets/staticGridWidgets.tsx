import { Divider, Tabs, Typography } from 'antd';
import FilterWidgetBody from '../../FilterWidgetBody';
import DragCard from '../DragCard';
import { gridItemShellClass } from '../gridUtils';
import { resolveFilterDatasetId } from '../../../../utils/filterDataset';
import { sanitizeWebUrl, IFRAME_SANDBOX } from '../../../../utils/webUrl';
import {
  parseDividerConfig,
  parseFilterConfig,
  parseImageConfig,
  parseTabConfig,
  parseTextConfig,
  parseWebConfig,
} from '../../../../utils/widgetConfig';
import TabPaneGrid from '../../TabPaneGrid';
import type { GridWidgetRenderContext } from '../gridWidgetContext';

export function renderTextGridWidget(ctx: GridWidgetRenderContext) {
  const w = ctx.widget;
  const cfg = parseTextConfig(w.config);
  return (
    <div key={w.id} className={gridItemShellClass(ctx.selected, ctx.editable)} style={{ height: '100%', width: '100%' }}>
      <DragCard
        widgetId={w.id}
        title="文本"
        border={ctx.border}
        themeConfig={ctx.themeConfig}
        editable={ctx.editable}
        onSelect={ctx.onSelectWidget}
        suppressClickSelect={ctx.suppressClickSelect}
        onOpenConfig={ctx.onOpenWidgetConfig}
      >
        <Typography.Paragraph
          style={{
            margin: 0,
            fontSize: cfg.fontSize ?? 14,
            textAlign: cfg.align ?? 'left',
            whiteSpace: 'pre-wrap',
          }}
        >
          {cfg.content || '（空文本）'}
        </Typography.Paragraph>
      </DragCard>
    </div>
  );
}

export function renderImageGridWidget(ctx: GridWidgetRenderContext) {
  const w = ctx.widget;
  const cfg = parseImageConfig(w.config);
  const safeImageUrl = sanitizeWebUrl(cfg.url);
  return (
    <div key={w.id} className={gridItemShellClass(ctx.selected, ctx.editable)} style={{ height: '100%', width: '100%' }}>
      <DragCard
        widgetId={w.id}
        title="图片"
        border={ctx.border}
        themeConfig={ctx.themeConfig}
        editable={ctx.editable}
        onSelect={ctx.onSelectWidget}
        suppressClickSelect={ctx.suppressClickSelect}
        onOpenConfig={ctx.onOpenWidgetConfig}
      >
        {safeImageUrl ? (
          <img
            src={safeImageUrl}
            alt={cfg.alt ?? ''}
            style={{
              width: '100%',
              height: '100%',
              objectFit: cfg.objectFit ?? 'contain',
            }}
          />
        ) : (
          <Typography.Text type="secondary">
            {cfg.url?.trim() ? '图片 URL 无效，请使用 http(s) 链接' : '未设置图片 URL'}
          </Typography.Text>
        )}
      </DragCard>
    </div>
  );
}

export function renderDividerGridWidget(ctx: GridWidgetRenderContext) {
  const w = ctx.widget;
  const cfg = parseDividerConfig(w.config);
  const isVertical = cfg.orientation === 'vertical';
  return (
    <div
      key={w.id}
      className={gridItemShellClass(ctx.selected, ctx.editable)}
      style={{ height: '100%', width: '100%' }}
      onClick={(e) => {
        e.stopPropagation();
        ctx.onSelectWidget?.(w.id);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        ctx.onOpenWidgetConfig?.(w.id);
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          border: ctx.border,
          borderRadius: 6,
          background: ctx.themeConfig?.cardBackground ?? '#fff',
        }}
      >
        {ctx.editable && (
          <div
            className="dashboard-drag-handle"
            style={{ cursor: 'move', height: 28, flexShrink: 0, userSelect: 'none' }}
            title="拖拽移动"
          />
        )}
        <div
          className="dashboard-widget-inner"
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <Divider
            type={isVertical ? 'vertical' : 'horizontal'}
            style={{
              borderColor: cfg.color ?? '#d9d9d9',
              borderTopWidth: isVertical ? undefined : (cfg.thickness ?? 2),
              height: isVertical ? '80%' : undefined,
              margin: 0,
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function renderWebGridWidget(ctx: GridWidgetRenderContext) {
  const w = ctx.widget;
  const cfg = parseWebConfig(w.config);
  const safeUrl = sanitizeWebUrl(cfg.url);
  return (
    <div key={w.id} className={gridItemShellClass(ctx.selected, ctx.editable)} style={{ height: '100%', width: '100%' }}>
      <DragCard
        widgetId={w.id}
        title={cfg.title ?? 'Web 页面'}
        border={ctx.border}
        themeConfig={ctx.themeConfig}
        editable={ctx.editable}
        onSelect={ctx.onSelectWidget}
        suppressClickSelect={ctx.suppressClickSelect}
        onOpenConfig={ctx.onOpenWidgetConfig}
        bodyStyle={{ padding: 0, overflow: 'hidden' }}
      >
        {safeUrl ? (
          <iframe
            src={safeUrl}
            title={cfg.title ?? 'Web 页面'}
            sandbox={IFRAME_SANDBOX}
            referrerPolicy="no-referrer"
            style={{ width: '100%', height: '100%', border: 0, minHeight: 120 }}
          />
        ) : (
          <Typography.Text type="secondary" style={{ padding: 8, display: 'block' }}>
            {cfg.url?.trim() ? 'URL 无效，请使用 http(s) 链接' : '请在右侧配置外链地址'}
          </Typography.Text>
        )}
      </DragCard>
    </div>
  );
}

export function renderTabGridWidget(ctx: GridWidgetRenderContext) {
  const w = ctx.widget;
  const cfg = parseTabConfig(w.config);
  const activeKey = ctx.tabActiveKeys[w.id] ?? cfg.tabs?.[0]?.key;
  const activeTab = cfg.tabs?.find((t) => t.key === activeKey);
  const paneWidgets = activeTab?.widgets ?? [];
  const useNested = (activeTab?.widgets?.length ?? 0) > 0 || ctx.editable;

  return (
    <div key={w.id} className={gridItemShellClass(ctx.selected, ctx.editable)} style={{ height: '100%', width: '100%' }}>
      <DragCard
        widgetId={w.id}
        title={ctx.editable ? 'Tab（拖此移动）' : 'Tab'}
        border={ctx.border}
        themeConfig={ctx.themeConfig}
        editable={ctx.editable}
        onSelect={ctx.onSelectWidget}
        suppressClickSelect={ctx.suppressClickSelect}
        onOpenConfig={ctx.onOpenWidgetConfig}
        bodyStyle={{ padding: '4px 8px', overflow: 'auto' }}
      >
        <div className="dashboard-tab-interactive">
          <Tabs
            size="small"
            activeKey={activeKey}
            items={cfg.tabs?.map((t) => ({ key: t.key, label: t.label })) ?? []}
            onChange={(key) => ctx.onTabChange?.(w.id, key)}
          />
        </div>
        {useNested && activeKey && (
          <TabPaneGrid
            tabWidgetId={w.id}
            tabKey={activeKey}
            widgets={paneWidgets}
            ctx={{
              ...ctx,
              nestedWidth:
                ctx.layout.positionMode === 'free' && w.free
                  ? Math.max(280, w.free.width - 24)
                  : ctx.nestedWidth,
            }}
            onLayoutChange={(widgets) => ctx.onTabPaneLayoutChange?.(w.id, activeKey, widgets)}
            onLayoutCommit={(widgets) => ctx.onTabPaneLayoutCommit?.(w.id, activeKey, widgets)}
          />
        )}
      </DragCard>
    </div>
  );
}

export function renderFilterGridWidget(ctx: GridWidgetRenderContext) {
  const w = ctx.widget;
  const cfg = parseFilterConfig(w.config);
  const gf = ctx.globalFilters.find((f) => f.widgetId === w.id);
  return (
    <div key={w.id} className={gridItemShellClass(ctx.selected, ctx.editable)} style={{ height: '100%', width: '100%' }}>
      <DragCard
        widgetId={w.id}
        className="dashboard-filter-widget"
        border={ctx.border}
        themeConfig={ctx.themeConfig}
        editable={ctx.editable}
        bareInner
        onSelect={ctx.onSelectWidget}
        suppressClickSelect={ctx.suppressClickSelect}
        onOpenConfig={ctx.onOpenWidgetConfig}
        bodyStyle={{ overflow: 'hidden', padding: 0 }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
          {ctx.editable && (
            <div
              className="dashboard-drag-handle dashboard-filter-drag-handle"
              title="拖拽移动"
            />
          )}
          <div className="dashboard-widget-inner" style={{ flex: 1, minHeight: 0 }}>
        <FilterWidgetBody
          cfg={cfg}
          datasetId={resolveFilterDatasetId(cfg, ctx.charts)}
          gf={gf}
          layout={ctx.layout}
          globalFilters={ctx.globalFilters}
          widgetId={w.id}
          editable={ctx.editable}
          onFilterChange={ctx.onFilterChange}
          fieldValuesLoader={ctx.fieldValuesLoader}
          fieldValuesQueryKeyPrefix={ctx.fieldValuesQueryKeyPrefix}
          filterQueryScope={ctx.filterQueryScope}
          rootLayout={ctx.rootLayout}
        />
          </div>
        </div>
      </DragCard>
    </div>
  );
}
