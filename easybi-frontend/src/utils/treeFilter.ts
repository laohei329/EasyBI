import type { FieldValueItem } from '../types/dataset';
import type { TreeFilterNode } from '../types/dashboard';

export type AntdTreeSelectNode = {
  value: string;
  title: string;
  key: string;
  children?: AntdTreeSelectNode[];
};

function walkTree(nodes: TreeFilterNode[], fn: (node: TreeFilterNode) => void) {
  for (const n of nodes) {
    fn(n);
    if (n.children?.length) walkTree(n.children, fn);
  }
}

/** 树节点 value 必须全局唯一，否则 TreeSelect 勾选/半选会错乱 */
export function treeHasDuplicateValues(nodes: TreeFilterNode[]): boolean {
  const seen = new Set<string>();
  let dup = false;
  walkTree(nodes, (n) => {
    if (seen.has(n.value)) dup = true;
    else seen.add(n.value);
  });
  return dup;
}

/** 由数据集字段去重结果构建树（有 parentValue 时分组，父节点 value 不参与查询） */
export function buildTreeFromFieldValues(items: FieldValueItem[]): TreeFilterNode[] {
  if (!items.length) return [];
  const withParent = items.some((i) => i.parentValue?.trim());
  if (!withParent) {
    return items.map((i) => ({
      value: i.value,
      title: i.value,
    }));
  }
  const groups = new Map<string, TreeFilterNode[]>();
  for (const item of items) {
    const parentKey = item.parentValue?.trim() || '（未分组）';
    const list = groups.get(parentKey) ?? [];
    list.push({ value: item.value, title: item.value });
    groups.set(parentKey, list);
  }
  return Array.from(groups.entries()).map(([parent, children]) => ({
    value: `__tree_parent__${parent}`,
    title: parent,
    children,
  }));
}

/** 参与 SQL in 筛选的叶子值 */
export function collectLeafFilterValues(nodes: TreeFilterNode[]): string[] {
  const out: string[] = [];
  const walk = (list: TreeFilterNode[]) => {
    for (const n of list) {
      if (n.children?.length) walk(n.children);
      else out.push(n.value);
    }
  };
  walk(nodes);
  return out;
}

export function sanitizeTreeCheckedValues(
  nodes: TreeFilterNode[],
  checked: string[] | undefined,
): string[] {
  const allowed = new Set(collectLeafFilterValues(nodes));
  return (checked ?? []).filter((v) => v?.trim() && allowed.has(v));
}

export function toAntdTreeSelectData(nodes: TreeFilterNode[]): AntdTreeSelectNode[] {
  return nodes.map((n) => ({
    value: n.value,
    title: n.title,
    key: n.value,
    children: n.children?.length ? toAntdTreeSelectData(n.children) : undefined,
  }));
}
