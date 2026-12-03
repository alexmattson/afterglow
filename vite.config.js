import { defineConfig } from 'vite';

// Cross-origin isolation lets the hand detector's CPU fallback use several threads.
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
};

export default defineConfig({
  server: {
    host: true,
    port: 5173,
    headers,
    // Allow tunnel hosts (Cloudflare quick tunnels, ngrok, etc.) to reach the dev server.
    allowedHosts: ['.trycloudflare.com', '.ngrok-free.app', '.ngrok.io', '.loca.lt'],
  },
  preview: { headers },
  build: {
    target: 'es2020',
    minify: 'esbuild',
    cssMinify: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
});
