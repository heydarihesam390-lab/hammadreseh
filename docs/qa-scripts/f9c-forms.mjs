import { chromium } from 'playwright';
const b = await chromium.launch();
for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, colorScheme: scheme, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2 })));
  const p = await ctx.newPage(); await p.goto('http://localhost:4173/reports', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
  await p.locator('button[aria-label="افزودن جلسهٔ مطالعه به برنامه"]:visible').first().click(); await p.waitForTimeout(700);
  await p.locator('[role="group"][aria-label="روزهای تکرار"] [aria-pressed="true"]').first().click(); await p.waitForTimeout(300);
  await p.screenshot({ path: `f9c-plan2-${scheme}.png` }); await ctx.close();
}
await b.close();
