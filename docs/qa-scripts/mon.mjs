import { chromium } from 'playwright';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1.5, colorScheme: 'dark', hasTouch: true, isMobile: true });
const p = await ctx.newPage();
await p.goto('http://localhost:4173/schedule', { waitUntil: 'networkidle' });
await p.click('.dp-day >> nth=2'); await p.waitForTimeout(700);
await p.screenshot({ path: '/home/user/hammadreseh/docs/screenshots/schedule-monday-split.png' });
await b.close();
