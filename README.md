**English** | [简体中文](README.zh-CN.md)

# ClipStash Website

ClipStash (采页) is a local-first native macOS clipboard manager. This repository holds its bilingual (Chinese/English) website: a purely static single page with no build step and no third-party dependencies.

Live site: <https://cloudkoi.github.io/clipstash-site/>

## Local preview

```bash
npm run serve
```

Open <http://127.0.0.1:4173>.

## Tests

```bash
npm test
```

Runs `node --test` with two suites:

- `tests/site.test.mjs` checks the page structure, zh-CN/en copy alignment, image assets, pure functions, and style markers.
- `tests/browser.test.mjs` loads `tests/browser-fixture.html` in headless Chrome and checks language switching, search, copy, scenario playback, appearance switching, and the mobile layout.

Requirements: Node.js, Python 3, and Google Chrome at `/Applications/Google Chrome.app`.

## Directory layout

| Path | Purpose |
| --- | --- |
| `index.html` | Single-page structure and interactive demo |
| `content.js` | `zh-CN` and `en` copy dictionaries |
| `site-core.js` | Pure functions for language normalization, source mention parsing, record filtering, and more |
| `app.js` | Page interaction logic |
| `styles.css` | Layout, light/dark themes, responsive styles, and demo motion |
| `assets/` | Icons, social share image, and demo screenshots |
| `tests/` | Structure and browser test suites |
| `.github/workflows/pages.yml` | GitHub Pages publish workflow |

## Publishing

Pushing to `main` triggers GitHub Actions, which publishes the site files to GitHub Pages. Only `index.html`, the three scripts, `styles.css`, and `assets/` are published.

The site address is derived from the repository name. After renaming the repository or binding a custom domain, update `og:url`, `og:image`, and `canonical` in `index.html`.

## Contributing

Commit conventions, bilingual copy rules, and motion acceptance criteria are in [AGENTS.md](AGENTS.md).
