import { chromium } from 'playwright';
// node ios-all.mjs <scheme> <tag> [w h]
const [,, scheme='dark', tag='a', w='393', h='852'] = process.argv;
const routes = ['/', '/schedule', '/homework', '/homework/hw-math-sets', '/messages', '/messages/THREAD', '/profile', '/grades', '/attendance', '/reports', '/points', '/announcements', '/announcements/trip'];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, colorScheme: scheme, hasTouch: true, isMobile: true, locale: 'fa-IR', timezoneId: 'Asia/Tehran' });
await ctx.addInitScript(() => { if (!localStorage.getItem('hm:prefs')) localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2 })); });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', e => errors.push('pageerror: ' + e.message));
p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const thread = process.env.THREAD || 'math';
for (const r0 of routes) {
  const r = r0.replace('THREAD', thread);
  await p.goto('http://localhost:4173' + r, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  const name = `ios-${tag}-${scheme}-` + (r.replace(/\//g, '_').replace(/^_/, '') || 'home');
  await p.screenshot({ path: `shots/${name}.png` });
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (ov) console.log(name, 'overflowX', ov);
}
console.log(errors.join('\n') || 'no errors');
await b.close();
