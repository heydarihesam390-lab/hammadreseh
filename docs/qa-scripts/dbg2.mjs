import { chromium } from 'playwright';
const b = await chromium.launch();
for (const [t, fake] of [['2026-10-10T10:12:00+03:30', true], ['2026-10-12T10:50:00+03:30', true], [null, false]]) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, colorScheme: 'dark', timezoneId: 'Asia/Tehran' });
  const p = await ctx.newPage();
  if (fake) await p.clock.install({ time: new Date(t) });
  await p.goto('http://localhost:4173/schedule', { waitUntil: 'networkidle' });
  const t0 = Date.now();
  await p.locator('[aria-label="نمای برنامه"] button').nth(1).click();
  await p.waitForSelector('.week-grid', { timeout: 10000 });
  console.log(t, Date.now() - t0);
  await ctx.close();
}
await b.close();
