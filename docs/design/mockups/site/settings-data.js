export const settingsCards = [
  [
    "appearance",
    "外观与语言",
    "主题、图标、编辑器与语言",
    "faGear"
  ],
  [
    "backup",
    "本地备份",
    "导出与导入数据",
    "faFileExport"
  ],
  [
    "logs",
    "日志",
    "日志保存与查看",
    "faTerminal"
  ],
  [
    "advanced",
    "高级设置",
    "请求、缓存、网页恢复与后端连接",
    "faSliders"
  ]
];
export const settingsSchemas = {
  "appearance": [
    {
      "$el": "h3",
      "children": "主题"
    },
    {
      "$formkit": "checkbox",
      "name": "themeAuto",
      "label": "跟随系统主题",
      "preserve": true
    },
    {
      "$formkit": "select",
      "name": "themeDark",
      "label": "系统深色时使用",
      "preserve": true,
      "options": {
        "dark": "深色",
        "light": "浅色"
      },
      "if": "$values.themeAuto === true"
    },
    {
      "$formkit": "select",
      "name": "themeLight",
      "label": "系统浅色时使用",
      "preserve": true,
      "options": {
        "dark": "深色",
        "light": "浅色"
      },
      "if": "$values.themeAuto === true"
    },
    {
      "$formkit": "select",
      "name": "themeName",
      "label": "主题",
      "preserve": true,
      "options": {
        "dark": "深色",
        "light": "浅色"
      },
      "if": "$values.themeAuto !== true"
    },
    {
      "$el": "h3",
      "children": "卡片与图标"
    },
    {
      "$formkit": "checkbox",
      "name": "isSimpleMode",
      "label": "简洁模式",
      "preserve": true
    },
    {
      "$formkit": "checkbox",
      "name": "isSimpleShowRemark",
      "label": "简洁模式显示备注",
      "preserve": true
    },
    {
      "$formkit": "checkbox",
      "name": "isDefaultIcon",
      "label": "恢复默认图标",
      "preserve": true
    },
    {
      "$formkit": "checkbox",
      "name": "isShowIcon",
      "label": "显示图标",
      "preserve": true
    },
    {
      "$formkit": "checkbox",
      "name": "isIconColor",
      "label": "自定义图标使用原始颜色",
      "preserve": true
    },
    {
      "$formkit": "select",
      "name": "iconFit",
      "label": "图标填充模式",
      "preserve": true,
      "options": {
        "contain": "完整显示",
        "cover": "填满裁切",
        "fill": "拉伸填满",
        "scale-down": "按需缩小",
        "none": "原始大小"
      }
    },
    {
      "$formkit": "select",
      "name": "subProgressStyle",
      "label": "订阅进度样式",
      "preserve": true,
      "options": {
        "hidden": "不显示",
        "background": "显示为背景"
      }
    },
    {
      "$formkit": "checkbox",
      "name": "displayPreviewInWebPage",
      "label": "在网页中预览",
      "preserve": true
    },
    {
      "$el": "h3",
      "children": "编辑器"
    },
    {
      "$formkit": "select",
      "name": "editorGroupingMode",
      "label": "详情页分组模式",
      "preserve": true,
      "options": {
        "edit-only": "仅编辑页",
        "disabled": "不分组",
        "always": "总是分组"
      }
    },
    {
      "$formkit": "select",
      "name": "editorCommonDisplayMode",
      "label": "详情页常用配置",
      "preserve": true,
      "options": {
        "expanded": "展开",
        "collapsed": "收起",
        "hidden": "不显示"
      }
    },
    {
      "$formkit": "select",
      "name": "actionButtonsDisplayMode",
      "label": "节点／文件操作按钮",
      "preserve": true,
      "options": {
        "responsive": "响应式",
        "compact": "紧凑",
        "loose": "宽松"
      }
    },
    {
      "$formkit": "select",
      "name": "manualSubscriptionsDisplayMode",
      "label": "手动选择的订阅",
      "preserve": true,
      "options": {
        "expanded": "展开",
        "collapsed": "收起"
      }
    },
    {
      "$el": "h3",
      "children": "列表与导航"
    },
    {
      "$formkit": "select",
      "name": "createItemPosition",
      "label": "新条目位置",
      "preserve": true,
      "options": {
        "top": "最上面",
        "bottom": "最下面"
      }
    },
    {
      "$formkit": "checkbox",
      "name": "showFloatingAddButton",
      "label": "显示悬浮添加按钮",
      "preserve": true
    },
    {
      "$formkit": "checkbox",
      "name": "istabBar2",
      "label": "隐藏文件页",
      "preserve": true
    },
    {
      "$formkit": "select",
      "name": "listPageViewMode",
      "label": "列表布局",
      "preserve": true,
      "options": {
        "single-column": "单列",
        "dual-column": "双列"
      }
    },
    {
      "$formkit": "select",
      "name": "listPageViewModeInWideScreenNarrowMode",
      "label": "宽屏窄导航时的列表布局",
      "preserve": true,
      "options": {
        "single-column": "单列",
        "dual-column": "双列"
      }
    },
    {
      "$formkit": "checkbox",
      "name": "useNarrowModeOnWideScreen",
      "label": "宽屏使用窄导航",
      "preserve": true
    },
    {
      "$el": "h3",
      "children": "语言"
    },
    {
      "$formkit": "select",
      "name": "locale",
      "label": "界面语言",
      "preserve": true,
      "options": {
        "zh": "简体中文",
        "en": "English",
        "ru": "Русский"
      },
      "help": "保存语言偏好；整个原型的翻译由根应用接入，当前设置说明仍用中文。"
    }
  ],
  "advanced": [
    {
      "$el": "h3",
      "children": "后端请求"
    },
    {
      "$formkit": "text",
      "name": "defaultProxy",
      "label": "默认代理／策略",
      "preserve": true
    },
    {
      "$formkit": "text",
      "name": "defaultUserAgent",
      "label": "默认 User-Agent",
      "preserve": true
    },
    {
      "$formkit": "text",
      "name": "defaultFlowUserAgent",
      "label": "流量信息 User-Agent",
      "preserve": true
    },
    {
      "$formkit": "number",
      "name": "defaultTimeout",
      "label": "默认请求超时（毫秒）",
      "preserve": true,
      "min": 0,
      "step": 1,
      "validation": "min:0",
      "placeholder": "8000"
    },
    {
      "$formkit": "number",
      "name": "backendRequestConcurrency",
      "label": "后端请求并发数",
      "preserve": true,
      "min": 0,
      "step": 1,
      "validation": "min:0",
      "placeholder": "10"
    },
    {
      "$formkit": "number",
      "name": "backendRequestConcurrencyWaitTime",
      "label": "后端并发等待（毫秒）",
      "preserve": true,
      "min": 0,
      "step": 1,
      "validation": "min:0",
      "placeholder": "0"
    },
    {
      "$formkit": "text",
      "name": "githubProxy",
      "label": "GitHub 加速代理",
      "preserve": true,
      "placeholder": "https://proxy.example.invalid/"
    },
    {
      "$formkit": "text",
      "name": "githubProxyRegex",
      "label": "加速代理匹配正则",
      "preserve": true,
      "help": "仅保存在演示浏览器，不会发起代理请求。"
    },
    {
      "$el": "h3",
      "children": "资源缓存"
    },
    {
      "$formkit": "number",
      "name": "cacheThreshold",
      "label": "单个资源缓存大小上限（KB）",
      "preserve": true,
      "min": 0,
      "step": 1,
      "validation": "min:0",
      "placeholder": "1024"
    },
    {
      "$formkit": "number",
      "name": "resourceCacheTtl",
      "label": "资源缓存（秒）",
      "preserve": true,
      "min": 0,
      "step": 1,
      "validation": "min:0",
      "placeholder": "3600"
    },
    {
      "$formkit": "number",
      "name": "headersCacheTtl",
      "label": "响应头缓存（秒）",
      "preserve": true,
      "min": 0,
      "step": 1,
      "validation": "min:0",
      "placeholder": "60"
    },
    {
      "$formkit": "number",
      "name": "scriptCacheTtl",
      "label": "脚本缓存（秒）",
      "preserve": true,
      "min": 0,
      "step": 1,
      "validation": "min:0",
      "placeholder": "172800"
    },
    {
      "$el": "h3",
      "children": "网页请求"
    },
    {
      "$formkit": "number",
      "name": "concurrency",
      "label": "前端请求并发数",
      "preserve": true,
      "min": 0,
      "step": 1,
      "validation": "min:0",
      "placeholder": "3"
    },
    {
      "$formkit": "number",
      "name": "concurrencyWaitTime",
      "label": "并发等待（毫秒）",
      "preserve": true,
      "min": 0,
      "step": 1,
      "validation": "min:0",
      "placeholder": "0"
    },
    {
      "$formkit": "number",
      "name": "apiCheckTimeout",
      "label": "API 检测超时（毫秒）",
      "preserve": true,
      "min": 0,
      "step": 1,
      "validation": "min:0",
      "placeholder": "3000"
    },
    {
      "$formkit": "number",
      "name": "apiRequestTimeout",
      "label": "前端请求超时（毫秒）",
      "preserve": true,
      "min": 0,
      "step": 1,
      "validation": "min:0",
      "placeholder": "50000"
    }
  ],
  "logs": [
    {
      "$formkit": "number",
      "name": "logsMaxCount",
      "label": "最大日志条数",
      "preserve": true,
      "min": 0,
      "step": 1,
      "validation": "min:0",
      "placeholder": "0",
      "help": "0 表示关闭后端日志缓存。"
    }
  ]
};
export const backendSchema = [
  {
    "$formkit": "text",
    "name": "name",
    "label": "后端名称",
    "preserve": true,
    "validation": "required",
    "placeholder": "演示后端"
  },
  {
    "$formkit": "text",
    "name": "url",
    "label": "后端地址",
    "preserve": true,
    "validation": "required",
    "help": "支持完整 URL、相对路径或带端口的主机地址。",
    "placeholder": "https://backend.example.invalid/api-path"
  },
  {
    "$formkit": "text",
    "name": "shareBaseUrl",
    "label": "分享基础地址",
    "preserve": true,
    "help": "可选的独立分享入口，仅支持 http/https 完整地址。",
    "placeholder": "https://share.example.invalid"
  }
];
export const defaultSettings = {
  "appearance": {
    "themeAuto": false,
    "themeName": "dark",
    "themeDark": "dark",
    "themeLight": "light",
    "isSimpleMode": false,
    "isSimpleReicon": true,
    "isSimpleShowRemark": true,
    "isDefaultIcon": false,
    "isShowIcon": true,
    "isIconColor": false,
    "iconFit": "contain",
    "isLeftRight": false,
    "isSubItemMenuFold": false,
    "subProgressStyle": "background",
    "hidePublicLinkActionButton": false,
    "displayPreviewInWebPage": true,
    "editorGroupingMode": "edit-only",
    "editorCommonDisplayMode": "expanded",
    "actionButtonsDisplayMode": "responsive",
    "manualSubscriptionsDisplayMode": "expanded",
    "createItemPosition": "top",
    "showFloatingAddButton": false,
    "showFloatingRefreshButton": false,
    "istabBar": false,
    "istabBar2": false,
    "istabBar3": false,
    "listPageViewMode": "dual-column",
    "listPageViewModeInWideScreenNarrowMode": "single-column",
    "useNarrowModeOnWideScreen": false,
    "invalidShareFakeNode": false,
    "locale": "zh"
  },
  "backends": [
    {
      "id": "default",
      "name": "默认后端",
      "url": "https://backend.example.invalid",
      "shareBaseUrl": "",
      "isDefault": true
    },
    {
      "id": "demo",
      "name": "演示备用后端",
      "url": "https://secondary.example.invalid",
      "shareBaseUrl": "https://share.example.invalid",
      "isDefault": false
    }
  ],
  "currentBackend": "default",
  "advanced": {
    "defaultProxy": "",
    "defaultUserAgent": "",
    "defaultFlowUserAgent": "",
    "defaultTimeout": 8000,
    "backendRequestConcurrency": 10,
    "backendRequestConcurrencyWaitTime": 0,
    "cacheThreshold": 1024,
    "resourceCacheTtl": 3600,
    "headersCacheTtl": 60,
    "scriptCacheTtl": 172800,
    "concurrency": 3,
    "concurrencyWaitTime": 0,
    "apiCheckTimeout": 3000,
    "apiRequestTimeout": 50000,
    "githubProxy": "",
    "githubProxyRegex": ""
  },
  "logs": {
    "logsMaxCount": 0
  }
};
export const copy = {
  "demo": "示例设置保存在当前浏览器。不会连接、修改或清除真实后端；请勿输入真实凭据。",
  "close": "关闭设置详情",
  "save": "保存设置",
  "cancel": "取消",
  "saved": "已保存到当前浏览器",
  "back": "返回设置",
  "current": "当前使用",
  "default": "默认后端",
  "backendAdd": "添加后端",
  "backendEdit": "编辑后端",
  "backendSwitch": "切换后端",
  "backendDelete": "删除后端",
  "backendCopy": "复制前端入口",
  "backendPreview": "解析后的地址",
  "backendCheck": "连通性检查",
  "checkDemo": "演示：不会请求该地址，实际连通性尚未验证",
  "backendDuplicate": "已有相同地址，请切换到该后端，或确认覆盖名称与分享地址。",
  "duplicateSwitch": "切换到已有后端",
  "duplicateOverwrite": "覆盖已有配置",
  "backendBad": "请输入合法地址；主机地址需要端口，分享地址必须为 http/https 完整 URL。",
  "backendNameDuplicate": "后端名称不能重复",
  "copied": "已复制示例入口",
  "copyFailed": "浏览器未允许复制，请手动选择地址复制",
  "confirmDelete": "确认删除这个演示后端？不会影响真实后端。",
  "confirm": "确认",
  "empty": "没有其他后端",
  "manualBackup": "导出示例备份",
  "manualRestore": "恢复示例备份",
  "file": "选择 JSON 示例备份",
  "exported": "已下载示例设置备份",
  "restored": "已恢复示例设置备份",
  "restoreInvalid": "备份不是本原型支持的 JSON 格式",
  "clearFront": "清除演示前端数据",
  "clearBackend": "清除后端数据（演示）",
  "clearConfirm": "确认清除本原型保存的设置？不影响原版、真实后端或其他项目。",
  "clearBackendConfirm": "确认演示清除后端数据？实际不会发送请求。",
  "clearDone": "已清除本原型的本地设置",
  "clearBackendDone": "已演示确认；真实后端数据未变更",
  "cancelled": "已取消",
  "share": "分享管理",
  "aboutVersion": "设计基准：Sub-Store 前端 2.34.4；后端版本未连接，未知。",
  "aboutLinks": "项目与帮助",
  "backendEnv": "当前为示例后端。真实环境、后端名称、图标、版本及更新状态需连接后端获取。",
  "updated": "有新版本（示例）",
  "status": "操作结果",
  "restoreHelp": "仅接受本原型导出的示例设置，不导入真实订阅或节点。",
  "languages": "语言偏好已保存；全站语言由根应用处理。",
  "shareUnavailable": "当前演示未启用分享能力"
};
export const aboutLinks = [
  [
    "前端项目",
    "https://github.com/sub-store-org/Sub-Store-Front-End"
  ],
  [
    "前端更新记录",
    "https://github.com/sub-store-org/Sub-Store-Front-End/releases"
  ],
  [
    "代理 App 模块",
    "https://github.com/sub-store-org/Sub-Store/tree/master/config"
  ],
  [
    "项目团队",
    "https://github.com/sub-store-org"
  ],
  [
    "团队 Telegram",
    "https://telegram.me/cool_scripts"
  ],
  [
    "脚本教程 Telegram",
    "https://telegram.me/zhetengsha/214"
  ],
  [
    "后端项目",
    "https://github.com/sub-store-org/Sub-Store"
  ],
  [
    "脚本教程",
    "https://github.com/sub-store-org/Sub-Store/wiki"
  ],
  [
    "更新记录",
    "https://github.com/sub-store-org/Sub-Store/releases"
  ]
];
