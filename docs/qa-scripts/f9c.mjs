// Follow-up 9c — third pass: software keyboard (simulated visualViewport), forms & validation,
// keyboard focus order + visibility, reduced transparency on every glass layer, calm springs,
// capsules under large text, other design languages untouched by the keyboard hook.
import { chromium } from 'playwright';
const B = 'http://localhost:4173';
const b = await chromium.launch();
const results = [];
const ok = (name, pass, info = '') => results.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
const errs = [];
async function page(opts = {}, prefs = {}) {
  const ctx = await b.newContext({ viewport: { width: opts.w || 393, height: opts.h || 852 }, deviceScaleFactor: 1, colorScheme: opts.scheme || 'dark', hasTouch: opts.touch ?? true, isMobile: opts.mobile ?? true, reducedMotion: opts.motion || 'reduce', timezoneId: 'Asia/Tehran' });
  await ctx.addInitScript((pr) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2, ...pr })); sessionStorage.setItem('seeded', '1'); } }, prefs);
  if (opts.fakeVV) await ctx.addInitScript(() => {
    // Stand-in for iOS Safari's visual viewport: the keyboard covers `px` at the bottom and the
    // layout viewport does not resize. This simulates the API signal only — not a real keyboard.
    const fake = new EventTarget(); let h = null, top = 0;
    Object.defineProperties(fake, { height: { get: () => h ?? innerHeight }, width: { get: () => innerWidth }, offsetTop: { get: () => top }, offsetLeft: { get: () => 0 }, scale: { get: () => 1 }, pageTop: { get: () => scrollY + top }, pageLeft: { get: () => 0 } });
    window.__kb = (px, t = 0) => { h = px ? innerHeight - px - t : null; top = px ? t : 0; fake.dispatchEvent(new Event('resize')); };
    Object.defineProperty(window, 'visualViewport', { get: () => fake, configurable: true });
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  return p;
}
const settle = (p, ms = 450) => p.waitForTimeout(ms);
const kbState = (p) => p.evaluate(() => ({ kb: getComputedStyle(document.documentElement).getPropertyValue('--ios-kb').trim(), open: document.documentElement.dataset.kb === 'open', ih: innerHeight }));
const vis = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return e ? getComputedStyle(e).visibility : 'absent'; }, sel);

// ---- K. Software keyboard ----
{
  const p = await page({ fakeVV: true });
  // K1 chat composer
  await p.goto(B + '/messages/ch-math', { waitUntil: 'networkidle' }); await settle(p);
  await p.locator('.composer textarea').focus(); await p.evaluate(() => window.__kb(336)); await settle(p, 200);
  let s = await kbState(p);
  const comp = await p.evaluate(() => document.querySelector('.composer-wrap').getBoundingClientRect().bottom);
  ok('K1 chat: keyboard open → --ios-kb = 336px, composer sits above the keyboard', s.open && s.kb === '336px' && comp <= s.ih - 336 + 1, `kb=${s.kb} open=${s.open} composerBottom=${Math.round(comp)} limit=${s.ih - 336}`);
  await p.locator('.composer textarea').blur(); await p.evaluate(() => window.__kb(0)); await settle(p, 200);
  s = await kbState(p);
  ok('K1 chat: keyboard closed → state cleared', !s.open && s.kb === '0px', JSON.stringify(s));
  // K2 sheet with a text field
  await p.goto(B + '/homework', { waitUntil: 'networkidle' }); await settle(p);
  await p.locator('button[aria-label="افزودن یادآور شخصی"]:visible').first().click(); await settle(p, 600);
  await p.locator('#task-title').focus(); await p.evaluate(() => window.__kb(336)); await settle(p, 250);
  const sh = await p.evaluate(() => { const r = document.querySelector('.sheet').getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
  s = await kbState(p);
  ok('K2 sheet lifted above keyboard, top still on screen', sh.bottom <= s.ih - 336 + 1 && sh.top >= 0, `sheet ${Math.round(sh.top)}–${Math.round(sh.bottom)}, keyboard top ${s.ih - 336}`);
  ok('K2 tab bar hidden while typing', (await vis(p, '.ios-tabbar')) === 'hidden');
  const fieldVisible = await p.evaluate(() => { const r = document.querySelector('#task-title').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight - 336; });
  ok('K2 focused field visible above the keyboard', fieldVisible);
  await p.keyboard.press('Escape'); await settle(p, 500);
  // K3 homework detail note: action bar + tab bar hide
  await p.goto(B + '/homework/hw-math-sets', { waitUntil: 'networkidle' }); await settle(p);
  await p.locator('#hw-note').focus(); await p.evaluate(() => window.__kb(336)); await settle(p, 250);
  ok('K3 homework note: action bar and tab bar hidden while typing', (await vis(p, '.hwd-bar')) === 'hidden' && (await vis(p, '.ios-tabbar')) === 'hidden', `${await vis(p, '.hwd-bar')} / ${await vis(p, '.ios-tabbar')}`);
  await p.locator('#hw-note').blur(); await p.evaluate(() => window.__kb(0)); await settle(p, 250);
  ok('K3 bars return after typing', (await vis(p, '.hwd-bar')) === 'visible' && (await vis(p, '.ios-tabbar')) === 'visible');
  // K5 no false positive: a non-text control focused while the visual viewport shrinks (e.g. pinch zoom)
  await p.locator('.hwd-bar button').first().focus(); await p.evaluate(() => window.__kb(336)); await settle(p, 200);
  s = await kbState(p);
  ok('K5 no keyboard state when a button (not a text field) has focus', !s.open && s.kb === '0px', JSON.stringify(s));
  await p.evaluate(() => window.__kb(0));
  await p.context().close();
}
{ // K4 Chrome path: layout viewport resizes (interactive-widget=resizes-content)
  const p = await page();
  await p.goto(B + '/homework/hw-math-sets', { waitUntil: 'networkidle' }); await settle(p);
  await p.locator('#hw-note').focus(); await p.setViewportSize({ width: 393, height: 500 }); await settle(p, 300);
  let s = await kbState(p);
  ok('K4 resizing layout viewport (Chrome) while typing → keyboard state, bars hidden', s.open && (await vis(p, '.ios-tabbar')) === 'hidden', JSON.stringify(s));
  await p.locator('#hw-note').blur(); await p.setViewportSize({ width: 393, height: 852 }); await settle(p, 300);
  s = await kbState(p); ok('K4 cleared after blur + restore', !s.open);
  await p.context().close();
}
{ // K6 other design languages: hook not mounted
  const p = await page({}, { designSystem: 'android' });
  await p.goto(B + '/messages/ch-math', { waitUntil: 'networkidle' }); await settle(p);
  await p.locator('.composer textarea').focus(); await p.setViewportSize({ width: 393, height: 500 }); await settle(p, 300);
  const s = await p.evaluate(() => ({ ds: document.documentElement.dataset.ds, kbAttr: document.documentElement.dataset.kb ?? null }));
  ok('K6 Android: keyboard hook not active', s.ds === 'android' && s.kbAttr === null, JSON.stringify(s));
  await p.context().close();
}

// ---- P. Forms & validation ----
{
  const p = await page({ scheme: 'light' });
  await p.goto(B + '/homework', { waitUntil: 'networkidle' }); await settle(p);
  await p.locator('button[aria-label="افزودن یادآور شخصی"]:visible').first().click(); await settle(p, 600);
  const t = await p.evaluate(() => { const i = document.querySelector('#task-title'); const d = document.getElementById(i.getAttribute('aria-describedby')); return { req: i.getAttribute('aria-required'), label: !!document.querySelector('label[for="task-title"]'), hint: d?.textContent.slice(0, 30), saveDisabled: [...document.querySelectorAll('.sheet button')].find((x) => x.textContent.trim() === 'ذخیره')?.disabled }; });
  const fb = await p.evaluate(() => ({ field: getComputedStyle(document.querySelector('.sheet .field')).backgroundColor, sheet: getComputedStyle(document.querySelector('.sheet')).backgroundColor, save: getComputedStyle([...document.querySelectorAll('.sheet button')].find((x) => x.textContent.trim() === 'ذخیره')).backgroundColor, primary: getComputedStyle(document.documentElement).getPropertyValue('--md-sys-primary').trim() }));
  ok('P0 sheet field has a visible surface (≠ sheet background); disabled Save is not drawn in the accent', fb.field !== fb.sheet && !/rgb\(88, 86, 214\)|rgb\(94, 92, 230\)/.test(fb.save), JSON.stringify(fb));
  ok('P1 reminder title: label, aria-required, hint linked, Save disabled while empty', t.req === 'true' && t.label && !!t.hint && t.saveDisabled === true, JSON.stringify(t));
  await p.keyboard.press('Escape'); await settle(p, 500);
  await p.goto(B + '/reports', { waitUntil: 'networkidle' }); await settle(p);
  await p.locator('button[aria-label="افزودن جلسهٔ مطالعه به برنامه"]:visible').first().click(); await settle(p, 600);
  await p.locator('[role="group"][aria-label="روزهای تکرار"] [aria-pressed="true"], [role="group"][aria-label="روزهای تکرار"] [aria-checked="true"], [role="group"][aria-label="روزهای تکرار"] .selected').first().click(); await settle(p, 300);
  const v = await p.evaluate(() => { const g = document.querySelector('[role="group"][aria-label="روزهای تکرار"]'); const e = document.getElementById('plan-days-error'); return { described: g.getAttribute('aria-describedby'), role: e?.getAttribute('role'), text: e?.textContent, saveDisabled: [...document.querySelectorAll('.sheet button')].find((x) => x.textContent.trim() === 'ذخیره')?.disabled, color: e && getComputedStyle(e).color }; });
  ok('P2 study plan with no day: error is role=alert, linked to the group, Save disabled', v.role === 'alert' && v.described === 'plan-days-error' && v.saveDisabled === true, JSON.stringify(v));
  await p.screenshot({ path: 'f9c-plan-error.png' });
  await p.context().close();
}

// ---- F. Keyboard focus order & visibility (hardware keyboard, iPhone design language) ----
{
  const p = await page({ touch: false, mobile: false, scheme: 'light' });
  const bad = { invisible: [], noRing: [], hidden: [] }; let stops = 0;
  for (const r of ['/', '/homework', '/messages', '/profile']) {
    await p.goto(B + r, { waitUntil: 'networkidle' }); await settle(p);
    for (let i = 0; i < 30; i++) {
      await p.keyboard.press('Tab'); await p.waitForTimeout(60);
      const f = await p.evaluate(() => {
        const e = document.activeElement; if (!e || e === document.body) return null;
        const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
        const after = getComputedStyle(e, '::after'); const before = getComputedStyle(e, '::before');
        const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow !== 'none') || (after.outlineStyle !== 'none' && parseFloat(after.outlineWidth) > 0) || after.boxShadow !== 'none' || before.boxShadow !== 'none';
        // Range inputs draw the ring on the thumb pseudo-element, which getComputedStyle cannot read here:
        // accept it when the stylesheet defines a thumb focus outline (seen in f9c-slider-a.png).
        const thumbRing = e.type === 'range' && [...document.styleSheets].some((ss) => { try { return [...ss.cssRules].some((cr) => /focus-visible::-webkit-slider-thumb/.test(cr.selectorText || '') && /outline/.test(cr.cssText)); } catch { return false; } });
        return { name: (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 24), w: r.width, vis: cs.visibility, hidden: !!e.closest('[aria-hidden="true"], [inert]'), ring: ring || thumbRing };
      });
      if (!f) continue; stops++;
      if (!f.w || f.vis !== 'visible') bad.invisible.push(`${r}:${f.name}`);
      if (f.hidden) bad.hidden.push(`${r}:${f.name}`);
      if (!f.ring) bad.noRing.push(`${r}:${f.name}`);
    }
  }
  ok('F1 every Tab stop is visible (no focus on hidden controls)', bad.invisible.length === 0 && bad.hidden.length === 0, JSON.stringify({ invisible: bad.invisible.slice(0, 6), hidden: bad.hidden.slice(0, 6) }));
  ok(`F2 every Tab stop shows a focus indicator (${stops} stops)`, bad.noRing.length === 0, bad.noRing.slice(0, 8).join(', '));
  await p.context().close();
}

// ---- R. Reduced transparency: no backdrop blur, opaque bars/overlays ----
{
  const p = await page({ scheme: 'light' });
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
  const supported = await p.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce)').matches);
  const bad = [];
  for (const r of ['/', '/homework/hw-math-sets', '/messages/ch-math', '/profile']) {
    await p.goto(B + r, { waitUntil: 'networkidle' }); await settle(p);
    bad.push(...(await p.evaluate((route) => [...document.querySelectorAll('*')].filter((e) => { const cs = getComputedStyle(e); return (cs.backdropFilter && cs.backdropFilter !== 'none') || (cs.webkitBackdropFilter && cs.webkitBackdropFilter !== 'none'); }).filter((e) => e.getBoundingClientRect().width).map((e) => `${route}:${(e.className?.baseVal ?? e.className).toString().slice(0, 40)}`), r)));
  }
  ok('R1 reduced transparency (emulated via CDP): no element keeps a backdrop blur', supported && bad.length === 0, supported ? bad.slice(0, 6).join(', ') : 'media feature not emulated');
  await p.goto(B + '/', { waitUntil: 'networkidle' }); await settle(p);
  const tb = await p.evaluate(() => getComputedStyle(document.querySelector('.ios-tabbar-glass')).backgroundColor);
  const alpha = (c) => { const m = c.match(/rgba?\(([^)]+)\)/) || c.match(/color\(srgb ([^)]+)\)/); if (!m) return 1; const parts = m[1].split(/[ ,/]+/).filter(Boolean); return parts.length > 3 ? parseFloat(parts[3]) : 1; };
  ok('R2 tab bar background opaque under reduced transparency', alpha(tb) >= 0.97, tb);
  await p.context().close();
}

// ---- S. Calm springs: iPhone check mark does not overshoot; Android keeps its playful pop ----
for (const ds of ['iphone', 'android']) {
  const p = await page({ motion: 'no-preference' }, { designSystem: ds });
  await p.goto(B + '/homework/hw-math-sets', { waitUntil: 'networkidle' }); await settle(p);
  const done = p.locator('.hwd-bar button', { hasText: 'انجام‌شده' });
  if (await done.count() === 0) { ok(`S ${ds}: done button found`, false); await p.context().close(); continue; }
  await p.evaluate(() => { window.__mx = 0; window.__rot = 0; const tick = () => { const e = document.querySelector('.hwd-done-badge span[style*="grid"]'); if (e) { const t = getComputedStyle(e).transform; if (t && t !== 'none') { const [a, bb] = t.match(/matrix\(([^)]+)\)/)[1].split(',').map(Number); window.__mx = Math.max(window.__mx, Math.hypot(a, bb)); window.__rot = Math.max(window.__rot, Math.abs(Math.atan2(bb, a) * 57.3)); } } if (performance.now() < window.__end) requestAnimationFrame(tick); }; window.__end = performance.now() + 1200; requestAnimationFrame(tick); });
  await done.first().click(); await p.waitForTimeout(1300);
  const m = await p.evaluate(() => ({ max: +window.__mx.toFixed(3), rot: Math.round(window.__rot) }));
  if (ds === 'iphone') ok('S1 iPhone: check mark settles without overshoot or spin', m.max <= 1.005 && m.rot <= 1, JSON.stringify(m));
  else ok('S2 Android: Material check "pop" unchanged (overshoot + spin kept)', m.max > 1.02 && m.rot > 5, JSON.stringify(m));
  await p.context().close();
}

// ---- C. Capsules stay capsules with large text ----
{
  const p = await page({ scheme: 'light' }, { textScale: 'large' });
  await p.goto(B + '/homework/hw-math-sets', { waitUntil: 'networkidle' }); await settle(p);
  const c = await p.evaluate(() => [...document.querySelectorAll('.btn, .chip')].filter((e) => e.getBoundingClientRect().width).map((e) => { const r = e.getBoundingClientRect(); return { h: Math.round(r.height), rad: parseFloat(getComputedStyle(e).borderTopLeftRadius) }; }).filter((x) => x.rad < x.h / 2 - 0.5));
  ok('C1 large text: every button/chip is still a capsule (radius ≥ height/2)', c.length === 0, JSON.stringify(c.slice(0, 5)));
  await p.context().close();
}

ok('no console errors / page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close();
console.log(results.join('\n'));
console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} passed`);
