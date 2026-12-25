// Tanya must be wrong: her steering calls oppose the right one.
export default async ({ page, run }) => {
  await page.evaluate(() => { G.solo = true; G.trip = { pack: 0.8 }; G.go('hitch'); }); await run(0.3); await page.click('.card .btn.primary');
  console.log(await page.evaluate(() => { const H = G.cur, out = { calls: 0, bad: 0, lines: {} }; const V = [[4, -6.7, 1.15, 0], [1.3, -4.9, 0.8, 0], [5, -8, 1.5, 0], [-1, -4, 0.1, 2], [2.5, -6, 1.08, 2], [9, -9, 0.6, 2], [15, -11, 1.9, 2]];
    for (const [x, z, th, ph] of V) for (let i = 0; i < 60; i++) { Object.assign(H.r, { x, z, th, tt: ph ? th - 0.3 : -0.3 }); H.phase = ph; H.on = ph ? 1 : 0; const n = H.need(), w = H.wrong; H.yell(i % 2 ? 't_way' : 't_hit'); const s = H.yel.innerText; out.lines[s.split('\n')[1]] = 1; if (H.wrong > w) { out.calls++; if ((n > 0) !== /LEFT/.test(s)) out.bad++; } if (/\{|undefined/.test(s)) out.bad++; }
    out.lines = Object.keys(out.lines); return JSON.stringify(out, null, 1); }));
};
