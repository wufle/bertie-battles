// The on-screen steering wheel: it slides left and right, says so until you've done it, and the arrows work too.
export default async ({ page, shot, run }) => {
  const q = (f, a) => page.evaluate(f, a), ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FAIL', n, x), hint = () => q(() => document.querySelector('.steer').classList.contains('hint')), steer = () => q(() => G.cur.ctl.tick(0).steer);
  const mid = async s => { const r = await (await page.$(s)).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  await q(() => { G.solo = true; G.trip = { pack: 0.8, scope: true }; });
  for (const st of process.env.STAGE ? [process.env.STAGE] : ['hitch', 'drive', 'park', 'dongara']) { await q(s => { localStorage.removeItem('bertie.slid'); G.go(s); }, st); await run(0.3); await page.click('.card .btn.primary').catch(() => {}); await run(0.2); await q(() => { if (G.cur.intro) G.cur.start(); }); await run(1.2); await shot('W_' + st); ok(st + ': shows how', await hint()); }
  const [x, y] = await mid('.knob'); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 90, y); await run(0.5); await shot('W_left'); ok('slide left', await steer() < -0.6, await steer()); ok('still showing how until both ways are done', await hint());
  await page.mouse.move(x + 110, y); await run(0.6); await shot('W_right'); ok('slide right', await steer() > 0.8, await steer()); ok('then the tip goes', !await hint()); await page.mouse.up(); await run(0.6); ok('lets go to straight', Math.abs(await steer()) < 0.05);
  for (const [s, e] of [['.slider>b.l', -1], ['.slider>b.r', 1]]) { const [a, b] = await mid(s); await page.mouse.move(a, b); await page.mouse.down(); await run(0.6); ok('press ' + s, await steer() * e > 0.5, await steer()); await page.mouse.up(); await run(0.6); }
  await page.mouse.move(x + 40, y); await page.mouse.down(); for (let i = 0; i < 30; i++) await page.mouse.move(x + 40 * Math.cos(i / 3), y + 40 * Math.sin(i / 3)); ok('winding it round brings the tip back', await hint()); await page.mouse.up();
  await q(() => G.go('drive')); await run(0.2); ok('remembered next time', !await hint());
};
