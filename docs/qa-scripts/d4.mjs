import { chromium } from 'playwright';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
const p = await ctx.newPage();
await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' }); await p.waitForTimeout(700);
await p.screenshot({ path: '/home/user/hammadreseh/docs/screenshots/desktop-home.png', fullPage: true });
await b.close();
