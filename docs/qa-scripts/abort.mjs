import { chromium } from 'playwright';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2 })); sessionStorage.setItem('seeded', '1'); } });
const p = await ctx.newPage(); let cur = '';
const ev = [];
ctx.on('requestfailed', (r) => ev.push(`FAILED @${cur} ${r.url().split('/').pop()} ${r.failure()?.errorText} sw=${!!r.serviceWorker?.()} type=${r.resourceType()}`));
ctx.on('requestfinished', (r) => { if (r.url().includes('liquidGL')) ev.push(`ok @${cur} sw=${!!r.serviceWorker?.()} fromSW=${r.url()}`); });
for (const r of ['/', '/schedule', '/homework', '/homework/hw-math-sets', '/messages', '/messages/ch-math', '/profile']) {
  cur = r; await p.goto('http://localhost:4173' + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(450);
}
console.log(ev.join('\n')); await b.close();
