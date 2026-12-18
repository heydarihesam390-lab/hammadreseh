import { chromium } from 'playwright';
const base = 'http://localhost:4173';
const b = await chromium.launch();
const errors = [];
async function run(w, h, scheme, paths, tag) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  for (const u of paths) {
    await p.goto(base + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
    const n = `shots/d-${tag}${u.replace(/\//g, '_')}.png`;
    await p.screenshot({ path: n });
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    console.log(n, 'overflow', ov);
  }
  await ctx.close();
}
await run(1280, 800, 'dark', ['/', '/schedule', '/messages', '/messages/ch-math', '/homework/hw-sci-atom', '/profile', '/attendance', '/grades'], 'L');
await run(1280, 800, 'light', ['/', '/reports'], 'Ll');
await run(840, 1000, 'dark', ['/'], 'M');
await run(360, 740, 'dark', ['/', '/schedule', '/reports', '/attendance'], 'S');
console.log('ERR', errors.join('\n'));
await b.close();
