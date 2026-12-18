import { chromium } from 'playwright';
const b = await chromium.launch(); const out = [];
for (const [w, h, scheme, tag] of [[393, 852, 'light', 'l'], [393, 852, 'dark', 'd'], [320, 568, 'dark', 'se'], [852, 393, 'light', 'land']]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2 })));
  const p = await ctx.newPage(); await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
  const clip = { x: 0, y: h - 100, width: w, height: 100 };
  await p.screenshot({ path: `dock-${tag}-expanded.png`, clip });
  for (const y of [150, 300, 450]) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(80); }
  await p.waitForTimeout(300); await p.screenshot({ path: `dock-${tag}-compact.png`, clip });
  await ctx.close();
}
await b.close();
