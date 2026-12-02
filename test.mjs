import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { startServer } from './server.mjs';

const { values } = parseArgs({ options: {
  channels: { type: 'string', default: 'chrome' },
  repeats: { type: 'string', default: '3' },
  output: { type: 'string' },
} });
const repeats = Number(values.repeats);
assert.ok(Number.isInteger(repeats) && repeats >= 1 && repeats <= 20, 'Use 1–20 paired trials.');
const channels = values.channels.split(',');
assert.ok(channels.every(c => ['chrome', 'msedge', 'chromium'].includes(c)), 'Choose chrome, msedge or chromium.');
const model = await readFile(new URL('./mnist-12.onnx', import.meta.url));
const modelSha256 = createHash('sha256').update(model).digest('hex');
assert.equal(modelSha256, '5c688690f8bacf667d4c2074af5ad0646ca328d7ab03eccf944a65b320171bdd');
const report = { dateUTC: new Date().toISOString(), platform: process.platform, architecture: process.arch,
  runtime: JSON.parse(await readFile(new URL('./node_modules/onnxruntime-web/package.json', import.meta.url))).version,
  provider: 'wasm', threads: 1, runtimeProxy: false, modelSha256, browsers: [] };

function checkTrial(r) {
  assert.deepEqual(r.warmLabels, [0, 1]);
  assert.equal(r.recoveredLabel, 1);
  assert.equal(r.wrongLabels, 0);
  assert.equal(r.predictionsAfterStopHandled, 0);
  assert.ok(r.predictions >= 0 && r.predictions <= r.limit);
  assert.ok(r.predictionsAfterStopSent >= 0 && r.predictionsAfterStopSent <= r.predictions);
  assert.ok(Number.isFinite(r.stopDeliveryMs) && r.stopDeliveryMs >= -1, 'Allow for cross-context timer precision.');
  assert.ok(r.actualTimerMs >= r.delayMs - 2);
}

const server = await startServer();
try {
  for (const channel of channels) {
    const browser = await chromium.launch({ channel, headless: true });
    try {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(`http://127.0.0.1:${server.address().port}`);
      const run = options => page.evaluate(async options => (await import('./probe.js')).runTrial(options), options);
      const control = await run({ yieldEvery: 0, delayMs: 100, limit: 1 });
      checkTrial(control);
      assert.equal(control.predictions, 1);
      assert.equal(control.predictionsAfterStopSent, 0);
      const batches = [];
      for (let i = 0; i < repeats; i++) {
        const pair = [];
        for (const yieldEvery of (i % 2 === 0 ? [0, 8] : [8, 0])) {
          const r = await run({ yieldEvery });
          checkTrial(r);
          pair.push(r);
          console.log(channel, i + 1, 'yield', yieldEvery, 'stop (ms)', r.stopDeliveryMs.toFixed(1), 'old after request', r.predictionsAfterStopSent, 'predictions', r.predictions);
        }
        batches.push(pair);
      }
      await page.getByRole('button', { name: 'Run comparison' }).click();
      await page.getByText('Comparison complete.').waitFor({ timeout: 60000 });
      assert.equal(await page.locator('tbody tr').count(), 2);
      assert.deepEqual(errors, []);
      report.browsers.push({ channel, version: browser.version(), control, batches, uiPassed: true });
    } finally {
      await browser.close();
    }
  }
} finally {
  await new Promise(resolve => server.close(resolve));
}
if (values.output) await writeFile(values.output, JSON.stringify(report, null, 2) + '\n');
