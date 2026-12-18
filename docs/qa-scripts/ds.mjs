import { chromium } from 'playwright';
// usage: node ds.mjs <ds|none> <w> <h> <scheme> <tag> path1 path2 ...
const base = 'http://localhost:4173';
const [,, ds, w, h, scheme='dark', tag='', ...paths] = process.argv;
const mobile = +w < 600;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, colorScheme: scheme, hasTouch: mobile, isMobile: mobile, locale: 'fa-IR', timezoneId: 'Asia/Tehran' });
if (ds !== 'none') await ctx.addInitScript((d) => {
  if (!sessionStorage.getItem('qa-init')) {
    const p = JSON.parse(localStorage.getItem('hm:prefs') || '{}');
    p.designSystem = d; p.deviceKind = d.startsWith('windows') ? 'desktop' : 'mobile'; p.v = 2;
    localStorage.setItem('hm:prefs', JSON.stringify(p));
    sessionStorage.setItem('qa-init', '1');
  }
}, ds);
const p = await ctx.newPage();
const errors = [];
p.on('console', m => { if (m.type() === 'error' || m.type()==='warning') errors.push(m.type()+': '+m.text()); });
p.on('pageerror', e => errors.push('pageerror: ' + e.message));
for (const path of paths) {
  const [url, full] = path.split('|');
  await p.goto(base + url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const name = `${ds}-${w}-${scheme}${tag}-` + (url.replace(/\//g,'_').replace(/^_/,'') || 'home') + (full ? '-full' : '');
  await p.screenshot({ path: `shots/${name}.png`, fullPage: !!full });
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(name, 'overflowX=', overflow);
}
console.log(errors.join('\n'));
await b.close();
