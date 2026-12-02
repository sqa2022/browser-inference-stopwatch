import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const target = new URL('./mnist-12.onnx', import.meta.url);
const source = 'https://huggingface.co/onnxmodelzoo/mnist-12/resolve/1cd752f4a3d818fa215aa621c78b8a10a4a1a3a5/mnist-12.onnx';
const sha256 = '5c688690f8bacf667d4c2074af5ad0646ca328d7ab03eccf944a65b320171bdd';
const digest = data => createHash('sha256').update(data).digest('hex');
let local;
try {
  local = await readFile(target);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

if (local) {
  if (digest(local) !== sha256) throw new Error('The local mnist-12.onnx has an unexpected checksum. Remove that file to fetch the pinned model.');
} else {
  const res = await fetch(source, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`Model download returned HTTP ${res.status}.`);
  const data = Buffer.from(await res.arrayBuffer());
  if (digest(data) !== sha256) throw new Error('The downloaded model has an unexpected checksum.');
  await writeFile(target, data);
  console.log(`Downloaded and verified ${data.length} bytes from the ONNX Model Zoo.`);
}
