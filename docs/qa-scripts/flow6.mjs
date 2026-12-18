import { chromium } from 'playwright';
const base = 'http://localhost:4173';
const b = await chromium.launch();
const errors = [];
async function mk(scheme, w, h, time) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1.5, colorScheme: scheme, hasTouch: true, isMobile: true, timezoneId: 'Asia/Tehran' });
  const p = await ctx.newPage();
  if (time) await p.clock.install({ time: new Date(time) });
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', e => errors.push('pageerror: ' + e.message));
  return [ctx, p];
}
const T = (d, hm) => `${d}T${hm}:00+03:30`;
const status = (p) => p.evaluate(() => document.querySelector('.live-status')?.innerText.replace(/\s+/g, ' '));
async function sched(name, time, view, scheme = 'dark', w = 412, h = 915) {
  const [ctx, p] = await mk(scheme, w, h, time);
  await p.goto(base + '/schedule', { waitUntil: 'networkidle' });
  if (view === 'week') { await p.locator('[aria-label="نمای برنامه"] button').nth(1).click(); }
  await p.waitForTimeout(view === 'week' ? 2000 : 900);
  await p.screenshot({ path: `shots/${name}.png` });
  console.log(name, '|', await status(p));
  await ctx.close();
}
await sched('e01-sat-lesson-day', T('2026-10-10', '10:12'), 'day');
await sched('e02-sat-lesson-week', T('2026-10-10', '10:12'), 'week');
await sched('e03-sat-break-week', T('2026-10-10', '10:40'), 'week');
await sched('e04-mon-half-day', T('2026-10-12', '10:50'), 'day');
await sched('e05-mon-half-week', T('2026-10-12', '10:50'), 'week');
await sched('e06-sat-after-week', T('2026-10-10', '15:00'), 'week');
await sched('e07-thu-weekend-week', T('2026-10-15', '11:00'), 'week');
await sched('e08-sat-before-day', T('2026-10-10', '07:05'), 'day');
await sched('e09-tue-light-week', T('2026-10-13', '11:20'), 'week', 'light', 360, 740);

// live ticking + migration from an old saved prefs with the demo clock on
{
  const [ctx, p] = await mk('dark', 412, 915, T('2026-10-10', '10:12'));
  await p.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('hm:prefs', JSON.stringify({ theme: 'dark', demoClock: true })); } });
  await p.goto(base + '/schedule', { waitUntil: 'networkidle' });
  console.log('migrated', '|', await status(p));
  await p.clock.runFor(61_000); await p.waitForTimeout(200);
  console.log('+61s', '|', await status(p));
  await p.clock.runFor(25 * 60_000); await p.waitForTimeout(200);
  console.log('+26m', '|', await status(p));
  // home
  await p.goto(base + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
  await p.screenshot({ path: 'shots/e10-home.png' });
  await p.goto(base + '/profile', { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
  await p.screenshot({ path: 'shots/e11-profile.png' });
  await p.evaluate(() => document.querySelector('.accent-scroller')?.scrollIntoView({ block: 'center' })); await p.waitForTimeout(400);
  await p.screenshot({ path: 'shots/e12-swatches.png' });
  const dis = () => p.evaluate(() => [...document.querySelectorAll('.as-btn')].map(b => b.disabled));
  console.log('arrows', await dis());
  await p.click('.as-btn >> nth=1'); await p.waitForTimeout(900);
  await p.screenshot({ path: 'shots/e13-swatches-next.png' });
  console.log('arrows after next', await dis());
  await p.click('.as-btn >> nth=1'); await p.waitForTimeout(900); await p.click('.as-btn >> nth=1'); await p.waitForTimeout(900);
  console.log('arrows at end', await dis());
  await p.click('.swatch >> nth=11'); await p.waitForTimeout(500);
  await p.screenshot({ path: 'shots/e14-violet.png' });
  console.log('demo toggle sub', await p.evaluate(() => [...document.querySelectorAll('.list-item')].find(e => e.innerText.includes('ساعت نمایشی'))?.innerText.replace(/\s+/g, ' ')));
  await p.goto(base + '/points/rank', { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
  await p.screenshot({ path: 'shots/e15-rank.png' });
  console.log('imgs', await p.evaluate(() => document.querySelectorAll('img').length));
  await ctx.close();
}
{
  const [ctx, p] = await mk('light', 360, 740, T('2026-10-10', '10:12'));
  await p.goto(base + '/profile', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.querySelector('.accent-scroller')?.scrollIntoView({ block: 'center' })); await p.waitForTimeout(500);
  await p.screenshot({ path: 'shots/e16-swatches-light-360.png' });
  console.log('ov', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  await ctx.close();
}
console.log('ERR', errors.join('\n'));
await b.close();
