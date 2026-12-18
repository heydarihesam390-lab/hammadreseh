// Dock: expanded at top, compact (all 5 icons, no labels) after scrolling down, expanded again on
// scroll-up / at top. Checks: every tab visible + hit-testable + routable in both states, centred,
// above the home indicator, no jumps during the transition, nested scroll containers, reduced motion.
import { chromium } from 'playwright';
const B = 'http://localhost:4173';
const b = await chromium.launch();
const results = []; const errs = [];
const ok = (name, pass, info = '') => results.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
async function page(w, h, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: opts.scheme || 'dark', hasTouch: true, isMobile: true, reducedMotion: opts.motion || 'no-preference', timezoneId: 'Asia/Tehran' });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2 })); sessionStorage.setItem('seeded', '1'); } });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  return p;
}
const state = (p) => p.evaluate(() => {
  const nav = document.querySelector('.ios-tabbar'); const g = nav.querySelector('.ios-tabbar-glass').getBoundingClientRect();
  const tabs = [...nav.querySelectorAll('.ios-tab')].map((t) => { const r = t.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; const hit = document.elementFromPoint(cx, cy); return { w: Math.round(r.width), h: Math.round(r.height), op: +getComputedStyle(t).opacity, pe: getComputedStyle(t).pointerEvents, hidden: t.getAttribute('aria-hidden'), ti: t.tabIndex, hitOk: !!hit && t.contains(hit), inView: r.left >= 0 && r.right <= innerWidth, label: +getComputedStyle(t.querySelector('.ios-tab-label')).opacity }; });
  return { compact: nav.dataset.compact === 'true', cx: g.left + g.width / 2, vw: innerWidth, bottom: g.bottom, ih: innerHeight, w: Math.round(g.width), h: Math.round(g.height), tabs, path: location.pathname };
});
const allUsable = (s) => s.tabs.length === 5 && s.tabs.every((t) => t.op === 1 && t.pe !== 'none' && t.hidden === null && t.ti === 0 && t.hitOk && t.inView && t.w >= 44 && t.h >= 44);
const scrollTo = async (p, y) => { await p.evaluate((y) => window.scrollTo(0, y), y); await p.waitForTimeout(80); };

for (const [w, h, label] of [[320, 568, '320×568'], [375, 667, '375×667'], [393, 852, '393×852'], [440, 956, '440×956'], [852, 393, 'landscape 852×393']]) {
  const p = await page(w, h);
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
  let s = await state(p);
  ok(`${label} top: expanded, 5 tabs usable, labels shown`, !s.compact && allUsable(s) && s.tabs.every((t) => t.label === 1), `w=${s.w} h=${s.h}`);
  const top0 = { cx: s.cx, bottom: s.bottom };
  // scroll down in steps (partial), then deep
  for (const y of [120, 260, 400]) await scrollTo(p, y);
  await p.waitForTimeout(550); s = await state(p);
  ok(`${label} partly scrolled: compact, all 5 tabs usable, labels kept (text-only dock)`, s.compact && allUsable(s) && s.tabs.every((t) => t.label === 1), `w=${s.w} h=${s.h} tabs=${s.tabs.map((t) => t.w + '×' + t.h).join(',')}`);
  ok(`${label} compact dock centred, same bottom edge, above home indicator`, Math.abs(s.cx - s.vw / 2) <= 1 && Math.abs(s.bottom - top0.bottom) <= 1 && s.bottom <= s.ih - 10, `cx=${s.cx.toFixed(1)}/${s.vw / 2} bottom=${s.bottom.toFixed(1)} (top state ${top0.bottom.toFixed(1)})`);
  await scrollTo(p, 99999); await p.waitForTimeout(550); s = await state(p);
  ok(`${label} deeply scrolled: still compact and complete`, s.compact && allUsable(s) && s.tabs.every((t) => t.label === 1));
  // scroll up a little → expand
  const yMax = await p.evaluate(() => scrollY);
  await scrollTo(p, Math.max(DOCK_TOP_FALLBACK(yMax), 0)); await p.waitForTimeout(550); s = await state(p);
  ok(`${label} scroll up → expanded with labels`, !s.compact && allUsable(s) && s.tabs.every((t) => t.label === 1), `scrollY=${await p.evaluate(() => scrollY)}`);
  await scrollTo(p, 400); await p.waitForTimeout(80); await scrollTo(p, 600); await p.waitForTimeout(550);
  await scrollTo(p, 0); await p.waitForTimeout(550); s = await state(p);
  ok(`${label} back at top → expanded`, !s.compact && allUsable(s));
  await p.context().close();
}
function DOCK_TOP_FALLBACK(yMax) { return yMax - 150; }

// Tab switching in compact state + no jump during the transition (frame sampling)
{
  const p = await page(393, 852);
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
  await p.evaluate(() => { window.__fr = []; const g = document.querySelector('.ios-tabbar-glass'); const end = performance.now() + 900; const tick = () => { const r = g.getBoundingClientRect(); window.__fr.push([r.left + r.width / 2, r.bottom, r.width]); if (performance.now() < end) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  for (const y of [100, 220, 360]) await scrollTo(p, y);
  await p.waitForTimeout(900);
  const fr = await p.evaluate(() => window.__fr);
  const cxs = fr.map((f) => f[0]), bots = fr.map((f) => f[1]), ws = fr.map((f) => f[2]);
  const spread = (a) => Math.max(...a) - Math.min(...a);
  let mono = true; for (let i = 1; i < ws.length; i++) if (ws[i] > ws[i - 1] + 0.5) mono = false;
  ok('transition: centre and bottom edge fixed every frame; width shrinks monotonically (no jump)', spread(cxs) <= 1 && spread(bots) <= 1 && mono && spread(ws) > 50, `frames=${fr.length} cxSpread=${spread(cxs).toFixed(2)} bottomSpread=${spread(bots).toFixed(2)} width ${Math.round(ws[0])}→${Math.round(ws.at(-1))}`);
  let s = await state(p);
  if (!s.compact) ok('compact before tab test', false);
  for (const [name, path] of [['برنامه', '/schedule'], ['تکالیف', '/homework'], ['پیام‌ها', '/messages'], ['حساب کاربری', '/profile'], ['خانه', '/']]) {
    // make the dock compact on the current screen first (if it is long enough), then tap
    await scrollTo(p, 160); await scrollTo(p, 320); await p.waitForTimeout(500);
    const wasCompact = (await state(p)).compact;
    await p.locator('.ios-tab', { hasText: name }).click(); await p.waitForTimeout(600);
    s = await state(p);
    ok(`tap «${name}» from ${wasCompact ? 'compact' : 'expanded'} → ${path}, dock expanded on arrival`, s.path === path && !s.compact && allUsable(s), `${s.path}`);
  }
  await p.context().close();
}

// Nested scroll container drives the dock too (synthetic full-height scroller)
{
  const p = await page(393, 852);
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.createElement('div'); d.id = 'nested'; d.style.cssText = 'position:fixed;inset:0;overflow-y:auto;z-index:1'; d.innerHTML = '<div style="height:3000px"></div>'; document.body.append(d); });
  for (const y of [120, 260, 400]) { await p.evaluate((y) => { document.getElementById('nested').scrollTop = y; }, y); await p.waitForTimeout(80); }
  await p.waitForTimeout(500);
  let c = (await state(p)).compact;
  await p.evaluate(() => { document.getElementById('nested').scrollTop = 0; }); await p.waitForTimeout(500);
  const c2 = (await state(p)).compact;
  ok('nested full-height scroll container: compact on scroll-down, expanded at its top', c && !c2);
  // horizontal chip-row / small scrollers are ignored
  await p.evaluate(() => document.getElementById('nested').remove());
  await p.goto(B + '/homework', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
  await p.evaluate(() => { const r = document.querySelector('.chip-row'); if (r) { r.scrollLeft = -200; r.dispatchEvent(new Event('scroll')); } }); await p.waitForTimeout(300);
  ok('horizontal chip row scroll does not change the dock', !(await state(p)).compact);
  // open a sheet and scroll inside it: no change
  await p.locator('button[aria-label="افزودن یادآور شخصی"]:visible').first().click(); await p.waitForTimeout(600);
  await p.evaluate(() => { const s = document.querySelector('.sheet-body, .sheet [class*=body]') || document.querySelector('.sheet'); s.scrollTop = 300; s.dispatchEvent(new Event('scroll')); }); await p.waitForTimeout(300);
  ok('scrolling inside an open sheet does not change the dock', !(await state(p)).compact);
  await p.context().close();
}

// Reduced motion: state still changes, without transitions
{
  const p = await page(393, 852, { motion: 'reduce' });
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
  for (const y of [120, 260, 400]) await scrollTo(p, y);
  await p.waitForTimeout(100);
  const s = await state(p);
  const tr = await p.evaluate(() => getComputedStyle(document.querySelector('.ios-tabbar-glass')).transitionDuration);
  ok('reduced motion: compact state applied instantly, no transition', s.compact && allUsable(s) && /^0s(, 0s)*$/.test(tr), `transition-duration=${tr}`);
  await p.context().close();
}

ok('no console / page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close();
console.log(results.join('\n')); console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} passed`);
