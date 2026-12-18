import { chromium } from 'playwright';
const [,, scheme = 'light'] = process.argv;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, colorScheme: scheme, hasTouch: true, isMobile: true, locale: 'fa-IR', timezoneId: 'Asia/Tehran' });
await ctx.addInitScript(() => { if (!localStorage.getItem('hm:prefs')) localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2 })); });
const p = await ctx.newPage();
const errors = []; p.on('pageerror', e => errors.push(e.message));
await p.goto('http://localhost:4173/profile', { waitUntil: 'networkidle' });
await p.waitForTimeout(600);
await p.locator('.ios-glass-amount').scrollIntoViewIfNeeded();
await p.evaluate(() => window.scrollBy(0, -120));
await p.waitForTimeout(500);
await p.screenshot({ path: `shots/f8-${scheme}-slider.png` });
// toggles
const TOG = () => p.locator('.toggle-row', { hasText: 'کاهش جلوه‌های حرکتی' });
await TOG().first().scrollIntoViewIfNeeded();
await p.evaluate(() => window.scrollBy(0, 150));
await p.waitForTimeout(400);
await p.screenshot({ path: `shots/f8-${scheme}-toggles.png` });
const sw = TOG().locator('.switch');
const box = await sw.boundingBox();
await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await p.mouse.down(); await p.waitForTimeout(350);
await p.screenshot({ path: `shots/f8-${scheme}-toggle-press.png`, clip: { x: box.x - 40, y: box.y - 30, width: box.width + 80, height: box.height + 60 } });
await p.mouse.up();
const dims = await p.evaluate(() => { const s = document.querySelector('.switch'); const h = s.querySelector('.switch-handle'); const a = s.getBoundingClientRect(), c = h.getBoundingClientRect(); return { track: [a.width, a.height], thumb: [c.width, c.height], inset: Math.round((a.right - c.right) * 10) / 10 }; });
console.log('switch', JSON.stringify(dims));
// glass amount effect
const alpha = async () => p.evaluate(() => getComputedStyle(document.querySelector('.ios-tabbar-glass')).backgroundColor);
for (const v of ['0', '1', '0.5']) {
  await p.locator('.ios-range').fill(v);
  await p.waitForTimeout(150);
  console.log('glassTint', v, await alpha(), 'pref', await p.evaluate(() => JSON.parse(localStorage.getItem('hm:prefs')).glassTint));
}
// minimise
await p.goto('http://localhost:4173/homework', { waitUntil: 'networkidle' });
await p.waitForTimeout(500);
await p.mouse.wheel(0, 300); await p.waitForTimeout(250); await p.mouse.wheel(0, 300); await p.waitForTimeout(700);
console.log('min after scroll down', await p.evaluate(() => document.querySelector('.ios-tabbar').dataset.min), await p.evaluate(() => { const r = document.querySelector('.ios-tabbar-glass').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.width)]; }));
await p.screenshot({ path: `shots/f8-${scheme}-min.png` });
await p.locator('.ios-tab[aria-current="page"]').click();
await p.waitForTimeout(600);
console.log('min after tap', await p.evaluate(() => document.querySelector('.ios-tabbar').dataset.min), 'url', p.url());
await p.mouse.wheel(0, 400); await p.waitForTimeout(250); await p.mouse.wheel(0, 300); await p.waitForTimeout(500);
await p.mouse.wheel(0, -200); await p.waitForTimeout(600);
console.log('min after scroll up', await p.evaluate(() => document.querySelector('.ios-tabbar').dataset.min));
await p.screenshot({ path: `shots/f8-${scheme}-expanded.png` });
console.log(errors.join('\n') || 'no errors');
await b.close();
