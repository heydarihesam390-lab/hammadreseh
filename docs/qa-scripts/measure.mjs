import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage();
await p.goto('http://localhost:4173/'); await p.waitForTimeout(800);
console.log(await p.evaluate(async () => { await document.fonts.ready; const c = document.createElement('canvas').getContext('2d'); const out = {}; for (const f of ['600 13px', '600 12px', '700 13px', '700 12px']) { c.font = `${f} "Vazirmatn Variable", Vazirmatn, sans-serif`; out[f] = ['خانه', 'برنامه', 'تکالیف', 'پیام‌ها', 'حساب کاربری'].map((t) => Math.ceil(c.measureText(t).width)); } return out; }));
await b.close();
