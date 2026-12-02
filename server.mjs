import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const publicFiles = new Set(['index.html', 'style.css', 'app.js', 'clock-worker.js', 'model.js', 'probe.js', 'mnist-12.onnx']);
const runtimeAsset = /^node_modules\/onnxruntime-web\/dist\/(ort\.wasm\.min\.mjs|ort-wasm-simd-threaded(\.(asyncify|jsep|jspi))?\.(wasm|mjs))$/;
const mime = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm' };

export function startServer(port = 0) {
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
    if (req.method !== 'GET' || (!publicFiles.has(path) && !runtimeAsset.test(path))) {
      res.writeHead(404).end();
      return;
    }
    const file = new URL(path, import.meta.url);
    try {
      const info = await stat(file);
      res.writeHead(200, { 'Content-Type': mime[path.split('.').at(-1)] || 'application/octet-stream', 'Content-Length': info.size });
      createReadStream(file).on('error', () => res.destroy()).pipe(res);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolveReady, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolveReady(server));
  });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const server = await startServer(Number(process.env.PORT || 4173));
  console.log(`Open http://127.0.0.1:${server.address().port}`);
}
