import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage(); await p.setContent('<p style="font-size:40px">سلام ۱۲۳</p>'); await p.screenshot({path:'t.png'}); await b.close(); console.log('ok')
