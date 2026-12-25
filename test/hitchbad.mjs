// A driver who does everything wrong: hits, gardens and traffic must cost points, and the rig must never get stuck.
export default async ({ page, shot, run }) => {
  await page.evaluate(() => { G.solo = true; G.trip = { pack: 0.8 }; G.go('hitch'); }); await run(0.3); await page.click('.card .btn.primary');
  const st = () => page.evaluate(() => { const H = G.cur; return JSON.stringify({ ph: H.phase, x: +H.r.x.toFixed(1), z: +H.r.z.toFixed(1), bend: +(H.r.th - H.r.tt).toFixed(2), pat: H.pat | 0, clean: H.clean | 0, hits: H.hits, cars: H.q.map(q => +q.s.toFixed(1)), f: document.querySelector('#flash').innerText.replace(/\n/g, ' / ') }); });
  const go = async (n, c, s) => { await page.evaluate(c => { G.auto = () => c; }, c); await run(s); console.log(n, await st()); };
  await go('forward into bins', { steer: 1, go: true, brake: false }, 3); await go('straight back', { steer: 0, go: false, brake: true }, 8); await shot('bad1');
  await page.evaluate(() => { const H = G.cur; Object.assign(H.r, { x: -1.4 + Math.sin(0.1) * 1.42, z: -0.81 - Math.cos(0.1) * 1.42, th: 0.1 }); H.couple(); H.phase = 2; H.jobs = { drop: 1, chain: 1, jockey: 1 }; });
  await go('straight at the house', { steer: 0, go: true, brake: false }, 5); await shot('bad2'); await go('reverse', { steer: 0.5, go: false, brake: true }, 4); await go('left at traffic', { steer: -1, go: true, brake: false }, 5); await shot('bad3'); await go('reverse again', { steer: 0, go: false, brake: true }, 4); await go('right again', { steer: 1, go: true, brake: false }, 5); await go('and on', { steer: 0.2, go: true, brake: false }, 5); await go('sit there', { steer: 0, go: false, brake: false }, 60); await shot('bad4');
};
