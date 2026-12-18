import { chromium } from 'playwright';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2 })));
const p = await ctx.newPage(); await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
await p.evaluate(() => { const d = document.createElement('div'); d.id = 'nested'; d.style.cssText = 'position:fixed;inset:0;overflow-y:auto;z-index:1'; d.innerHTML = '<div style="height:3000px"></div>'; document.body.append(d); window.__ev = []; document.addEventListener('scroll', (e) => window.__ev.push((e.target.id || e.target.nodeName) + ':' + (e.target.scrollTop ?? '')), true); });
for (const y of [120, 260, 400]) { await p.evaluate((y) => { document.getElementById('nested').scrollTop = y; }, y); await p.waitForTimeout(100); }
console.log(await p.evaluate(() => { const el = document.getElementById('nested'); return [el.closest('.sheet, .menu, [role="dialog"], [role="alertdialog"], .ios-tabbar')?.outerHTML.slice(0,80), el.clientHeight, innerHeight, el.scrollHeight, document.documentElement.dataset.kb]; }));
console.log(await p.evaluate(() => [window.__ev, document.getElementById('nested').scrollTop, document.querySelector('.ios-tabbar').dataset.compact]));
await b.close();
