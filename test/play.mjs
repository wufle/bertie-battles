// Drives the real build headlessly. Usage: node play.mjs script.mjs   (script exports default async ({page, shot, run}) => {})
import { chromium } from 'playwright-core'; import { resolve } from 'node:path';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 915, height: 412 }, hasTouch: true }); let errs = 0;
page.on('console', m => { if (!/Driver Message/.test(m.text())) console.log('[c]', m.text().slice(0, 600)); }); page.on('pageerror', e => { errs++; console.log('[ERR]', (e.stack || e).slice(0, 700)); });
await page.goto(`file://${process.env.PAGE || '/home/user/bertie/dist/index.html'}?debug`); await page.evaluate(() => window.ready); if (process.env.SEAT) await page.evaluate(() => G.setSeat(true));
const shot = async n => { await page.evaluate(() => { render(); if (G.sat) { render(); render(); render(); } }); await page.screenshot({ path: `/tmp/s_${process.env.TAG||""}${n}.jpg`, type: 'jpeg', quality: 86 }); };
const run = (secs, dt = 1 / 30) => page.evaluate(([s, d]) => { for (let i = 0; i < s / d; i++) step(d); }, [secs, dt]);
try { await (await import(resolve(process.argv[2]))).default({ page, shot, run }); } finally { console.log('page errors:', errs); await b.close(); }
