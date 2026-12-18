# Ray 项目接入 Smart UI Lynx

React/Ray 业务优先安装配套的 `@ray-js/smart-ui`，由包装层精确依赖本底层库；不再要求每个业务复制适配器或访问组件库源码。

## 三步接入

1. 安装提供 `withSmartUI` 和 `SmartUIPage` 的包装层版本，底层依赖由包装层声明。
2. `ray.config.ts` 用 `withSmartUI(existingConfig)` 合并配置。纯 WebView 对照构建传 `{ renderer: 'webview' }`；默认 mixed 在每个页面同时注册双端组件；混合构建传 `{ registration: 'page' }` 后每个页面只注册与其 renderer 对应的一套（需包装层提供该选项的版本，约束见包装层 README-LYNX）。
3. 每个页面静态包一层 `SmartUIPage`，renderer 复用该页面的 native/webview 配置。组件和 ToastInstance/DialogInstance 导入及用法保持原样。

```tsx
import { SmartUIPage, Popup, Picker } from '@ray-js/smart-ui';
import pageConfig from './index.config';

export default function Page() {
  return <SmartUIPage renderer={pageConfig.renderer}><Content /></SmartUIPage>;
}
```

页面配置没有 renderer 字段时，可省略边界上的 renderer（默认 webview），或先在配置里显式声明 webview。不要为 Smart UI 新建另一份路由模式表。边界静态挂载 Dialog/Toast；Notify 如有使用，在同一边界内静态挂载相应 id 的 Notify。

详细的配置、实例 context、宿主检查、依赖 registry 和验收要求以包装层的 `README-LYNX.md` 为准。本底层库继续提供默认 dist/lib 和隔离的 lynx/dist、lynx/lib。原生小程序直接接入仍可使用 `@tuya/miniapp-smart-ui/lynx/lib/<组件>/index`，不依赖 React 包装层。
