import { chromium } from 'playwright';
const b = await chromium.launch(); const out = [];
for (const [ds, w, h, kind] of [['android', 412, 915, 'mobile'], ['windows-11', 1280, 800, 'desktop'], ['windows-10', 1280, 800, 'desktop'], ['iphone', 1024, 768, 'desktop'], ['iphone', 852, 393, 'mobile']]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(([ds, kind]) => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: ds, deviceKind: kind, v: 2 })), [ds, kind]);
  const p = await ctx.newPage(); let req = 0; p.on('request', (r) => { if (r.url().includes('liquidGL')) req++; });
  await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
  const c = await p.evaluate(() => ({ canvases: document.querySelectorAll('canvas').length, lgl: document.querySelector('.ios-tabbar')?.dataset.lgl ?? null }));
  out.push(`${ds} ${w}×${h}: liquidGL page requests=${req} canvases=${c.canvases} lgl=${c.lgl}`);
  await ctx.close();
}
console.log(out.join('\n')); await b.close();
