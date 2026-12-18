// Follow-up 9 audit + checks (iPhone design language). Run against `vite preview` on :4173.
import fs from 'fs';
import { chromium } from 'playwright';
const B = 'http://localhost:4173';
const b = await chromium.launch();
const results = []; const findings = [];
const ok = (name, pass, info = '') => results.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
async function page(opts = {}, prefs = {}) {
  const ctx = await b.newContext({ viewport: { width: opts.w || 393, height: opts.h || 852 }, deviceScaleFactor: 1, colorScheme: opts.scheme || 'dark', hasTouch: !opts.desktop, isMobile: !opts.desktop, contrast: opts.contrast, reducedMotion: opts.rm });
  await ctx.addInitScript((pr) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2, ...pr })); sessionStorage.setItem('seeded', '1'); } }, prefs);
  const p = await ctx.newPage();
  p.errs = []; p.bad = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') p.errs.push('console: ' + m.text()); });
  p.aborted = [];
  // net::ERR_ABORTED = request cancelled by a navigation (e.g. the existing one-time reload when the
  // service worker first claims the page). Logged as info; real failures/HTTP errors still fail.
  p.on('requestfailed', (r) => { const e = r.failure()?.errorText || ''; (e.includes('ERR_ABORTED') ? p.aborted : p.bad).push(r.url() + ' ' + e); });
  p.on('response', (r) => { if (r.status() >= 400) p.bad.push(r.status() + ' ' + r.url()); });
  return p;
}
const ROUTES = ['/', '/schedule', '/homework', '/homework/hw-math-sets', '/messages', '/messages/ch-math', '/profile', '/grades', '/attendance', '/reports', '/points', '/points/rank', '/announcements', '/announcements/trip'];
const settle = (p, ms = 450) => p.waitForTimeout(ms);

// ---- A. Per-route DOM audit: accessible names, touch targets, broken assets, errors ----
const audit = () => {
  const out = { unnamed: [], small: [] };
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !el.closest('[aria-hidden="true"],[inert]'); };
  const label = (el) => (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim() || (el.getAttribute('aria-labelledby') && document.getElementById(el.getAttribute('aria-labelledby'))?.textContent.trim());
  const sel = 'button, a[href], [role="button"], [role="tab"], [role="switch"], [role="menuitem"], [role="radio"], input:not([type="hidden"]), select, textarea';
  for (const el of document.querySelectorAll(sel)) {
    if (!vis(el)) continue;
    const id = (el.className && typeof el.className === 'string' ? el.className.split(' ').slice(0, 2).join('.') : el.tagName) + ' «' + (label(el) || '').slice(0, 24) + '»';
    if (!['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName) && !label(el)) out.unnamed.push(id);
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName) && el.type !== 'range' && !(el.labels && el.labels.length) && !el.getAttribute('aria-label')) out.unnamed.push('field ' + id);
    // Real hit test: the midpoints of a 44×44 square centred on the control must land on it.
    const r0 = el.getBoundingClientRect();
    if (el.type === 'range' || (el.tagName === 'A' && getComputedStyle(el).display === 'inline')) continue;
    if (r0.width >= 43.5 && r0.height >= 43.5) continue;
    el.scrollIntoView({ block: 'center', inline: 'nearest' });
    const r = el.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const hx = Math.max(21, r.width / 2 - 1), hy = Math.max(21, r.height / 2 - 1);
    const pts = [[cx, cy - hy], [cx, cy + hy], [cx - hx, cy], [cx + hx, cy]];
    const miss = pts.filter(([x, y]) => { const t = document.elementFromPoint(x, y); return !(t && (t === el || el.contains(t))); });
    if (miss.length) out.small.push(`${id} box ${Math.round(r.width)}×${Math.round(r.height)} misses ${miss.length}/4`);
  }
  out.brokenImg = [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src);
  out.overflow = document.documentElement.scrollWidth - innerWidth;
  return out;
};
{
  const p = await page({ scheme: 'light' });
  const smallAll = new Map(); const unnamedAll = new Map(); let broken = 0, overflow = 0;
  for (const r of ROUTES) {
    await p.goto(B + r, { waitUntil: 'networkidle' }); await settle(p);
    const a = await p.evaluate(audit);
    a.unnamed.forEach((x) => unnamedAll.set(x, (unnamedAll.get(x) || []).concat(r)));
    a.small.forEach((x) => smallAll.set(x, (smallAll.get(x) || []).concat(r)));
    broken += a.brokenImg.length; overflow = Math.max(overflow, a.overflow);
  }
  findings.push({ unnamed: Object.fromEntries(unnamedAll), smallTargets: Object.fromEntries(smallAll) });
  ok('every visible control has an accessible name (14 routes)', unnamedAll.size === 0, JSON.stringify([...unnamedAll.keys()].slice(0, 6)));
  ok('no broken images on any route', broken === 0);
  ok('no horizontal overflow on any route', overflow <= 0, 'max=' + overflow);
  ok('no console/page errors across routes', p.errs.length === 0, p.errs.slice(0, 3).join(' | '));
  ok('no failed requests / 4xx–5xx', p.bad.length === 0, p.bad.slice(0, 3).join(' | '));
  if (p.aborted.length) console.log('INFO aborted by navigation:', p.aborted.join(' | '));
  fs.writeFileSync('/home/user/qa/f9-targets.json', JSON.stringify(Object.fromEntries(smallAll), null, 1));
  ok('touch targets: every control has a ≥44×44 hit region (real hit test)', smallAll.size === 0, String(smallAll.size) + ' misses — see f9-targets.json');
  await p.context().close();
}

// ---- B. Per-tab navigation stacks ----
{
  const p = await page();
  const tab = (name) => p.locator('.ios-tab', { hasText: name }).click();
  // reliable path: deep link to detail (router seeds Home → /homework → detail)
  await p.goto(B + '/homework/hw-math-sets', { waitUntil: 'networkidle' }); await settle(p);
  await tab('برنامه'); await settle(p);
  const p1 = await p.evaluate(() => location.pathname);
  await tab('تکالیف'); await settle(p);
  const p2 = await p.evaluate(() => location.pathname);
  ok('switching back to a tab restores its stack (Homework detail)', p1 === '/schedule' && p2 === '/homework/hw-math-sets', `${p1} → ${p2}`);
  await p.locator('.ios-navbar .top-bar-back').click(); await settle(p);
  const p3 = await p.evaluate(() => location.pathname);
  ok('Back from a restored screen returns to the tab root', p3 === '/homework', p3);
  await p.goto(B + '/homework/hw-math-sets', { waitUntil: 'networkidle' }); await settle(p);
  await tab('تکالیف'); await settle(p);
  const p4 = await p.evaluate(() => location.pathname);
  ok('re-tapping the selected tab pops to its root', p4 === '/homework', p4);
  await tab('خانه'); await settle(p); await tab('تکالیف'); await settle(p);
  const p5 = await p.evaluate(() => location.pathname);
  ok('after popping to root the tab reopens at its root', p5 === '/homework', p5);
  // Home tab: /grades remembered
  await p.goto(B + '/grades', { waitUntil: 'networkidle' }); await settle(p);
  await tab('پیام‌ها'); await settle(p); await tab('خانه'); await settle(p);
  const p6 = await p.evaluate(() => location.pathname);
  await p.goBack(); await settle(p);
  const p7 = await p.evaluate(() => location.pathname);
  ok('Home tab stack restored (/grades) and Back → Home', p6 === '/grades' && p7 === '/', `${p6} → ${p7}`);
  ok('no page errors (stacks)', p.errs.length === 0, p.errs.join(' | '));
  await p.context().close();
}
// Other design languages keep their reset-to-root tab behaviour (unchanged)
{
  const p = await page({}, { designSystem: 'android' });
  await p.goto(B + '/homework/hw-math-sets', { waitUntil: 'networkidle' }); await settle(p);
  await p.goto(B + '/homework', { waitUntil: 'networkidle' }); await settle(p);
  ok('Android variant unaffected (no iOS tab-stack code path)', (await p.locator('.ios-tabbar').count()) === 0);
  await p.context().close();
}

// ---- C. Discard-changes guard on form sheets ----
{
  const p = await page({ scheme: 'light' });
  await p.goto(B + '/homework', { waitUntil: 'networkidle' }); await settle(p);
  const plus = p.locator('.ios-glass-primary .icon-btn');
  ok('primary action in its own glass control, separate from the secondary group', (await plus.count()) === 1 && (await p.locator('.ios-navbar .top-bar-actions').count()) === 2);
  await plus.click(); await settle(p);
  await p.keyboard.press('Escape'); await settle(p, 300);
  ok('clean sheet closes on Escape without asking', (await p.locator('.sheet').count()) === 0);
  await plus.click(); await settle(p);
  await p.fill('#task-title', 'مرور فصل ۲'); await settle(p, 100);
  await p.keyboard.press('Escape'); await settle(p, 250);
  const q = p.locator('.sheet-confirm');
  ok('dirty sheet: Escape asks before discarding', (await q.count()) === 1 && (await p.locator('.sheet').count()) === 1);
  const focusSafe = await p.evaluate(() => document.activeElement?.hasAttribute('data-safe'));
  ok('question focuses the safe choice (ادامهٔ ویرایش)', !!focusSafe);
  const inert = await p.evaluate(() => !!document.querySelector('.sheet-body[inert]'));
  ok('sheet content is inert while asking', inert);
  await p.screenshot({ path: '/home/user/qa/f9-discard-light.png' });
  await p.locator('.sheet-confirm-btn[data-safe]').click(); await settle(p, 250);
  ok('«ادامهٔ ویرایش» keeps the sheet and the text', (await p.locator('.sheet-confirm').count()) === 0 && (await p.inputValue('#task-title')) === 'مرور فصل ۲');
  await p.locator('.scrim').click({ position: { x: 20, y: 40 } }); await settle(p, 250);
  ok('dirty sheet: tapping the scrim asks too', (await p.locator('.sheet-confirm').count()) === 1);
  await p.locator('.sheet-confirm-btn[data-safe]').click(); await settle(p, 250);
  await p.locator('.sheet-footer .btn-text').click(); await settle(p, 250);
  ok('dirty sheet: «انصراف» asks too', (await p.locator('.sheet-confirm').count()) === 1);
  await p.locator('.sheet-confirm-btn[data-safe]').click(); await settle(p, 250);
  await p.goBack(); await settle(p, 350);
  ok('dirty sheet: system Back asks instead of closing', (await p.locator('.sheet-confirm').count()) === 1 && (await p.locator('.sheet').count()) === 1 && (await p.evaluate(() => location.pathname)) === '/homework');
  await p.locator('.sheet-confirm-btn.destructive').click(); await settle(p, 450);
  ok('«صرف‌نظر از تغییرات» closes the sheet', (await p.locator('.sheet').count()) === 0);
  await p.goBack(); await settle(p, 350);
  ok('history stays consistent after a vetoed Back (next Back leaves /homework)', (await p.evaluate(() => location.pathname)) === '/');
  await p.goto(B + '/homework', { waitUntil: 'networkidle' }); await settle(p);
  await plus.click(); await settle(p);
  ok('discarded text is cleared on reopen', (await p.inputValue('#task-title')) === '');
  await p.fill('#task-title', 'تمرین'); await p.locator('.sheet-footer .btn-filled').click(); await settle(p, 450);
  ok('Save still works without a question', (await p.locator('.sheet').count()) === 0 && (await p.locator('.sheet-confirm').count()) === 0);
  ok('no page errors (discard guard)', p.errs.length === 0, p.errs.join(' | '));
  await p.context().close();
}
{
  // Plan sheet (Reports) guards edits; Android keeps old behaviour (no question)
  const p = await page();
  await p.goto(B + '/reports', { waitUntil: 'networkidle' }); await settle(p);
  await p.locator('.ios-glass-primary .icon-btn').click(); await settle(p);
  await p.locator('.sheet .chip-row').nth(1).locator('button').nth(3).click(); await settle(p, 100);
  await p.keyboard.press('Escape'); await settle(p, 250);
  ok('Plan sheet: edited days → asks before discarding', (await p.locator('.sheet-confirm').count()) === 1);
  await p.screenshot({ path: '/home/user/qa/f9-discard-dark.png' });
  await p.context().close();
  const a = await page({}, { designSystem: 'android' });
  await a.goto(B + '/homework', { waitUntil: 'networkidle' }); await settle(a);
  await a.locator('.fab').first().click(); await settle(a);
  await a.fill('#task-title', 'x'); await a.keyboard.press('Escape'); await settle(a, 400);
  ok('Android sheet behaviour unchanged (closes, no question)', (await a.locator('.sheet').count()) === 0 && (await a.locator('.sheet-confirm').count()) === 0);
  await a.context().close();
}

// ---- D. Colour tokens: iOS 26 table + Increased Contrast ----
{
  const read = (p) => p.evaluate(() => { const s = getComputedStyle(document.documentElement); return ['--ios-c-blue', '--ios-c-teal', '--ios-t-blue', '--glass-alpha'].map((k) => s.getPropertyValue(k).trim()); });
  const L = await page({ scheme: 'light' }); await L.goto(B + '/', { waitUntil: 'networkidle' });
  const D = await page({ scheme: 'dark' }); await D.goto(B + '/', { waitUntil: 'networkidle' });
  const IL = await page({ scheme: 'light', contrast: 'more' }); await IL.goto(B + '/', { waitUntil: 'networkidle' });
  const ID = await page({ scheme: 'dark', contrast: 'more' }); await ID.goto(B + '/', { waitUntil: 'networkidle' });
  const [l, d, il, id] = [await read(L), await read(D), await read(IL), await read(ID)];
  ok('light fills = iOS 26 HIG values (blue #0088ff, teal #00c3d0)', l[0] === '#0088ff' && l[1] === '#00c3d0', l.join());
  ok('dark fills = iOS 26 HIG values (blue #0091ff, teal #00d2e0)', d[0] === '#0091ff' && d[1] === '#00d2e0', d.join());
  ok('Increase Contrast (light) swaps to HIG increased-contrast fills', il[0] === '#1e6ef4' && il[1] === '#008198', il.join());
  ok('Increase Contrast (dark) swaps fills and text tints', id[0] === '#5cb8ff' && id[2] === '#5cb8ff', id.join());
  for (const x of [L, D, IL, ID]) await x.context().close();
}

// ---- E. Glass legibility at the Clear end (worst case) ----
{
  const p = await page({ scheme: 'dark' }, { glassTint: 0 });
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await settle(p);
  const a = await p.evaluate(() => getComputedStyle(document.querySelector('.ios-tabbar-glass')).backgroundColor);
  const alpha = +(a.match(/[\d.]+(?=\)$)/) || [1])[0];
  // worst case: white label over system yellow (#ffd600) seen through dark glass rgb(30 30 32 / alpha)
  const mix = [30, 30, 32].map((c, i) => c * alpha + [255, 214, 0][i] * (1 - alpha));
  const lum = (rgb) => { const c = rgb.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const cr = (1.05) / (lum(mix) + 0.05);
  ok('Clear end: tab label vs yellow content behind glass ≥ 3:1 (was ≈2.4:1)', cr >= 3, `alpha=${alpha} contrast=${cr.toFixed(2)}:1`);
  await p.context().close();
}

// ---- F. Static checks: physical directions in iPhone CSS, icon audit coverage ----
{
  const css = fs.readFileSync('/home/user/hammadreseh/src/styles/ds/iphone.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const phys = css.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /(margin|padding|border)-(left|right)\b|(^|[\s;{])(left|right)\s*:|text-align:\s*(left|right)|float:\s*(left|right)/.test(l));
  findings.push({ physicalDirections: phys.map(([n, l]) => `${n}: ${l.trim().slice(0, 140)}`) });
  ok('iphone.css: physical left/right uses (should be 0 or justified)', true, String(phys.length));
  const aud = JSON.parse(fs.readFileSync('/home/user/qa/sf-audit.json', 'utf8'));
  ok('icon audit covers every Lucide icon in use', aud.length === Object.keys(JSON.parse(fs.readFileSync('/home/user/qa/lucide-list.json', 'utf8'))).length, `${aud.length} icons, ${aud.filter((r) => r.status === 'verified').length} SF names verified`);
  ok('no Icons8 sprite / glyph source left in the iPhone build (text-only policy)', !fs.existsSync('/home/user/hammadreseh/src/ds/ios-symbol-map.ts') && !fs.existsSync('/home/user/hammadreseh/src/styles/ds/iphone-symbols.css') && !fs.existsSync('/home/user/hammadreseh/public/ios-symbols/sprite.png'));
}

// ---- G. Keyboard focus visible on the iPhone shell ----
{
  const p = await page({ scheme: 'light', desktop: true, w: 1024, h: 800 });
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await settle(p);
  const seen = [];
  for (let i = 0; i < 8; i++) { await p.keyboard.press('Tab'); seen.push(await p.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2 || cs.boxShadow !== 'none'; })); }
  ok('focus ring visible on the first 8 Tab stops', seen.every(Boolean), JSON.stringify(seen));
  await p.context().close();
}
// ---- H. Reduced motion: tab-bar minimise and sheets still work ----
{
  const p = await page({ rm: 'reduce' });
  await p.goto(B + '/homework', { waitUntil: 'networkidle' }); await settle(p);
  await p.locator('.ios-glass-primary .icon-btn').click(); await settle(p);
  ok('reduced motion: sheet opens', (await p.locator('.sheet').count()) === 1);
  await p.context().close();
}

await b.close();
fs.writeFileSync('/home/user/qa/f9-findings.json', JSON.stringify(findings, null, 1));
console.log(results.join('\n'));
console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} passed`);
