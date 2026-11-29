const { Buffer } = require('node:buffer');
// Build-time only: preserve the web canvas math without a browser in the app.
const fs = require('fs'), vm = require('vm'), { createCanvas, loadImage } = require('../.build-cache/artwork/node_modules/@napi-rs/canvas');
(async () => {
  const source = fs.readFileSync('../frontend/src/canvas.js', 'utf8');
  const url = source.match(/const SHEET_URL = '([^']+)'/)[1];
  const imagePath = '.build-cache/artwork/sheet.webp';
  if (!fs.existsSync(imagePath)) { const response = await fetch(url); if (!response.ok) throw Error('Artwork unavailable: ' + response.status); fs.writeFileSync(imagePath, Buffer.from(await response.arrayBuffer())); }
  const img = await loadImage(imagePath), canvas = createCanvas(390, 700);
  let resolveLoad; const loaded = new Promise(r => { resolveLoad = r; });
  class Image { set src(value) { queueMicrotask(() => { this.onload?.(); resolveLoad(); }); } get naturalWidth() { return img.width; } get naturalHeight() { return img.height; } }
  const wrap = c => { const context = c.getContext('2d'), draw = context.drawImage.bind(context); context.drawImage = (image, ...args) => draw(image instanceof Image ? img : image.canvas || image, ...args); return { canvas: c, getContext: () => context, get width() { return c.width; }, set width(v) { c.width = v; }, get height() { return c.height; }, set height(v) { c.height = v; }, getBoundingClientRect: () => ({ bottom: 700 }) }; };
  const window = { innerWidth: 390, innerHeight: 700, devicePixelRatio: 1, addEventListener() {} };
  const sandbox = { window, document: { getElementById: () => wrap(canvas), createElement: () => wrap(createCanvas(1, 1)), addEventListener() {} }, Image, performance: { now: () => 0 }, requestAnimationFrame() {}, cancelAnimationFrame() {}, Math, Float32Array };
  vm.runInNewContext(source.replace('export function', 'function') + '\ninitDotMatrixCanvas();', sandbox); await loaded;
  fs.mkdirSync('.build-cache/artwork/frames', { recursive: true });
  for (let i = 0; i < 600; i++) { window.__render(i / 30); fs.writeFileSync(`.build-cache/artwork/frames/${String(i).padStart(3, '0')}.png`, canvas.toBuffer('image/png')); }
  console.log('Rendered 600 frames from the original web canvas math.');
})();
