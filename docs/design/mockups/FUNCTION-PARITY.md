# 原版功能保留

除开发者已确认删除的同步、备份、应用内日志、高级设置和外观选项外，界面调整保留仍在使用的设置与编辑流程。移动入口时必须保持可达；已有功能是否可用继续由原版的后端版本、能力开关及配置条件决定。

## 基线与实现

基线：Sub-Store Front-End 2.34.4，提交 `4d94748b80c2bb946569636a9abc22016f8dcb05`。

默认界面由 `site/App.vue` 与当前设计组件组成，不加载原版页面或 iframe。原版源码仅用于核对字段和操作，不能以文件存在或源码一致代替当前设计的功能验收。

当前设计组件：`SettingsView.vue`（设置）、`ResourceEditor.vue`（订阅／文件／分享）、`ProcessorEditor.vue`（加工链）、`CodeEditor.vue`（代码工具）、`ResourcePreview.vue`（文件与节点比较）。FormKit 2.10.0 管理表单，CodeMirror 6 管理代码编辑，qrcode 1.5.4 生成示例链接二维码，保留原有 Vue 与图标体系。

## 功能对照

| 模块 | 保留范围 | 原版来源 |
|---|---|---|
| 订阅与组合 | 新建、导入、标签、分组、排序、流量、自动更新、预览、副本、导出、删除 | `views/Sub.vue`、`components/SubListItem.vue` |
| 订阅编辑 | 展示字段、远程／本地来源、UA、缓存、流量、代理、失败策略、组合选源和排序 | `views/SubEditor.vue` |
| 节点和脚本处理 | 常用协议选项、加工链、脚本和参数、启停、排序、逐项预览 | `views/editor/`、`components/ParamsEditor.vue` |
| 对比和预览 | 前后节点表、过滤结果、属性、复制、日志、代码工具和外部资源 | `views/CompareTable.vue`、`views/FilePreview.vue` |
| 文件编辑 | 文件类型、来源、下载、内容、节点引用、缓存、UA、加密、失败策略和加工链 | `views/FileEditor.vue` |
| 代码编辑器 | 全屏、导入、语言、撤销重做、格式化、搜索、复制、清空、粘贴 | `views/editCode/cmView.vue` |
| 归档 | 五类归档、标签、排序、多选、批量恢复和删除、时间信息 | `views/archive/` |
| 语言和关于 | 原版语言切换、环境信息和关于页面 | `components/LanguageSwitcherButton.vue`、`views/settings/AboutUs.vue` |

## 已确认的界面调整

导航改为“设置”；取消重复页头、说明入口和列表刷新按钮；搜索常驻；文件默认完整配置；文件操作直接展示、图标保留名称和提示。增加“普通文件”分类保留原版普通文件管理，避免将导入清单等隐藏到无入口状态。

## 当前设计中的行为

- 新增、编辑、字段保存、标签筛选、分类、拖拽排序、批量选择、导入导出、删除和归档恢复操作本地示例数据。
- 设置含 10 类卡片和条件字段；多后端支持地址解析、重复地址处理、增改删与切换，手动备份支持真实的示例 JSON 文件往返。
- 14 种加工类型保留原版参数与启停、排序、复制、导入、预览入口。脚本和远程操作不在设计稿执行。
- 分享前端入口、归档和同步功能已下线。后端分享令牌仍供已有客户端链接使用。
- 文件默认完整配置，节点文件与普通文件独立可达；文件七个操作全部以带提示的图标常显。

## 验证边界

文件存在及一致性只能证明源码保留，不能等同于每条业务流程已验收。浏览器走查另列于 `REVIEW.md`。

此处是示例数据预览。设置和示例数据在浏览器本地保存；不连接生产，不校验真实外部后端，不执行远程订阅下载、节点转换或云端操作。需要真实服务的操作会提示预览边界。正式实现仍须进行真实测试环境 API 验收，不可据此宣称后端执行成功。

主题与语言是设置页仅有的两个选择项。界面使用已确认的固定样式，不提供旧皮肤；关于页仅介绍现存功能和真实版本，保留本仓库与上游链接。

Current scope: settings and theme/language switching are removed. About is independent. Display information and request/output editor tabs are removed; existing metadata and request/output values remain effective and are preserved when saving.
