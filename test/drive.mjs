export default async ({ page, shot, run }) => {
  await page.evaluate(() => { G.trip = { pack: 0.8, scope: true }; G.go('drive'); }); await run(0.2); await page.click('.card .btn.primary');
  await page.evaluate(v => { window.SETTLE = v; }, !process.env.NOSETTLE);
  await page.evaluate(() => { window.log = {}; G.onHit = (e, p) => { if (!e.pick && !G.cur.inv > 0 || 1) { const k = e.type + (e.kind || '') + (e.onc ? 'ONC' : '') + (p ? ' trailer' : ' car'); if (!e.pick && !e.done && G.cur.inv <= 0) log[k] = (log[k] || 0) + 1; } }; G.auto = D => { // a cautious driver: dodge within the lane, overtake when clear, brake otherwise
      if (window.SETTLE && D.kids.on && D.kids.t > D.kids.end - 5.5) D.kids.settle(); const L = -1.85, S = D.S, near = D.ents.filter(e => !e.done && !e.gone && !e.pick && e.type !== 'cam' && e.type !== 'galah' && e.s > S - 14 && e.s < S + 95); let want = L, brake = false, go = false;
      const back = D.ents.some(e => e.hoon && !e.done && e.s > S - 95 && e.s < S + 14); // mirror check
      const lead = near.find(e => e.type === 'car' && !e.onc && !e.hoon && e.s > S - e.hl - 11); const onc = D.ents.some(e => e.type === 'car' && e.onc && e.s > S && e.s < S + 330);
      if (lead) { const beside = Math.abs(D.d - 1.85) < 1.6; if ((!onc && (!back || beside)) || (beside && lead.s < S + 12)) { want = 1.85; go = true; } else if (lead.s - lead.hl - S < 26) brake = true; }
      for (const e of near) { if (e.type === 'car') continue; const t = Math.max(0, (e.s - S) / Math.max(5, D.v)), pd = e.d + e.vd * t; if (Math.abs(pd - want) < 1.9 && e.s > S - 3 && !e.wait) { if (Math.abs(e.d) < 9 && (e.type === 'roo' || e.type === 'emu' || e.type === 'cow')) { if (e.s - S < 55) brake = D.v > 9; want = pd > want ? want - 1.5 : (onc ? want : want + 2.6); } else want += pd > want ? -1.4 : 1.4; } }
      const V = D.next, gap = V ? V.s - S : 1e9; if (V && gap < 108 && gap > -3 && !D.used.has(V) && D.power.range < 300) { want = -7; go = false; }
      return { steer: Math.max(-1, Math.min(1, (want - D.d) * 0.55 - D.psi * 3)), go, brake }; }; });
  const legs = [450, 1500, 2600, 3900, 5050, 5950, 7000, 8100, 9500]; let i = 0, t0 = Date.now();
  for (let k = 0; k < 900; k++) { await run(1, 1 / 30); const q = await page.evaluate(() => ({ S: G.cur.S, d: G.cur.d, v: G.cur.v, c: G.cur.cond, live: G.cur.live, over: G.cur.over, done: G.cur.done, amp: G.cur.amp })); if (await page.evaluate(() => !!G.cur.pump)) { const b = page.locator('.card .btn'); const bx = await b.first().boundingBox(); await page.mouse.move(bx.x + 20, bx.y + 20); await page.mouse.down(); await run(6); await page.mouse.up(); await b.nth(1).click({ timeout: 900 }).catch(() => {}); await run(3); console.log('servo at', Math.round(q.S), await page.evaluate(() => JSON.stringify([G.cur.power, G.cur.pump.cost]))); await b.last().click(); }
    if (await page.evaluate(() => !G.cur.live && G.cur.power.dead)) { console.log('ran dry at', q.S); await page.click('.card .btn'); }
    if (Number.isNaN(q.S)) { console.log('NaN!'); break; }
    if (i < legs.length && q.S > legs[i]) { await shot('leg' + i); console.log('leg', i, 't', k, await page.evaluate(() => 'fuel ' + G.cur.power.fuel.toFixed(0) + ' batt ' + G.cur.power.batt.toFixed(0)), JSON.stringify(q), await page.evaluate(() => { render(); return JSON.stringify([G.renderer.info.render.calls, G.renderer.info.render.triangles, G.renderer.info.memory]); })); i++; }
    if (q.over || q.done) { console.log('END', k, 's', JSON.stringify(q)); break; } }
  console.log(await page.evaluate(() => JSON.stringify([G.cur.stats, G.cur.pts, G.trip, log])), 'wall', Date.now() - t0); await page.waitForTimeout(1500); await run(0.5); await shot('driveend');
};
