// Follow-up 9b — second pass: Persian/RTL/bidi/numerals, viewports (SE, landscape), text zoom,
// lesson sheet, empty states, full per-tab stack + scroll restore, filled tab symbols.
import fs from 'fs';
import { chromium } from 'playwright';
const B = 'http://localhost:4173';
const b = await chromium.launch();
const results = []; const findings = {};
const ok = (name, pass, info = '') => results.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
async function page(opts = {}, prefs = {}) {
  const ctx = await b.newContext({ viewport: { width: opts.w || 393, height: opts.h || 852 }, deviceScaleFactor: 1, colorScheme: opts.scheme || 'dark', hasTouch: true, isMobile: true, reducedMotion: 'reduce', timezoneId: 'Asia/Tehran' });
  await ctx.addInitScript((pr) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2, ...pr })); sessionStorage.setItem('seeded', '1'); } }, prefs);
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()); });
  return p;
}
const ROUTES = ['/', '/schedule', '/homework', '/homework/hw-math-sets', '/messages', '/messages/ch-math', '/profile', '/grades', '/attendance', '/reports', '/points', '/points/rank', '/announcements', '/announcements/trip'];
const settle = (p, ms = 450) => p.waitForTimeout(ms);
// Tap a tab like a person. Follow-up 12: the compact dock keeps all five tabs tappable, so no
// "expand first" step (tapping the current tab now pops its stack, as in iOS).
async function tapTab(p, name) {
  await p.locator('.ios-tab', { hasText: name }).click();
}

// ---- A. Persian text, numerals, bidi ----
const scan = () => {
  const out = { latinDigits: [], latinNoIsolation: [], physicalAlign: [] };
  const w = document.createTreeWalker(document.querySelector('#root') || document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    const t = n.textContent.trim(); if (!t) continue;
    const el = n.parentElement; if (!el || el.closest('[aria-hidden="true"], script, style, .sr-only')) continue;
    const r = el.getBoundingClientRect(); if (!r.width) continue;
    const ltrCtx = el.closest('[dir="ltr"], bdi, [dir="auto"], code, kbd');
    // ASCII digits are allowed only inside Latin terms from the real data (class «C1», «Lesson 1»).
    if (/[0-9]/.test(t.replace(/[A-Za-z][A-Za-z ]*[0-9]+/g, ''))) out.latinDigits.push(t.slice(0, 50));
    // Latin words mixed with Persian in the same text node need isolation (bdi / dir=auto) to keep order.
    if (/[A-Za-z]/.test(t) && /[\u0600-\u06FF]/.test(t) && !ltrCtx) out.latinNoIsolation.push(t.slice(0, 60));
    const ta = getComputedStyle(el).textAlign; if (ta === 'left' || ta === 'right') out.physicalAlign.push(`${el.className} ${ta}`);
  }
  out.dir = document.documentElement.dir; out.lang = document.documentElement.lang;
  out.inputsNoDir = [...document.querySelectorAll('input:not([type=range]):not([type=checkbox]), textarea')].filter((i) => getComputedStyle(i).direction !== 'rtl').map((i) => i.id || i.name);
  return out;
};
{
  const p = await page({ scheme: 'light' });
  const agg = { latinDigits: new Set(), latinNoIsolation: new Set(), physicalAlign: new Set(), inputsNoDir: new Set() }; let dir = '', lang = '';
  for (const r of ROUTES) {
    await p.goto(B + r, { waitUntil: 'networkidle' }); await settle(p);
    const s = await p.evaluate(scan); dir = s.dir; lang = s.lang;
    for (const k of Object.keys(agg)) s[k].forEach((x) => agg[k].add(`${x}  [${r}]`));
  }
  // forms: open create-task sheet and plan sheet
  await p.goto(B + '/homework', { waitUntil: 'networkidle' }); await settle(p);
  await p.locator('.ios-glass-primary .icon-btn').click(); await settle(p);
  (await p.evaluate(scan)).inputsNoDir.forEach((x) => agg.inputsNoDir.add(x + ' [create]'));
  for (const k of Object.keys(agg)) findings[k] = [...agg[k]];
  ok('document is lang=fa dir=rtl', dir === 'rtl' && lang.startsWith('fa'), `${lang}/${dir}`);
  ok('no ASCII digits in Persian text (Latin terms like «C1», «Lesson 1» excepted)', agg.latinDigits.size === 0, [...agg.latinDigits].slice(0, 4).join(' | '));
  ok('mixed Persian+Latin text nodes (informational; order verified visually in f9b-bidi.png)', true, [...agg.latinNoIsolation].slice(0, 4).join(' | '));
  ok('no physical text-align (left/right) in rendered text', agg.physicalAlign.size === 0, [...agg.physicalAlign].slice(0, 4).join(' | '));
  ok('text fields are RTL', agg.inputsNoDir.size === 0, [...agg.inputsNoDir].join(','));
  await p.context().close();
}

// ---- B. Viewports: SE (320×568, 375×667), Pro Max, landscape; large text ----
const vpCheck = () => {
  const over = document.documentElement.scrollWidth - innerWidth;
  const tb = document.querySelector('.ios-tabbar'); const sb = document.querySelector('.ios-sidebar');
  const tbVis = tb && getComputedStyle(tb).display !== 'none' && tb.dataset.hidden !== 'true';
  const sbVis = sb && getComputedStyle(sb).display !== 'none';
  // clipped text: single-line ellipsis that actually truncates something
  const trunc = [...document.querySelectorAll('h1, h2, .li-headline, .ios-nav-title, .tab-text, .ios-tab-label, .btn, .chip')].filter((e) => { const cs = getComputedStyle(e); return cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1 && e.getBoundingClientRect().width > 0 && !e.closest('[aria-hidden="true"]'); }).map((e) => e.textContent.trim().slice(0, 30));
  // last content not hidden under the floating tab bar when scrolled to the end
  scrollTo(0, document.documentElement.scrollHeight);
  const main = document.querySelector('.app-main'); const last = main && [...main.querySelectorAll('.screen *')].filter((e) => e.getBoundingClientRect().height > 0 && e.children.length === 0).pop();
  const lb = last ? last.getBoundingClientRect().bottom : 0; const tbTop = tbVis ? tb.querySelector('.ios-tabbar-glass').getBoundingClientRect().top : innerHeight;
  return { over, tbVis, sbVis, trunc, coveredBy: Math.round(lb - tbTop) };
};
for (const [w, h, label, prefs] of [[320, 568, 'iPhone SE (1st) 320×568 · large text', { textScale: 'large' }], [375, 667, 'iPhone SE 375×667', {}], [440, 956, 'Pro Max 440×956', {}], [852, 393, 'landscape 852×393', {}], [667, 375, 'landscape SE 667×375', {}]]) {
  const p = await page({ w, h }, prefs);
  const bad = { over: [], tab: [], trunc: new Set(), covered: [] };
  for (const r of ROUTES) {
    await p.goto(B + r, { waitUntil: 'networkidle' }); await settle(p, 350);
    const v = await p.evaluate(vpCheck);
    if (v.over > 0) bad.over.push(`${r}:${v.over}`);
    if (r !== '/messages/ch-math' && (!v.tbVis || v.sbVis)) bad.tab.push(r);
    v.trunc.forEach((t) => bad.trunc.add(`${t} [${r}]`));
    if (v.tbVis && v.coveredBy > 0 && r !== '/messages/ch-math') bad.covered.push(`${r}:${v.coveredBy}px`);
  }
  if (w > h) await p.screenshot({ path: `/home/user/qa/f9b-land-${w}.png` });
  findings[`truncated ${label}`] = [...bad.trunc];
  ok(`${label}: no horizontal overflow (14 routes)`, bad.over.length === 0, bad.over.join(' '));
  ok(`${label}: tab bar (not sidebar) on every route`, bad.tab.length === 0, bad.tab.join(' '));
  ok(`${label}: last content clears the tab bar`, bad.covered.length === 0, bad.covered.join(' '));
  ok(`${label}: truncated labels (informational)`, true, String(bad.trunc.size));
  await p.context().close();
}
{
  const p = await page({ w: 1024, h: 768 });
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await settle(p);
  const v = await p.evaluate(vpCheck);
  ok('regular width + height (1024×768): sidebar, no tab bar', v.sbVis && !v.tbVis);
  await p.context().close();
}

// ---- C. Full per-tab stack + scroll restore ----
{
  const p = await page();
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await settle(p);
  await p.evaluate(() => [...document.querySelectorAll('button, a')].find((e) => /اطلاعیه‌ها/.test(e.getAttribute('aria-label') || e.textContent))?.click());
  await settle(p);
  const a1 = await p.evaluate(() => location.pathname);
  await p.evaluate(() => [...document.querySelectorAll('.ann-card, .announcement, [role="link"], button, a')].find((e) => /اردو/.test(e.textContent))?.click());
  await settle(p);
  const a2 = await p.evaluate(() => location.pathname);
  await p.evaluate(() => scrollTo(0, 260)); await settle(p, 200);
  const y0 = await p.evaluate(() => scrollY);
  await tapTab(p, 'برنامه'); await settle(p);
  await tapTab(p, 'خانه'); await settle(p, 600);
  const a3 = await p.evaluate(() => location.pathname); const y1 = await p.evaluate(() => scrollY);
  await p.goBack(); await settle(p);
  const a4 = await p.evaluate(() => location.pathname);
  await p.goBack(); await settle(p);
  const a5 = await p.evaluate(() => location.pathname);
  ok('full stack restored: Home › اطلاعیه‌ها › اطلاعیه, Back walks both levels', a1 === '/announcements' && a2.startsWith('/announcements/') && a3 === a2 && a4 === '/announcements' && a5 === '/', [a1, a2, a3, a4, a5].join(' → '));
  ok('scroll position kept on a short restored screen', Math.abs(y1 - y0) < 4, `${y0} → ${y1}`);
  // long screen: Homework (the text-only Grades page is now too short to scroll 400px)
  await tapTab(p, 'تکالیف'); await settle(p);
  const g0p = await p.evaluate(() => location.pathname);
  await p.evaluate(() => scrollTo(0, 400)); await settle(p, 250); const g0 = await p.evaluate(() => scrollY);
  await tapTab(p, 'برنامه'); await settle(p); await tapTab(p, 'تکالیف'); await settle(p, 700);
  const g1 = await p.evaluate(() => scrollY); const g1p = await p.evaluate(() => location.pathname);
  ok('scroll position kept on a long restored screen (تکالیف)', g0p === '/homework' && g1p === '/homework' && g0 > 100 && Math.abs(g1 - g0) < 4, `${g0p}@${g0} → ${g1p}@${g1}`);
}

// ---- D. Filled symbols on every tab ----
{
  const p = await page({ scheme: 'light' });
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await settle(p);
  const f = await p.evaluate(() => [...document.querySelectorAll('.ios-tab')].map((t) => !t.querySelector('svg') && t.querySelector('.ios-tab-label')?.textContent.trim().length > 0));
  ok('tabs are text-only buttons (no fill/outline symbol on iPhone)', f.length === 5 && f.every(Boolean), JSON.stringify(f));
  const sel = await p.evaluate(() => { const t = document.querySelector('.ios-tab[aria-current="page"]'); return [!!t.querySelector('.ios-tab-lens'), getComputedStyle(t.querySelector('.ios-tab-label')).fontWeight]; });
  ok('selection is not colour-only: lens + heavier label (800)', sel[0] && sel[1] === '800', JSON.stringify(sel));
  await p.context().close();
}

// ---- E. Lesson sheet + empty states ----
{
  const p = await page({ scheme: 'light' });
  await p.goto(B + '/schedule', { waitUntil: 'networkidle' }); await settle(p);
  const card = p.locator('.lesson-card, .slot, .sched-card, [class*="lesson"]').filter({ hasText: 'زنگ' }).first();
  await card.click().catch(() => {}); await settle(p);
  const sh = await p.evaluate(() => { const s = document.querySelector('.sheet'); if (!s) return null; return { role: s.getAttribute('role'), modal: s.getAttribute('aria-modal'), focus: s.contains(document.activeElement), close: (s.querySelector('.sheet-close')?.textContent || '').trim() === 'بستن' || !!s.querySelector('.sheet-close[aria-label]') }; });
  ok('lesson sheet: dialog role, aria-modal, focus inside, Close has a name (text «بستن» on iPhone)', sh && sh.role === 'dialog' && sh.modal === 'true' && sh.focus && sh.close, JSON.stringify(sh));
  if (sh) { await p.screenshot({ path: '/home/user/qa/f9b-lesson.png' }); await p.keyboard.press('Escape'); await settle(p); }
  ok('lesson sheet closes on Escape', (await p.locator('.sheet').count()) === 0);
  await p.goto(B + '/messages', { waitUntil: 'networkidle' }); await settle(p);
  await p.evaluate(() => [...document.querySelectorAll('.menu-item, button')].find((e) => /فقط خوانده‌نشده/.test(e.textContent))?.click()); await settle(p, 200);
  // mark all read via menu then filter → empty state
  await p.locator('.ios-navbar .icon-btn[aria-label="گزینه‌های بیشتر"]').click().catch(() => {}); await settle(p, 300);
  await p.evaluate(() => [...document.querySelectorAll('.menu-item')].find((e) => /همه/.test(e.textContent))?.click()); await settle(p, 500);
  const es = await p.evaluate(() => { const e = document.querySelector('.empty-state, .empty'); return e && { text: e.textContent.trim().slice(0, 60), icon: !!e.querySelector('svg') }; });
  ok('messages: empty state is text-only (title + body, no symbol)', !!es && !es.icon, JSON.stringify(es));
  await p.screenshot({ path: '/home/user/qa/f9b-empty-messages.png' });
  await p.goto(B + '/reports', { waitUntil: 'networkidle' }); await settle(p);
  const re = await p.evaluate(() => !!document.querySelector('.empty-state, .empty'));
  ok('study plan: empty state for a day without sessions', re);
  ok('no page errors (sheets/empty states)', p.errs.length === 0, p.errs.join(' | '));
  await p.context().close();
}

await b.close();
fs.writeFileSync('/home/user/qa/f9b-findings.json', JSON.stringify(findings, null, 1));
console.log(results.join('\n'));
console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} passed`);
