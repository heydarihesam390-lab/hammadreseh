import { chromium } from 'playwright';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, colorScheme: 'light', deviceScaleFactor: 2 });
await ctx.addInitScript(() => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2 })));
const p = await ctx.newPage(); await p.goto('http://localhost:4173/profile', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
const r = p.locator('.ios-range'); await r.scrollIntoViewIfNeeded(); await r.focus(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
const box = await p.locator('.ios-glass-amount').boundingBox();
await p.screenshot({ path: process.argv[2], clip: { x: 0, y: box.y - 10, width: 393, height: box.height + 20 } }); await b.close();
