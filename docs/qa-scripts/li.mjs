import { chromium } from 'playwright';
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2 })));
const p = await ctx.newPage(); await p.goto('http://localhost:4173/profile', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
console.log(await p.evaluate(() => [...document.querySelectorAll('.li-leading')].slice(0, 3).map((e) => ({ html: e.innerHTML.slice(0, 120), display: getComputedStyle(e).display, has: e.matches(':has(> :not(svg.lucide))') }))));
await b.close();
