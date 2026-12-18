import { chromium } from 'playwright';
const B = 'http://localhost:4173';
const ROUTES = ['/', '/schedule', '/homework', '/homework/hw-math-sets', '/messages', '/messages/ch-math', '/profile', '/grades', '/attendance', '/reports', '/points', '/points/rank', '/announcements', '/announcements/trip'];
const b = await chromium.launch();
const issues = new Map(); let views = 0;
const scan = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; for (let n = e; n && n !== document.documentElement; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; } return true; };
  const path = (e) => { const parts = []; let n = e; for (let i = 0; i < 3 && n && n !== document.body; i++, n = n.parentElement) parts.unshift(n.tagName.toLowerCase() + (n.classList.length ? '.' + [...n.classList].slice(0, 2).join('.') : '')); return parts.join(' > '); };
  const out = [];
  // 1. icons: any visible svg/img/mask glyph that is not a data graphic / colour sample / form-control fill
  const DATA = (e) => e.closest('svg.ring, .ring, .swatch-shape, .lin-progress, .chart, .ios-range-wrap, .switch, .check-ring, .step-box, .sheet-grab, [data-liquid-ignore], canvas');
  for (const e of document.querySelectorAll('svg, img, [class*="ios-sym"]')) { if (e.tagName === 'svg' && e.parentElement.closest('svg')) continue; if (!vis(e) || DATA(e)) continue; out.push(['VISIBLE-GLYPH', path(e)]); }
  // 2. controls with no visible text and no accessible text inside (role-based controls with fills are fine)
  for (const c of document.querySelectorAll('button, a[href], [role=button], [role=tab], [role=menuitem], [role=menuitemradio]')) {
    if (!vis(c) || c.matches('[role=switch], [role=checkbox], .swatch, .ios-tab-lens, .sheet-grab, .ripple-host') || c.closest('[aria-hidden=true]')) continue;
    const txt = [...c.querySelectorAll('*')].filter((x) => x.childNodes.length && vis(x)).map((x) => [...x.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('')).join('') + [...c.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('');
    const pseudo = getComputedStyle(c, '::after').content;
    if (!txt.trim() && !(pseudo && pseudo !== 'none' && pseudo !== '""' && pseudo !== 'normal')) out.push(['NO-VISIBLE-TEXT', path(c) + ' «' + (c.getAttribute('aria-label') || '') + '»']);
  }
  // 3. empty boxes: painted, ≥10px, no visible text/content inside, not a known non-icon element
  const OK = '.ios-tab-lens, .swatch, .swatch-shape, .switch, .switch *, .check-ring, .check, .step-box, .lin-progress, .lin-progress *, .ios-range-wrap, .ios-range-wrap *, .sheet-grab, .sheet-grab *, .badge, .glass, .scrim, .sheet, .sheet *, .ring, .ring *, .ios-dock-lens, .skeleton, hr, .divider, .now-progress, .now-progress *, .tl-dot, .tl-line, .cal-dot, .bar, .bar *, .dot, .ios-tabbar-glass, .card, .list-group, .ios-navbar, .composer *, input, textarea, select, .chip-row, .tabs, .tabs *, .btn-group *, .segmented *, .day-strip *, .week *, .att-cell, .att-grid *, .heat *, .spark *';
  for (const e of document.querySelectorAll('body *')) {
    if (!vis(e) || e.matches(OK) || e.closest('svg') || e.tagName === 'svg') continue;
    const r = e.getBoundingClientRect(); if (r.width < 10 || r.height < 10 || r.width > 140 || r.height > 140) continue;
    const cs = getComputedStyle(e); const painted = (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || cs.backgroundImage !== 'none' || parseFloat(cs.borderTopWidth) > 0;
    if (!painted) continue;
    if (e.innerText.trim()) continue;
    if ([...e.querySelectorAll('svg.ring, input, canvas, img')].some(vis)) continue;
    out.push(['EMPTY-BOX', path(e) + ` ${Math.round(r.width)}×${Math.round(r.height)}`]);
  }
  return out;
};
async function collect(p, tag) { views++; for (const [k, w] of await p.evaluate(scan)) { const key = k + '|' + w; if (!issues.has(key)) issues.set(key, new Set()); issues.get(key).add(tag); } }
for (const [w, h] of [[393, 852], [1024, 768], [1280, 800]]) {
  for (const scheme of ['light']) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600, colorScheme: scheme });
    await ctx.addInitScript((kind) => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: kind, v: 2, liquidGlass: false, installDismissed: false })), w < 600 ? 'mobile' : 'desktop');
    const p = await ctx.newPage();
    for (const r of ROUTES) {
      await p.goto(B + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(350);
      await collect(p, `${w}${r}`);
      const sel = 'button[aria-haspopup]:visible, .fab:visible, .ios-glass-primary button:visible, .ios-nav-side.end button:visible';
      const n = Math.min(await p.locator(sel).count(), 6);
      for (let i = 0; i < n; i++) {
        try { await p.locator(sel).nth(i).click({ timeout: 1500 }); await p.waitForTimeout(450);
          if (new URL(p.url()).pathname !== r) { await collect(p, `${w}${r}→nav`); await p.goto(B + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(300); continue; }
          await collect(p, `${w}${r}[${i}]`); await p.keyboard.press('Escape'); await p.waitForTimeout(350); } catch {}
      }
    }
    // chooser + about dialog + snackbar
    await p.goto(B + '/profile', { waitUntil: 'networkidle' });
    for (const name of ['درباره', 'زبان طراحی']) { const t = p.locator('.list-item, button', { hasText: name }).first(); if (await t.count()) { try { await t.click({ timeout: 1500 }); await p.waitForTimeout(500); await collect(p, `${w}/profile{${name}}`); await p.keyboard.press('Escape'); await p.waitForTimeout(400); } catch {} } }
    await ctx.close();
  }
}
await b.close();
console.log('views scanned:', views);
const rows = [...issues.entries()].sort();
for (const [k, tags] of rows) console.log(k, ' ⟵ ', [...tags].slice(0, 3).join(' '), tags.size > 3 ? `(+${tags.size - 3})` : '');
console.log('TOTAL issues:', rows.length);
