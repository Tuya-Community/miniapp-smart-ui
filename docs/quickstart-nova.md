---
category: 开发指南
---

# 快速开始（Nova）

本文档介绍在启用 Nova 渲染的原生小程序中接入和使用 `@tuya/miniapp-smart-ui`。小程序如何开启 Nova 渲染及通用适配规范，请先阅读涂鸦官方 [Nova 开发指南](https://developer.tuya.com/cn/miniapp/develop/ray/guide/nova)。

`@tuya/miniapp-smart-ui` 从 `2.14.0-beta-0` 起提供与 WebView 隔离的 Nova 组件产物（`lynx/lib`、`lynx/dist`）。WebView 页面继续沿用原有 `/lib/<组件>/index` 路径，不受影响。

> **Ray / React 项目请直接使用 `@ray-js/smart-ui`**：包装层已锁定底层版本并提供 `withSmartUI`、`SmartUIPage` 与自动分流，无需手动引用 `/lynx/lib`。参见 [`@ray-js/smart-ui` 快速开始（Nova）](https://github.com/Tuya-Community/ray-smart-ui/blob/release/2.x/docs/quickstart-nova.md) 或本仓 [Ray 双渲染接入概览](../GUIDE-LYNX-WEBVIEW.md)。

## 第一步：安装

```bash
# 推荐使用 yarn 安装
yarn add @tuya/miniapp-smart-ui@2.14.0-beta-0

# 或使用 npm 安装
npm i @tuya/miniapp-smart-ui@2.14.0-beta-0
```

## 第二步：配置组件路径

在已启用 Nova 渲染的页面 JSON 配置中，将 `usingComponents` 指向 `@tuya/miniapp-smart-ui/lynx/lib/<组件>/index`：

```json
{
  "usingComponents": {
    "smart-button": "@tuya/miniapp-smart-ui/lynx/lib/button/index",
    "smart-popup": "@tuya/miniapp-smart-ui/lynx/lib/popup/index",
    "smart-picker": "@tuya/miniapp-smart-ui/lynx/lib/picker/index"
  }
}
```

同一项目中的 WebView 页面继续使用 `@tuya/miniapp-smart-ui/lib/<组件>/index`，无需改动。

## 第三步：在 TYML 中使用组件

组件属性与事件沿用原有组件文档写法：

```html
<smart-button type="primary" bind:click="onClick">主要按钮</smart-button>
```

### 插槽元数据（可选）

直接引用 `/lynx/lib` 入口时，若组件包含默认插槽或具名插槽，可传入布尔值 `lynx-has-default-slot` 与英文逗号分隔的字符串 `lynx-slot-names`（如 `"title,right-icon"`）帮助组件判断空内容；不传时会保留内容以避免误删：

```html
<smart-cell title="标题" lynx-slot-names="right-icon">
  <smart-icon slot="right-icon" name="arrow" />
</smart-cell>
```

## Smart UI 使用注意点

- **`smart-button`、`smart-tag` 同行排列**：需要并排展示时，在外层容器显式设置 `display: flex; flex-direction: row; flex-wrap: wrap;`。
- **`Picker` / `DatetimePicker` 遮罩重置隔离**：若业务全局样式对 `.smart-picker__columns` 重置了 `mask-image: none`，请用 `smart-lynx-picker-columns` 隔离，避免 Android Nova 下时间列不可见：
  ```css
  .smart-picker__columns:not(.smart-lynx-picker-columns) {
    -webkit-mask-image: none !important;
    mask-image: none !important;
  }
  ```
- **`IndexBar` 容器高度**：在 Nova 下使用内部竖向 `ScrollView`，推荐为父容器设置固定高度。
- **不支持伪元素类透传**：通过 `custom-class`、`icon-class` 透传 Smart UI 内部类名以复用其伪元素装饰在 Nova 下不受支持。

更多组件适配细节与构建验证说明见 [Smart UI Nova 适配说明](../README-LYNX.md)。
