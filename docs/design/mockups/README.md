# 已确认设计稿

界面或功能改动先改本目录的原型，经审核认可后再实现。与现有实现的差异见 `ALIGNMENT.md`。

此目录为开发视觉基准。`DESIGN-COMMENTS.md` 保存逐项确认的设计约束；`FUNCTION-PARITY.md` 为功能核对清单；`review/` 为确认截图。原型仅使用示例数据，不作为生产数据层。

```sh
npm ci
npm run check
npm run dev
```

本机预览 `http://127.0.0.1:4318/`，页面通过 `#/subs`、`#/files`、`#/about` 切换。

正式实现沿用原版 API、状态管理、字段与加工逻辑；不可用原型中的本地模拟操作替换。

## 单订阅编辑弹窗

`subscription-dialog/` 为 2026-12-08 确认的单订阅编辑弹窗原型；交互与演示边界见该目录的 `ux.html`，验证记录见 `subscription-dialog-review/`。该稿覆盖此弹窗的布局，不覆盖组合订阅或文件编辑；正式界面在 `web/` 中实现。
