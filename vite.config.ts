import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

function offlineAssetManifest(): Plugin {
  return {
    name: 'offline-asset-manifest',
    apply: 'build' as const,
    async writeBundle(outputOptions, bundle) {
      const assets = Object.keys(bundle).filter(
        (fileName) => fileName.startsWith('assets/') && !fileName.endsWith('.map')
      );
      const serviceWorkerPath = path.resolve(outputOptions.dir || 'dist', 'sw.js');
      const serviceWorker = await readFile(serviceWorkerPath, 'utf8');
      const manifest = JSON.stringify(assets.map((fileName) => `/${fileName}`));
      await writeFile(
        serviceWorkerPath,
        serviceWorker.replace('const PRECACHE_URLS = [];', `const PRECACHE_URLS = ${manifest};`)
      );
    },
  };
}

const apiPort = Number(process.env.ODC_API_PORT || 4000);

export default defineConfig({
  plugins: [react(), tailwindcss(), offlineAssetManifest()],
  server: {
    proxy: {
      '/api': {
        target: `http://127.0.0.1:${apiPort}`,
        changeOrigin: true,
      },
    },
  },
});
