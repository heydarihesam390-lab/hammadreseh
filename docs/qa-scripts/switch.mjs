import { chromium } from 'playwright';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, colorScheme: 'dark', hasTouch: true, isMobile: true, locale: 'fa-IR' });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', e => errors.push('pageerror: ' + e.message));
p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
// First run: chooser visible
console.log('chooser heading:', await p.textContent('#chooser-title'));
await p.click('.device-card[data-kind="mobile"]');
await p.waitForTimeout(500);
console.log('step2:', await p.textContent('#chooser-title'));
await p.click('[data-ds-option="iphone"]');
await p.click('.chooser-primary');
await p.waitForTimeout(800);
console.log('ds after choose:', await p.evaluate(() => [document.documentElement.dataset.ds, document.documentElement.dataset.dsFamily, JSON.parse(localStorage['hm:prefs']).designSystem]));
// Go to profile, set a marker to detect reload
await p.click('.ios-tab:has-text("حساب کاربری")');
await p.waitForTimeout(800);
await p.evaluate(() => { window.__marker = 42; window.scrollTo(0, 400); });
const y0 = await p.evaluate(() => scrollY);
await p.click('.ds-option[data-ds-option="android"]');
await p.waitForTimeout(800);
console.log('after switch:', await p.evaluate(() => [location.pathname, window.__marker, document.documentElement.dataset.ds, !!document.querySelector('.nav-bar'), !!document.querySelector('.ios-tabbar'), scrollY]), 'y0', y0);
await p.screenshot({ path: 'shots/switch-android-profile.png' });
await p.click('.ds-option[data-ds-option="windows-11"]');
await p.waitForTimeout(800);
console.log('after switch2:', await p.evaluate(() => [location.pathname, window.__marker, document.documentElement.dataset.ds, !!document.querySelector('.win-titlebar')]));
await p.screenshot({ path: 'shots/switch-w11-mobile-profile.png' });
// open minimal pane
await p.click('.win-titlebar .win-tb-btn[aria-label]:not([aria-label="بازگشت"])').catch(e=>console.log('no ham', e.message));
await p.waitForTimeout(500);
await p.screenshot({ path: 'shots/switch-w11-mobile-pane.png' });
await p.keyboard.press('Escape');
await p.waitForTimeout(300);
console.log('pane after esc:', await p.getAttribute('.win-nav', 'data-overlay'));
// reload → persists
await p.reload({ waitUntil: 'networkidle' });
await p.waitForTimeout(600);
console.log('after reload:', await p.evaluate(() => [location.pathname, document.documentElement.dataset.ds, !!document.querySelector('.chooser')]));
// clear storage → chooser again
await p.evaluate(() => localStorage.clear());
await p.reload({ waitUntil: 'networkidle' });
await p.waitForTimeout(600);
console.log('after clear:', await p.evaluate(() => !!document.querySelector('.chooser.first-run')));
console.log(errors.join('\n'));
await b.close();
