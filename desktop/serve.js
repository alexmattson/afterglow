// Serves the built web app from disk. Nothing outside `root` can be reached.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary', '.onnx': 'application/octet-stream' };
export function resolve(root, url) {
  let name; try { name = decodeURIComponent(new URL(url).pathname); } catch { return null; }
  const file = path.resolve(root, '.' + (name === '/' ? '/index.html' : name));
  return file.startsWith(path.resolve(root) + path.sep) ? file : null;
}
export async function serve(root, url) {
  const file = resolve(root, url); if (!file) return new Response('Not found', { status: 404 });
  try {
    return new Response(await readFile(file), { headers: { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless', 'Cross-Origin-Resource-Policy': 'same-origin' } });
  } catch { return new Response('Not found', { status: 404 }); }
}
