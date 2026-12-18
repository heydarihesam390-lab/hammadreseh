import { chromium } from 'playwright';
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, colorScheme: 'dark' });
await ctx.addInitScript(() => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2, liquidGlass: false })));
const p = await ctx.newPage(); await p.goto('http://localhost:4173/profile', { waitUntil: 'networkidle' });
console.log(await p.evaluate(() => [...document.querySelectorAll('.toggle-row')].map((r) => r.textContent.trim().slice(0, 40))));
await b.close();
