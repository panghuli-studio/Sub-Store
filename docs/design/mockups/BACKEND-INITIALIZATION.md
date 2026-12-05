# 后端初始化状态确认

状态：开发者已于 2026-12-06 确认实施。

## 初始化行为

沿用现有加载、列表和错误状态，不新增组件或修改文案。

| 环境请求结果 | 页面行为 |
| --- | --- |
| 请求尚未完成，包括超过 3 秒 | 保持加载，不判定地址配置错误 |
| 返回有效后端信息 | 继续读取订阅、组合订阅和设置，完成后显示列表 |
| 请求失败、请求自身超时或响应缺少有效后端信息 | 结束加载，沿用现有错误处理 |

## 修复范围

删除 `web/src/utils/initApp.ts` 中额外的 3 秒计时器和 `Promise.race`，直接等待现有 `globalStore.setEnv()`。保留环境信息校验，API 客户端继续使用现有请求超时配置。没有增加重试或延长现有请求超时。

## 本地复现

`web/tests/backend-initialization.spec.ts` 通过浏览器请求拦截将环境请求延迟 3.5 秒后返回成功，断言订阅列表可见且不显示后端配置弹窗。修改前测试失败，错误快照显示“数据加载失败”和“后端连接配置”。

```sh
UI_BASE_URL=http://127.0.0.1:4326 pnpm exec playwright test tests/backend-initialization.spec.ts --project chromium --workers 1
```

测试服务需从此工作目录的 `web/` 启动：`pnpm dev --host 127.0.0.1 --port 4326 --strictPort`。

