// Composes the book+letter layers into a flat preview (same 0.86 framing as the PWA icon).
// Run: node icon-source/build-book-letter-preview.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sharp = require('sharp');
const dir = new URL('./layers-book-letter/', import.meta.url).pathname;
const names = ['01-book-glass.svg', '03-dot.svg'];
const inner = names.map((n) => readFileSync(dir + n, 'utf8').trim().replace(/^<svg[^>]*>|<\/svg>$/g, '')).join('');
const flat = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#0F1220"/><g transform="translate(35.84 35.84) scale(0.86)">${inner}</g></svg>`;
writeFileSync(new URL('./preview-book-letter.svg', import.meta.url).pathname, flat);
await sharp(Buffer.from(flat), { density: 300 }).resize(1024, 1024).png().toFile(new URL('./preview-book-letter-1024.png', import.meta.url).pathname);
console.log('preview written');
