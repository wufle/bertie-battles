export default async ({ page, shot, run }) => {
  await run(0.3); await shot('menu');
  await page.evaluate(() => G.go('pack')); await run(0.3); await shot('packcard'); await page.click('.card .btn.primary'); await run(0.2); await shot('pack');
  await page.evaluate(() => { G.go('park'); }); await run(0.3); await page.click('.card .btn.primary'); await run(1); await shot('park');
  const t = Date.now(); await page.evaluate(() => { G.trip = { pack: 0.8 }; G.go('drive'); }); console.log('drive build ms', Date.now() - t); await run(0.2); await page.click('.card .btn.primary'); await run(8); await shot('drive');
};
