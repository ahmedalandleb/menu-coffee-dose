// Static site: no bundling. Copy the site into dist/ (Vercel's output folder).
import { cpSync, rmSync, mkdirSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
for (const p of ['index.html', 'css', 'js', 'assets', 'vendor']) cpSync(p, `dist/${p}`, { recursive: true });
console.log('dist ready');
