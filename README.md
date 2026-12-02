# Browser Inference Stopwatch

When another input arrives during a stream of browser inference, how long does the page take to process the change, and how many old predictions does it commit in the meantime? This small experiment runs a pretrained digit classifier with ONNX Runtime Web and uses an independent worker to timestamp the request for the next input.

## Run the comparison

Use Node.js 22 or later.

```sh
npm ci
npm start
```

Open `http://127.0.0.1:4173` and select **Run comparison**. The first start downloads and verifies a 26 KB model from the ONNX Model Zoo. Subsequent runs use the same local file. The server listens only on the loopback interface.

## Recorded results

On one Windows x64 machine, both browsers processed all 2,500 old predictions when the loop awaited each prediction. Yielding to a browser task after every eight predictions let the next input take effect earlier. The table shows the range over three paired trials per browser, alternating run order.

| Browser | Scheduling | Stop-message delivery | Old results committed after the worker sent the request |
| --- | --- | ---: | ---: |
| Chrome 158.0.8127.88 | Await each prediction | 135.1–151.8 ms | 2,043–2,158 |
| Chrome 158.0.8127.88 | Yield every 8 | 0.0–0.1 ms | 0 |
| Edge 158.0.4370.45 | Await each prediction | 141.5–160.8 ms | 2,058–2,182 |
| Edge 158.0.4370.45 | Yield every 8 | 0.0–0.6 ms | 0–7 |

Every trial classified the successor digit as 1. A control with one prediction and a delayed request produced zero old results after the request in both browsers. The raw records include timer delay, work count and recovery inference time. [Recorded trials](evidence/chromium-windows.json)

## What is timed

1. A fresh single-threaded WASM session warms up on two locally drawn digits and verifies both labels.
2. A dedicated clock worker arms a 30 ms timer and acknowledges it. The page starts predicting the first digit repeatedly, up to a cap of 2,500.
3. When the worker's timer fires, the worker records its actual send time and posts a change request. The page timestamps each old result immediately after accepting it into the result list. Both clocks use `performance.timeOrigin + performance.now()`.
4. The page records delivery time in its message handler, stops accepting old results and classifies the next digit in the same session.

The second variant schedules `setTimeout(0)` after every eight predictions. The worker's independent clock lets it record the request while the page is still busy. Timing the request exclusively from a callback on the page would omit that waiting time.

The measurements cover a worker message that represents a new input, sequential classifier calls, two Chromium browsers on one machine, and single-threaded WASM with the runtime's proxy worker disabled. Physical input latency, default browser configurations and cancellation of a single inference are outside the scope of these trials. Clock precision, background throttling, model cost and the choice of yield interval affect the numbers. ONNX Runtime also documents a proxy-worker option for application responsiveness. [ONNX Runtime performance guide](https://onnxruntime.ai/docs/tutorials/web/performance-diagnosis.html#enable-proxy-worker)

## Reproduce the tests

With Chrome installed, run `npm test`. To test both Chrome and Edge and save every trial, run the following command.

```sh
npm test -- --channels chrome,msedge --repeats 3 --output results.local.json
```

For a Playwright-managed Chromium installation, use `npx playwright-core install chromium` followed by `npm test -- --channels chromium`. Each run checks the model hash, warm labels, successor label, absence of old results after the page handles the request, delayed-request control, and the comparison button in the page. Timing data remains descriptive so runs on other machines can be compared without a fixed speed threshold.

The application source is licensed under MIT. [Third-party materials](THIRD-PARTY.md)
