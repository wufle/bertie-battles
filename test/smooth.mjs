// The self-adjusting picture: a slow tablet steps down until it's smooth, a quick phone is left alone, and it's remembered. Also that late frames don't make Bertie lurch.
export default async ({ page, run, shot }) => { const q = (f, a) => page.evaluate(f, a); let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, x); };
  const drive = async () => { await q(() => { G.trip = { pack: .8, scope: true }; G.solo = true; G.go('drive'); }); await page.click('.card .btn.primary'); await run(.5); };
  // cost(level) gives the seconds each frame takes; vsync rounds it up
  const play = (cost, n = 1500) => q(([cost, n]) => { const f = eval(cost), Q = G.quality, seen = [Q.level]; for (let i = 0; i < n; i++) { let t = Math.ceil(f(Q.dpr * Q.dpr * innerWidth * innerHeight / 1e6, Q.now) * 60) / 60; if (Q.now.half) t = Math.max(t, 1 / 30); if (Q.skip(t)) continue; Q.tick(t); if (Q.level !== seen.at(-1)) seen.push(Q.level); } return seen; }, [cost, n]);
  await drive(); await q(() => { Object.defineProperty(window, 'devicePixelRatio', { value: 2.6, configurable: true }); });
  await q(() => { G.quality.set(0); }); ok('a quick phone stays at its best', (await play('(px,q)=>0.012')).join() === '0');
  let s = await play('(px,q)=>0.008+px*0.012-(q.plain?0.004:0)'); ok('fewer pixels fixes a slow screen', s.at(-1) >= 1 && s.at(-1) <= 3, s.join('>'));
  await q(() => { G.quality.set(0); }); s = await play('(px,q)=>0.022'); ok('a busy processor settles at a steady 30', s.at(-1) === 4, s.join('>'));
  await q(() => { G.quality.set(0); }); s = await play('(px,q)=>0.02+px*0.03'); ok('the slowest end up at the lightest', s.at(-1) === 5, s.join('>')); const low = await q(() => { render(); const i = G.renderer.info.render; return [G.quality.dpr.toFixed(2), i.calls, i.triangles, G.quality.blobs.map(b => b.m.visible), G.cur.sky.sun.castShadow]; }); ok('soft shadows stand in for the sun', low[3].every(Boolean) && !low[4], JSON.stringify(low)); await run(1); await shot('low');
  await q(() => { G.go('park'); }); ok('the next stage starts near that', await q(() => G.quality.level) === 4); await page.click('.card .btn.primary').catch(() => {}); await run(1); await shot('lowpark');
  ok('remembered for next time', await q(() => JSON.parse(localStorage.getItem('bertie.smooth')).drive) === 5);
  await q(() => G.quality.set(0)); ok('sun shadows come back', await q(() => G.cur.scene.children.some(o => o.isDirectionalLight && o.castShadow)));
  await q(() => { G.quality.last = {}; }); await drive();
  const lurch = await q(() => { const D = G.cur, v = new THREE.Vector3(), seq = [16, 17, 33, 16, 50, 33, 17, 34, 16, 48, 17, 33]; for (let i = 0; i < 260; i++) step(1 / 60); let was, sum = 0; for (let i = 0; i < 160; i++) { D.nextE = 1e9; step(seq[i % 12] / 1000); D.cam.updateMatrixWorld(); const x = D.cam.position.distanceTo(G.bertie.position); if (was) sum += Math.abs(x - was); was = x; } return sum / 159; }); ok('late frames don\'t shift Bertie on screen', lurch < 0.01, lurch.toFixed(4) + ' m a frame');
  if (bad) throw new Error(bad + ' failed'); console.log('all ok'); };
