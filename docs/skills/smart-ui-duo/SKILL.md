---
name: smart-ui-duo
description: 接入涂鸦 SmartUI iPhone Duo 专项适配包，核对依赖、导航胶囊、弹层安全区与窗口变化，并使用 clix Headless Duo 模式进行折叠、展开和横竖屏回归。当用户提到 SmartUI Duo、iPhone Duo 接入、折叠屏适配或 Duo 布局排查时使用。
---

# SmartUI Duo 接入指南

## 适用范围与执行边界

适用于使用 `@ray-js/smart-ui` 的涂鸦 Ray 小程序，以及使用 `@tuya/miniapp-smart-ui` 的涂鸦原生小程序。不适用于微信、支付宝小程序或普通 H5。

本 Skill 按「确认版本 → 接入 → 排除业务样式冲突 → 多姿态验证」执行。只写指南时，不安装依赖、不升级 clix、不启动服务；实际接入时，先读取目标项目配置和现有改动，保留他人工作，不自动提交或推送。涉及真实设备 DP 的测试须获得对应操作授权。

依赖分级：文档与依赖核对可降级；Headless 动态验收强依赖 clix。插件环境可复用 `clix-headless-serve` 的共享前置检查与实例管理规则。

### 如何复用这份 Skill

本 Skill 可通过 Ferry 安装：

```bash
# 在目标小程序项目根安装
ferry skill install smart-ui-duo --scope project

# 或安装到个人全局环境
ferry skill install smart-ui-duo --scope global
```

安装范围与投影到的客户端以 Ferry 配置为准；目标已有同名文件时先核对，不加 `--force` 覆盖他人内容。按客户端要求重新加载技能。也可手动将完整文件放到支持 Agent Skills 的客户端技能目录，具体路径以该客户端文档为准。本仓库的 `docs/skills/smart-ui-duo/SKILL.md` 是源码交付位置，本身不会自动注册为 Skill。

> 本文核验日期：2026-11-30。版本信息来自 npm；命令来自本机 clix 1.2.3 的 `--help` 与实现。本文不是已完成的真机验收报告。

## 1. 先明确：这是专项预览包

`iphone-duo` 是已发布到 npm 的 dist-tag，属于 canary 专项预览通道。它与 `latest`、`beta`、通用 `canary` 独立，不能用后几个标签替代。

截至核验日期：

| 层级 | 包名 | `iphone-duo` 指向的完整版本 |
| --- | --- | --- |
| Ray 封装 | `@ray-js/smart-ui` | `2.13.7-canary.bcodex-iphone-duo-adaptat.sfe536d3.45560757509.1` |
| 原生组件 | `@tuya/miniapp-smart-ui` | `2.13.7-canary.bcodex-iphone-duo-adaptat.s21d7a90.45559845969.1` |

上述 Ray 包的原生依赖已精确锁到上述 Duo 版本。标签未来可能移动，接入前应重新查询；需要可复现交付时锁定完整版本，不写 `^`、`~` 或仅保存标签。

```bash
npm view @ray-js/smart-ui@iphone-duo version dependencies --json --registry=https://registry.npmjs.org/
npm view @tuya/miniapp-smart-ui@iphone-duo version --json --registry=https://registry.npmjs.org/
```

不要把当前 `latest=2.13.7` 理解为默认已包含这里的全部 Duo 改动，也不要因为两个包的基础版本号相同，就认为它们是同一适配产物。

## 2. 接入安装

### Ray 项目：优先安装 Ray 封装包

快速接入当前专项标签：

```bash
yarn add @ray-js/smart-ui@iphone-duo
```

锁定本文已核验版本：

```bash
yarn add --exact @ray-js/smart-ui@2.13.7-canary.bcodex-iphone-duo-adaptat.sfe536d3.45560757509.1
```

仍从原入口导入，不增加 Duo 专用 import：

```tsx
import { NavBar, Popup } from '@ray-js/smart-ui';
```

Ray 项目一般不需要额外直接安装原生包。若项目本来就直接依赖原生包，或存在 `resolutions`，检查它们是否仍指向旧版；确需两层直接依赖时，按匹配组合锁定。

### 涂鸦原生小程序：安装原生组件包

```bash
yarn add @tuya/miniapp-smart-ui@iphone-duo
```

可复现安装：

```bash
yarn add --exact @tuya/miniapp-smart-ui@2.13.7-canary.bcodex-iphone-duo-adaptat.s21d7a90.45559845969.1
```

按项目已有组件注册流程配置，不把 Ray 使用的 `dist` 导入路径搬到原生注册里：

```json
{
  "usingComponents": {
    "smart-nav-bar": "@tuya/miniapp-smart-ui/lib/nav-bar/index",
    "smart-popup": "@tuya/miniapp-smart-ui/lib/popup/index"
  }
}
```

### 安装后检查实际依赖和产物

```bash
yarn why @ray-js/smart-ui
yarn why @tuya/miniapp-smart-ui
```

核对 `package.json`、`yarn.lock`、安装后的包版本，以及别名、直接依赖与 `resolutions`。只在原生项目中安装的包，不必执行 Ray 包的检查。

依照目标项目已有构建脚本重新生成产物；不要盲目使用本组件库的构建命令，也不要直接修改 `node_modules` 或生成目录。安装新包但仍运行旧产物，是常见的「升级没生效」。

## 3. 组件自动适配范围

Duo 专项逻辑通过 `ty.getSystemInfoSync()` 的 `model` 判断：转为小写并去除首尾空白后，匹配 `iphone19,4` 或 `iphone duo`。不是按「大屏」「iOS」或屏宽阈值直接识别所有折叠屏。

没有需要业务统一开启的公开 `duo` / `isDuo` / `foldable` prop。组件内部的 `duo*` 字段不是接入 API。

| 组件 | 已有专项适配 | 接入时仍要验证 |
| --- | --- | --- |
| NavBar | 宿主胶囊避让；展开竖屏标题及左右区域布局；首次渲染、页面返回与窗口变化时更新 | 首页与二级页、右侧按钮、长标题、固定导航及占位 |
| Popup | Duo 上下弹层、全高底部弹层及安全区相关布局 | 自定义高度、弹层位置、容器模式和业务补丁 |
| Dialog / Toast | Duo 居中定位调整 | 自定义宽度、长文案、业务覆盖样式及多个页面实例 |
| Tabs | Duo 窗口尺寸变化时重测布局 | 指示线、横向滚动、切屏后选中项和内容区域 |
| ActionSheet / Calendar 等组合弹层 | 内部使用 Popup 的场景会受对应 Popup 规则影响 | 各组件独立样式、安全区开关和弹出/内嵌模式，不能推定全部场景已验收 |

机型识别只负责进入组件专项分支；宿主仍需要提供正确的窗口、胶囊、安全区及 resize 能力。非 Duo 分支未启用这些专项逻辑，但接入后仍应做普通机型回归。

## 4. 导航栏接入与胶囊避让

### 先用默认行为，再判断是否覆盖

- `leftTextType="home"`：默认避让宿主胶囊。
- 非 `home` 模式：在展开竖屏下有标题居中处理；二级页隐藏胶囊的场景，右侧内容默认对齐原胶囊右边缘。
- 原生 NavBar 提供 `avoid-menu-button`，显式布尔值优先于自动判断。
- 不要用固定的 `right`、`padding-right` 或整屏宽度计算来重复避让。

### 当前 Ray 包的类型坑

本文所列 Ray 发布提交的 `SmartNavBarProps` **未声明 `avoidMenuButton`**，尽管原生 Duo NavBar 已有该属性；Ray 运行时封装会转换并透传 camelCase props。

因此默认推荐不显式传值，沿用自动行为。若确实需要手动控制，应先核实安装包的类型和透传实现，再使用局部扩展类型；不能假定 TypeScript 可直接通过，也不要全局关闭类型检查。

```tsx
import React from 'react';
import { NavBar } from '@ray-js/smart-ui';

// 仅适用于已核实原生属性和 Ray 透传实现的 Duo 包。
type DuoNavBarProps = React.ComponentProps<typeof NavBar> & {
  avoidMenuButton?: boolean;
};
const DuoNavBar = NavBar as React.ComponentType<DuoNavBarProps>;

// 首页：显式要求避让；通常直接使用默认行为即可。
<DuoNavBar leftTextType="home" avoidMenuButton={true} />;
```

原生写法：

```xml
<smart-nav-bar left-text-type="home" avoid-menu-button="{{ true }}" />
```

不要用 `leftTextType="home"` 假装二级页，只为调整布局；该属性同时影响左侧呈现与自动避让。`leftTextType="title"` 且未传 `title` 时，展开竖屏居中模式会把 `leftText` 放入中间标题区域，不再按普通左文案布局。`avoidMenuButton={false}` 也不是关闭所有 Duo 适配，只改变胶囊避让相关决策。

`safeAreaInsetTop`、固定导航占位与页面已有顶部 padding 必须一起核对。不要既让组件留安全区，又让页面重复加同一段顶部间距。

## 5. 常见坑与排查顺序

### 坑 1：装了错误标签，或者 Ray 与原生版本错配

**现象**：依赖写着 2.13.7，但没有 Duo 布局；本地正常、同事或 CI 不正常。

**处理**：查线上标签 → 查实际依赖树 → 查锁文件与 `resolutions` → 查最终产物。Ray 包与原生包按匹配组合使用，不随手把其中一层升级到 `latest`。更新依赖和锁文件时保留他人改动，不删除整个锁文件重新生成。

### 坑 2：沿用旧的导航、弹层 CSS 补丁

**现象**：标题偏移、右侧按钮被挤走、弹层不居中或动画异常。

**处理**：检查业务对组件根节点的 `position`、`top`、`left`、`right`、`width`、`transform` 与 `!important` 覆盖。Popup 与 Dialog 的定位和动画使用 transform，Toast 的居中也依赖定位样式。优先使用公开 props、CSS 变量或内部内容容器；业务动画尽量放到内容层。先记录旧补丁用途，只移除证实重复的补丁，不批量删除所有自定义样式。

### 坑 3：安全区补了两次，或者为了消除空白全部关掉

**现象**：按钮离底部太远，或反过来贴住手势区域。

**处理**：逐层核对页面、Popup、组合弹层和业务内容的 safe-area。不同组件的默认值不同，README、Ray 类型注释与安装包实现也可能存在差异，以实际安装版本及运行效果为准。`safeAreaInsetBottomMin` 是启用底部安全区后的最小留白参数，不是让业务再额外加一次的 padding。

不要在尚未确认安全区归属前统一设置 `safeAreaInsetBottom={false}`；也不要把内屏、外屏和横屏都写死成同一个底部像素值。

### 坑 4：自定义全高样式没有进入预期适配分支

**现象**：看起来都是全高弹层，但宽度、间距表现不同。

**处理**：当前 Popup 从样式字符串识别 `height:100%`、`100vh`、`100dvh`、`100lvh` 等全高值；不能假定 `height:calc(...)` 或只有 `min-height` 会走同一 full-height 分支。含 `position:absolute` 时不按 window popup 处理。ActionSheet、BottomSheet、Calendar 和部分键盘弹层另有排除或专用选择器，普通 Popup 的宽度规则不能直接外推。先核对实际传入样式、组件类别和容器需求，不为了命中正则强行改变页面布局语义。

### 坑 5：把整屏尺寸当成小程序内容窗口

**现象**：展开横屏内容超宽、弹层横向偏移、内部画布出现横向溢出。

**处理**：先查运行时 `windowWidth/windowHeight` 与整屏 `screenWidth/screenHeight`。Duo 可能存在受限容器和全屏模式，内容窗口不一定占满设备屏幕。布局以所在容器或实际窗口为依据，不在页面中照抄设备整屏尺寸。

不要为了让截图铺满整屏擅自改 `largeScreenDisplayMode`。容器模式属于项目/宿主配置，应按需求与对应平台指南决定。

### 坑 6：升级组件却仍缓存业务首次测量值

**现象**：启动正常，折叠/展开后列表、图表、Tabs 内容或滚动区域错位。

**处理**：SmartUI 的专项 resize 处理不替业务重算图表、列表和自定义容器。检查业务是否只在启动时读取宽高；按目标 Ray/宿主文档接入已确认的尺寸变化能力，并在生命周期结束时释放业务订阅。不要新增未经核实的 fold 事件或 lifecycle API，也不要每次切屏强制刷新整个小程序来掩盖问题。

### 坑 7：地图/视频被遮挡时把 Duo 当成唯一原因

**处理**：`fullCoverView` 面向原生层覆盖，`nativeDisabled` 面向宿主手势；它们不是 Duo 开关。只有确有原生覆盖或手势需求时才按组件文档使用，并验证关闭恢复和多个弹层并存场景。Headless 截图通过不能替代真机原生层验收。

### 坑 8：Headless 只改宽高，Duo 分支没触发

**现象**：截图尺寸像折叠屏，组件仍按普通机型工作；`fold` 提示不是 Duo 会话。

**处理**：必须使用 `--device-model "iPhone Duo"`。在本文核验的实现中，`--screen-width`、`--screen-height` 或 `--dpr` 任一自定义覆盖都会进入 Custom profile，优先于机型档案。项目 `headless.json` 中的旧 `screenWidth/screenHeight/dpr` 也要检查；不要叠加这些值再声称做了 Duo 专项验收。

### 坑 9：改了源码，只刷新页面，仍在测试旧产物

**处理**：源码或依赖改动后，用 `clix headless reload --cdp-port 9334` 按构建计划更新产物。单纯浏览器刷新或 `design reload` 不等价。原生项目应先按项目约定完成必要构建；主项目 reload 不替外部组件源码仓发包或同步产物。

reload 是冷重载，会重置页面、模块单例和运行时 mock。重新布置测试状态；不要把冷重载当成开合过程的连续性测试。

## 6. 接入交付清单

- [ ] 记录 Ray/原生实际版本、锁文件和构建来源，确认没有旧版强制覆盖。
- [ ] 在 Duo 运行时确认 `model` 和实际窗口尺寸；没有把任意大屏都识别成 Duo。
- [ ] 验证首页、二级页、长标题、右侧操作及返回后导航布局。
- [ ] 验证 Popup、ActionSheet、Dialog、Toast 和项目实际使用的组合弹层。
- [ ] 弹层打开时折叠/展开，验证定位、关闭按钮、动画与状态保持。
- [ ] 验证 Tabs 指示线、滚动和业务内容尺寸跟随窗口变化。
- [ ] 检查重复 safe-area、自定义定位/transform 和过期 CSS 补丁。
- [ ] 回归至少一款普通 iPhone；项目支持 Android 时同时回归 Android。
- [ ] 将结果区分为「通过 / 未通过 / 不适用或待人工 / 执行异常」，关联截图、DOM、版本和姿态；未执行的不写通过。
- [ ] 上线前补真机验收，覆盖胶囊、手势、键盘、原生组件和系统行为。

## 7. 最后推荐：clix Headless 的 Duo 模式

推荐把 Headless Duo 作为接入后的快速回归入口：无需打开 IDE，能在同一会话内切换折叠、展开和方向，并连接 DOM、截图与已有 replay。

### 先升级 clix 到支持 Duo 的 beta 通道

按本指南的接入基线，升级到 **clix 1.2.3 beta 通道版本**；后续更高版本应重新核对能力，不强制降级。

```bash
clix upgrade --beta
clix --version
clix headless serve --help
clix headless fold --help
```

`clix upgrade --beta` 安装的是 beta 通道当前最新版本，不保证永远精确为 1.2.3；某些构建的 `--version` 只显示 `1.2.3`，没有 beta 后缀。以安装通道和帮助中的 `iPhone Duo`、`fold`、`--orientation` 能力共同确认。

只写指南不代执行升级。升级涉及本机工具和插件变化，实际执行前确认；插件更新后按提示重新加载或重启会话。

### 启动 Duo 会话

在被测项目根执行，确认其中有 `project.tuya.json` 且 `miniprogramRoot` 非空：

```bash
# 先查看实例；复用前确认项目、设备和机型匹配，不干扰他人会话。
clix headless list --json --quiet

# 默认从展开竖屏进入。不要叠加自定义宽高或 DPR。
clix headless serve --device-model "iPhone Duo" --cdp-port 9334 --product-port 5010
```

面板需要设备数据时，在 serve 命令后追加 `--device-id <已授权设备ID>`；这里的设备 ID 是 IoT 设备身份，与模拟手机的 `--device-model` 不同。智能小程序不因选择 Duo 就必须提供设备 ID。

等待 `✅ 会话就绪` 和实际 CDP 端点后再操作。Agent 执行应使用持久终端或后台进程句柄；不额外要求用户开终端。需要 C 端登录时按运行时提示扫码，开发者 SSO 不能替代 C 端账号授权。

确认模拟机型与窗口：

```bash
clix test ty getSystemInfoSync --env headless --cdp-port 9334 --quiet
```

应核对实际结果中的 Duo model、window/screen 尺寸和安全区，而不是仅根据截图判断。

### 同一会话切换三种姿态

```bash
# 折叠：外屏
clix headless fold closed --cdp-port 9334 --quiet

# 展开：竖屏
clix headless fold open --orientation portrait --cdp-port 9334 --quiet

# 展开：横屏
clix headless fold open --orientation landscape --cdp-port 9334 --quiet
```

`fold` 只作用于已启动的 Duo 会话；它不是另起进程。实际测试按「切姿态 → 等待布局稳定 → 操作/断言 → 留证」逐项执行，不把三个命令连跑完后的一张截图当成三种姿态都已验证。应另测弹层保持打开时的切换，不中途 reload。

Headless 模式会区分受限容器与全屏配置。当前横屏受限容器档案的部分胶囊与 safe-area 参数仍需真机复核，不能把模拟数值当成硬件规范。

### 留证与回放

在当前姿态执行；切换姿态后更换输出文件名，避免覆盖证据：

```bash
clix design capture-miniapp --env headless --cdp-port 9334 \
  --output .clix/run-logs/design/duo-open-portrait.png --quiet

clix design get-dom-snapshot --env headless --cdp-port 9334 \
  --output .clix/run-logs/design/duo-open-portrait.dom.json --quiet

# 仅执行已存在的用例，替换为项目真实 case ID。
# 以下为 UI 回归示例，不需要覆盖率，且禁止测试埋点与附件自动上传。
clix test replay <caseId> --env headless --cdp-port 9334 \
  --no-coverage --disable-telemetry --quiet
```

默认小程序截图不一定是设备整屏。需要查看整屏/宿主侧栏时，先核实当前 CLI 的 `--surface device-screen` 能力与输出范围，不能把内容画布宽度与设备整屏截图像素宽度混用。

主项目源码改动后：

```bash
clix headless reload --cdp-port 9334 --quiet
```

本地接管功能页或子小程序源码也有改动时，按范围使用 `--rebuild-local=functional`、`subapp` 或 `both`，不重下外部固定依赖改变基线。

测试结束只关闭自己创建且不再需要的实例：

```bash
clix headless stop 9334 --quiet
clix headless list --json --quiet
```

多开时 `cdp-port` 和 `product-port` 都必须不同。不要使用 `stop --all`，不要抢占他人端口，也不要并发操作同一真实设备的 DP。

**推荐路径：精确锁版接入 → Headless Duo 三姿态快速回归 → 普通机型回归 → Duo 真机验收。Headless 用来提高验证效率，不代替最终真机结论。**

## 参考与核验依据

- npm：`@ray-js/smart-ui@iphone-duo`、`@tuya/miniapp-smart-ui@iphone-duo` 的版本与依赖元数据。
- SmartUI 适配源码：原生提交 `21d7a90`；重点为 `packages/common/iphone-duo.ts` 及 NavBar、Popup、Toast、Dialog、Tabs 实现与组件 README。
- Ray 封装：发布提交 `fe536d3`；重点为 `src/@types/nav-bar/index.ts`、`src/nav-bar/NavBar.ts` 与 `src/common/withReactProps.tsx`。
- clix 1.2.3：`headless serve/fold/reload/stop`、`test ty/replay`、`design capture-miniapp/get-dom-snapshot` 的帮助与 Duo profile 实现。
- 本指南基于上述公开组件包及已核验工具能力编写，不替代宿主适配规范与真机验收。涉及受限平台文档时，应在获得访问授权后另行对照，不将受限内容放入公开 Skill。
