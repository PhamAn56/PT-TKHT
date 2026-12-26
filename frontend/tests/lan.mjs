// Run after npm run build. Output can be used offline with just Node.js.
import { build } from 'esbuild';
import { cpSync, mkdirSync } from 'node:fs';
const out = process.argv[2] || 'review-lan';
mkdirSync(out, { recursive: true });
await build({
  entryPoints: ['src/mock/mockServer.ts'],
  bundle: true,
  platform: 'node',
  outfile: out + '/mock.cjs',
});
cpSync('dist', out + '/dist', { recursive: true });
cpSync('tests/server.mjs', out + '/server.mjs');
