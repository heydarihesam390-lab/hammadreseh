import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

const pkg = JSON.parse(readFileSync('./package.json', 'utf8'));

/** Recursively list files in /public so they can be precached. */
function listPublic(dir = 'public'): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listPublic(full));
    else out.push('/' + relative('public', full).replace(/\\/g, '/'));
  }
  return out;
}

/**
 * Tiny, dependency-free service-worker generator.
 * Emits /sw.js with a precache manifest of every hashed build asset plus
 * public files. The cache name is derived from the asset list, so each
 * deploy activates a fresh cache and cleans the old one.
 */
function serviceWorker(): Plugin {
  return {
    name: 'hammadreseh-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      const assets = Object.keys(bundle)
        .filter((f) => !f.endsWith('.map'))
        .map((f) => '/' + f);
      const files = Array.from(new Set(['/', '/index.html', ...assets, ...listPublic()])).filter(
        (f) => f !== '/sw.js' && !f.endsWith('.DS_Store'),
      );
      const version = createHash('sha1').update(files.join('|')).digest('hex').slice(0, 10);
      const template = readFileSync('src/sw-template.js', 'utf8');
      const source = template
        .replace('__PRECACHE__', JSON.stringify(files))
        .replace('__VERSION__', version);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  plugins: [react(), serviceWorker()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: { host: '0.0.0.0', port: 5173, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
  build: {
    target: 'es2021',
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          motion: ['motion/react'],
        },
      },
    },
  },
});
