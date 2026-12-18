import { chromium } from 'playwright';
const B='http://localhost:4173'; const b=await chromium.launch();
const routes=process.argv.slice(3); const scheme=process.argv[2];
for (const r of routes){ const ctx=await b.newContext({viewport:{width:393,height:852},deviceScaleFactor:1,colorScheme:scheme,isMobile:true,hasTouch:true});
 await ctx.addInitScript(()=>localStorage.setItem('hm:prefs',JSON.stringify({designSystem:'iphone',deviceKind:'mobile',v:2})));
 const p=await ctx.newPage(); await p.goto(B+r,{waitUntil:'networkidle'}); await p.waitForTimeout(600);
 await p.screenshot({path:`/home/user/qa/f9s-${scheme}-${r.replace(/\//g,'_')||'home'}.png`}); await ctx.close(); }
await b.close();
