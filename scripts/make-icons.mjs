// Generates PWA icons from a single vector mark. Run: npm run icons
import sharp from 'sharp';
import { writeFileSync, mkdirSync } from 'node:fs';

function cookie(cx, cy, r, lobes, amp, steps = 720) {
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const rr = r * (1 + amp * Math.cos(lobes * t));
    const x = cx + rr * Math.cos(t - Math.PI / 2);
    const y = cy + rr * Math.sin(t - Math.PI / 2);
    d += (i === 0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2);
  }
  return d + 'Z';
}

const NAVY = '#0F1220';
const PRIMARY = '#B8C3FF';
const MINT = '#7ED8C4';

function mark(scale = 1) {
  // Student reading an open book, drawn on a 512 grid and scaled about the centre.
  const s = scale;
  const tr = `translate(${256 - 256 * s} ${256 - 256 * s}) scale(${s})`;
  return `
  <g transform="${tr}">
    <path d="${cookie(256, 256, 196, 9, 0.055)}" fill="${PRIMARY}"/>
    <circle cx="256" cy="196" r="40" fill="${NAVY}"/>
    <path d="M250 268 C214 244 170 238 132 246 L132 352 C172 346 214 354 250 380 Z" fill="${NAVY}"/>
    <path d="M262 268 C298 244 342 238 380 246 L380 352 C340 346 298 354 262 380 Z" fill="${NAVY}"/>
    <circle cx="352" cy="150" r="20" fill="${MINT}"/>
  </g>`;
}

const anyIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="120" fill="${NAVY}"/>${mark(0.86)}</svg>`;
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${NAVY}"/>${mark(0.68)}</svg>`;
const monochrome = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${mark(0.68).replaceAll(PRIMARY, '#fff').replaceAll(MINT, '#fff')}</svg>`;

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon.svg', anyIcon);
writeFileSync('public/favicon.svg', anyIcon);

const jobs = [
  [anyIcon, 'icon-192.png', 192],
  [anyIcon, 'icon-512.png', 512],
  [maskable, 'maskable-192.png', 192],
  [maskable, 'maskable-512.png', 512],
  [maskable, 'apple-touch-icon.png', 180],
  [monochrome, 'monochrome-512.png', 512],
];
for (const [svg, name, size] of jobs) {
  await sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png().toFile(`public/icons/${name}`);
}
console.log('icons written');
