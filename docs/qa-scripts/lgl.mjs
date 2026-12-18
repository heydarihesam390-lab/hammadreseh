import { chromium } from 'playwright';
const B = 'http://localhost:4173';
const args = process.argv.includes('--gl') ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--enable-webgl'] : [];
const b = await chromium.launch({ args });
const res = []; const ok = (n, p, i = '') => res.push(`${p ? 'PASS' : 'FAIL'}  ${n}${i ? '  — ' + i : ''}`);
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' });
await ctx.addInitScript(() => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2, liquidGlass: true })));
const p = await ctx.newPage(); const logs = []; p.on('console', (m) => logs.push(m.type() + ': ' + m.text())); p.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
const t0 = Date.now();
await p.goto(B + '/', { waitUntil: 'networkidle' });
const gl = await p.evaluate(() => { const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); return { gl: !!g, gpu: 'gpu' in navigator, renderer: g ? g.getParameter(g.RENDERER) : null }; });
console.log('env', gl);
await p.waitForFunction(() => document.querySelector('.ios-tabbar')?.dataset.lgl === 'on', null, { timeout: 8000 }).catch(() => {});
const st = await p.evaluate(() => { const nav = document.querySelector('.ios-tabbar'); const c = nav.querySelector(':scope > canvas'); const g = nav.querySelector('.ios-tabbar-glass'); const lens = nav.querySelector('.ios-dock-lens'); return { lgl: nav.dataset.lgl, canvas: !!c, canvasPE: c && getComputedStyle(c).pointerEvents, canvasZ: c && getComputedStyle(c).zIndex, glassBg: getComputedStyle(g).backgroundColor, lensOp: getComputedStyle(lens).opacity, lensPE: getComputedStyle(lens).pointerEvents, canvases: document.querySelectorAll('canvas').length, style: !!document.getElementById('liquid-gl-dynamic-styles') }; });
console.log('state', st, 'ms', Date.now() - t0);
ok('liquidGL initialised (data-lgl=on, one canvas inside the dock)', st.lgl === 'on' && st.canvas && st.canvases === 1, JSON.stringify(st));
await p.screenshot({ path: 'lgl-top.png', clip: { x: 0, y: 752, width: 393, height: 100 } });
// taps on all tabs land on buttons
const hits = await p.evaluate(() => [...document.querySelectorAll('.ios-tab')].map((t) => { const r = t.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t.contains(h); }));
ok('all five tabs hit-testable over the canvas', hits.every(Boolean), hits.join(','));
for (const y of [150, 300, 450]) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(80); }
await p.waitForTimeout(700);
await p.screenshot({ path: 'lgl-compact.png', clip: { x: 0, y: 752, width: 393, height: 100 } });
const st2 = await p.evaluate(() => { const nav = document.querySelector('.ios-tabbar'); return { compact: nav.dataset.compact, lgl: nav.dataset.lgl, w: Math.round(nav.querySelector('.ios-tabbar-glass').getBoundingClientRect().width) }; });
ok('compact state with lens active', st2.compact === 'true' && st2.lgl === 'on', JSON.stringify(st2));
await p.locator('.ios-tab', { hasText: 'پیام‌ها' }).click(); await p.waitForTimeout(900);
ok('tab switch while lens active → /messages', new URL(p.url()).pathname === '/messages' && (await p.evaluate(() => document.querySelector('.ios-tabbar').dataset.lgl)) === 'on');
// light theme tint follows
await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('hm:prefs')); }); 
await p.emulateMedia({ colorScheme: 'light' }); await p.waitForTimeout(900);
await p.screenshot({ path: 'lgl-light.png', clip: { x: 0, y: 752, width: 393, height: 100 } });
// Switch to another design language → cleanup (no canvas, no style tag)
await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('hm:prefs')); s.designSystem = 'android'; localStorage.setItem('hm:prefs', JSON.stringify(s)); });
await p.goto(B + '/profile', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
// toggle via settings
await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('hm:prefs')); s.designSystem = 'iphone'; localStorage.setItem('hm:prefs', JSON.stringify(s)); });
await p.goto(B + '/profile', { waitUntil: 'networkidle' });
await p.waitForFunction(() => document.querySelector('.ios-tabbar')?.dataset.lgl === 'on', null, { timeout: 8000 }).catch(() => {});
const sw = p.getByRole('switch', { name: 'شکست نور در نوار پایین' });
await sw.scrollIntoViewIfNeeded(); const before = await sw.getAttribute('aria-checked'); await sw.click(); await p.waitForTimeout(400);
const off = await p.evaluate(() => ({ lgl: document.querySelector('.ios-tabbar').dataset.lgl ?? null, canvases: document.querySelectorAll('canvas').length, style: !!document.getElementById('liquid-gl-dynamic-styles'), bg: getComputedStyle(document.querySelector('.ios-tabbar-glass')).backgroundColor, bf: getComputedStyle(document.querySelector('.ios-tabbar-glass')).backdropFilter }));
ok('settings switch off → lens destroyed, canvas + style removed, CSS glass back', before === 'true' && off.lgl === null && off.canvases === 0 && !off.style && off.bf !== 'none', JSON.stringify(off));
await sw.click(); await p.waitForFunction(() => document.querySelector('.ios-tabbar')?.dataset.lgl === 'on', null, { timeout: 8000 }).catch(() => {});
ok('switch on again → exactly one canvas', (await p.evaluate(() => document.querySelectorAll('canvas').length)) === 1);
console.log(res.join('\n'));
console.log('console:', logs.filter((l) => !l.startsWith('debug')).slice(0, 15).join('\n'));
await b.close();
