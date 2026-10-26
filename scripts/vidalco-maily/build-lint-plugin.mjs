import { build } from 'esbuild';

await build({
  entryPoints: ['packages/twenty-oxlint-rules/oxlint-plugin.ts'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: 'packages/twenty-oxlint-rules/dist/oxlint-plugin.mjs',
  define: {
    __filename: JSON.stringify('[plugin]'),
    __dirname: JSON.stringify('[plugin]'),
  },
  banner: {
    js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);",
  },
});
