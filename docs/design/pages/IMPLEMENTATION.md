# 界面实现

## 设计基线

确认稿、截图和历次评论保存在提交 `cac2e970`，文件位于 `docs/design/mockups/`。`docs/design/approved-baseline.json` 固定文件摘要；实现期间不修改确认稿来适配新代码。

正式前端位于 `web/`，基于 Sub-Store-Front-End 2.34.4 的提交 `4d94748b80c2bb946569636a9abc22016f8dcb05`。确认稿的模拟数据层不参与产品构建。

## 界面约定

- 订阅、文件和设置页采用确认稿的导航、常驻搜索和卡片。没有页面眉题、标题、副标题、重复搜索图标和列表刷新按钮。
- 默认列表不展示额外筛选行、卡片顶部复选框或“未标记”占位。筛选、导入、分组折叠、来源、输出选项及批量操作进入管理弹层。
- 订阅卡片仅保留更新、创建订阅分享，点卡片其余位置或名称打开编辑。订阅页不显示管理图标；删除在订阅编辑弹窗底部。文件七个操作直接展示，没有展开或收起按钮。
- 文件的完整配置、节点文件和普通文件共用一个可排序列表，用图标区分；分类筛选在管理弹层，与名称搜索和标签筛选叠加。类别仍可在文件编辑器中指定，不依赖自动识别结果。
- 设置直接显示主题和语言两个选择项，不再有二级导航。关于入口置底。主题仅使用确认稿的浅色与深色，支持跟随系统。
- 标准深浅主题使用确认稿的变量；不再提供旧皮肤、图标、导航和编辑器的全局外观选项；旧偏好不能覆盖确认稿。列表工具栏中的布局切换保留。
- 图标操作有工具提示和可访问名称。新按钮使用 Reka UI；原 NutUI 按钮保留原事件，并补键盘操作。

## 功能入口

| 能力 | 当前入口与实现 |
|---|---|
| 订阅、组合、新建和链接修改 | 订阅工具栏、原 SubEditor、原订阅 API；额度页签写 `quota` 字段，原 `subUserinfo` 数据原样保留作回退值 |
| 导入、标签和来源筛选、流量、客户端输出、副本、导出和删除 | 文件页等的管理弹层。订阅页只保留：流量显示在卡片上，删除在编辑弹窗，已保存的标签筛选可在搜索框内清除 |
| 文件分类、内容、下载、引用、加密、失败策略和加工链 | 文件分类标签、原 FileEditor 和七个卡片操作 |
| 节点处理、脚本、参数、排序和逐项预览 | 原 ActionBlock、CommonBlock、处理器及代码编辑器 |
| 节点前后对比和文件结果预览 | 原 CompareTable、FilePreview、PreviewPanel |
| 分享的到期模式、次数、时间、Token、age、二维码和地址 | 原分享编辑器、分享卡片和管理弹层 |
| 主题、语言和版本说明 | 设置页的两个选择项；关于页展示当前功能、版本、本仓库与上游链接 |

表中“原实现”表示保留上游业务函数和数据协议，不表示所有外部服务都已实测。独立后端的验证范围见验收记录；同步、整库备份、应用内日志与高级设置页面已删除；`/api/storage` 和 `/api/logs` 不再注册。服务控制台输出继续用于排障。

## 组件与构建

Vue 3、NutUI 3.3.8、Pinia、Vue Router、CodeMirror 和原 API/store 保持原技术栈。新增 Reka UI 2.11.0 与 Floating Vue 5.4.0 分别提供原生语义控件和工具提示；Playwright 1.65.1、axe-core/playwright 4.14.1 仅用于验证。NutUI 3 的按钮实际输出 `view`，键盘适配的原因记录在 `docs/design/COMPONENTS.md`。

镜像构建通过 `.github/panghuli/build-frontend.sh` 编译 `web/`。CI 与发布使用同一份源码，不再下载另一份未经修改的前端。合并部署默认连接当前服务地址；显式 API、保存的后端及 URL 参数仍优先。

## 验证

在 `web/` 执行：

```sh
pnpm lint
pnpm typecheck
pnpm design:check
pnpm test
pnpm build
pnpm exec playwright test --workers=2
```

真实后端检查使用独立数据目录和回环地址，不修改系统代理、路由或服务。先在 `backend/` 构建，再在 `web/` 执行：

```sh
UI_BACKEND_DATA="$(mktemp -d)" UI_BACKEND_PORT=4323 sh tests/check-live.sh
```

脚本拒绝复用已占用端口；结束时关闭自己启动的后端。浏览器测试产物写入 `$UI_BACKEND_DATA/test-results`，与普通回归的 `web/test-results` 隔离，避免并行运行时互相清除追踪文件。CI 执行相同流程并收集两处产物。需要后台预览时，使用 `tests/run-backend.sh` 并显式传入独立数据目录。

## 紧凑列表与设置导航

- 订阅、文件和同步列表共用 `ListCard`、`CardActions` 和同一份动作清单。桌面卡片高 66px，手机高 70px，图标块 36px；桌面动作 40px，手机动作 44px。类型与说明不再占一行，详细数据仍在编辑、预览和管理中。
- 远程订阅的立即更新与更新间隔组合展示；自动时为绿色，关闭为 `off`。菜单按时长排列并保留 API 写入的自定义间隔。手动订阅的更新时间来自真实状态；自动订阅没有持久更新时间接口，不显示推测的更新时间。
- 手机仅显示主要动作，其他操作进入共享菜单，删除置于最后。菜单键盘、焦点与定位使用 Reka UI。
- 所有类型文件共用一个排序列表；保存排序失败时恢复之前的顺序，请求未完成时禁止再次拖拽。刷新仅在下载请求成功后显示成功提示。
- 设置分组与侧栏使用 `settingsNavigation.ts` 的同一份定义。正式应用使用 `/settings/<group>`，保留 `/my` 和旧设置地址兼容；原型的 `#/settings/<group>` 仅用于独立预览。桌面直接显示分组表单，手机使用 56px 分组行和详情返回。
- 设置编辑先修改本地草稿，保存继续走原 API；取消丢弃草稿。后端管理保留真实地址检查、选择、复制和自定义后端编辑；构建默认后端不允许编辑地址。已下线分享的 `shareBaseUrl` 不作为虚假字段显示。
- 同步卡片启用开关使用真实 PATCH；下载只读取远端已有文件，不触发生成、上传或批量恢复，见 [远端产物下载](../../artifact-download.md)。
- 归档功能已经删除；旧归档删除请求被拒绝，已有数据不清除，见 [Fork 维护](../../fork-maintenance.md)。

## 订阅额度

单订阅可带结构化字段 `quota`（`plan`、`total`、`used`（GB，1024³ 字节）、`usedAt`、`reset`、`resetDay`、`startDate`、`cycleDays`、`expiry`、`expire`）。填写的值覆盖订阅返回值，留空回退到 `subUserinfo` 与订阅响应头。没有 `quota` 的订阅走原有逻辑，上游版本读取同一份数据时忽略该字段。

- `GET /api/sub/flow/:name` 对带 `quota` 的订阅额外返回 `resetAt` 和一个键齐全的 `quota` 对象：`plan`、`totalSource`／`usedSource`／`resetSource`／`expireSource`（`manual`、`subscription` 或空串）、`usedAt`（仅手填已用量）、`usedStale`（填写后已经过重置日）。`unlimited` 不返回 `total` 和 `usage`。
- `POST /api/subs/flow-preview` 返回一份订阅草稿自身能提供的值，供编辑页占位和必填判断，不保存任何内容。
- 流量接口返回 JSON 时，可在自定义流量链接的 `#` 参数里指定字段路径：`jsonDownload`（必填）、`jsonTotal`、`jsonUpload`、`jsonExpire`、`jsonResetDayOfMonth`。

## 订阅更新方式

远程单订阅可带两个可选字段，未设置时行为不变，上游版本读取同一份数据时忽略它们。

- `updateInterval`（秒，仅自动方式）：节点内容的缓存时间，覆盖链接参数 `cacheTtl` 和全局缓存时间。它不是定时任务：缓存到期后由下一次访问拉取。超过缓存大小阈值的内容本来就不缓存，间隔对其无效；流量信息使用独立的响应头缓存。缩短间隔对已缓存的内容立即生效。
- `updateMode: "manual"`：只有 `POST /api/sub/update/:name` 请求订阅地址、自定义流量链接。下载、分享、组合、预览、流量接口、定时同步和重启都读取上次保存的内容；请求参数 `noCache`、`url` 对这类订阅不生效。从未更新过的订阅按来源失败处理。
- 任一地址请求失败或解析不出节点时，保留上次内容并返回 `MANUAL_UPDATE_FAILED`，`cacheKey` 兜底不参与手动更新。
- `GET /api/subs/manual-status` 返回各手动订阅的 `updatedAt` 和 `hasContent`。
- 内容保存在数据键 `manualSubs`，与订阅记录分开，避免客户端整条写回时覆盖。改名随之迁移，删除订阅时清除。
- 本地订阅改为仅手动的远程订阅时，原有内容直接作为上次内容（`updatedAt` 为空）。

The approved application has no settings page: fixed dark style and Simplified Chinese, with standalone About navigation. Editors retain source/content, quota where applicable, and processing; display and request/output tabs are removed. Hidden metadata and request/output configuration survive edits unchanged.
