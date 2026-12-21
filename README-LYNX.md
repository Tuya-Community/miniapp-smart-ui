# Smart UI Nova（Lynx）适配

> 原生小程序快速上手见 [快速开始（Nova）](./docs/quickstart-nova.md)（[English](./docs/quickstart-nova.en.md)）；Ray 项目接入见 [Ray 双渲染接入概览](./GUIDE-LYNX-WEBVIEW.md)。

在 Lynx 下，通过 `custom-class`、`icon-class` 等属性透传 Smart UI 内部类名来复用其伪元素装饰不受支持。

## 同行排列按钮和标签

Lynx 没有 WebView 的 inline 流式布局。Button、Tag 等组件可以按内容收窄，同组组件需要并排时，请在业务页面用一层容器包住它们，并为容器设置以下样式：

```css
.actions {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
}
```

其中 `flex-wrap: wrap` 用于空间不足时换行。只需单行时可以省略。

iPhone Duo 的部分底部 Popup 宽度与留白适配依赖 `:has()` 排除业务键盘弹层，这些规则在 Lynx 页面不生效，对应场景沿用未套用这些规则时的手机布局。

### 让动态文字保持同行

在 Ray JSX 中，`<View>内容 {n}</View>` 里的固定文字和表达式会生成相邻的文本节点。Lynx 可能把这两段文字排成两行。需要同行显示时，可以用模板字符串生成一个文本值，或把整段文字放进同一个 `Text`：

```tsx
import { Text, View } from '@ray-js/ray';

const withTemplate = <View>{`内容 ${n}`}</View>;
const withText = <View><Text>内容{n}</Text></View>;
```

需要保留固定文字与变量之间的空格时，推荐模板字符串。

## Picker 的 WebView 遮罩重置

`smart-lynx-picker-columns` 是 Picker 和 DatetimePicker 在 Lynx 列容器上的公开稳定类名，可用于把业务的全局遮罩重置限制在 WebView。Android Lynx 宿主可能将 `mask-image: none` 绘制为空遮罩，导致时间列不可见。已有全局重置的项目可以用以下选择器隔离两端。

```css
.smart-picker__columns:not(.smart-lynx-picker-columns) {
  -webkit-mask-image: none !important;
  mask-image: none !important;
}
```

## 字重

Smart UI 的 Lynx 构建会按 CSS 字重匹配顺序，将数值映射到原生的 100–900 整百档位，例如 `399 → 300`、`450 → 500`、`550 → 600`。组件样式和 `var()` 中的数字回退值适用同一规则。WebView 沿用原样式。

组件的运行时样式经过 Smart UI 的 `decorate` 时，`font-weight` 和对应的主题变量会应用同一规则。业务页面样式、宿主主题和其他绕开该路径的属性可直接使用整百值，例如 `--battery-text-font-weight: 600`。

在已验证的 iPhone X Lynx 宿主上，内联样式引用缺失的变量时，渲染器可能忽略数值回退。需要稳定呈现指定字重时，可直接赋整百值、定义变量，或使用静态样式表中的回退。

Battery 沿用 `Manrope, sans-serif`。iPhone X 的 WebView 实测用了 Manrope 的 bold 字面。该机型的 Lynx 宿主中，指定 Manrope 时 400 和 700 的字形一致，宿主提供的有效字重可能因渲染器而异。

## 宿主安全区

- NavBar 的内容高度优先取业务设置的 `--nav-bar-height`，其次取宿主的 `--app-device-navbar-height`，缺失时使用组件默认的 `46px`。启用顶部安全区时，外框和固定占位额外计入宿主的 `--app-device-status-height`，缺失时使用 `20px`。
- GoodsAction、Tabbar 在启用底部安全区时，从 `env(safe-area-inset-bottom)` 取得 padding 和外框补偿。底栏保持原有内容高度，宿主没有底部安全区时不增加高度。
- 底部 Popup 默认用 `calc(env(safe-area-inset-bottom) + 16px)` 从 Lynx 视口取得底部留白。调用方指定的最小间距大于 16 px 时，适配层用隐藏节点测量 `env()`，取「测量值加 16 px」和「最小间距」两者中较大的值。符合测量条件的 Popup 共享结果，窗口变化时重新测量。

## 包和仓库的关系

本仓库发布 `@tuya/miniapp-smart-ui`，提供小程序组件。Ray 业务使用 `@ray-js/smart-ui`，由包装层按页面选择组件产物。

## 双端隔离

| 范围 | WebView | Lynx |
| --- | --- | --- |
| 源码 | `packages/`，保持 main 原样 | `lynx/overrides/` + 独立构建转换 |
| 产物 | 原有 `dist/`、`lib/` | `lynx/dist/`、`lynx/lib/` |
| 原构建 | 原 `build/compiler.js` 不变 | `yarn build:lynx` |
| 小程序直接接入 | 原路径不变 | 显式引用 `/lynx/lib/<组件>/index` |
| IndexBar | 使用页面滚动 | 使用内部竖向 ScrollView。推荐父容器定高，默认以组件顶部到页面可视区底部的距离为高度上限。 |

`build/lynx.cjs` 先从原目录构建独立工作副本，再应用 Lynx 专用实现；不原地改写
原组件，也不把两端 Less 混到同一入口。`lynx/webview-baseline.json` 校验原源码和
已构建 WebView 文件的 SHA-256。修改 main 基线时应重新审查并更新该清单，不能
通过删除校验绕过差异。

## 覆盖范围

构建在 `lynx/.generated/components.json` 记录组件及内部子组件的名称、依赖和覆盖文件。可用 `yarn inventory:lynx` 单独生成清单。真机验收按场景记录。

- 统一：真实 Text、文字样式变量、首末项与空内容判断、实际边框节点、Flex 栅格、滚动容器。
- Icon：普通图片仍用 Image；图标库名称、SVG URI、SVG path 转成完整 SVG 片段，用现有 `svg-render` / `SvgRender`。
- Loading：真实节点绘制圆环 / 八段旋转，不依赖 WebKit mask。
- Switch：保留属性及事件，统一圆点定位，补齐 border-box 的实际总尺寸。
- Picker / DatetimePicker：真实文字、有限可见行、禁用项、循环、单位、程序设置、父子列接口；去掉 WXS DOM 修改和三维伪元素文字。选中框改成实际边缘节点。Lynx 列通过 `pan-intercept-direction=1` 和 `pan-intercept-scope=1` 隔离祖先纵向原生滚动。禁用列和空列不拦截。
- IndexBar：推荐给直接父容器设置可视区内的明确高度（例如 `height: 320px`），用来控制内部滚动区域的大小。父级未定高时，默认以组件顶部到页面可视区底部的距离为高度上限。侧栏跟随组件视口，`stickyOffsetTop` 从组件视口顶边计算。直接把 IndexBar 放在父容器内，避免嵌套另一个纵向 ScrollView。
- Slider / NormalSlider：独立逻辑层手势，保留范围、步长、方向和事件；处理取消、多指、异步测量、页面隐藏与销毁。React 单值 Slider 继续使用已适配的 TySlider。
- Popup / Overlay / Dialog / ActionSheet / BottomSheet / Toast：遮罩低于内容；快速切换清理旧动画；嵌套原生锁按持有者计数；关闭、隐藏和销毁清理。
- Circle：用现有 SvgRender 替换 RJS canvas，保留模式、进度、渐变、颜色、圆角线帽和线宽。
- Image：保留加载、错误、占位及事件；位图 `tintColor` 使用原生 Image 的 `tint-color`，不隐藏位图或创建 CSS URL Mask，缩放仍由原 `fit` / `mode` 控制。颜色从宿主主题变量、ConfigProvider 和嵌套 `var()` 回退解析；业务私有 CSS 变量应通过 ConfigProvider 提供，或在 `var()` 中声明具体回退值。可解析的 SVG data URI 使用 `svg-render`，单色图显式改色、多色图保留各路径颜色；远程 SVG / base64 SVG 暂保留原图，不传位图原生 tint。 Lynx 位图的 `load.detail.width/height` 为宿主解码尺寸，保留原图宽高比，取整时可能有微小差异。需要原图像素尺寸时，可对宿主可访问的图片调用 `ty.getImageInfo`，或使用资源元数据。
- Field：`maxlength=-1` 保留公开属性和 JS 不限长语义，Lynx 原生 input/textarea 使用安全正上限 `1000000000`，避开当前安卓负数及 INT_MAX 边界问题；显式 0/正数保持原值。业务自行校验时仍需在事件层保留限制。
- ConfigProvider：与 SVG/Loading 的颜色刷新关联，复用原深浅色变量与覆盖顺序。
- 其余组件保留原逻辑层，在独立模板、样式及依赖闭包内做公共适配。

## 本地构建与检查

请先安装锁定的依赖。`yarn build` 生成 WebView 与 Lynx 产物并核对 npm 归档清单。Lynx 构建会校验已生成的 WebView 文件。

```bash
yarn build
yarn verify:package
yarn test:package
yarn test:lynx
yarn test:lynx:render
```

WebView 回归使用 `yarn test --runInBand`。`test:lynx` 会先重建 Lynx 产物。挂载测试用 SvgRender 替身校验传参，实际 SVG 绘制由真机验证。

真实编译完整 70 组件树：

```bash
SMART_UI_MINIPACK_ROOT=/本机/node_modules/@tuya-miniapp/minipack yarn build:lynx:fixture
```

工程和输出在 `lynx/.generated/`，独立于原示例目录。命令不推包、不操作设备、不调用设备 DP。

## 原生小程序接入

在页面 JSON 的 `usingComponents` 中指定本页渲染器对应的组件路径。比如 Lynx 页面使用以下配置。

```json
{
  "usingComponents": {
    "smart-popup": "@tuya/miniapp-smart-ui/lynx/lib/popup/index",
    "smart-picker": "@tuya/miniapp-smart-ui/lynx/lib/picker/index"
  }
}
```

WebView 页面使用 `@tuya/miniapp-smart-ui/lib/<组件>/index`。工程仍需声明页面的渲染器，组件属性和事件沿用组件文档。

原生小程序直接引用 Lynx 入口时，如组件包含默认 / 具名插槽，可传
`lynx-has-default-slot`、`lynx-slot-names` 帮助判断空内容；不传时保留内容，避免误删。
Ray 包装层和库内部组件调用会补充这些元数据。

## 扩展构建与适配

- `lynx*` 模板契约。构建会检查 Lynx WXML 插值里的 `lynx*` 标识符及模板绑定的 Lynx 事件处理方法。新增引用时，在对应组件的最终注册定义中声明数据、属性或方法，或使用公共注入、对应 adapter 的声明。构建在写入模板前报告缺失字段。
- 原生布局属性冲突。Smart UI 的 `position` 和 `direction` 与 Lynx 原生布局属性同名，直接传递会触发 Lynx 1301 错误，随后可能发生原生 SIGSEGV。Lynx 构建改用 `lynxPosition`、`lynxDirection`，并生成 `lynx/native-layout-props.json` 供 Ray 构建使用。业务组件继续接收原公开属性。
- Icon 绘制。`lynx/overrides/lynx-runtime/icon-visual.ts` 同时编译为 `icon/visual.wxs`。代码应使用 WXS 可执行的 ES5 子集。正则使用 `new RegExp(...)`，构建会改为 WXS 的 `getRegExp(...)`，并检查替换次数。修改供 WXS 调用的函数时，同步更新构建的导出映射。

## 宿主兼容性与排查

- Picker 或 DatetimePicker 时间列不可见时，检查页面渲染器、组件入口和业务全局遮罩规则。
- Lynx 构建会过滤 `text-align: justify` 等宿主不支持的声明。Dialog 的两端对齐、Toast 的连续空格或长单词、复杂业务样式等，请按目标宿主验收。
- 首次接入在目标 iOS 和 Android 宿主分别检查深浅主题、长文案、大屏、首次显示和退出重进，以及 SVG、位图着色、滚轮惯性和弹层的关闭路径。含播放器或地图的页面还需检查原生层遮挡与触摸。

## 关系组件的首帧

Ray 的 Lynx 包装会为 RadioGroup、CheckboxGroup 和 Grid 的子项提供首帧数据，减少挂载后的重复渲染。直接使用 miniapp 组件时，初始同步继续通过组件关系执行。后续父级属性与子项顺序变化仍由组件关系处理。
