import { chromium } from 'playwright';
import sharp from 'sharp';
const routes = ['/', '/schedule', '/homework', '/homework/hw-math-sets', '/messages', '/messages/ch-math', '/profile', '/grades', '/attendance', '/reports', '/points', '/announcements', '/announcements/trip'];
const configs = [['android', 412, 915, 'mobile'], ['windows-11', 412, 915, 'mobile'], ['windows-11', 1280, 800, 'desktop'], ['windows-10', 1280, 800, 'desktop']];
const b = await chromium.launch();
let total = 0, same = 0; const diffs = [];
for (const [ds, w, h, kind] of configs) for (const scheme of ['dark', 'light']) {
  const shots = {};
  for (const base of ['http://127.0.0.1:4180', 'http://localhost:4173']) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, reducedMotion: 'reduce', timezoneId: 'Asia/Tehran' });
    await ctx.addInitScript(([d, k]) => { localStorage.setItem('hm:prefs', JSON.stringify({ designSystem: d, deviceKind: k, v: 2 })); }, [ds, kind]);
    const p = await ctx.newPage();
    await p.clock.setFixedTime(new Date('2026-10-13T10:05:00+03:30'));
    shots[base] = [];
    for (const r of routes) {
      await p.goto(base + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(500);
      shots[base].push(await p.screenshot());
    }
    await ctx.close();
  }
  const [A, B2] = Object.values(shots);
  for (let i = 0; i < routes.length; i++) {
    total++;
    const a = await sharp(A[i]).raw().toBuffer(), c = await sharp(B2[i]).raw().toBuffer();
    let n = 0; if (a.length !== c.length) n = -1; else for (let j = 0; j < a.length; j += 4) if (a[j] !== c[j] || a[j + 1] !== c[j + 1] || a[j + 2] !== c[j + 2]) n++;
    if (n === 0) same++; else { diffs.push(`${ds} ${w} ${scheme} ${routes[i]}: ${n} px differ`); await sharp(A[i]).toFile(`shots/reg-base-${ds}-${w}-${scheme}-${i}.png`); await sharp(B2[i]).toFile(`shots/reg-new-${ds}-${w}-${scheme}-${i}.png`); }
  }
}
console.log(diffs.join('\n')); console.log(`${same}/${total} screenshots pixel-identical`);
await b.close();
