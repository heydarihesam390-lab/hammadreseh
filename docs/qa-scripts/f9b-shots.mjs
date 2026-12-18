import { chromium } from 'playwright';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, colorScheme: 'dark', isMobile: true, hasTouch: true });
await ctx.addInitScript(() => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2, textScale: 1 })));
const p = await ctx.newPage(); await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
await p.screenshot({ path: 'f9b-land-home.png' }); await b.close();
