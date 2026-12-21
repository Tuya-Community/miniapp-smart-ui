---
category: Guide
---

# Quick Start (Nova)

Nova (formerly codenamed Lynx) is Tuya MiniApp's native rendering engine. Starting from `2.14.0-beta-0`, `@tuya/miniapp-smart-ui` ships isolated Nova build artifacts (`lynx/lib` and `lynx/dist`) alongside the existing WebView artifacts so pages in the same project can adopt Nova incrementally.

> **Using Ray / React?** Install `@ray-js/smart-ui` instead. The Ray wrapper pins the matching `@tuya/miniapp-smart-ui` version and provides `withSmartUI`, `SmartUIPage`, and automatic per-page renderer routing without manual `/lynx/lib` imports. See [`@ray-js/smart-ui` Quick Start (Nova)](https://github.com/Tuya-Community/ray-smart-ui/blob/release/2.x/docs/quickstart-nova.en.md) or the [Ray dual-renderer overview (Chinese)](../GUIDE-LYNX-WEBVIEW.md).

## Native MiniApp Integration

### Step 1: Install

```bash
# Recommended: install with yarn
yarn add @tuya/miniapp-smart-ui@2.14.0-beta-0

# Or install with npm
npm i @tuya/miniapp-smart-ui@2.14.0-beta-0
```

### Step 2: Configure Page Renderer & Component Paths

In the JSON config of each Nova page, set `"renderer": "native"` and point `usingComponents` to `@tuya/miniapp-smart-ui/lynx/lib/<component>/index`:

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

WebView pages in the same project keep using the standard `/lib/<component>/index` path:

```json
{
  "usingComponents": {
    "smart-button": "@tuya/miniapp-smart-ui/lib/button/index"
  }
}
```

### Step 3: Use Components in TYML

Component props and events remain the same as documented for WebView:

```html
<smart-button type="primary" bind:click="onClick">Primary Button</smart-button>
```

#### Slot Metadata (Optional)

When using `/lynx/lib` directly in native MiniApp pages, you can pass `lynx-has-default-slot` and `lynx-slot-names` on components with default or named slots so empty-content checks work accurately. Omitting them keeps slot content rendered to avoid accidental removal (the Ray wrapper and internal component calls populate these automatically):

```html
<smart-cell title="Title" lynx-slot-names="{{ ['right-icon'] }}">
  <smart-icon slot="right-icon" name="arrow" />
</smart-cell>
```

## Nova Layout & Styling Notes

- **Inline layout for buttons and tags**: Nova does not have WebView's inline flow layout. Wrap side-by-side `smart-button` or `smart-tag` elements in a flex container:
  ```css
  .actions {
    display: flex;
    flex-direction: row;
    flex-wrap: wrap;
  }
  ```
- **Scope Picker mask resets to WebView**: Android Nova renders `mask-image: none` as an empty mask, hiding Picker columns. Scope global resets with `smart-lynx-picker-columns`:
  ```css
  .smart-picker__columns:not(.smart-lynx-picker-columns) {
    -webkit-mask-image: none !important;
    mask-image: none !important;
  }
  ```
- **Font weight & container height**: Nova maps font weights to multiples of 100 (`100`–`900`); use round hundreds in custom styles and theme variables (for example, `--battery-text-font-weight: 600`). `IndexBar` uses an internal vertical `ScrollView` under Nova—prefer a fixed-height parent container.
- **No internal pseudo-element class forwarding**: Forwarding internal Smart UI class names via `custom-class` or `icon-class` to reuse pseudo-element decorations is not supported under Nova.

For dual-renderer isolation details, per-component adaptation notes, and local verification commands, see [Smart UI Nova (Lynx) Adaptation Guide (Chinese)](../README-LYNX.md).
