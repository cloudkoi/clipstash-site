import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(new URL(path, `file://${root}`), 'utf8');

const translations = () => {
  const context = { globalThis: {} };
  vm.runInNewContext(read('content.js'), context);
  return context.globalThis.ClipStashContent.translations;
};

const core = () => {
  const context = { globalThis: {} };
  vm.runInNewContext(read('site-core.js'), context);
  return context.globalThis.ClipStashCore;
};

test('single page contains all required sections and language controls', () => {
  const html = read('index.html');
  for (const id of ['hero', 'workflow', 'privacy', 'download']) {
    assert.match(html, new RegExp(`id="${id}"`), `missing section: ${id}`);
  }
  assert.doesNotMatch(html, /id="faq"/);
  assert.match(html, /data-lang="zh-CN"/);
  assert.match(html, /data-lang="en"/);
  assert.match(html, /<html[^>]+lang="zh-CN"/);
  assert.match(html, /rel="apple-touch-icon"/);
  assert.match(html, /property="og:image"/);
});

test('Chinese and English translation keys have exact parity', () => {
  const content = translations();
  const zh = Object.keys(content['zh-CN']).sort();
  const en = Object.keys(content.en).sort();
  assert.deepEqual(zh, en);
  for (const key of ['nav.workflow', 'hero.title1', 'hero.primary', 'privacy.title', 'download.dmg', 'download.zip']) {
    assert.ok(content['zh-CN'][key], `missing Chinese key: ${key}`);
    assert.ok(content.en[key], `missing English key: ${key}`);
  }
});

test('every translatable HTML key exists in both languages', () => {
  const html = read('index.html');
  const content = translations();
  const keys = [...html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(keys.length > 40, 'expected a complete bilingual page');
  for (const key of keys) {
    assert.ok(content['zh-CN'][key], `missing Chinese translation: ${key}`);
    assert.ok(content.en[key], `missing English translation: ${key}`);
  }
});

test('formal page does not expose the private app repository or empty links', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /github\.com\/[^\/\s"'?#]+\/ClipStash(?=[\s"'/?#])/i);
  assert.doesNotMatch(html, /href="#"/);
  assert.match(html, /尚未经过 Apple 公证|not notarized/);
  assert.match(html, /Apple Silicon/);
});

test('the download buttons offer only the two installers with matching checksums', () => {
  const html = read('index.html');
  const files = [...html.matchAll(/href="(assets\/downloads\/[^"]+)" download/g)].map((match) => match[1]);
  assert.deepEqual(files.map((path) => path.split('.').at(-1)), ['dmg', 'zip']);
  const version = files[0].match(/^assets\/downloads\/v(\d+\.\d+\.\d+)\//)?.[1];
  assert.ok(version, 'downloads must use a versioned directory');
  const labels = translations();
  for (const dictionary of Object.values(labels)) {
    assert.equal(dictionary['download.version'].split(' ').at(-1), version);
  }
  assert.ok(html.includes('data-i18n="download.version">' + labels['zh-CN']['download.version'] + '<'));
  for (const path of files) {
    assert.ok(path.startsWith('assets/downloads/v' + version + '/ClipStash-' + version + '-'));
    const format = path.split('.').at(-1).toUpperCase();
    const bytes = readFileSync(new URL(path, `file://${root}`));
    const digest = createHash('sha256').update(bytes).digest('hex');
    assert.ok(html.includes(`<dt>${format}</dt><dd><code>${digest}</code></dd>`), `checksum mismatch for ${path}`);
  }
});

test('required local image assets exist and are non-empty', () => {
  for (const path of ['assets/icon.webp', 'assets/main-window-light.webp', 'assets/main-window-dark.webp', 'assets/feature-menu.webp', 'assets/apple-touch-icon.png', 'assets/og-image.png']) {
    const file = new URL(path, `file://${root}`);
    assert.ok(existsSync(file), `missing asset: ${path}`);
    assert.ok(statSync(file).size > 1024, `asset is unexpectedly small: ${path}`);
  }
});

test('language normalization prefers English only for English locales', () => {
  const { normalizeLanguage } = core();
  assert.equal(normalizeLanguage('en-US'), 'en');
  assert.equal(normalizeLanguage('en'), 'en');
  assert.equal(normalizeLanguage('zh-CN'), 'zh-CN');
  assert.equal(normalizeLanguage('fr-FR'), 'zh-CN');
  assert.equal(normalizeLanguage(''), 'zh-CN');
});

test('initial language uses the URL, then the remembered choice, then Chinese', () => {
  const site = core();
  assert.equal(site.resolveInitialLanguage('', ''), 'zh-CN');
  assert.equal(site.resolveInitialLanguage(null, ''), 'zh-CN');
  assert.equal(site.resolveInitialLanguage('', 'en'), 'en');
  assert.equal(site.resolveInitialLanguage('zh-CN', 'en'), 'zh-CN');
  assert.equal(site.resolveInitialLanguage('en', 'zh-CN'), 'en');
});

test('clip filtering matches content, source, and tags case-insensitively', () => {
  const { filterClips } = core();
  const clips = [
    { title: 'AppKit documentation', source: 'Safari', tags: ['URL'], text: 'developer.apple.com' },
    { title: 'Break problems into small steps.', source: 'Notes', tags: ['quotes'], text: '把复杂的问题拆成小步骤。' },
    { title: 'main-window.png', source: 'Finder', tags: ['image'], text: '' },
  ];
  assert.equal(filterClips(clips, '').length, 3);
  assert.equal(filterClips(clips, 'quotes')[0].source, 'Notes');
  assert.equal(filterClips(clips, 'SAFARI')[0].title, 'AppKit documentation');
  assert.equal(filterClips(clips, '小步骤')[0].source, 'Notes');
  assert.equal(filterClips(clips, 'not-found').length, 0);
});

test('app mentions combine with keyword filtering in Chinese and English', () => {
  const { filterClips } = core();
  const clips = [
    { title: 'AppKit documentation', source: 'Safari', sourceKey: 'safari', tags: ['URL'], text: 'developer.apple.com' },
    { title: 'Break problems into small steps.', source: 'Notes', sourceKey: 'notes', tags: ['quotes'], text: '把复杂的问题拆成小步骤。' },
    { title: 'main-window.png', source: 'Finder', sourceKey: 'finder', tags: ['image'], text: '' },
  ];
  assert.equal(filterClips(clips, '@备忘录 quotes').length, 1);
  assert.equal(filterClips(clips, '@Notes quotes')[0].sourceKey, 'notes');
  assert.equal(filterClips(clips, '@Safari')[0].sourceKey, 'safari');
  assert.equal(filterClips(clips, '@finder main')[0].sourceKey, 'finder');
  assert.equal(filterClips(clips, '@备忘录 appkit').length, 0);
});

test('stylesheet defines monochrome tokens, mobile layout, and reduced motion', () => {
  const css = read('styles.css');
  assert.match(css, /--color-ink:/);
  assert.match(css, /--color-paper:/);
  assert.match(css, /@media \(max-width: 720px\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /scroll-behavior: smooth/);
});
