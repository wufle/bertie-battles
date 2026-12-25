// A thumb that aims roughly: drop everything near a random spot in the van, never turning anything by hand. Count what goes in first try.
export default async ({ page, shot, run }) => {
  await page.evaluate(() => { G.solo = false; G.go('pack'); }); await run(0.3); await page.click('.card .btn.primary'); await run(0.2);
  const all = []; for (let g = 0; g < 12; g++) { await page.evaluate(() => { const P = G.cur; P.enter(); document.querySelector('.card .btn.primary').click(); }); await run(0.1);
    all.push(await page.evaluate(g => { const P = G.cur; let s = 11 + g * 97; const q = () => (s = (s * 16807) % 2147483647) / 2147483647, px = (v) => { const p = v.clone().project(P.cam); return { clientX: (p.x * .5 + .5) * innerWidth, clientY: (-p.y * .5 + .5) * innerHeight, pointerId: 1 }; };
      let first = 0, tries = 0; const V = P.v3.constructor; for (const it of [...P.items].sort((a, b) => b.w * b.d - a.w * a.d)) for (let k = 0; k < 5 && !it.at; k++) { tries++; P.down(px(new V(it.p.x, 0.1, it.p.z))); if (P.drag !== it) { if (P.drag) { const d = P.drag; d.at = P.from.at; P.drag = null; } continue; } const t = new V((q() - 0.5) * 4 - P.off[0], 0.62, -1.05 + (q() - 0.5) * 1.6 - P.off[1]); P.move(px(t)); P.up(px(t)); if (it.at && !k) first++; } return { in: P.items.filter(i => i.at).length, first, tries }; }, g)); if (!g) await shot('sloppy'); }
  console.log(JSON.stringify(all));
};
