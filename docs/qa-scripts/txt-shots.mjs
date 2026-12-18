import { chromium } from 'playwright';
const b = await chromium.launch();
const shots = [['/', 'home'], ['/homework', 'hw'], ['/messages', 'msg'], ['/profile', 'prof'], ['/schedule', 'sch'], ['/homework/hw-math-sets', 'hwd'], ['/messages/ch-math', 'thread'], ['/announcements/trip', 'ann']];
for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: scheme, reducedMotion: 'reduce', timezoneId: 'Asia/Tehran' });
  await ctx.addInitScript(() => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2, liquidGlass: false })));
  const p = await ctx.newPage();
  for (const [r, n] of shots) { await p.goto('http://localhost:4173' + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(500); await p.screenshot({ path: `t-${scheme}-${n}.png` }); }
  // sheet
  await p.goto('http://localhost:4173/homework', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  await p.locator('.ios-glass-primary button').click(); await p.waitForTimeout(600); await p.screenshot({ path: `t-${scheme}-sheet.png` });
  await ctx.close();
}
const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, colorScheme: 'light', reducedMotion: 'reduce' });
await ctx.addInitScript(() => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'desktop', v: 2 })));
const p = await ctx.newPage(); await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' }); await p.waitForTimeout(500); await p.screenshot({ path: 't-ipad.png' });
await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(500); await p.screenshot({ path: 't-ipad-wide.png' });
await b.close();
