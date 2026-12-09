import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const freePort = () => new Promise((resolve, reject) => {
  const server = createServer();
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => {
    const address = server.address();
    server.close(() => resolve(address.port));
  });
});
const waitFor = async (fn, timeout = 8000) => {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      const value = await fn();
      if (value) return value;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('Timed out waiting for local website server');
};

const runChrome = (args) => new Promise((resolve, reject) => {
  const chrome = spawn(chromePath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  chrome.stdout.on('data', (chunk) => { stdout += chunk; });
  chrome.stderr.on('data', (chunk) => { stderr += chunk; });
  chrome.on('error', reject);
  chrome.on('exit', (code) => code === 0 ? resolve({ stdout, stderr }) : reject(new Error(`Chrome exited ${code}\n${stderr}`)));
});

test('browser language, search, copy, and mobile layout work end to end', { timeout: 30000 }, async (t) => {
  const port = await freePort();
  const profile = mkdtempSync(join(tmpdir(), 'clipstash-site-'));
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
  t.after(() => {
    server.kill('SIGTERM');
    rmSync(profile, { recursive: true, force: true });
  });
  await waitFor(async () => (await fetch(`http://127.0.0.1:${port}/`)).ok);

  const { stdout } = await runChrome([
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--dump-dom', '--virtual-time-budget=24000', `--user-data-dir=${profile}`,
    `http://127.0.0.1:${port}/tests/browser-fixture.html`,
  ]);
  const match = stdout.match(/<pre id="result" data-result="(pass|fail)">([\s\S]*?)<\/pre>/);
  assert.ok(match, 'browser fixture did not produce a result');
  const checks = JSON.parse(match[2]);
  assert.equal(match[1], 'pass', JSON.stringify(checks.filter(check => !check.pass), null, 2));
  t.diagnostic(`${checks.length} browser checks passed`);
});
