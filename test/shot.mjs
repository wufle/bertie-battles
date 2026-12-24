// usage: node shot.mjs url out.jpg [js] [w] [h]
import { chromium } from 'playwright-core';
const [,, url, out, js, w=1200, h=540] = process.argv;
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', m => console.log('[c]', m.text())); p.on('pageerror', e => console.log('[err]', e.stack));
await p.goto(url); if (js && js !== '-') { const r = await p.evaluate(js); if (r !== undefined) console.log(r); }
await p.waitForTimeout(300);
await p.screenshot({ path: out, type: 'jpeg', quality: 88 }); await b.close();
