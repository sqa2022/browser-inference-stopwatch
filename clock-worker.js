// Record the actual send time independently of the inference page's event loop.
const now = () => performance.timeOrigin + performance.now();
self.onmessage = ({ data }) => {
  const armedAt = now();
  setTimeout(() => self.postMessage({ type: 'stop', sentAt: now() }), data.delayMs);
  self.postMessage({ type: 'armed', armedAt });
};
self.postMessage({ type: 'ready' });
