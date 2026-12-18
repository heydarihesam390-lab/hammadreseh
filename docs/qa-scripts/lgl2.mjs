import { chromium } from 'playwright';
const res = []; const ok = (n, p, i = '') => res.push(`${p ? 'PASS' : 'FAIL'}  ${n}${i ? '  — ' + i : ''}`);
const prefs = (on) => () => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2, liquidGlass: true }));
const dockState = (p) => p.evaluate(() => { const nav = document.querySelector('.ios-tabbar'); const g = nav.querySelector('.ios-tabbar-glass'); const cs = getComputedStyle(g); const r = g.getBoundingClientRect(); const hits = [...nav.querySelectorAll('.ios-tab')].every((t) => { const b = t.getBoundingClientRect(); return t.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)); }); return { lgl: nav.dataset.lgl ?? null, canvases: document.querySelectorAll('canvas').length, bf: cs.backdropFilter, bg: cs.backgroundColor, visible: r.width > 200 && r.height >= 50 && cs.visibility === 'visible' && +getComputedStyle(nav).opacity === 1, hits, lensStyle: nav.querySelector('.ios-dock-lens').getAttribute('style') }; });
async function run(name, launchArgs, url, setup, check, wait = 1500) {
  const b = await chromium.launch({ args: launchArgs });
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(prefs(true));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  if (setup) await setup(p);
  await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(wait);
  await check(p, errs);
  await b.close();
}
// 1. WebGL disabled entirely (navigator.gpu may still exist) → watchdog / blocker → CSS glass, dock intact
await run('no-webgl', ['--disable-webgl', '--disable-webgl2', '--disable-gpu', '--disable-features=WebGPU'], 'http://localhost:4173/', null, async (p, errs) => {
  await p.waitForTimeout(5500); const s = await dockState(p);
  ok('WebGL disabled: CSS glass stays, dock visible + tappable, no leftover canvas/lens styles', s.lgl === null && s.canvases === 0 && s.bf.includes('blur') && s.visible && s.hits && !s.lensStyle, JSON.stringify(s) + (errs.length ? ' errs=' + errs.join('|') : ''));
});
// 2. Context loss while running → teardown → CSS glass back
await run('ctx-loss', [], 'http://localhost:4173/', null, async (p, errs) => {
  await p.waitForFunction(() => document.querySelector('.ios-tabbar')?.dataset.lgl === 'on', null, { timeout: 8000 });
  const lost = await p.evaluate(() => { const c = document.querySelector('.ios-tabbar > canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); const ext = g && g.getExtension('WEBGL_lose_context'); if (!ext) return false; ext.loseContext(); return true; });
  await p.waitForTimeout(800); const s = await dockState(p);
  ok('WebGL context lost while active: lens destroyed, CSS glass back, dock usable', lost && s.lgl === null && s.canvases === 0 && s.bf.includes('blur') && s.visible && s.hits, JSON.stringify(s) + (errs.length ? ' errs=' + errs.join('|') : ''));
});
// 3. Reduce Transparency (CDP) → never initialises
await run('rt', [], 'http://localhost:4173/', async (p) => { const c = await p.context().newCDPSession(p); await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] }); }, async (p) => {
  const s = await dockState(p); ok('Reduce Transparency: liquidGL not loaded, opaque dock', s.lgl === null && s.canvases === 0 && s.bf === 'none' && s.visible && s.hits, JSON.stringify(s));
});
// 4. Increase Contrast → never initialises
await run('ic', [], 'http://localhost:4173/', async (p) => { await p.emulateMedia({ contrast: 'more' }).catch(async () => { const c = await p.context().newCDPSession(p); await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-contrast', value: 'more' }] }); }); }, async (p) => {
  const s = await dockState(p); ok('Increase Contrast: liquidGL not loaded, CSS glass', s.lgl === null && s.canvases === 0 && s.visible && s.hits, JSON.stringify(s));
});
// 5. StrictMode dev build: exactly one canvas after double-invoked effects, and after HMR-free route changes
await run('strict', [], 'http://localhost:5173/', null, async (p, errs) => {
  await p.waitForFunction(() => document.querySelector('.ios-tabbar')?.dataset.lgl === 'on', null, { timeout: 15000 }).catch(() => {});
  const s1 = await dockState(p);
  for (const n of ['برنامه', 'تکالیف', 'خانه']) { await p.locator('.ios-tab', { hasText: n }).click(); await p.waitForTimeout(500); }
  const s2 = await dockState(p);
  const renderers = await p.evaluate(() => document.querySelectorAll('#liquid-gl-dynamic-styles').length);
  ok('StrictMode (dev): one lens, one canvas, one renderer style tag, stable across route changes', s1.lgl === 'on' && s1.canvases === 1 && s2.canvases === 1 && renderers === 1 && s2.hits, `before=${s1.canvases} after=${s2.canvases} styles=${renderers}` + (errs.length ? ' errs=' + errs.join('|') : ''));
}, 2500);
console.log(res.join('\n'));
