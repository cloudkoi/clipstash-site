# ClipStash 官网仓库协作指南

适用范围：本仓库（ClipStash 双语官网，纯静态单页，独立于 ClipStash 主应用仓库）。

<!-- CODEGRAPH_START -->
## CodeGraph

仓库根目录存在 `.codegraph/` 时，定位或理解代码前先用 CodeGraph，再使用 `rg`、`find` 或直接读文件。

- 优先用 MCP 工具 `codegraph_explore` 查询相关源码和调用路径。可在查询中指定文件或符号，查看带行号的当前源码。工具延迟加载时，先按名称查找。
- 也可以在终端运行 `codegraph explore "<符号名称或问题>"`。
- 根目录没有 `.codegraph/` 时跳过 CodeGraph，由用户决定是否建立索引。
<!-- CODEGRAPH_END -->

## 开始工作

1. 先看 `git status --short` 与相关差异，保留已有修改，不覆盖、回退或提交无关内容。
2. 无构建步骤、无打包器；页面由 `index.html` + `content.js` + `site-core.js` + `app.js` + `styles.css` 组成，改动后用 `npm test` 验证。

## 目录与职责

| 路径 | 用途 |
| --- | --- |
| `index.html` | 单页结构、交互演示和顶部 SVG sprite（供 `#i-*` 引用） |
| `content.js` | `zh-CN` 与 `en` 的文案字典，两套字典使用相同的键 |
| `styles.css` | 页面布局、明暗主题、响应式样式和演示动效 |
| `site-core.js` | 语言归一化、应用提及解析和剪贴板记录筛选等纯函数 |
| `app.js` | 双语切换、搜索和复制、场景播放、图片文字示例及设置预览 |
| `tests/` | `site.test.mjs` 校验结构、字典、资产和纯函数；`browser.test.mjs` 用 headless Chrome 运行 `browser-fixture.html` |
| `assets/` | 图标、社交分享图和演示截图 |
| `.github/workflows/pages.yml` | 推送 `main` 时把站点文件发布到 GitHub Pages |

## 文案与双语

- 新增或重命名翻译键时，同步更新 `content.js` 中的 `zh-CN` 和 `en`，并保持占位符一致。同步更新 `index.html` 中的中文默认文本或属性值。`data-i18n`、`data-i18n-placeholder` 和 `data-i18n-aria` 分别对应正文、输入占位符和无障碍名称。
- 界面标题句末不加句号；正文与复刻界面中的示例内容保留原有标点。
- 复刻界面里的记录、片段均为虚构示例，不得写入真实用户数据。

## 工作流与设置演示

- `setupStory()` 管理找回、按来源搜索和收藏三个场景。场景单选控件通过 `aria-controls` 指向面板，当前场景是唯一可见的面板。手动选场景会暂停自动切换，最后一个场景提供重播。
- 自动切换只在页面可见，且场景完全进入顶栏下方的视口或铺满该区域时计时。首场景的 CSS 动效要求场景完全可见。修改编排时保留这些门槛和 `prefers-reduced-motion` 行为，并验证滚出视口与重新进入时的播放表现。
- 设置预览的外观选项更新根元素的 `data-appearance`、浏览器主题色和主窗口预览图。更新设置入口时，同步校对标签、面板和跳转控件的关联。

## 验证命令与完成标准

| 命令 | 用途 |
| --- | --- |
| `npm test` | 运行 `node --test`，覆盖字典、资产、纯函数、浏览器交互和移动端布局 |
| `npm run serve` | 本地预览 `http://127.0.0.1:4173`（`python3 -m http.server 4173`） |

- 浏览器用例使用 `python3` 启动临时 HTTP 服务，并调用 `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`。运行环境需提供这两个程序。
- 浏览器 fixture 在 Chrome 虚拟时间内检查自动切换、手动切换、双语、搜索、复制、外观和移动端布局。检查交互时断言可观察状态，动效截图按指定相位采集。
- 动效相位验收用 `panel.getAnimations({ subtree: true })` 暂停并设置 `currentTime` 后截图；不要凭空等待毫秒数。
- 声称改动生效前必须有本轮实际运行的测试或探针证据；不要把编译通过写成交互验收通过。

## 提交与发布边界

- 提交遵循 Conventional Commits：`type(scope): imperative summary`，标题、正文与页脚全部使用英文；主题简短、单一关注点，scope 可省略；破坏性变更用 `!` 或 `BREAKING CHANGE:` 页脚说明。
- 改动 `styles.css`、`content.js`、`site-core.js`、`app.js` 后，同步递增 `index.html` 四个资源标签的缓存参数 `?v=YYYYMMDD+序号`。
- 远程 `origin` 为公开仓库 `git@github-cloudkoi:cloudkoi/clipstash-site.git`，站点地址 `https://cloudkoi.github.io/clipstash-site/`，路径区分大小写。
- 推送 `main` 会触发 `.github/workflows/pages.yml` 自动发布，只上传 `index.html`、三个脚本、`styles.css` 和 `assets/`；`tests/`、`AGENTS.md` 不发布。发布后立刻对所有人可见，未经用户明确要求不推送。
- 站点地址由仓库名决定。更换仓库名或绑定自有域名后，同步更新 `index.html` 的 `og:url`、`og:image` 和 `canonical`。
- 声明已上线前，确认站点地址返回 200；不要在交付说明中宣称已公证。
