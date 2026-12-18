import { chromium } from 'playwright';
const B = 'http://localhost:4173';
const b = await chromium.launch();
const results = [];
const ok = (name, pass, info = '') => results.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
async function page(opts = {}, prefs = {}) {
  const ctx = await b.newContext({ viewport: { width: opts.w || 393, height: opts.h || 852 }, deviceScaleFactor: 2, colorScheme: opts.scheme || 'dark', hasTouch: true, isMobile: !opts.desktop, contrast: opts.contrast });
  await ctx.addInitScript((pr) => { localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2, ...pr })); }, prefs);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  p.errs = errs; p.ctx = ctx;
  return p;
}
const tabbarVisible = (p) => p.evaluate(() => { const n = document.querySelector('.ios-tabbar'); return n && n.dataset.hidden === 'false' && getComputedStyle(n).display !== 'none'; });

// 1. Tab bar on pushed screens; hidden only in thread
{
  const p = await page();
  for (const r of ['/', '/homework/hw-math-sets', '/grades', '/attendance', '/reports', '/points', '/announcements', '/announcements/trip']) {
    await p.goto(B + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
    ok(`tab bar visible on ${r}`, await tabbarVisible(p));
  }
  await p.goto(B + '/messages/ch-math', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  ok('tab bar hidden on thread (composer owns bottom edge)', !(await tabbarVisible(p)));
  const tb = await p.evaluate(() => document.querySelector('.ios-tabbar').getAttribute('aria-hidden'));
  ok('hidden tab bar is aria-hidden', tb === 'true');
  // selected state not colour-only: lens present
  await p.goto(B + '/grades', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  const sel = await p.evaluate(() => { const t = document.querySelector('.ios-tab[aria-current="page"]'); return t && [t.textContent, !!t.querySelector('.ios-tab-lens')]; });
  ok('pushed screen keeps owning tab selected + lens', sel && sel[0].includes('خانه') && sel[1], JSON.stringify(sel));
  // tapping owning tab pops to root
  await p.click('.ios-tab[aria-current="page"]'); await p.waitForTimeout(700);
  ok('tapping the selected tab pops to its root', new URL(p.url()).pathname === '/', p.url());
  // follow-up 12: scroll down → compact dock (same bar, all five tabs, labels hidden, centred)
  await p.goto(B + '/homework', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  await p.mouse.wheel(0, 300); await p.waitForTimeout(200); await p.mouse.wheel(0, 300); await p.waitForTimeout(700);
  const mn = await p.evaluate(() => { const n = document.querySelector('.ios-tabbar'); const r = n.querySelector('.ios-tabbar-glass').getBoundingClientRect(); const vis = [...n.querySelectorAll('.ios-tab')].filter((t) => getComputedStyle(t).opacity !== '0' && t.getBoundingClientRect().width >= 44).length; return { vw: innerWidth, compact: n.dataset.compact, w: Math.round(r.width), centreOff: Math.round(Math.abs(r.left + r.width / 2 - innerWidth / 2)), visibleTabs: vis }; });
  ok('scroll down compacts the dock: all 5 tabs, centred', mn.compact === 'true' && mn.visibleTabs === 5 && mn.centreOff <= 1 && mn.w < mn.vw - 60, JSON.stringify(mn));
  await p.locator('.ios-tab', { hasText: 'برنامه' }).click(); await p.waitForTimeout(600);
  const ex = await p.evaluate(() => ({ compact: document.querySelector('.ios-tabbar').dataset.compact, path: location.pathname }));
  ok('a tab in the compact dock navigates directly (no expand step)', ex.path === '/schedule' && ex.compact === 'false', JSON.stringify(ex));
  await p.goto(B + '/homework', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  await p.mouse.wheel(0, 400); await p.waitForTimeout(200); await p.mouse.wheel(0, 300); await p.waitForTimeout(500);
  await p.mouse.wheel(0, -150); await p.waitForTimeout(600);
  ok('scroll up expands the dock', await p.evaluate(() => document.querySelector('.ios-tabbar').dataset.compact === 'false'));
  ok('no page errors (1)', !p.errs.length, p.errs.join('; '));
  await p.ctx.close();
}

// 2. Last item reachable above tab bar; detail action bar above tab bar
{
  const p = await page();
  for (const r of ['/homework', '/messages', '/profile', '/announcements', '/grades']) {
    await p.goto(B + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(500);
    const m = await p.evaluate(() => {
      const items = [...document.querySelectorAll('.screen .content > *:not(.fab)')].filter((e) => e.offsetParent && getComputedStyle(e).position !== 'fixed');
      const last = items.at(-1); const tab = document.querySelector('.ios-tabbar-glass').getBoundingClientRect();
      return { lastBottom: Math.round(last.getBoundingClientRect().bottom), tabTop: Math.round(tab.top) };
    });
    ok(`last content clears tab bar on ${r}`, m.lastBottom <= m.tabTop, JSON.stringify(m));
  }
  await p.goto(B + '/homework/hw-math-sets', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  const bar = await p.evaluate(() => { const a = document.querySelector('.hwd-bar').getBoundingClientRect(); const t = document.querySelector('.ios-tabbar-glass').getBoundingClientRect(); return { barBottom: Math.round(a.bottom), tabTop: Math.round(t.top) }; });
  ok('homework action bar rests above tab bar', bar.barBottom <= bar.tabTop + 1, JSON.stringify(bar));
  // mark done -> undo icon mirrored
  await p.click('.hwd-bar .btn-filled'); await p.waitForTimeout(700);
  ok('homework action bar: no icon painted (text labels only)', await p.evaluate(() => ![...document.querySelectorAll('.hwd-bar svg.lucide')].some((i) => i.getClientRects().length)));

  await p.ctx.close();
}

// 3. Icons & controls
{
  const p = await page();
  await p.goto(B + '/schedule', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  ok('segmented control is text-only', await p.evaluate(() => !document.querySelector('.btn-group svg')));
  await p.goto(B + '/messages', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  const seg = await p.evaluate(() => [...document.querySelectorAll('.tabs .tab-text')].map((e) => e.scrollWidth <= e.clientWidth));
  ok('segment labels fit (no truncation at 393px)', seg.every(Boolean), JSON.stringify(seg));
  ok('overflow menu is the text button «بیشتر» (no vertical-dots icon)', await p.evaluate(() => [...document.querySelectorAll('.ios-glass-group .icon-btn-text, .top-bar-actions .icon-btn-text')].some((b) => b.textContent.trim() === 'بیشتر') && !document.querySelector('.lucide-ellipsis-vertical')));
  const navTint = await p.evaluate(() => { const b = document.querySelector('.ios-glass-group .icon-btn'); return [getComputedStyle(b).color, getComputedStyle(document.querySelector('.ios-nav-title')).color]; });
  ok('nav-bar controls monochrome (label colour, not tint)', navTint[0] === navTint[1], JSON.stringify(navTint));
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  ok('home: app-name brand hidden, actions in glass group', await p.evaluate(() => getComputedStyle(document.querySelector('.home-brand')).display === 'none' && getComputedStyle(document.querySelector('.home-bar .top-bar-actions')).backdropFilter.includes('blur')));
  const touch = await p.evaluate(() => [...document.querySelectorAll('.ios-tab, .home-bar .icon-btn, .home-avatar')].map((e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height); }));
  ok('touch targets ≥ 40px in bars', touch.every((v) => v >= 40), JSON.stringify(touch.map(Math.round)));
  ok('no hand-drawn glyphs anywhere', await p.evaluate(() => document.querySelectorAll('.ios-glyph').length === 0));
  const tabs = await p.evaluate(() => [...document.querySelectorAll('.ios-tab')].map((t) => ({ sel: t.getAttribute('aria-current') === 'page', mask: !t.querySelector('svg'), pos: '', color: getComputedStyle(t).color, label: getComputedStyle(t.querySelector('.ios-tab-label')).color })));
  ok('tabs are text-only: five labelled buttons, no glyph', tabs.length === 5 && tabs.every((t) => t.mask));
  ok('tab bar has no accent: selected colour = unselected colour', new Set(tabs.map((t) => t.color)).size === 1 && tabs.every((t) => t.label === t.color), JSON.stringify([...new Set(tabs.map((t) => t.color))]));
  const homeSel = null;
  await p.goto(B + '/schedule', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  const homeUnsel = null;
  // (text-only dock: the fill-vs-outline check no longer applies)
  // the tab is selected; selection is the lens + heavier label (checked in f9b.mjs).

  for (const r of ['/', '/homework', '/profile', '/homework/hw-math-sets', '/grades', '/messages']) {
    await p.goto(B + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
    const un = await p.evaluate(() => [...document.querySelectorAll('svg.lucide')].filter((i) => i.getClientRects().length).map((i) => i.getAttribute('class')));
    ok(`no visible icon on ${r} (text-only iPhone theme)`, un.length === 0, un.slice(0, 4).join(' | '));
  }
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  const fonts = await p.evaluate(() => getComputedStyle(document.body).fontFamily);
  ok('font stack: Vazirmatn (Arabic subset) first, system UI for Latin', fonts.startsWith('"HM Persian", -apple-system'), fonts);
  await p.evaluate(() => document.fonts.ready);
  const loaded = await p.evaluate(() => [...document.fonts].filter((f) => f.family.includes('HM Persian') && f.status === 'loaded').length);
  ok('HM Persian face actually loaded', loaded > 0);
  // glass budget
  for (const r of ['/', '/homework', '/homework/hw-math-sets', '/grades']) {
    await p.goto(B + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
    const g = await p.evaluate(() => { const els = [...document.querySelectorAll('body *')].filter((e) => { const s = getComputedStyle(e); return s.backdropFilter !== 'none' && e.getClientRects().length; }); return { n: els.length, nested: els.filter((e) => els.some((o) => o !== e && o.contains(e))).length, inContent: els.filter((e) => e.closest('.card, .list-group, .list-item')).length }; });
    ok(`glass budget on ${r}`, g.n <= 6 && g.nested === 0 && g.inContent === 0, JSON.stringify(g));
  }
  await p.ctx.close();
}

// 4. Wide (iPad-like) sidebar, no tab bar
{
  const p = await page({ w: 820, h: 1180 });
  await p.goto(B + '/homework/hw-math-sets', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  const w = await p.evaluate(() => ({ sb: getComputedStyle(document.querySelector('.ios-sidebar')).display, tab: getComputedStyle(document.querySelector('.ios-tabbar')).display, barBottom: Math.round(document.querySelector('.hwd-bar').getBoundingClientRect().bottom), vh: innerHeight }));
  ok('≥600px: sidebar shown, tab bar not', w.sb !== 'none' && w.tab === 'none', JSON.stringify(w));
  await p.screenshot({ path: 'shots/ios-qa-820-hwd.png' });
  await p.ctx.close();
}

// 5. Accessibility media: increased contrast, reduced transparency, large text
{
  const p = await page({ scheme: 'light', contrast: 'more' });
  await p.goto(B + '/homework', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  const c = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--md-sys-on-surface-variant').trim());
  ok('prefers-contrast: more strengthens secondary label', c === '#3a3a3c', c);
  await p.screenshot({ path: 'shots/ios-qa-contrast-light.png' });
  await p.ctx.close();
}
{
  const p = await page({ scheme: 'dark' });
  const cdp = await p.ctx.newCDPSession(p);
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  const supported = await p.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce)').matches);
  const n = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => getComputedStyle(e).backdropFilter !== 'none' && e.getClientRects().length).length);
  ok('reduced transparency removes every backdrop-filter', supported && n === 0, `media matched=${supported}, blurred elements=${n}`);
  await p.screenshot({ path: 'shots/ios-qa-reduced-transparency.png' });
  await p.ctx.close();
}
{
  const p = await page({}, { textScale: 'large' });
  for (const r of ['/', '/messages', '/homework/hw-math-sets', '/points']) {
    await p.goto(B + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(`large text: no horizontal overflow on ${r}`, ov <= 0, `overflow=${ov}`);
  }
  await p.goto(B + '/messages', { waitUntil: 'networkidle' }); await p.waitForTimeout(300);
  await p.screenshot({ path: 'shots/ios-qa-largetext-messages.png' });
  await p.ctx.close();
}
// 6. Controls & iOS idioms (follow-up 8)
{
  const p = await page({ scheme: 'light' });
  await p.goto(B + '/profile', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  const sw = await p.evaluate(() => { const s = document.querySelector('.toggle-row .switch[aria-checked="true"]'); const h = s.querySelector('.switch-handle'); const a = s.getBoundingClientRect(), c = h.getBoundingClientRect(); return { track: [a.width, a.height], thumb: [c.width, c.height], inset: Math.round(Math.min(c.left - a.left, a.right - c.right) * 10) / 10, on: getComputedStyle(s).backgroundColor, thumbBg: getComputedStyle(h).backgroundColor }; });
  ok('iOS 26 toggle: 64×28 track, 38×24 thumb, 2px inset, green on', sw.track.join() === '64,28' && sw.thumb.join() === '38,24' && sw.inset === 2 && sw.on === 'rgb(52, 199, 89)' && sw.thumbBg === 'rgb(255, 255, 255)', JSON.stringify(sw));
  const rng = p.locator('.ios-range');
  ok('Liquid Glass slider is a native range input', (await rng.count()) === 1 && (await rng.getAttribute('type')) === 'range');
  const alphaAt = async (v) => { await rng.fill(v); await p.waitForTimeout(120); return p.evaluate(() => getComputedStyle(document.querySelector('.ios-tabbar-glass')).backgroundColor); };
  const a0 = await alphaAt('0'), a1 = await alphaAt('1');
  const al = (c) => +(c.match(/[\d.]+(?=\)$)/) || [1])[0];
  ok('slider: Clear → Tinted raises glass opacity; Clear floor ≥ 0.45 for legibility (f9)', al(a0) >= 0.45 && al(a0) < 0.6 && al(a1) > 0.9, `${a0} → ${a1}`);
  await rng.fill('0.5'); await p.waitForTimeout(600);
  ok('slider value persisted in prefs', await p.evaluate(() => JSON.parse(localStorage.getItem('hm:prefs')).glassTint === 0.5));
  ok('slider caption present', (await p.textContent('#glass-note'))?.includes('کنتراست'));
  const tile = await p.evaluate(() => { const l = document.querySelector('.list-group .li-leading'); const cs = getComputedStyle(l); return [cs.width, cs.backgroundColor, cs.borderRadius]; });
  ok('settings rows use 30px grey icon tiles', tile[0] === '30px' && tile[1] === 'rgb(142, 142, 147)', JSON.stringify(tile));
  await p.click('text=دربارهٔ هم‌مدرسه'); await p.waitForTimeout(500);
  ok('no Icons8 credit remains; honest text-only note in About', await p.evaluate(() => !document.querySelector('a[href="https://icons8.com"]') && document.body.innerText.includes('برچسب متنی')));
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  for (const r of ['/homework', '/reports']) {
    await p.goto(B + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
    const f = await p.evaluate(() => ({ fab: document.querySelectorAll('.fab').length, plus: [...document.querySelectorAll('.ios-glass-group .icon-btn-text')].some((b) => b.textContent.trim() === 'افزودن') }));
    ok(`no FAB on ${r}; «افزودن» text button lives in the nav bar`, f.fab === 0 && (f.plus || !/\/homework$/.test(r)), JSON.stringify(f));
  }
  await p.goto(B + '/reports', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  const es = await p.evaluate(() => { const e = document.querySelector('.empty'); return e && { ios: e.classList.contains('ios-unavailable'), shape: !!e.querySelector('svg circle, svg path:not(.lucide *)'), icon: e.querySelectorAll('svg.lucide').length }; });
  ok('empty state = ContentUnavailableView text (title + body, no symbol)', es && es.ios && !es.shape && es.icon === 0, JSON.stringify(es));
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  const qa = await p.evaluate(() => [...document.querySelectorAll('.quick-actions .qa')].map((q) => [...q.querySelectorAll('svg')].filter((x) => x.getClientRects().length).length));
  ok('quick actions are text buttons (no glyph tiles)', qa.length === 4 && qa.every((n) => n === 0), JSON.stringify(qa));
  const now = await p.evaluate(() => { const c = document.querySelector('.now-card'); return c ? [getComputedStyle(c).backgroundColor, getComputedStyle(document.documentElement).getPropertyValue('--md-sys-surface-container').trim()] : null; });
  ok('now card is a neutral grouped card (no pastel tonal container)', !now || now[0] === 'rgb(255, 255, 255)', JSON.stringify(now));
  ok('no wavy M3 progress on iPhone', await p.evaluate(() => !document.querySelector('.wavy')));
  ok('no page errors (6)', !p.errs.length, p.errs.join('; '));
  await p.ctx.close();
}
// 7. Sheet geometry
{
  const p = await page({ scheme: 'light' });
  await p.goto(B + '/homework', { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  await p.click('.ios-glass-group button[aria-label="افزودن یادآور شخصی"]'); await p.waitForTimeout(900);
  const s = await p.evaluate(() => { const r = document.querySelector('.sheet').getBoundingClientRect(); const close = document.querySelector('.sheet-close').getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(innerWidth - r.right), closeAtRight: close.left > r.left + r.width / 2, focusInSheet: !!document.activeElement?.closest('.sheet') }; });
  ok('sheet inset 8px both sides', s.l === 8 && s.r === 8, JSON.stringify(s));
  ok('sheet close at leading edge (right in RTL)', s.closeAtRight);
  ok('focus moved into sheet', s.focusInSheet);
  await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  ok('Escape closes sheet', await p.evaluate(() => !document.querySelector('.sheet')));
  ok('nav-bar add button has an accessible label', (await p.getAttribute('.ios-glass-group button[aria-label="افزودن یادآور شخصی"]', 'title')) === 'افزودن یادآور شخصی');
  await p.ctx.close();
}
console.log(results.join('\n'));
console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} passed`);
await b.close();
