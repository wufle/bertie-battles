// The little things that spoil a game: pausing at the wrong moment, slow readers, being punished for doing the right thing, tapping twice. PART=name runs one.
export default async ({ page, shot, run }) => {
  const q = (f, a) => page.evaluate(f, a), only = process.env.PART, ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FAIL', n, x), wait = ms => page.waitForTimeout(ms), txt = () => q(() => document.querySelector('.card')?.innerText.replace(/\s+/g, ' ').slice(0, 60) || ''), begin = async n => { await q(n => { G.auto = null; G.paused = false; closeAll(); G.trip = { pack: 0.8, scope: true }; G.solo = false; G.go(n); }, n); await run(0.2); await page.click('.card .btn.primary'); await run(0.1); };
  await q(() => { window.closeAll = () => { const m = document.querySelector('#modal'); m.className = ''; m.innerHTML = ''; }; window.tapText = t => { const b = [...document.querySelectorAll('.card .btn')].find(b => b.textContent.startsWith(t)); b?.click(); return !!b; }; });
  const P = {
    // the phone rings as a stage finishes: its results must wait for you to come back, and never turn up on the menu
    async ends() {
      const ends = { hitch: [() => G.cur.close(), 1600], drive: [() => { G.cur.done = true; G.cur.live = false; G.cur.finish(); }, 1400], park: [() => { G.cur.live = false; G.cur.align = 0.9; G.cur.close(true); }, 5400], south: [() => { G.cur.done = true; G.cur.live = false; G.cur.finish(); }, 1400], dongara: [() => { G.cur.phase = 2; G.cur.close ? G.cur.close() : 0; }, 0] };
      for (const [n, [end, ms]] of Object.entries(ends)) { if (!ms) continue;
        await begin(n); await q(end); await q(() => G.pause()); const was = await txt(); await wait(ms); ok(`${n}: still paused`, /Smoko/.test(await txt()), await txt()); await q(() => tapText('Keep going')); await wait(ms); ok(`${n}: then the results`, !/Smoko/.test(await txt()) && await q(() => !G.paused && !!document.querySelector('.card')), await txt());
        await begin(n); await q(end); await q(() => G.pause()); await q(() => tapText('Main menu')); await wait(ms); ok(`${n}: nothing lands on the menu`, await q(() => G.name === 'menu' && !document.querySelector('.card') && !!document.querySelector('.menu')), await txt()); }
      await begin('drive'); await q(() => { G.cur.why = 'rear'; G.cur.wrecked(); G.pause(); tapText('Main menu'); }); await wait(900); ok('wreck: nothing lands on the menu', await q(() => !document.querySelector('.card')), await txt());
      await begin('pack'); await q(() => { const D = G.cur; D.items.forEach((it, i) => { it.at = [0, 0]; }); D.up2 = 1; D.drag = D.items[0]; D.from = { at: null, rot: 0, p: D.items[0].p.clone() }; D.pid = 1; D.moved = 99; D.snap = { at: [0, 0], rot: 0 }; D.up({ pointerId: 1 }); G.pause(); tapText('Main menu'); }); await wait(1300); ok('pack: nothing lands on the menu', await q(() => !!document.querySelector('.menu') && !document.querySelector('.dot')));
    },
    // reading the instructions slowly costs nothing
    async read() {
      for (const n of ['park', 'hitch', 'dongara']) { await q(n => { G.auto = null; G.trip = { pack: 0.8 }; G.go(n); }, n); await run(60, 1 / 15); await page.click('.card .btn.primary'); if (n === 'dongara') await q(() => G.cur.start()); await run(3); ok(`${n}: a slow reader starts fresh`, await q(n => n === 'park' ? G.cur.dig === 100 : n === 'hitch' ? !G.cur.cars.some(c => c.visible) : G.cur.ewald.s < 72 && G.cur.ewald.mode !== 'dump', n), await q(n => n === 'park' ? 'dignity ' + G.cur.dig.toFixed(1) : n === 'hitch' ? 'cars ' + G.cur.cars.filter(c => c.visible).length : 'Ewald ' + G.cur.ewald.mode + ' ' + G.cur.ewald.s.toFixed(0), n)); }
    },
    // doing the right thing: stop for the roo, stop for the cow, brake after overtaking
    async right() {
      const set = async (f, a) => { await begin('drive'); await q(() => { const D = G.cur; D.nextE = 1e9; D.S = 1500; D.cp = 1200; D.leg = 1; D.v = 0; D.ents.forEach(e => D.scene.remove(e.obj)); D.ents = []; D.pts = 500; D.t = 5; G.auto = () => ({ steer: 0, go: false, brake: true }); D.G.onHit = null; }); await q(f, a); };
      await set(() => { const D = G.cur; D.roos(D.S + 1, 3); D.ents.forEach((e, i) => { e.s = D.S + 0.5 - i; e.d = 4; e.vd = -5; e.wait = false; e.turny = false; }); }); await run(3); ok('stopped for a roo', await q(() => G.cur.pts >= 500 && G.cur.cond === 100), await q(() => `${G.cur.pts} points, Bertie ${G.cur.cond}%`));
      const behind = (kind, back, v) => set(([k, b, v]) => { const D = G.cur, e = D.vehicle(k, D.S - b, false, 66); e.passed = true; D.v = v; }, [kind, back, v]), state = () => q(() => { const D = G.cur, e = D.ents.find(e => e.type === 'car'); return { hit: D.cond < 100, cond: Math.round(D.cond), pts: D.pts, gap: e ? Math.round(D.S - 9 - e.s - e.hl) : 'gone', v: e?.vs.toFixed(1) }; });
      await behind('c', 34, 20); await run(8); ok('a car behind stops for you', !(await state()).hit, JSON.stringify(await state()));
      await behind('truck', 34, 20); await run(1.2); await shot('A_ram'); await run(5); ok('stop right in front of a road train and it hits you', (await state()).hit, JSON.stringify(await state()));
      await behind('truck', 100, 20); await run(14); ok('stop well ahead of one and it pulls up', !(await state()).hit && (await state()).gap !== 'gone', JSON.stringify(await state()));
      await q(() => { const D = G.cur; G.auto = () => ({ steer: 0, go: true, brake: false }); }); await run(12); ok('and carries on when you do', await q(() => !G.cur.ents[0] || G.cur.ents[0].vs > 10), await q(() => G.cur.ents[0]?.vs.toFixed(1)));
      await set(() => { const D = G.cur; D.add('cow', D.get('cow', P.makeCow), D.S + 9, -1.85, { yaw: 1.5, hl: 1, hw: 1, solid: 26 }); D.pts = 500; }); await run(12); ok('a cow wanders off if you wait', await q(() => !G.cur.ents.some(e => e.type === 'cow' && Math.abs(e.d - G.cur.d) < 2)), await q(() => G.cur.ents.map(e => e.d.toFixed(1)).join()));
    },
    // stuck, a double tap, the Android back button, and leaving half way
    async taps() {
      for (const n of ['pack', 'hitch', 'drive', 'park', 'dongara']) { await begin(n); await run(2); await q(() => { const D = G.cur; if (D.r) D.r.x += 3; if (D.dig) D.dig = 20; }); await q(() => G.pause()); const b = await q(() => tapText('Start again')); await run(0.2); ok(`${n}: start again from the pause screen`, b && await q(n => G.name === n && !G.paused && (n !== 'park' || G.cur.dig === 100), n)); }
      await q(() => { closeAll(); G.paused = false; G.go('menu'); }); await q(() => { const M = G.cur; M.pitch(() => {}); }); ok('back closes a card on the menu, not the game', await q(() => gameBack() === true && !document.querySelector('.card')));
      await begin('hitch'); await q(() => { G.trip.pack = 0.61; closeAll(); G.go('menu'); }); const c = await q(() => [...document.querySelectorAll('.menu .btn')].map(b => b.textContent).find(t => /Carry on/.test(t))); ok('the menu offers to carry on', !!c, c); if (c) { await q(() => [...document.querySelectorAll('.menu .btn')].find(b => /Carry on/.test(b.textContent)).click()); await run(0.2); ok('and does', await q(() => G.name === 'hitch' && G.trip.pack === 0.8), await q(() => G.name + ' ' + G.trip.pack)); }
      await begin('pack'); await q(() => document.querySelector('.btn.corner').click()); ok('one tap doesn\'t leave everything behind', await q(() => G.cur.phase === 0), await q(() => document.querySelector('.btn.corner')?.textContent)); await q(() => document.querySelector('.btn.corner')?.click()); ok('two does', await q(() => G.cur.phase === 1));
    },
  };
  for (const n in P) if (!only || only === n) { console.log('-- ' + n); await P[n](); }
};
