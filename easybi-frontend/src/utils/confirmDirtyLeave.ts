import { Modal } from 'antd';

/** 有未保存编辑时确认是否离开（设计器、工具栏导航等） */
export function confirmDirtyLeave(title = '未保存的更改'): Promise<boolean> {
  return new Promise((resolve) => {
    Modal.confirm({
      title,
      content: '当前有未保存的编辑，离开将丢失这些更改。',
      okText: '离开',
      okType: 'danger',
      cancelText: '留在此页',
      onOk: () => resolve(true),
      onCancel: () => resolve(false),
    });
  });
}
