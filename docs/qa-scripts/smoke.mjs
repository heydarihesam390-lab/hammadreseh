import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage(); await p.setContent('<p>ok</p>'); console.log(await p.textContent('p')); await b.close();
