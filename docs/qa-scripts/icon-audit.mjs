// Inventory every visible icon-like element in the iPhone theme and classify it.
import { chromium } from 'playwright';
const B = 'http://localhost:4173';
const ROUTES = ['/', '/schedule', '/homework', '/homework/hw-math-sets', '/messages', '/messages/ch-math', '/profile', '/grades', '/attendance', '/reports', '/points', '/points/rank', '/announcements', '/announcements/trip'];
const b = await chromium.launch();
const found = new Map();
const scan = (route) => {
  const out = [];
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0; };
  const path = (e) => { const parts = []; let n = e; for (let i = 0; i < 4 && n && n !== document.body; i++, n = n.parentElement) parts.unshift(n.tagName.toLowerCase() + (n.classList.length ? '.' + [...n.classList].filter((c) => !c.startsWith('lucide')).slice(0, 2).join('.') : '')); return parts.join(' > '); };
  const icons = [...document.querySelectorAll('svg, .ios-sym, img')].filter(vis).filter((e) => !e.closest('svg:not(:scope)') || e.tagName !== 'svg' || true);
  for (const e of icons) {
    if (e.tagName === 'svg' && e.parentElement?.closest('svg')) continue;
    const lucide = [...(e.classList || [])].find((c) => c.startsWith('lucide-')) || (e.tagName === 'svg' ? (e.classList.contains('lucide') ? 'lucide' : 'svg:' + (e.getAttribute('class') || e.parentElement.className || '?')) : e.className || e.tagName);
    const ctl = e.closest('button, a, [role=button], [role=tab], [role=switch], [role=checkbox], [role=menuitem], [role=menuitemradio], [role=radio], label');
    let kind = 'decorative';
    if (ctl) { const clone = ctl.cloneNode(true); clone.querySelectorAll('svg, .badge, .ios-sym, .sr-only, .visually-hidden').forEach((x) => x.remove()); kind = clone.textContent.trim() ? 'in-labelled-control' : 'ICON-ONLY-CONTROL'; }
    out.push({ route, icon: lucide, kind, where: path(e), label: ctl ? (ctl.getAttribute('aria-label') || ctl.textContent.trim()).slice(0, 40) : '' });
  }
  return out;
};
async function collect(p, tag) { for (const r of await p.evaluate(scan, tag)) { const k = `${r.kind}|${r.icon}|${r.where}`; if (!found.has(k)) found.set(k, { ...r, routes: new Set() }); found.get(k).routes.add(tag); } }
for (const [w, h] of [[393, 852], [1024, 768]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 });
  await ctx.addInitScript((kind) => localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: kind, v: 2, liquidGlass: false })), w < 600 ? 'mobile' : 'desktop');
  const p = await ctx.newPage();
  for (const r of ROUTES) {
    await p.goto(B + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
    await collect(p, `${w}${r}`);
    // open every menu / sheet trigger reachable by aria-haspopup or known add buttons, one at a time
    const triggers = await p.locator('button[aria-haspopup]:visible, .fab:visible, button.icon-btn:visible').count();
    for (let i = 0; i < Math.min(triggers, 8); i++) {
      const t = p.locator('button[aria-haspopup]:visible, .fab:visible, button.icon-btn:visible').nth(i);
      const lbl = await t.getAttribute('aria-label').catch(() => null);
      if (!lbl || /بازگشت|نوار کناری/.test(lbl)) continue;
      try { await t.click({ timeout: 1500 }); await p.waitForTimeout(450); if (new URL(p.url()).pathname !== r) { await collect(p, `${w}${r}→${lbl}`); await p.goto(B + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(300); continue; } await collect(p, `${w}${r}[${lbl}]`); await p.keyboard.press('Escape'); await p.waitForTimeout(350); } catch {}
    }
  }
  await ctx.close();
}
await b.close();
const rows = [...found.values()].sort((a, b) => a.kind.localeCompare(b.kind) || a.icon.localeCompare(b.icon));
const fs = await import('node:fs');
fs.writeFileSync('icon-audit.json', JSON.stringify(rows.map((r) => ({ ...r, routes: [...r.routes] })), null, 1));
const byKind = {}; for (const r of rows) byKind[r.kind] = (byKind[r.kind] || 0) + 1;
console.log(byKind);
for (const r of rows.filter((r) => r.kind === 'ICON-ONLY-CONTROL')) console.log(r.icon.padEnd(26), '|', r.label.padEnd(28), '|', r.where, '|', [...r.routes].slice(0, 2).join(' '));
console.log('---- decorative / in labelled controls: distinct icons');
console.log([...new Set(rows.filter((r) => r.kind !== 'ICON-ONLY-CONTROL').map((r) => r.icon))].join(' '));
console.log('---- non-lucide svgs'); for (const r of rows.filter((r) => !r.icon.startsWith('lucide'))) console.log(r.kind, r.icon, '|', r.where, '|', [...r.routes][0]);
