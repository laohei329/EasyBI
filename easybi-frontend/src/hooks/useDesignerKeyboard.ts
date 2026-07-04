import { useEffect } from 'react';
import { useDashboardStore } from '../stores/useDashboardStore';
import { isFreePositionMode, resolveMoveUnit } from '../utils/layoutFree';

/** 设计器快捷键：方向键微调、Ctrl+C/V 复制粘贴、Delete 删除 */
export function useDesignerKeyboard(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;

      const state = useDashboardStore.getState();
      const selected = state.selectedWidgetIds.length
        ? state.selectedWidgetIds
        : state.selectedWidgetId
          ? [state.selectedWidgetId]
          : [];

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && selected.length) {
        e.preventDefault();
        state.copySelectedWidgets();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        state.pasteWidgets();
        return;
      }
      if (e.key === 'Delete' && selected.length) {
        e.preventDefault();
        for (const id of [...selected]) {
          state.removeWidget(id);
        }
        state.clearWidgetSelection();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === ']' && selected.length) {
        e.preventDefault();
        state.reorderSelectedWidgetsZ('front');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '[' && selected.length) {
        e.preventDefault();
        state.reorderSelectedWidgetsZ('back');
        return;
      }

      if (!selected.length) return;
      const freeMode = isFreePositionMode(state.layoutConfig);
      const step = freeMode
        ? e.shiftKey
          ? resolveMoveUnit(state.layoutConfig)
          : 1
        : e.shiftKey
          ? 2
          : 1;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'ArrowUp') dy = -step;
      else if (e.key === 'ArrowDown') dy = step;
      else return;

      e.preventDefault();
      state.nudgeSelectedWidgets(dx, dy);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
