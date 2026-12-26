// Standalone review only. The production Vite entry and API routing stay unchanged.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
const out = process.argv[2] || 'review';
fs.mkdirSync(out, { recursive: true });
const test = process.argv.includes('--test');
const prelude = fs.readFileSync('tests/review-entry.jsx', 'utf8');
const result = await build({
  stdin: { contents: prelude, loader: 'jsx', resolveDir: process.cwd() },
  bundle: true,
  write: false,
  jsx: 'automatic',
  minify: true,
  define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"production"', TEST: JSON.stringify(test) },
  plugins: [
    {
      name: 'offline',
      setup(b) {
        b.onLoad({ filter: /App\.tsx$/ }, (args) => ({
          contents: fs.readFileSync(args.path, 'utf8').replaceAll('BrowserRouter', 'HashRouter'),
          loader: 'tsx',
          resolveDir: path.dirname(args.path),
        }));
      },
    },
  ],
});
for (const mode of ['Mobile', 'Desktop', 'Gio_hang']) {
  const html =
    '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Bia hơi · ' +
    mode.replace('_', ' ') +
    '</title><style>' +
    fs.readFileSync('src/styles.css', 'utf8') +
    '</style><body data-mode="' +
    mode +
    '"><div id="root"></div><script>' +
    result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') +
    '</script></body></html>';
  fs.writeFileSync(path.join(out, mode + '_4UC.html'), html);
}
