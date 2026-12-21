---
category: 开发指南
---

# 快速开始（Nova）

Nova（原内部代号 Lynx）是涂鸦小程序的原生渲染引擎。`@tuya/miniapp-smart-ui` 从 `2.14.0-beta-0` 起提供与 WebView 完全隔离的 Nova 组件产物（`lynx/lib`、`lynx/dist`），支持同一项目中按页面分别使用 Nova 与 WebView 渲染。

> **Ray / React 项目请直接使用 `@ray-js/smart-ui`**：React 包装层已精确锁定底层 `@tuya/miniapp-smart-ui` 版本，并提供 `withSmartUI`、`SmartUIPage` 与自动分流能力，业务无需直接引用 `/lynx/lib` 路径。Ray 接入步骤见 [`@ray-js/smart-ui` 快速开始（Nova）](https://github.com/Tuya-Community/ray-smart-ui/blob/release/2.x/docs/quickstart-nova.md) 或本仓 [Ray 双渲染接入概览](../GUIDE-LYNX-WEBVIEW.md)。

## 原生小程序接入

### 第一步：安装

```bash
# 推荐使用 yarn 安装
yarn add @tuya/miniapp-smart-ui@2.14.0-beta-0

# 或使用 npm 安装
npm i @tuya/miniapp-smart-ui@2.14.0-beta-0
```

### 第二步：配置页面渲染器与组件路径

在启用 Nova 渲染的页面 JSON 配置中，将 `renderer` 设为 `"native"`，并将 `usingComponents` 指向 `@tuya/miniapp-smart-ui/lynx/lib/<组件>/index`：

```json
{
  "renderer": "native",
  "usingComponents": {
    "smart-button": "@tuya/miniapp-smart-ui/lynx/lib/button/index",
    "smart-popup": "@tuya/miniapp-smart-ui/lynx/lib/popup/index",
    "smart-picker": "@tuya/miniapp-smart-ui/lynx/lib/picker/index"
  }
}
```

同一项目中的 WebView 页面继续保持原有配置，无需修改：

```json
{
  "usingComponents": {
    "smart-button": "@tuya/miniapp-smart-ui/lib/button/index"
  }
}
```

### 第三步：在 TYML 中使用组件

组件的属性与事件沿用原有组件文档写法：

```html
<smart-button type="primary" bind:click="onClick">主要按钮</smart-button>
```

#### 插槽元数据（可选）

原生小程序直接引用 `/lynx/lib` 入口时，若组件包含默认插槽或具名插槽，可传入 `lynx-has-default-slot`、`lynx-slot-names` 帮助组件判断空内容；不传时会保留内容以避免误删（Ray 包装层与组件库内部嵌套会自动补充）：

```html
<smart-cell title="标题" lynx-slot-names="{{ ['right-icon'] }}">
  <smart-icon slot="right-icon" name="arrow" />
</smart-cell>
```

## Nova 页面常见注意点

- **同行排列按钮与标签**：Nova 没有 WebView 的 inline 流式布局。同组 `smart-button`、`smart-tag` 需要并排时，在外层包一层 Flex 容器：
  ```css
  .actions {
    display: flex;
    flex-direction: row;
    flex-wrap: wrap;
  }
  ```
- **Picker 遮罩重置隔离**：Android Nova 宿主会将 `mask-image: none` 绘制为空遮罩，导致 Picker 列不可见。若业务样式存在全局遮罩重置，请用 `smart-lynx-picker-columns` 隔离两端：
  ```css
  .smart-picker__columns:not(.smart-lynx-picker-columns) {
    -webkit-mask-image: none !important;
    mask-image: none !important;
  }
  ```
- **字重与安全区**：Nova 仅支持 100–900 整百字重档位，业务自定义样式或主题变量（如 `--battery-text-font-weight: 600`）建议直接使用整百值；`IndexBar` 在 Nova 下使用内部竖向 `ScrollView`，推荐父容器定高。
- **不支持伪元素类透传**：通过 `custom-class`、`icon-class` 透传 Smart UI 内部类名来复用其伪元素装饰在 Nova 下不受支持。

更多双端隔离机制、组件适配细节与本地验证命令，请参见 [Smart UI Nova（Lynx）适配说明](../README-LYNX.md)。
