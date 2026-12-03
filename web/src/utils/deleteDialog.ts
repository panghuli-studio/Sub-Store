import { Dialog } from '@nutui/nutui';
import { createVNode } from 'vue';

interface DeleteDialogOptions {
  title: string;
  content: string;
  cancelText: string;
  okText: string;
  onOk: () => void | Promise<void>;
}

export const openDeleteDialog = ({
  title,
  content,
  cancelText,
  okText,
  onOk,
}: DeleteDialogOptions) => {
  (Dialog as any)({
    title,
    content: createVNode(
      'span',
      {
        style: 'white-space: pre-line;',
      },
      content,
    ),
    onCancel: () => {},
    onOk,
    popClass: 'auto-dialog',
    cancelText,
    okText,
    closeOnPopstate: true,
    lockScroll: false,
    closeable: true,
    closeIcon: 'close-little',
  });
};
