import { chromium } from 'playwright';
const base = 'http://localhost:4173';
const [,, scheme='dark', ...paths] = process.argv;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1.5, colorScheme: scheme, hasTouch: true, isMobile: true, locale: 'fa-IR', timezoneId: 'Asia/Tehran' });
const p = await ctx.newPage();
const errors = [];
p.on('console', m => { if (m.type() === 'error' || m.type()==='warning') errors.push(m.type()+': '+m.text()); });
p.on('pageerror', e => errors.push('pageerror: ' + e.message));
for (const path of paths) {
  const [url, full] = path.split('|');
  await p.goto(base + url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  const name = (url.replace(/\//g,'_') || 'home') + '-' + scheme + (full ? '-full' : '');
  await p.screenshot({ path: `shots/${name}.png`, fullPage: !!full });
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(name, 'overflowX=', overflow);
}
console.log(errors.join('\n'));
await b.close();
