<!--
 * @Author: mjh
 * @Date: 2026-04-01 14:55:38
 * @LastEditors: mjh
 * @LastEditTime: 2026-08-24 11:46:40
 * @Description: 
-->
[English](./README.md) | 简体中文

# @tuya/miniapp-smart-ui

![CI status](https://github.com/Tuya-Community/miniapp-smart-ui/actions/workflows/test.yml/badge.svg) ![coverage](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/Tuya-Community/miniapp-smart-ui/release/2.x/.github/coverage/coverage-summary.json) ![npm](https://img.shields.io/npm/v/@tuya/miniapp-smart-ui) ![down](https://img.shields.io/npm/dt/@tuya/miniapp-smart-ui)

## 介绍

`@tuya/miniapp-smart-ui` 是一个**轻量、可靠的智能小程序组件库**，其基于 `vant-weapp` 实现，提供了一整套符合智能小程序移动端设计规范的 UI 组件（暂不支持微信小程序，此组件库只支持涂鸦小程序）。

## 预览

扫描下方小程序二维码，体验组件库示例。

<img src="https://images.tuyacn.com/rms-static/8bcfe810-a187-11ef-9773-6b86083026a3-1731478901009.png?tyName=v2.0.0miniapp-SmartUI.png" width="200" height="200" alt="智能小程序二维码">

## 使用之前

项目需要接入 Nova 渲染或同时支持 Nova 与 WebView 时，请先阅读 [快速开始（Nova）](./docs/quickstart-nova.md)；Ray 项目可参见 [双渲染接入概览](https://github.com/Tuya-Community/miniapp-smart-ui/blob/release/2.x/GUIDE-NOVA-WEBVIEW.md)，详细适配与构建说明见 [Nova 适配说明](https://github.com/Tuya-Community/miniapp-smart-ui/blob/release/2.x/README-NOVA.md)。

使用 Smart UI 前，请确保你已经学习过智能小程序官方的 [快速开始](https://developer.tuya.com/cn/miniapp/develop/miniapp/guide/start/smart) 和 [小程序组件介绍](https://developer.tuya.com/cn/miniapp/develop/miniapp/framework/component/intro)。

## 安装

```bash
# 通过 yarn 安装（推荐）
yarn add @tuya/miniapp-smart-ui

# 通过 npm 安装
npm i @tuya/miniapp-smart-ui
```

## 使用组件

以按钮组件为例，只需要在 JSON 文件中引入按钮对应的自定义组件即可：

```json
{
  "usingComponents": {
    "smart-button": "@tuya/miniapp-smart-ui/lib/button/index"
  }
}
```

接着就可以在 TYML 中直接使用组件：

```html
<smart-button type="primary">按钮</smart-button>
```

## 在开发者工具中预览

```bash
# 安装项目依赖
yarn

# 执行组件编译
yarn dev
```

打开 [Tuya MiniApp Tools](https://developer.tuya.com/cn/miniapp/devtools/tools)，把 `smart-ui/example` 目录添加进去就可以预览示例了。

## 基础库版本

`@tuya/miniapp-smart-ui` 从智能小程序基础库 `2.19.0` 版本开始提供稳定的支持。


## 相关链接

[SmartUI 组件库官网](https://developer.tuya.com/material/smartui?comId=help-getting-started&lang=zh)  
[MiniApp SmartUI 组件库官网](https://developer.tuya.com/material/smartui?comId=help-getting-started&appType=miniapp&lang=zh)  
[SmartUI GitHub](https://github.com/Tuya-Community/ray-smart-ui)  
[MiniApp SmartUI GitHub](https://github.com/Tuya-Community/miniapp-smart-ui)  
[小程序社区论坛](https://www.tuyaos.com/viewforum.php?f=10)   
[Ray 官网](https://developer.tuya.com/cn/miniapp)  
[Ray 物料市场](https://developer.tuya.com/material/library_oHEKLjj0/?lang=zh)   
[物料和模板对外源码集](https://github.com/Tuya-Community/tuya-ray-materials) 

## 更新日志

> 本项目遵从 [Angular Style Commit Message Conventions](https://gist.github.com/stephenparish/9941e89d80e2bc58a153)

[官网更新日志](https://developer.tuya.com/material/smartui?comId=help-changelog&appType=miniapp)  

## 开源协议

本项目基于 [MIT](https://zh.wikipedia.org/wiki/MIT%E8%A8%B1%E5%8F%AF%E8%AD%89) 协议，请自由地享受和参与开源。

