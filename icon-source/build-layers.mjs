// Writes the layered icon source (SVG per layer) and a flattened preview.
// Layers are in 512-unit art space; background fill is #0F1220.
// Run from the project root with: node icon-source/build-layers.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sharp = require('sharp');

const NAVY = '#0F1220', PRIMARY = '#B8C3FF';
function cookie(cx, cy, r, lobes, amp, steps = 720) {
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const rr = r * (1 + amp * Math.cos(lobes * t));
    d += (i === 0 ? 'M' : 'L') + (cx + rr * Math.cos(t - Math.PI / 2)).toFixed(2) + ' ' + (cy + rr * Math.sin(t - Math.PI / 2)).toFixed(2);
  }
  return d + 'Z';
}
const dir = new URL('./layers/', import.meta.url).pathname;
const badge = readFileSync(dir + '01-badge.svg', 'utf8').replace('PATH_BADGE', cookie(256, 256, 196, 9, 0.055));
writeFileSync(dir + '01-badge.svg', badge);

// Flattened preview at the 512 scale, scaled to the PWA mark size (0.86 of the square, as in make-icons).
const layers = ['01-badge.svg', '02-figure.svg', '03-dot.svg'].map((f) => readFileSync(dir + f, 'utf8').trim().replace(/^<svg[^>]*>|<\/svg>$/g, ''));
const flat = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${NAVY}"/><g transform="translate(35.84 35.84) scale(0.86)">${layers.join('')}</g></svg>`;
writeFileSync(new URL('./preview-flat.svg', import.meta.url).pathname, flat);
await sharp(Buffer.from(flat), { density: 300 }).resize(1024, 1024).png().toFile(new URL('./preview-flat-1024.png', import.meta.url).pathname);
console.log('layers and preview written');
