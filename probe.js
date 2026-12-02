import { loadClassifier } from './model.js';

const now = () => performance.timeOrigin + performance.now();
const yieldTask = () => new Promise(resolve => setTimeout(resolve, 0));

/** One stream of sequential, warm WASM predictions. Compare rows with the same limit and delay. */
export async function runTrial({ yieldEvery = 0, delayMs = 30, limit = 2500 } = {}) {
  if (!Number.isInteger(yieldEvery) || yieldEvery < 0 || !Number.isInteger(limit) || limit < 1 || limit > 25000 || !Number.isFinite(delayMs) || delayMs < 1 || delayMs > 5000) {
    throw new RangeError('Use a nonnegative integer yield interval, 1–25,000 predictions and a 1–5,000 ms stop delay.');
  }
  const model = await loadClassifier();
  let clock;
  try {
    const beforeLabel = await model.predict('zero');
    const nextLabel = await model.predict('one');
    if (beforeLabel !== 0 || nextLabel !== 1) throw new Error(`Fixture predictions were ${beforeLabel} and ${nextLabel}.`);
    clock = new Worker(new URL('./clock-worker.js', import.meta.url), { type: 'module' });
    let stopped = false;
    let stopReceivedAt;
    let sentAt;
    let armedAt;
    let resolveArmed, rejectArmed, resolveStop, rejectStop;
    const armed = new Promise((resolve, reject) => { resolveArmed = resolve; rejectArmed = reject; });
    const stop = new Promise((resolve, reject) => { resolveStop = resolve; rejectStop = reject; });
    // Install both rejection handlers before the worker can fail to initialize.
    const signals = Promise.all([armed, stop]);
    signals.catch(() => {});
    clock.onerror = event => { const e = new Error(event.message || 'Clock worker failed'); rejectArmed(e); rejectStop(e); };
    clock.onmessage = ({ data }) => {
      if (data.type === 'ready') clock.postMessage({ delayMs });
      if (data.type === 'armed') { armedAt = data.armedAt; resolveArmed(); }
      if (data.type === 'stop') {
        stopReceivedAt = now();
        stopped = true;
        sentAt = data.sentAt;
        resolveStop();
      }
    };
    await armed;
    const start = now();
    const commits = [];
    let wrongLabels = 0;
    for (let i = 0; i < limit && !stopped; i++) {
      const label = await model.predict('zero');
      if (stopped) break;
      if (label !== beforeLabel) wrongLabels++;
      commits.push(now());
      if (yieldEvery && commits.length % yieldEvery === 0) await yieldTask();
    }
    const loopEnd = now();
    await signals;
    const recoveryStartedAt = now();
    const recoveredLabel = await model.predict('one');
    return {
      yieldEvery, limit, delayMs, warmLabels: [beforeLabel, nextLabel], recoveredLabel, wrongLabels,
      predictions: commits.length, predictionsAfterStopSent: commits.filter(t => t > sentAt).length,
      predictionsAfterStopHandled: commits.filter(t => t > stopReceivedAt).length,
      stopDeliveryMs: stopReceivedAt - sentAt, actualTimerMs: sentAt - armedAt, loopMs: loopEnd - start,
      recoveryInferenceMs: now() - recoveryStartedAt,
    };
  } finally {
    clock?.terminate();
    await model.close();
  }
}
