# Ray 项目接入 Smart UI Nova

React/Ray 业务优先安装配套的 `@ray-js/smart-ui`（`2.14.0-beta-1` 及以上），由包装层精确依赖本底层库；不再要求每个业务复制适配器或访问组件库源码。原生小程序接入见 [快速开始（Nova）](./docs/quickstart-nova.md)。

## 三步接入

1. 安装提供 `withSmartUI` 和 `SmartUIPage` 的 `@ray-js/smart-ui` 版本，底层依赖由包装层声明。
2. `ray.config.ts` 用 `withSmartUI(existingConfig, { registration: 'page' })` 合并配置。纯 WebView 对照构建传 `{ renderer: 'webview' }`；默认 `registration: 'all'` 在每个页面同时注册双端组件；开启 `registration: 'page'` 后每个页面只注册与其 `renderer` 对应的一套（约束见包装层文档）。
3. 页面配置声明 `renderer: 'native'`，每个页面入口静态包一层 `SmartUIPage`，`renderer` 复用该页面的 `native / webview` 配置。组件和 `ToastInstance` / `DialogInstance` 导入及用法保持原样。

```tsx
import { SmartUIPage, Popup, Picker } from '@ray-js/smart-ui';
import pageConfig from './index.config';

export default function Page() {
  return <SmartUIPage renderer={pageConfig.renderer}><Content /></SmartUIPage>;
}
```

页面配置没有 `renderer` 字段时，可省略边界上的 `renderer`（默认 `webview`），或先在配置里显式声明 `webview`。不要为 Smart UI 新建另一份路由模式表。边界静态挂载 Dialog/Toast；Notify 如有使用，在同一边界内静态挂载相应 id 的 Notify。

完整的快速开始、HOC 包装示例、宿主校验与验收要求以 `@ray-js/smart-ui` 的 `docs/quickstart-nova.md` 与 [`README-NOVA.md`](https://github.com/Tuya-Community/ray-smart-ui/blob/release/2.x/README-NOVA.md) 为准。本底层库继续提供默认 `dist/lib` 和隔离的 `lynx/dist`、`lynx/lib`。原生小程序直接接入请参考 [快速开始（Nova）](./docs/quickstart-nova.md)。
