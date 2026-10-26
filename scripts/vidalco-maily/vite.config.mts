import path from 'node:path';
import { defineConfig } from 'vite';
import frontendConfig from '../../packages/twenty-front/vite.config';

export default defineConfig(async (environment) => {
  const config =
    typeof frontendConfig === 'function'
      ? await frontendConfig(environment)
      : frontendConfig;
  return {
    ...config,
    root: path.resolve(import.meta.dirname, 'browser'),
    server: {
      host: '127.0.0.1',
      port: 4317,
      strictPort: true,
      fs: { allow: [path.resolve(import.meta.dirname, '../..')] },
    },
    build: { outDir: '../browser-build', emptyOutDir: true },
  };
});
