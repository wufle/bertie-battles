// Driver's seat: the option on the menu, badges and perks, and switching back. Run hitch, drive and park with SEAT=1 to win them from the seat.
export default async ({ page, shot, run }) => { const q = (f, a) => page.evaluate(f, a), ok = (n, v) => console.log(v ? 'ok  ' : 'FAIL', n);
  await run(.2); await page.click('.seatbtn'); await page.waitForTimeout(400); await shot('st_pitch'); await page.click('.card .btn.primary'); await page.waitForTimeout(500);
  ok('menu says on', /on$/.test(await page.$eval('.seatbtn', e => e.textContent))); await shot('st_menu');
  const start = async s => { await q(s => { G.auto = null; G.solo = false; G.trip = { pack: .8, scope: true, cond: 80, pts: 900, hitch: 1 }; G.go(s); }, s); await run(.2); await shot('st_card_' + s); await page.click('.card .btn.primary'); await run(.5); };
  // drive: reach the end, then slow traffic makes way
  await start('drive'); ok('mirrors up', await q(() => { render(); return [...document.querySelectorAll('.mirror')].filter(m => m.getBoundingClientRect().width > 50).length === 2; }));
  const cash = await q(() => G.cash); await q(() => G.cur.finish()); await run(.3); await page.waitForTimeout(1600); ok('road captain', await q(() => G.perk('drive') && /Road captain/.test(document.body.innerText) && G.cash > 0)); await shot('st_drive_end');
  await start('drive'); await q(() => { const D = G.cur; D.S = 3900; D.v = 30; D.ty = D.road.at(D.S).a; D.road.warm = false; D.nextE = 1e9; D.kids.next = 1e9; window.T = D.vehicle('tourer', D.S + 70, false, 75); G.auto = D => ({ steer: Math.max(-1, Math.min(1, (-1.85 - D.d) * 0.5 - D.psi * 3)), go: true }); }); await run(2.5); await shot('st_over'); const od = await q(() => [T.d, T.over]); ok('slow traffic pulls over ' + od, od[1] === 1 && od[0] < -3);
  // park and hitch perks
  await start('park'); ok('full loss before badge', await q(() => { const P = G.cur; P.dig = 100; P.lose(20); const d = P.dig; P.dig = 100; return d === 80; }));
  await q(() => { G.elite = ['hitch', 'drive', 'park']; G.gild(); }); ok('half loss after', await q(() => { const P = G.cur; P.lose(20); const d = P.dig; P.dig = 100; return d === 90; }));
  ok('money x1.5', await q(() => { const n = G.earn(100); return n === 150; })); ok('gold wheels', await q(() => G.shark.rims.concat(G.bertie.rims).every(r => r.color.getHexString() === 'd9a62e')));
  await start('hitch'); await shot('st_hitch');
  // turning your head, and picking which mirrors show
  await start('hitch'); await page.click('.lookback'); await run(1); ok('looks back', await q(() => G.cab.hy < -2.5)); await run(1); ok('stays put in the yard', await q(() => G.cab.hy < -2.5)); await page.click('.lookback'); await run(1); ok('looks ahead', await q(() => Math.abs(G.cab.hy) < 0.05));
  const w = () => q(() => { render(); return document.querySelector('.mirror.left').getBoundingClientRect().width / innerWidth; }), small = await w(); await page.click('.mirror.left'); const big = await w(); ok('mirrors small, bigger on a tap', small < 0.17 && big > 0.3); await page.click('.mirror.left .x'); ok('put away', await q(() => { render(); return !G.cab.panes[0].m.visible; }));
  await start('hitch'); ok('still away next time', await q(() => { render(); return !G.cab.panes[0].m.visible && G.cab.panes[1].m.visible; })); await page.click('.mirror.left'); ok('tab brings it back', await q(() => { render(); return G.cab.panes[0].m.visible; }));
  await start('drive'); await page.mouse.move(400, 190); await page.mouse.down(); await page.mouse.move(480, 190, { steps: 3 }); await run(.5); ok('drag right looks right', await q(() => G.cab.hy > 0.3)); await page.mouse.up(); await run(1); ok('eyes back on the road', await q(() => Math.abs(G.cab.hy) < 0.02));
  await start('drive'); await q(() => { const D = G.cur; D.G.pause(); }); await page.waitForTimeout(300); await shot('st_pause');
  await q(() => { [...document.querySelectorAll('.card .btn')].find(b => /Main menu/.test(b.textContent)).click(); }); await run(.3); await shot('st_menu2');
  await q(() => { G.cur.shed(); }); await q(() => { const l = document.querySelector('.slist'); l.scrollTop = 1e5; }); await run(2); await shot('st_shed'); await q(() => { [...document.querySelectorAll('.mod')].at(-1).querySelector('button').click(); }); ok('gold off', await q(() => G.shark.rims.every(r => r.color.getHexString() !== 'd9a62e')));
  await q(() => { G.back?.(); G.go('menu'); }); await run(.2); await page.click('.seatbtn'); ok('menu says off', /off$/.test(await page.$eval('.seatbtn', e => e.textContent)));
  await start('drive'); await run(.5); await shot('st_off'); ok('normal view, perk kept', await q(() => !G.cur.inSeat && G.perk('drive') && ![...document.querySelectorAll('.mirror')].some(m => m.getBoundingClientRect().width && getComputedStyle(m).visibility !== 'hidden') && !document.body.classList.contains('inseat')));
};
