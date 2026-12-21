---
category: Guide
---

# Quick Start (Nova)

This guide covers integrating and using `@tuya/miniapp-smart-ui` in native MiniApp pages with Nova rendering enabled. For how to enable Nova and adapt general MiniApp pages to Nova, see the official [Nova Development Guide](https://developer.tuya.com/cn/miniapp/develop/ray/guide/nova).

Starting from `2.14.0-beta-0`, `@tuya/miniapp-smart-ui` ships isolated Nova build artifacts (`lynx/lib` and `lynx/dist`). Existing WebView pages keep using `/lib/<component>/index` without changes.

> **Using Ray / React?** Install `@ray-js/smart-ui` instead. The wrapper pins the matching version and provides `withSmartUI`, `SmartUIPage`, and automatic renderer routing without manual `/lynx/lib` paths. See [`@ray-js/smart-ui` Quick Start (Nova)](https://github.com/Tuya-Community/ray-smart-ui/blob/release/2.x/docs/quickstart-nova.en.md) or the [Ray dual-renderer overview (Chinese)](../GUIDE-LYNX-WEBVIEW.md).

## Step 1: Install

```bash
# Recommended: install with yarn
yarn add @tuya/miniapp-smart-ui@2.14.0-beta-0

# Or install with npm
npm i @tuya/miniapp-smart-ui@2.14.0-beta-0
```

## Step 2: Configure Component Paths

In the JSON config of each Nova-enabled page, point `usingComponents` to `@tuya/miniapp-smart-ui/lynx/lib/<component>/index`:

```json
{
  "usingComponents": {
    "smart-button": "@tuya/miniapp-smart-ui/lynx/lib/button/index",
    "smart-popup": "@tuya/miniapp-smart-ui/lynx/lib/popup/index",
    "smart-picker": "@tuya/miniapp-smart-ui/lynx/lib/picker/index"
  }
}
```

WebView pages in the same project continue using `@tuya/miniapp-smart-ui/lib/<component>/index`.

## Step 3: Use Components in TYML

Component props and events remain the same as documented for WebView:

```html
<smart-button type="primary" bind:click="onClick">Primary Button</smart-button>
```

### Slot Metadata (Optional)

When referencing `/lynx/lib` directly, you can pass the boolean `lynx-has-default-slot` and comma-separated string `lynx-slot-names` (for example, `"title,right-icon"`) on components with default or named slots so empty-content checks work accurately. Omitting them keeps slot content rendered to avoid accidental removal:

```html
<smart-cell title="Title" lynx-slot-names="right-icon">
  <smart-icon slot="right-icon" name="arrow" />
</smart-cell>
```

## Smart UI Usage Notes

- **Side-by-side `smart-button` and `smart-tag` elements**: Wrap them in a container with `display: flex; flex-direction: row; flex-wrap: wrap;`.
- **Scoping `Picker` / `DatetimePicker` mask resets**: If global styles reset `mask-image: none` on `.smart-picker__columns`, scope the selector with `:not(.smart-lynx-picker-columns)` so columns remain visible on Android Nova:
  ```css
  .smart-picker__columns:not(.smart-lynx-picker-columns) {
    -webkit-mask-image: none !important;
    mask-image: none !important;
  }
  ```
- **`IndexBar` container height**: Under Nova, `IndexBar` uses an internal vertical `ScrollView`; prefer a fixed-height parent container.
- **No internal pseudo-element class forwarding**: Forwarding internal Smart UI class names via `custom-class` or `icon-class` to reuse pseudo-element decorations is not supported under Nova.

For per-component adaptation details and local verification commands, see [Smart UI Nova Adaptation Guide (Chinese)](../README-LYNX.md).
