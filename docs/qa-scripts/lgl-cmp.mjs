import { chromium } from 'playwright';
const b = await chromium.launch();
for (const [scheme, path, y] of [['light', '/messages', 0], ['dark', '/', 0], ['light', '/', 600]]) {
  for (const on of [true, false]) {
    const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme, reducedMotion: 'reduce' });
    await ctx.addInitScript((on) => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2, liquidGlass: on })), on);
    const p = await ctx.newPage(); await p.goto('http://localhost:4173' + path, { waitUntil: 'networkidle' });
    if (on) await p.waitForFunction(() => document.querySelector('.ios-tabbar')?.dataset.lgl === 'on', null, { timeout: 8000 });
    if (y) { for (const s of [200, 400, y]) { await p.evaluate((s) => scrollTo(0, s), s); await p.waitForTimeout(80); } }
    await p.waitForTimeout(900);
    await p.screenshot({ path: `cmp-${scheme}${path.replace(/\//g, '_')}${y}-${on ? 'on' : 'off'}.png`, clip: { x: 0, y: 742, width: 393, height: 110 } });
    await ctx.close();
  }
}
await b.close();
