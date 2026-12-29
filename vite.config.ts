import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, Plugin } from 'vite';

const APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbxbNQhk25YBi4brP4bVI3A-hPWqlpuKfsp5Px3_wzTHQFCYPMszd01jfSZXtb539aLD/exec?token=r3Xd7hrcXdHWAFmzNEXxIj3o8fEucdtDzFcjuslJ&view=all';

function sheetsProxyPlugin(): Plugin {
  return {
    name: 'sheets-proxy',
    configureServer(server) {
      server.middlewares.use('/api/data', async (_req, res) => {
        try {
          const apiRes = await fetch(`${APPS_SCRIPT_URL}&_t=${Date.now()}`, { cache: 'no-store' });
          const text = await apiRes.text();
          if (!apiRes.ok) res.statusCode = apiRes.status;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.end(text);
        } catch (err: any) {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ erro: err?.message || 'Proxy error' }));
        }
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/data', async (_req, res) => {
        try {
          const apiRes = await fetch(`${APPS_SCRIPT_URL}&_t=${Date.now()}`, { cache: 'no-store' });
          const text = await apiRes.text();
          if (!apiRes.ok) res.statusCode = apiRes.status;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.end(text);
        } catch (err: any) {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ erro: err?.message || 'Proxy error' }));
        }
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [sheetsProxyPlugin(), react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
