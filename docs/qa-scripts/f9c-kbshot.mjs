import { chromium } from 'playwright';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, colorScheme: 'dark', hasTouch: true, isMobile: true });
await ctx.addInitScript(() => { localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: 'iphone', deviceKind: 'mobile', v: 2 }));
  const fake = new EventTarget(); let h = null;
  Object.defineProperties(fake, { height: { get: () => h ?? innerHeight }, width: { get: () => innerWidth }, offsetTop: { get: () => 0 }, offsetLeft: { get: () => 0 }, scale: { get: () => 1 } });
  window.__kb = (px) => { h = px ? innerHeight - px : null; fake.dispatchEvent(new Event('resize')); };
  Object.defineProperty(window, 'visualViewport', { get: () => fake, configurable: true }); });
const p = await ctx.newPage(); await p.goto('http://localhost:4173/homework', { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
await p.locator('button[aria-label="افزودن یادآور شخصی"]:visible').first().click(); await p.waitForTimeout(700);
await p.locator('#task-title').focus(); await p.evaluate(() => window.__kb(336)); await p.waitForTimeout(500);
// paint a grey block where the real keyboard would be, so the screenshot shows the relationship
await p.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset-inline:0;bottom:0;height:336px;background:repeating-linear-gradient(45deg,#3a3a3c 0 12px,#2c2c2e 12px 24px);z-index:99999;display:grid;place-items:center;color:#ddd;font:600 15px Vazirmatn'; d.textContent = 'محل کیبورد (شبیه‌سازی)'; document.body.append(d); });
await p.screenshot({ path: 'f9c-kb-sheet.png' });
await p.goto('http://localhost:4173/messages/ch-math', { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
await p.locator('.composer textarea').focus(); await p.evaluate(() => window.__kb(336)); await p.waitForTimeout(400);
await p.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset-inline:0;bottom:0;height:336px;background:repeating-linear-gradient(45deg,#3a3a3c 0 12px,#2c2c2e 12px 24px);z-index:99999;display:grid;place-items:center;color:#ddd;font:600 15px Vazirmatn'; d.textContent = 'محل کیبورد (شبیه‌سازی)'; document.body.append(d); });
await p.screenshot({ path: 'f9c-kb-chat.png' }); await b.close();
