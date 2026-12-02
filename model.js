import * as ort from './node_modules/onnxruntime-web/dist/ort.wasm.min.mjs';

ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = new URL('./node_modules/onnxruntime-web/dist/', import.meta.url).href;

// Original test inputs. A pixel is grayscale ink sampled around a polyline.
const strokes = {
  zero: [[13, 4], [17, 4], [20, 8], [20, 15], [17, 21], [14, 24], [10, 23], [8, 19], [8, 13], [10, 7], [13, 4]],
  one: [[11, 8], [15, 5], [14, 12], [13, 19], [12, 24]],
};

function distance(x, y, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}

function image(points) {
  return Float32Array.from({ length: 28 * 28 }, (_, i) => {
    let shortest = Infinity;
    for (let j = 1; j < points.length; j++) {
      shortest = Math.min(shortest, distance(i % 28, Math.floor(i / 28), points[j - 1], points[j]));
    }
    return Math.max(0, Math.min(1, 1.9 - shortest));
  });
}

export async function loadClassifier() {
  const session = await ort.InferenceSession.create(new URL('./mnist-12.onnx', import.meta.url).href, {
    executionProviders: ['wasm'],
  });
  const inputs = Object.fromEntries(Object.entries(strokes).map(([key, points]) => [
    key, new ort.Tensor('float32', image(points), [1, 1, 28, 28]),
  ]));
  return {
    async predict(key) {
      const outputs = await session.run({ [session.inputNames[0]]: inputs[key] });
      const output = outputs[session.outputNames[0]];
      const values = output.data;
      let label = 0;
      for (let i = 1; i < values.length; i++) if (values[i] > values[label]) label = i;
      output.dispose();
      return label;
    },
    async close() {
      for (const input of Object.values(inputs)) input.dispose();
      await session.release();
    },
  };
}
