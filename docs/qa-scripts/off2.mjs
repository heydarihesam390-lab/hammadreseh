import { chromium } from 'playwright';
const b = await chromium.launch();
for (const [w,h,tag] of [[412,915,'m'],[1280,800,'d']]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: 'dark' });
  const p = await ctx.newPage();
  await p.goto('http://localhost:4173/homework', { waitUntil: 'networkidle' });
  await ctx.setOffline(true); await p.waitForTimeout(400);
  await p.click('.hw-item .check >> nth=0'); await p.waitForTimeout(700);
  await p.screenshot({ path: `shots/o-${tag}.png` });
  await ctx.close();
}
await b.close();
