# dsh-icon

[![Listed on dsh-plugin.org](https://dsh-plugin.org/badges/listed.svg)](https://dsh-plugin.org/plugins/weidows/dsh-icon)
[![license](https://img.shields.io/github/license/Weidows/dsh-icon?style=flat-square)](LICENSE)

本项目授权 [DSH Plugin](https://dsh-plugin.org/) 收录本仓库，并在该站展示插件信息。

给 DSH 里的文件路径加图标：工具调用行（read / write / edit / apply_patch 等）、markdown 文件链接、已编辑文件卡片与审阅/预览头部、搜索/差异结果、上下文文件列表里的路径前都会显示对应文件类型的图标。工作区树里的目录图标也会跟随主题；目录折叠时，目录图标右上角显示运行中转圈动画和未读会话数（按会话的未读提示计数，子目录逐层累加），两者同时存在时合并在同一个角标里。

设置页可以按位置单独选择图标主题：全部位置、工具调用行、Markdown 链接、文件卡片/列表、工具结果/路径、工作区目录，各位置可组合不同主题或分别关闭。

## 展示

![设置页：按位置选择图标主题](docs/settings.png)

![工作区目录图标：折叠目录显示未读数字与运行中转圈](docs/workspace.png)

## 装

```bash
# from npm
dsh plugin --profile web add @weidows/dsh-icon

# from source
dsh plugin --profile web add github:Weidows/dsh-icon
```

重启 DSH，到 设置 → 文件图标 里先选位置，再点主题卡片（每张卡片带对应主题的图标预览）；选“全部位置”时点击卡片会应用到所有位置。选择保存在本地配置文件 `$DSH_HOME/dsh-icon/config.json`（默认 `~/.dsh/dsh-icon/config.json`），不再写入浏览器 localStorage；旧版浏览器设置会在首次加载时自动迁移进该文件并清理旧键。

改名说明：npm 上不带 scope 的 `dsh-icon` 是别人的包，所以这个插件发布为 `@weidows/dsh-icon`。

## 主题

| 主题 | 来源 | 许可 |
| --- | --- | --- |
| JetBrains 暗色 / 亮色 | https://github.com/fogio-org/vscode-jetbrains-file-icon-theme | MIT（SVG 归 JetBrains s.r.o.，Apache-2.0） |
| Material Icon Theme 5.41.0 | https://github.com/material-extensions/vscode-material-icon-theme | MIT |
| VSCode Icons 13.0.0 | https://github.com/vscode-icons/vscode-icons | MIT |
| Catppuccin Mocha / Latte 1.26.0 | https://github.com/catppuccin/vscode-icons | MIT |
| Symbols 0.0.26 | https://github.com/miguelsolorio/vscode-symbols | MIT |

每个主题的图标与清单取自对应扩展（VSIX），只保留用到的图标，许可文件在各 `assets/<主题>/LICENSE`。

## 开发

```bash
npm run build   # assets/* -> lib/client.js（把 SVG 内联成 base64 data URI）
npm test
```

宿主 `lib/index.js` 通过 `webServer` 注册 `/plugins/dsh-icon/config.json` 的 GET/POST 路由，读写本地配置文件；浏览器半边负责显示图标和设置页。
图标不能作为静态文件提供——客户端模块路由只服务 client*.js，所以图标在构建时内联进 client.js。

客户端 bundle 的 `window.__ModuleLoader__.load({ id })` 必须等于包名，改包名时 `src/client.js` 和 `cordis.patch.yml` 要一起改（`lib/client.js` 由 build 重新生成）。

源码调试也可以直接装本地目录：`dsh plugin --profile web add link:<本目录>`。
