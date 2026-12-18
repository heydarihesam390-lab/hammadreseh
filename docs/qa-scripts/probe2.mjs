import { chromium } from 'playwright';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, colorScheme: 'dark' });
await ctx.addInitScript(() => { localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2 })); });
const p = await ctx.newPage();
await p.goto('http://localhost:4173/messages/ch-math', { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
console.log(await p.evaluate(() => { const e = document.querySelector('.thread-screen .top-bar'); const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return [s.position, s.backgroundImage.slice(0,80), s.backgroundColor, s.zIndex, r.top, r.height, e.className, scrollY]; }));
await b.close();
