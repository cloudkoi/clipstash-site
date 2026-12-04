[English](README.md) | **简体中文**

# ClipStash 官网

ClipStash（采页）是本地优先的原生 macOS 剪贴板管理器。本仓库是它的中英双语官网：纯静态单页，无构建步骤、无第三方依赖。

站点地址：<https://cloudkoi.github.io/clipstash-site/>

## 本地预览

```bash
npm run serve
```

打开 <http://127.0.0.1:4173>。

## 测试

```bash
npm test
```

运行 `node --test`，共两份用例：

- `tests/site.test.mjs` 校验页面结构、中英文案字典是否对齐、图片资源、纯函数和样式标记。
- `tests/browser.test.mjs` 用 headless Chrome 加载 `tests/browser-fixture.html`，检查双语切换、搜索、复制、场景播放、外观切换和移动端布局。

环境要求：Node.js、Python 3，以及位于 `/Applications/Google Chrome.app` 的 Google Chrome。

## 目录结构

| 路径 | 用途 |
| --- | --- |
| `index.html` | 单页结构与交互演示 |
| `content.js` | `zh-CN` 与 `en` 文案字典 |
| `site-core.js` | 语言归一化、来源提及解析和记录筛选等纯函数 |
| `app.js` | 页面交互逻辑 |
| `styles.css` | 布局、明暗主题、响应式样式和演示动效 |
| `assets/` | 图标、社交分享图和演示截图 |
| `tests/` | 结构与浏览器用例 |
| `.github/workflows/pages.yml` | GitHub Pages 发布流程 |

## 发布

推送 `main` 会触发 GitHub Actions，把站点文件发布到 GitHub Pages。只发布 `index.html`、三个脚本、`styles.css` 和 `assets/`。

站点地址由仓库名决定。更换仓库名或绑定自有域名后，需同步更新 `index.html` 中的 `og:url`、`og:image` 和 `canonical`。

## 协作约定

提交规范、双语文案规则和动效验收标准见 [AGENTS.md](AGENTS.md)。
